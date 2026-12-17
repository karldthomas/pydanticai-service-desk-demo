# Case study: an agentic IT service desk on AWS

## Summary

This project explores how an AI assistant can help employees resolve common IT issues while keeping account identity, support records, and consequential actions under application control. An employee describes a problem in an authenticated web app. The assistant can search internal support material, inspect the employee's open tickets, and check a synthetic service-status feed. It explains suggested steps and asks before opening a ticket.

The implementation is a training demo with synthetic records. It is not connected to a real company's identity directory, ticketing platform, or production network services.

## The problem

IT requests often arrive with incomplete details and require repeated handoffs between the employee and support staff. A useful first response should gather relevant context, find existing guidance, check whether a shared service is degraded, and make the next step clear. Automation must also avoid creating duplicate tickets or claiming that it changed an account when it did not.

The demo focuses on that first-line workflow. It includes a broader set of scenarios across VPN and network access, account access, device hardware, collaboration tools, email security, printing, and suspected credential exposure.

## Product experience

Employees sign in through Cognito. Self-registration and password recovery are disabled; administrators provision accounts and associate them with employee records. The Ask IT experience preserves conversations within the application and displays a category, priority, summary, and troubleshooting steps.

When a request needs human follow-up, the interface offers a ticket and waits for employee confirmation. The assistant's collapsed activity panel shows which tools ran, the inputs supplied to them, and concise summaries of their results. This provides a reviewable execution trace without presenting private model chain-of-thought as evidence.

## Architecture

```mermaid
flowchart LR
    E[Employee] -->|Cognito sign-in| W[Static web app]
    W -->|ID token| A[API Gateway]
    A --> L[FastAPI on Lambda]
    L -->|Authorized invocation| R[AgentCore Runtime]
    R --> D[(Aurora PostgreSQL)]
    R --> V[(S3 Vectors semantic index)]
    R --> G[AgentCore Gateway]
    G --> S[Synthetic VPN status]
```

The web client uses API Gateway with a Cognito authorizer. The API derives the employee identity from the authenticated claim and scopes database operations to that employee. Lambda forwards agent requests to the IAM-protected AgentCore Runtime. Pydantic AI coordinates bounded tools, Aurora stores authoritative employee, ticket, article, and conversation records, and S3 Vectors supplies nearest-neighbor article matches. The runtime retrieves matching article contents from Aurora after vector search. AgentCore Gateway supplies a synthetic VPN health signal.

Aurora's Data API is enabled for AWS-authenticated SQL operations and smoke checks. The application uses a private database connection for its normal SQLModel operations. These access paths serve different deployment needs; Data API availability does not by itself replace the application's relational data layer.

The infrastructure remains split into independently deployable SAM stacks for networking, database, agent runtime, memory, gateway, API, vector search, and web hosting. The deployment orchestrator validates dependencies, resolves stack outputs, and sends stack writes through SAM CLI.

## Design choices

### Keep identity outside the prompt

The browser does not select its employee ID. API Gateway validates the ID token, and the API reads the employee identifier from trusted authorizer claims. This keeps authorization decisions in application code rather than relying on the model to follow instructions.

### Keep business records authoritative

Aurora remains the source of truth for employee and ticket records and for complete article text. The vector index stores embeddings and small retrieval labels. Search results are hydrated from Aurora before the agent receives article content.

### Separate retrieval from conversation

S3 Vectors serves semantic similarity search. AgentCore Memory and Aurora conversation records support conversational context. Similarity retrieval finds relevant support documents; it does not establish facts about a particular employee or ticket.

### Require confirmation for writes

The model cannot create a ticket until the employee confirms the ticket offer. The database also enforces one ticket per employee/request identifier, and the API validates returned ticket IDs before displaying them as successful actions.

### Make tool activity inspectable

The agent records tool names, relevant arguments, and compact results. The interface exposes those observations for demonstration and debugging. It does not claim to expose the model's hidden internal deliberation.

## Synthetic knowledge and semantic retrieval

The support corpus spans common employee IT questions, including service outages, endpoint setup, collaboration software, identity, device care, printing, and security reporting. Synthetic articles include troubleshooting steps and escalation guidance so the assistant can retrieve relevant help beyond keyword overlap.

The vector seed utility uses the same article corpus as the relational seed. It generates embeddings with Amazon Titan Text Embeddings V2 and upserts them into an S3 Vectors index. At query time, the runtime embeds the employee's description, asks the index for nearest neighbors, then retrieves full records from Aurora. This arrangement keeps document content authoritative in one place while enabling meaning-based retrieval.

## Deployment and operations

The project uses independent SAM-managed CloudFormation stacks with a manifest describing dependencies and lifecycle hooks. Deployment builds and publishes the AgentCore runtime image, applies database migrations and synthetic fixtures in AWS, seeds the vector index, runs AWS-hosted checks, and publishes the static web app. Outputs pass between stacks through local deployment context.

The deployed training environment uses a private Aurora Serverless v2 database and a NAT Gateway, along with AgentCore, API Gateway, Lambda, Cognito, S3 Vectors, CloudFront, and Bedrock model inference. These services can incur ongoing charges. The database stack retains a final snapshot, so deletion requires deliberate data-retention handling.

The current demo URL is [https://d3c6fnx70gzs3i.cloudfront.net](https://d3c6fnx70gzs3i.cloudfront.net). Deployment targets and workflow commands are documented in the repository README and implementation plan.

## What the demo demonstrates

- Authenticated employee support through a web UI and Cognito-protected API.
- Agent-selected, bounded tools for knowledge retrieval, ticket lookup, and synthetic VPN status.
- Semantic retrieval using Bedrock embeddings and S3 Vectors.
- Employee-scoped relational records and idempotent ticket creation.
- Explicit user confirmation before ticket creation.
- A visible tool execution trace in the conversation UI.
- Modular infrastructure deployment and AWS-hosted verification tasks.

## Limitations and next steps

Knowledge articles and service-health responses are synthetic. The application does not send notification messages, connect to a real enterprise ticket platform, or perform account remediation. Reviewer decision routes are not exposed. The demo does not claim production incident response, security monitoring, or a service-level objective.

Further work should evaluate retrieval quality across a maintained support corpus, add article versioning and freshness controls, monitor model and tool behavior, and integrate real enterprise systems behind narrowly scoped service interfaces. Any protected account change should require an independently authenticated approval workflow and an auditable execution path.

## Repository guide

See [README.md](README.md) for the tutorial path, prerequisites, validation and deployment commands, seed workflows, and troubleshooting. See [implementation_plan.md](implementation_plan.md) for the implementation milestones and deployment record.
