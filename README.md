# Agentic IT service desk

This tutorial builds an IT help desk where an employee describes a problem, an AI agent finds relevant support guidance, checks the current service state, and recommends a next step. It follows one request through **FastAPI**, **Pydantic**, and **PydanticAI**, showing how each technology handles a different part of the application.

The demo uses synthetic employees, tickets, VPN status, and support articles. A ticket is created only through the confirmation flow. Employees sign in with administrator-provisioned Cognito accounts; registration and password reset are disabled.

## What you will learn

Start with the frameworks, then follow them through a support request:

| Framework concept | What it does | Where this project uses it |
| --- | --- | --- |
| **FastAPI routes** | Map HTTP methods and paths to Python functions. | Public API routes in [`lambda_api/app.py`](lambda_api/app.py) and the runtime endpoint in [`app/main.py`](app/main.py). |
| **Pydantic models** | Declare fields, types, and validation rules for data. | Browser request models and agent contracts in [`app/schemas.py`](app/schemas.py). |
| **PydanticAI agents and tools** | Let a model choose typed Python functions and produce a structured result. | Bedrock agent, dependencies, and tools in [`app/agents/`](app/agents/). |

FastAPI handles HTTP. Pydantic makes the data rules executable. PydanticAI coordinates the model and the application's Python tools. The walkthrough below introduces each idea, then shows the corresponding code in the order one request uses it.

## The employee experience

Employees sign in with a Cognito account provisioned by an administrator. Registration and password recovery are unavailable in this demo.

![IT service desk sign-in screen explaining administrator-provisioned accounts](images/cognito-sign-in.png)

After sign-in, the overview page shows the Ask IT entry point, ticket summary, recent tickets, and popular knowledge articles.

![Service desk overview with the Ask IT form, ticket summary, and popular help articles](images/service-desk-overview.png)

## Follow one support request

Try the question: **“I’m getting VPN error 809. Find the troubleshooting article and walk me through the steps.”** The user sees a conversational answer, relevant troubleshooting guidance, and an expandable activity panel. Here is how the application produces that response.

![Ask IT conversation showing the VPN error response and troubleshooting steps](images/ask-it-conversation.png)

```mermaid
flowchart TB
    Browser[Employee browser] -->|Cognito ID token| APIGW[API Gateway<br/>Cognito authorizer]
    APIGW -->|authenticated HTTP request| PublicAPI[Public FastAPI<br/>AWS Lambda]
    PublicAPI -->|IAM invocation<br/>trusted employee ID| Runtime[AgentCore Runtime]
    Runtime -->|POST /invocations| RuntimeAPI[Private FastAPI app]
    RuntimeAPI -->|prompt and trusted dependencies| Agent[PydanticAI Agent]

    Agent -->|model request with tool schemas| Bedrock[Bedrock Converse model]
    Bedrock -->|final answer or tool request| Agent

    Agent -->|requests a registered tool| ToolChoice{PydanticAI selects a tool}
    ToolChoice --> Knowledge[search_knowledge]
    Knowledge -->|embed query and find keys| Vectors[(S3 Vectors)]
    Vectors -->|nearest article keys| Knowledge
    Knowledge -->|load article text by key| Articles[(Aurora articles)]
    Articles -->|article content| Knowledge
    Knowledge -->|tool result| Agent

    ToolChoice --> Tickets[get_open_tickets or confirmed create_ticket]
    Tickets --> TicketData[(Aurora tickets)]
    TicketData -->|employee's tickets| Tickets
    Tickets -->|tool result| Agent

    ToolChoice --> VPN[check_vpn_service]
    VPN --> Gateway[AgentCore Gateway]
    Gateway --> Status[Synthetic VPN status tool]
    Status -->|service status| VPN
    VPN -->|tool result| Agent

    Agent -->|PydanticAI validates SupportResponse| RuntimeAPI
    RuntimeAPI --> Runtime
    Runtime --> PublicAPI
    PublicAPI --> APIGW
    APIGW --> Browser
```

### 1. FastAPI receives an authenticated request

The browser sends the request to API Gateway with a Cognito ID token. API Gateway validates the token before invoking the public FastAPI application in [`lambda_api/app.py`](lambda_api/app.py). The Lambda adapter is [Mangum](https://mangum.fastapiexpert.com/), which translates API Gateway events into ASGI requests.

The public endpoint accepts a Pydantic request model:

```python
class SupportRequest(BaseModel):
    request_id: str = Field(default_factory=lambda: "web-" + uuid.uuid4().hex,
                            min_length=1, max_length=100)
    prompt: str = Field(min_length=1, max_length=5000)
    conversation_id: str | None = Field(default=None, min_length=1, max_length=100)

@app.post("/invocations")
async def invoke(request: Request, payload: SupportRequest):
    employee_id = employee_claim(request)
    ...
```

FastAPI reads the JSON body and asks Pydantic to validate it before the route runs. The caller does not supply an employee ID in this public request. `employee_claim` reads the employee binding from API Gateway's verified Cognito claims, and the handler uses that identity to scope conversation and ticket records.

This deployment has two FastAPI applications. The public application in `lambda_api/app.py` serves the authenticated web client and forwards agent requests. The runtime application in [`app/main.py`](app/main.py) receives those requests inside AgentCore and runs PydanticAI. Keeping the entry points separate lets API Gateway own user authentication while the agent runtime has its own IAM-protected invocation boundary.

### 2. Pydantic defines the agent's data contract

The runtime request is represented by [`InvocationRequest`](app/schemas.py). It includes the trusted employee ID added by the application, a request ID for idempotency, and the user's prompt. The response uses Pydantic models and constrained values:

```python
Category = Literal["network", "hardware", "software", "security", "access", "other"]
Priority = Literal["low", "medium", "high", "critical"]

class SupportResponse(BaseModel):
    summary: str
    category: Category
    priority: Priority
    troubleshooting_steps: list[str]
    requires_escalation: bool
    ticket_id: int | None = None
    tool_activity: list[ToolActivity] = Field(default_factory=list)
```

These types give the application a predictable response shape. For example, a category outside the declared `Literal` values cannot pass Pydantic validation. FastAPI uses request models at the HTTP boundary; PydanticAI uses `SupportResponse` as the agent output type. The same validated result can be stored, returned to the browser, and rendered by the UI without asking the frontend to interpret free-form text as application data.

The public API has its own request models in `lambda_api/app.py`, such as `SupportRequest` and `TicketConfirmation`. Those describe what a signed-in browser may submit. The runtime's `InvocationRequest` describes what the trusted service sends to the agent. This distinction keeps server-derived identity out of the browser contract.

### 3. PydanticAI runs the agent with typed dependencies

[`app/agents/support_agent.py`](app/agents/support_agent.py) creates a PydanticAI `Agent` with three important settings:

```python
support_agent = Agent(
    model,
    deps_type=AgentDependencies,
    output_type=SupportResponse,
    instructions="Investigate IT support requests...",
)
```

`model` selects the Bedrock Converse model. `deps_type` defines the application services and trusted request state available during a run. `output_type` tells PydanticAI to return a `SupportResponse`. The runtime creates [`AgentDependencies`](app/agents/dependencies.py) for each request, including the employee ID, database session factory, conversation ID, and whether ticket creation is authorized.

The runtime invokes the agent with those dependencies and limits its work:

```python
result = await support_agent.run(
    prompt,
    deps=deps,
    usage_limits=UsageLimits(request_limit=10, tool_calls_limit=12),
)
```

The agent decides which registered tools help answer the question. It may call `search_knowledge` with a focused query such as `"VPN error 809"`, and `check_vpn_service` when current service health matters. PydanticAI builds tool schemas from Python annotations and supplies the typed `RunContext` to each tool.

### 4. A PydanticAI tool combines vector retrieval with authoritative records

The `search_knowledge` tool in [`app/agents/tools.py`](app/agents/tools.py) receives its query as a typed argument. When the vector index is configured, [`app/vector_search.py`](app/vector_search.py) embeds that query with Amazon Titan Text Embeddings V2 and asks S3 Vectors for the nearest article titles. The tool then loads the full article records from Aurora PostgreSQL. Without vector configuration, it falls back to relational article search.

The model supplies the tool argument, so the search input can be a focused phrase instead of a verbatim copy of the whole employee message. The vector search embeds the phrase it receives; it does not independently rewrite the question. The tool returns the matched articles to the agent and records a compact summary of its inputs and results for the activity panel.

![Knowledge page with article search, category filters, and VPN service status](images/knowledge-library.png)

Aurora remains the source for full article content and ticket data. S3 Vectors stores embeddings and retrieval labels used to find relevant articles. This lets semantic retrieval handle different wording while the application loads the selected article text from its relational records.

### 5. Tool activity explains observable actions

Each tool appends its name, display label, input, and concise result summary to `AgentDependencies.tool_activity`. After the run, the runtime attaches those entries to `SupportResponse.tool_activity`. The UI can therefore show which tools ran, what argument they received, and a summary of the returned data.

This is an execution trace of tool calls and results. It does not expose the model's private chain-of-thought. Use the tool panel to explain the agent's observable work, and use structured logs and evaluations to investigate behavior.

![Expanded tool activity panel showing each tool's input and returned data](images/agent-tool-activity.png)

### 6. The application gates ticket creation

For the initial troubleshooting request, the public `/invocations` route always passes `ticket_creation_authorized=False` to the runtime. The public request model does not accept that flag, so a caller cannot enable ticket creation by changing the invocation body. PydanticAI's `prepare_create_ticket` function removes the ticket tool from the model's available tools unless the runtime dependency says creation is authorized.

The web flow presents a ticket offer and calls `POST /tickets` only after the employee confirms. That route identifies the employee from Cognito, checks the existing conversation and pending server-stored offer, then invokes the runtime with ticket creation enabled. A dismissed or missing offer cannot authorize a write. The runtime checks the returned ticket ID against the employee and request before returning it. The confirmation endpoint itself is the explicit user action; the browser sends no `authorized` boolean.

This separates an agent recommendation from a database write. The agent can suggest human follow-up, while the application and the employee-controlled confirmation flow govern when ticket creation is available.

![My tickets page showing tickets associated with the signed-in employee](images/my-tickets.png)

## Application and AWS request path

```mermaid
flowchart TB
    E[Employee] -->|signs in with Cognito| W[Next.js web app<br/>CloudFront and S3]
    W -->|HTTPS request with ID token| APIGW[API Gateway<br/>Cognito authorizer]
    APIGW -->|authenticated request| L[Public FastAPI<br/>AWS Lambda]
    L -->|IAM runtime invocation| R[AgentCore Runtime<br/>Private FastAPI and PydanticAI]

    R -->|model requests and tool schemas| B[Amazon Bedrock<br/>Converse model]
    B -->|model response or tool request| R

    R -->|SQLModel queries and updates| DB[(Aurora PostgreSQL<br/>employees, tickets, conversations)]
    R -->|embed query and find nearest article vectors| V[(S3 Vectors<br/>article embeddings and keys)]
    R -->|MCP request signed with IAM credentials| G[AgentCore Gateway]
    G -->|invokes remote tool| S[Synthetic VPN status tool]
```

The static Next.js application is hosted through CloudFront and S3. API Gateway applies the Cognito authorizer to the service API. The public Lambda reads the trusted employee claim, persists conversation records, and invokes the private agent runtime. The runtime uses SQLModel with Aurora, PydanticAI with Bedrock, S3 Vectors for article retrieval, and AgentCore Gateway for the synthetic VPN status tool.

Aurora's Data API is enabled. Normal service workflows use the runtime's private VPC SQLModel connection. The deployment uses independent SAM-managed CloudFormation stacks whose dependencies and lifecycle hooks are listed in [`infrastructure/manifest.yaml`](infrastructure/manifest.yaml).

## AWS deployment prerequisites

The full AWS deployment requires Python 3.12, Node.js/npm, AWS CLI, AWS SAM CLI, Docker, and AWS credentials with permissions for the application resources and Bedrock models. The default region is `us-east-1` and the default environment is `dev`; set `AWS_PROFILE`, `AWS_REGION`, and optionally `AWS_EXPECTED_ACCOUNT_ID` for your deployment. Aurora, NAT Gateway, AgentCore, vector storage, CloudFront, and model inference can incur charges.

The deployed application is [Ask IT](https://d3c6fnx70gzs3i.cloudfront.net/ask/). Sign-in requires an administrator-provisioned Cognito account.

## Deploy the modular SAM stacks

`deploy-all.sh` reads the manifest, runs its lifecycle hooks, and deploys each selected stack with `sam build` followed by `sam deploy`. The manifest selects SAM's `--resolve-s3` artifact mode. Lifecycle hooks publish the runtime image, apply migrations and synthetic data, seed the vector index, run AWS-hosted smoke checks, and publish the web export.

With the deployment dependencies installed for `python3` and AWS credentials configured, deploy all stacks:

```sh
./deploy-all.sh
```

The script uses the standard AWS credential chain. Set `AWS_PROFILE`, `AWS_REGION`, or `AWS_EXPECTED_ACCOUNT_ID` before running it to select or verify a deployment target. For recovery work, `--stack X` deploys only `X` and hydrates its predecessor outputs from CloudFormation; `--from X` deploys `X` and every downstream stack. Keep the environment name consistent with the intended stack namespace. Aurora retains a final snapshot on deletion; review data-retention consequences before removing stacks.

### Change the agent prompt

The support-agent instructions are stored in the `AWS::Bedrock::Prompt` resource in [`infrastructure/stacks/support-prompt.yaml`](infrastructure/stacks/support-prompt.yaml). The runtime loads the CloudFormation-managed prompt draft through Bedrock Prompt Management and supplies it as PydanticAI dynamic instructions. This leaves PydanticAI in control of its per-request tools and structured response.

After the initial full deployment has created the prompt resource, edit the prompt text in that template and deploy only the prompt stack:

```sh
./deploy-all.sh --stack support-prompt
```

The prompt ARN remains stable, so the runtime reads the updated draft on its next request without rebuilding or redeploying the application. The Settings page displays the active prompt, draft version, and update time in a read-only field. The API exposes it through authenticated `GET /settings/prompt`; there is no prompt write endpoint. Limit Bedrock prompt update permissions to the deployment identity so console edits cannot bypass deployment review.

![Settings page showing the current Bedrock-managed agent prompt in a read-only field](images/prompt-settings.png)

## Refresh the semantic article index

The synthetic article corpus is [`app/data/knowledge_articles.json`](app/data/knowledge_articles.json). Database migrations seed the same articles into Aurora; the AWS-hosted vector seed task embeds and upserts them into S3 Vectors. To refresh the index from a configured local AWS environment:

```sh
python3 scripts/seed_vector_store.py --region us-east-1
```

The vector keys use stable article titles, making repeated upserts replace existing entries. The index and the relational seed therefore stay aligned.

## Where to explore next

| Path | What to inspect |
| --- | --- |
| [`lambda_api/app.py`](lambda_api/app.py) | Public FastAPI routes, Cognito identity binding, and confirmation endpoints |
| [`app/main.py`](app/main.py) | Runtime FastAPI endpoint and agent invocation |
| [`app/schemas.py`](app/schemas.py) | Pydantic request, response, and tool activity contracts |
| [`app/agents/support_agent.py`](app/agents/support_agent.py) | PydanticAI agent, Bedrock model, output contract, and instructions |
| [`app/agents/dependencies.py`](app/agents/dependencies.py) | Per-run typed dependencies |
| [`app/agents/tools.py`](app/agents/tools.py) | Knowledge, ticket, and VPN tools plus activity recording |
| [`app/prompts.py`](app/prompts.py) | Prompt Management reads and the read-only settings view data |
| [`infrastructure/stacks/support-prompt.yaml`](infrastructure/stacks/support-prompt.yaml) | Deployable Bedrock support-agent prompt template |
| [`app/vector_search.py`](app/vector_search.py) | Embedding and S3 Vectors queries |
| [`infrastructure/manifest.yaml`](infrastructure/manifest.yaml) | SAM stack graph and deployment lifecycle |
| [`implementation_plan.md`](implementation_plan.md) | Milestones and deployment record |

## Boundaries and troubleshooting

- **Sign-in fails:** verify the Cognito account was provisioned by an administrator. Registration and password recovery are disabled.
- **The API returns 401 or 403:** sign in again and confirm the web app sends its Cognito ID token. The employee claim must be bound to a seeded employee record.
- **Article search returns no results:** confirm the corpus was loaded into Aurora and the S3 Vectors index was seeded with the configured embedding model and dimensions.
- **A deployment cannot resolve a parameter:** deploy its predecessor or use `--from <stack>` to deploy the stack and its downstream dependents.
- **A ticket is offered:** the offer itself does not create a ticket. Confirm it in the UI to continue the ticket-creation flow.

Knowledge content, conversational history, and model output are untrusted input. This training system uses synthetic records and service status. It does not connect to a real ticketing platform, send notifications, or perform account remediation. Reviewer APIs for protected actions are not exposed. See the [case study](aws_agentic_service_desk_detailed_tutorial.md) for design decisions, limitations, and next steps.
