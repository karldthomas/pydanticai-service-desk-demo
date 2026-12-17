# Implementation plan: AWS-native agentic IT service desk

## Goal

Implement the service desk described in `aws_agentic_service_desk_detailed_tutorial.md` as a deployable AWS application using Python, Pydantic AI, FastAPI, SQLModel, Aurora PostgreSQL, and Amazon Bedrock AgentCore. Run integration and live-agent checks in AWS-hosted jobs; do not require a local database or local application server.

## Newly requested work (2026-12-16)

Extend the current deployed demo with a tutorial-style README, an implementation-light case study, a broader synthetic knowledge corpus, actual semantic vector retrieval backed by Amazon S3 Vectors, a repeatable vector-store seeding command in the repository's scripts area, Aurora Data API access, and Git metadata. Keep the existing modular SAM stack model and SAM-only stack-write path.

### Ordered work plan

1. [x] Record this work and its dependencies in the plan before implementation.
2. [x] Apply the `readme-writing` skill and rewrite the root README as a tutorial grounded in current application and deployment workflows.
3. [x] Rewrite the detailed tutorial markdown as an implementation-light case study, retaining the problem, architecture, design choices, limitations, and verified deployment context.
4. [x] Add 17 synthetic knowledge articles across network, access, hardware, software, and security scenarios; make relational article seeding repeatable and idempotent.
5. [x] Add the modular `s3-vectors` SAM stack with a retained vector bucket and 1024-dimensional cosine index; AWS CloudFormation documents both resource types and they validate in the local SAM CLI.
6. [x] Implement Bedrock Titan Text Embeddings V2 query embeddings, S3 Vectors nearest-neighbor retrieval, and Aurora article hydration. Retain broader lexical search as a development fallback when vector configuration is absent.
7. [x] Add `scripts/seed_vector_store.py`, using the shared synthetic corpus and idempotent vector upserts; run it in a dedicated post-runtime Fargate task after relational seeding.
8. [x] Enable Aurora Data API via `EnableHttpEndpoint`, expose the cluster ARN, grant the AWS-hosted integration role scoped `rds-data:ExecuteStatement`, and add a SQL connectivity assertion to the integration smoke task.
9. [x] Initialize Git metadata without staging or committing files. `.gitignore` excludes deployment context, local environment, caches, dependencies, SAM builds, and static build output; the inspected untracked set contains repository source/docs and no ignored credentials or generated environments.
10. [x] Run validation gates and deploy the modular SAM changes. The AWS-hosted smoke invocation verified Data API SQL and returned semantically retrieved articles; production web assets were rebuilt and published.

### Architecture decisions to validate before implementation

- S3 Vectors is the vector storage/search service; use an AWS-supported vector bucket/index and cosine-distance configuration, with Amazon Titan Text Embeddings V2 (`amazon.titan-embed-text-v2:0`) at 1024 dimensions.
- Article bodies remain authoritative in Aurora; vector metadata stores only stable article identifiers and retrieval metadata. Hydrate final results from Aurora so edits do not require embedding payloads to contain full article text.
- A dedicated SAM stack owns vector infrastructure. Runtime and seed-script permissions use least privilege for index query/upsert and Bedrock embedding invocation.
- Aurora Data API is enabled for administrative/demo operations and integration verification. Keep FastAPI's current VPC SQLModel path.
- Git initialization creates repository metadata only; no initial commit is implied by the request.

Use **AWS SAM CLI as the only stack deployment path**. The tutorial mentions AWS CDK; this plan replaces that IaC/deployment direction with SAM templates and the repo-local deployment workflow defined by the `aws-sam-deployment` skill. Infrastructure-only templates may use native CloudFormation resources, but every stack must still be built and deployed with `sam build` and `sam deploy`. Add the SAM transform only for SAM resource types. Do not use CDK or direct CloudFormation write commands.

## Execution status

Deployment target: configured AWS account and profile, region `us-east-1`, environment `dev`.

- [x] Scaffold application contracts, SQLModel tables, repositories, Pydantic AI tools, FastAPI invocation routes, and locked dependencies.
- [x] Add SAM-only stack templates for VPC networking, Aurora PostgreSQL, ECR, and AgentCore Runtime, plus ECS migration and integration tasks.
- [x] Complete manifest-driven SAM orchestrator, immutable image publishing, database migration/seed task, parameter validation, and local tests.
- [x] Add actor-scoped AgentCore Memory, redacted conversational persistence, and an IAM-authorized Gateway with a synthetic VPN status Lambda target.
- [x] Add expiring, reviewer-gated, one-time approval persistence for synthetic protected actions.
- [x] Deploy the initial core SAM-managed stacks and pass AWS-hosted migration, seed, and invocation smoke tasks.
- [x] Draft a v0 UI prompt with mocked sign-in and a clear Cognito/backend integration boundary.
- [x] Add a modular SAM API stack with an admin-provisioned Cognito user pool, API Gateway Cognito authorizer, and Mangum-based FastAPI Lambda bridge to AgentCore.
- [x] Bind API caller ownership to the immutable `custom:employee_id` Cognito claim; add employee-scoped ticket reads and summary endpoints backed by Aurora.
- [x] Connect the web sign-in/session and authenticated API client to Cognito; connect Ask IT, ticket reads/summary, explicit ticket confirmation/dismissal, knowledge search/details, VPN status, settings, and conversation history to protected API routes.
- [x] Validate SAM templates/builds, pass the existing Python suite, pass the web production build and TypeScript check, apply the ticket timestamp migration, and pass the AWS-hosted AgentCore smoke task.
- [x] Deploy the Cognito/API stack with SAM; verify unauthenticated ticket requests return 401 and API Gateway CORS preflight succeeds.
- [x] Write deployed Cognito/API outputs to the ignored local web environment config and confirm web production build and TypeScript check.
- [x] Deploy API/runtime updates and apply migration `0005_web_api_data`; migration and AgentCore smoke hooks passed.
- [x] Verify unauthenticated API calls return 401 and CORS preflight succeeds after update.
- [x] Provision an administrator-created Cognito account with an immutable employee claim and permanent password; link it to its own Aurora employee row.
- [x] Resolve the API CORS origin from the CloudFront stack output, add CORS middleware to FastAPI, and configure CORS headers on API Gateway authorization responses.
- [x] Sign in as the provisioned Cognito user and verify authenticated `GET /conversations` returns 200 and an authenticated `POST /invocations` validation response includes the expected CORS origin.
- [x] Hide the ticket-creation tool until explicit confirmation, keeping unconfirmed support requests from failing or creating tickets.
- [x] Enforce ticket confirmation server-side: reject authorization flags on ordinary invocations and allow the ticket tool only through the authenticated confirmation route when a pending offer is stored for that employee's conversation.
- [x] Deploy the guarded AgentCore runtime; migration and AWS-hosted smoke tasks passed.
- [x] Retry the saved assistant request through the authenticated API; it returned 200 with no ticket created.
- [x] Deploy static frontend hosting with private S3 + CloudFront/OAC and publish the production web export.
- [x] Capture structured tool calls and compact returned-data summaries in assistant responses; render them in a collapsed activity panel in Ask IT.
- [x] Deploy tool-trace changes to the AgentCore runtime and API Lambda, pass AWS-hosted migration/integration hooks, rebuild and publish the web app, and verify the live `/ask/` route returns HTTP 200.

Nine modular SAM-managed stacks are deployed in the development account in `us-east-1`: foundation, database, memory, gateway, agent-artifact, s3-vectors, agent-runtime, api, and web-hosting-site. Migration `0005_web_api_data`, runtime/API redeployment, and AWS-hosted migration/AgentCore smoke hooks passed. Unauthenticated API calls return 401; API preflight returns 200. The API CORS origin is hydrated from the CloudFront stack output. Authenticated conversation-history and assistant requests return 200 with the expected CORS origin. An assistant request with ticket creation unauthorized returned a support response without creating a ticket after the runtime was updated to hide that tool until confirmation. The production web app is at `https://d3c6fnx70gzs3i.cloudfront.net`; its homepage and `/tickets/` return 200. Cognito permits administrator-created users only and has no self-registration or self-service recovery. The first hosting attempt failed before resource creation due to a missing CloudFront cache forwarding setting; its empty `service-desk-dev-web-hosting` stack is in `ROLLBACK_COMPLETE`, and the deployed stack is `service-desk-dev-web-hosting-site`. Ongoing costs include NAT Gateway, Aurora, Lambda/ECR, CloudFront/S3, AgentCore Memory/Gateway/Runtime, S3 Vectors, and model inference.

The initial stack design creates a two-AZ VPC, one NAT gateway, private Aurora Serverless v2 PostgreSQL, an immutable content-hash ECR tag for the training runtime, and an AgentCore VPC runtime. The NAT gateway and database incur ongoing AWS charges. Database resources use snapshot retention on stack deletion. The runtime image hook builds on the local Docker daemon and pushes to the ECR repository; migration, seeding, and an invocation smoke task run as Fargate inside the VPC after runtime stack deployment.

The Ask IT assistant response includes an optional `tool_activity` trace. It records tool names, user-facing labels, tool inputs, and compact outputs (for example, article titles/count rather than full article records). The web UI renders this in a collapsed “Tool calls and returned data” panel. This is an auditable tool trace and does not expose private model chain-of-thought.

On 2026-12-16, the trace UI and runtime changes were deployed using SAM to the configured AWS account and profile in `us-east-1`. AgentCore runtime and API stacks reached `UPDATE_COMPLETE`; both migration and integration smoke tasks exited successfully. The web export was republished to CloudFront and `/ask/` returned HTTP 200. CloudFront invalidation `I1YCQJ7X0CFOQ9N0OHV8RBJSYB` was still `InProgress` at final verification.

On 2026-12-16, the S3 Vectors stack and Aurora Data API changes were deployed using SAM to the configured account and profile. The vector index is `support-articles`; the AWS-hosted seed task upserted all 17 synthetic articles. Integration task `95a167e0e98846659b9714ba84b966ba` passed: Data API SQL connectivity succeeded, the AgentCore VPN 809 request used `search_knowledge` and returned five semantically ranked articles, and the ticket count remained unchanged. RDS confirmed `HttpEndpointEnabled=True`. The web app was rebuilt and published; the live `/ask/` route returned HTTP 200. CloudFront invalidation `I9F35HUG6TRA4EPNYDO4NB9YFG` was `InProgress` at final verification. A first failed vector-stack attempt left an empty retained bucket that is unused by the deployed stack.

## Guiding constraints

- Keep stacks independently deployable and connect them with ordinary outputs resolved through local deployment context. Avoid nested stacks and exports/imports unless a concrete AWS resource requirement makes them necessary.
- Use stable stack IDs and stack names, explicit dependencies, deterministic ordering, and targeted recovery support.
- Use SAM's `--resolve-s3` or one configured artifact bucket consistently. Document the choice and support it for full and targeted deployment.
- Keep infrastructure deployment separate from database migrations, fixture loading, and live model evaluation. Lifecycle hooks must be allow-listed, explicit in the manifest, and safe to retry.
- AWS deployment for this project is explicitly authorized in this session; run validation and build gates before each rollout.
- Treat tutorial code as illustrative. Verify package APIs and AWS resource properties against locked dependencies and selected-region support during implementation.

## Planned repository layout

```text
app/
  main.py
  agents/
    support_agent.py
    dependencies.py
    tools.py
  models.py
  schemas.py
  repositories.py
  db.py
  integrations/
    memory.py
    gateway.py
  vector_search.py
  data/
    knowledge_articles.json
infrastructure/
  manifest.yaml
  stacks/
    foundation.yaml + foundation.json
    database.yaml + database.json
    s3-vectors.yaml + s3-vectors.json
    agent-runtime.yaml + agent-runtime.json
    memory.yaml + memory.json
    gateway.yaml + gateway.json
    api.yaml + api.json           # Cognito/API bridge
    web-hosting.yaml + web-hosting.json
cloudformation/
  manifest.py
  deploy.py
  sam_deploy.py
  orchestrate.py
  validate.py
  scripts/
    replace_environment_vars.py
    validate_stack_contract.py
    config_to_parameters.py
  handlers.py                  # explicit lifecycle handler allow-list
  tests/
  deploy-all.sh
  requirements.txt
  cloudformation/requirements.txt
migrations/
scripts/
  seed_vector_store.py
tests/
Dockerfile
pyproject.toml
uv.lock
```

Adjust stack and module boundaries to verified AgentCore resource support and the final application shape. Do not create placeholder stacks that have no owned resources.

## Deployment workflow (SAM skill)

1. Add a versioned YAML manifest with stable stack IDs, relative template paths, derived matching configuration paths, and explicit `depends_on` edges. Proposed initial order:
   - `foundation`: shared VPC/subnet/security-group and required endpoint or egress resources, if not already supplied by the account.
   - `database`: Aurora Serverless v2 PostgreSQL, subnet/security groups, Secrets Manager secret, and outputs needed by runtime.
   - `agentcore-runtime`: runtime execution role, container/runtime resources, and runtime configuration; depends on `foundation` and `database` where networking and DB values are required.
   - Add `agentcore-memory`, `gateway`, `api`, and `web-hosting-site` as independent stacks with verified resource definitions and explicit dependencies.
2. Implement repo-local deployment modules following the skill: manifest validation, plan/context resolution, the sole SAM build/deploy adapter, orchestration, and infrastructure contract validation. Resolve parameters in this order: explicit overrides, deployment context/predecessor outputs, environment, then declared defaults. Fail real deployments on unresolved values.
3. Validate manifest IDs, paths, matching configuration files, parameter contracts, dependency references and cycles, lifecycle boundaries, and handler allow-list before AWS calls. Use stable topological order, preserving manifest order for ties.
4. `deploy-all.sh` is a thin, portable Python entry point; it does not duplicate stack order. For each selected stack, hydrate transitive predecessor outputs from CloudFormation for targeted/recovery deployments; resolve parameters with override, context, environment, then declared-default precedence; run `sam build`; verify its built template; run `sam deploy`; then read stack outputs and atomically save them to the environment-scoped retry context. `--stack X` deploys only X after predecessor hydration; `--from X` deploys X and every graph descendant in canonical order.
5. Keep `sam_deploy.py` as the only stack-write adapter. Never invoke `aws cloudformation deploy`, `create-stack`, or `update-stack`. Native-only templates still use SAM CLI.
6. Configure container build and packaging deliberately. Keep the runtime image reproducible, pin the Python runtime, use the repository's committed dependency lockfile and package manager, and include the RDS CA bundle. These are repository choices; the SAM skill requires the repo-local deployment modules and SAM-only stack writes (`sam build` then `sam deploy`), but does not prescribe a Python package manager. Ensure SAM packaging includes only the intended handler, application packages, assets, and dependency files.
7. Add operator documentation covering prerequisites, profiles/regions, artifact mode, build/deploy commands, plan/validation commands, targeted retry, context recovery, outputs, teardown/data-retention considerations, and the fact that deployment itself is not performed by validation.

The checked-in implementation uses `infrastructure/stacks/<id>.yaml` with its matching `infrastructure/stacks/<id>.json`. `deploy-all.sh` invokes `python3 -m cloudformation.orchestrate` (or `DEPLOY_PYTHON`), with its local dependencies declared in `requirements.txt` and `cloudformation/requirements.txt`; `uv` is not required by the SAM deployment entry point. `--from` computes downstream stacks from the dependency graph instead of taking a manifest suffix. Lifecycle handlers run only at valid selected boundaries, and all stack writes remain in `sam_deploy.py`.

## Deployment pattern alignment (2026-12-16)

- [x] Move each stack's JSON configuration next to its YAML template and derive the configuration path from the template path.
- [x] Replace the `uv run` shell wrapper with a thin `deploy-all.sh` that selects `DEPLOY_PYTHON` or `python3` and delegates all ordering to the Python orchestrator.
- [x] Extend manifest validation with stable dependency sorting, stack selection (`--stack` and descendant-based `--from`), lifecycle handler allow-list validation, and before/after boundary validation.
- [x] Hydrate transitive predecessor outputs for targeted deploys; resolve overrides, context, environment, and declared defaults in precedence order; persist environment-scoped context atomically.
- [x] Keep `sam_deploy.py` as the sole stack-write adapter. It builds the selected stack, verifies the generated template, deploys with the manifest's single artifact mode, and reads outputs afterward.
- [x] Add standard `requirements.txt` files for the local orchestrator and application test environment; SAM deployment no longer depends on `uv`.
- [x] Add regression tests for stack selection, hook readiness, output hydration, config resolution, context persistence, and SAM subprocess ordering.
- [x] Validate the plan path, run the SAM-only checker, validate all nine templates, and build all nine templates. The API image build uses a temporary Docker home to avoid the host desktop credential helper.
- [x] Bundle the proven `agent-harness-demo` deployment scripts into the SAM skill assets, document their reuse/adaptation boundary, and pass the skill validator.

On 2026-12-17, the updated entry point was exercised against the configured AWS account and profile in `us-east-1`. The full run passed tests, SAM validation, identity verification, and all post-runtime tasks; existing stacks reported no resource changes. Its API image upload first failed because SAM consulted the host Docker credential helper. Docker execution now uses an isolated temporary home that retains the selected AWS profile through a link to `~/.aws`. A targeted `--stack api` retry then completed successfully: SAM built and pushed the API image, the stack reported no resource changes, API migration and smoke hooks passed, the web app was rebuilt/published, and CloudFront invalidation `I7NYMEQC7FTKIJDOD3AI5IQ28I` completed. No CloudFormation resource templates changed in this refactor.

## Standard deployment scripts adoption (2026-12-17)

- [x] Replace the repo-local deployment orchestrator modules with the standard SAM skill reference scripts and keep `deploy-all.sh` as a thin module entry point.
- [x] Connect the standard lifecycle runner to this repository's runtime image, migration, vector seed, integration smoke, and web publish hooks.
- [x] Preserve the existing `web-hosting-site` CloudFormation stack identity while pointing it at `web-hosting.yaml`; standard validation now follows manifest template paths and accepts inline CloudFormation parameter/output declarations.
- [x] Add named AWS profile and expected-account checks, SAM `--resolve-image-repos` handling for the API image, clean selected-profile credentials in SAM subprocesses, and manifest-driven `--resolve-s3` behavior.
- [x] Confirm repository tests (12 passed), all nine stack contracts, and the targeted `api` deploy through `deploy-all.sh` using the configured AWS profile in `us-east-1`. SAM reported no API stack changes; migration and API smoke hooks passed; web publishing completed and created CloudFront invalidation `I4PE0AK4JJZXI7OFR96ZX4JUXX` (InProgress at completion).
- [x] CloudFront invalidation `I4PE0AK4JJZXI7OFR96ZX4JUXX` completed; the published `/ask/` route returned HTTP 200.
- [x] Make `./deploy-all.sh` the documented full-deployment command; it uses `python3` by default, supports an optional `DEPLOY_PYTHON` override, and defaults to `us-east-1`, with AWS credentials and account verification supplied through the environment.

## Bedrock Prompt Management and read-only prompt settings (2026-12-17)

- [x] Move the PydanticAI support instructions into a modular `support-prompt` SAM/CloudFormation stack backed by `AWS::Bedrock::Prompt`.
- [x] Pass the stable prompt ARN to AgentCore Runtime and the API Lambda. Fetch its deployed draft through `GetPrompt` so changing the CloudFormation prompt template and deploying that stack updates the prompt without rebuilding or redeploying application code.
- [x] Register the retrieved prompt text as dynamic PydanticAI instructions. Keep the foundation model invocation and per-request PydanticAI tool configuration in the existing agent path so ticket creation can remain confirmation-gated.
- [x] Add Cognito-protected `GET /settings/prompt`, return the active prompt text and prompt version metadata, and add a read-only prompt panel to Settings. Do not add a prompt write route or editor.
- [x] Grant only `bedrock:GetPrompt` to the API Lambda and runtime roles for the prompt resource; keep prompt mutation permissions in the deployment role.
- [x] Static validation: Python compilation, `git diff --check`, and all ten independent CloudFormation stack contracts passed.
- [x] Deploy every manifest stack and lifecycle action with `./deploy-all.sh` in `us-east-1`; the Bedrock prompt, AgentCore runtime, authenticated API, and web app are deployed. The deployment skipped repository tests, contract validation, and post-deploy integration smoke steps; vector seeding, database migrations, and web publishing ran.
- [x] Fix the SAM adapter to omit `--parameter-overrides` for stacks with no parameters, and add `--skip-integration-smoke` so deployments can omit those checks when requested by the operator.
- [x] Investigate the post-deployment runtime error from AgentCore logs: PydanticAI reached its configured 10-request limit. Clarify prompt tool-use and response guidance, deploy the revised Bedrock prompt draft, and confirm the updated draft is present. End-to-end verification remains pending.

## Implementation milestones

### 0. Repository and contract foundation

- Initialize the Python project, lock dependencies, and establish the application package layout.
- Define request/response schemas and domain contracts for employees, tickets, knowledge articles, and (later) approvals.
- Decide supported AWS region/account assumptions, model ID configuration, database sizing, artifact mode, and environment naming.
- Record unresolved service/resource support questions before authoring the corresponding templates.

**Exit criteria:** reproducible dependency installation; schema contracts agreed; deployment manifest and configuration conventions documented.

### 1. SAM deployment foundation and Aurora

- Implement and validate the manifest-driven deployment modules and initial `foundation`/`database` stacks.
- Provision private database networking, Aurora Serverless v2 PostgreSQL, least-privilege security groups, Secrets Manager, and outputs consumed by later stacks.
- Add Alembic migrations for employee, ticket, knowledge article, and uniqueness/idempotency constraints. Do not create schemas during service startup.
- Add an AWS-hosted migration/seed job with VPC access and synthetic records; keep it as an explicit, retry-safe lifecycle action after the database stack.

**Exit criteria:** plan and contract validation pass; SAM build succeeds for templates; AWS-hosted job applies migrations and verifies CRUD, foreign keys, and duplicate request behavior in an isolated environment.

### 2. Agent core and database-backed tools

- Implement Pydantic models, SQLModel tables, repositories, session management, and typed Pydantic AI dependencies.
- Implement knowledge search, employee-scoped open-ticket lookup, and idempotent ticket creation. Enforce authorization and policy in services and repositories, not prompts alone.
- Add Bedrock model configuration, bounded agent usage, structured `SupportResponse`, and explicit handling for unconfirmed writes and database failures.
- Use isolated sessions per tool call; do not hold transactions open during model inference.

**Exit criteria:** AWS-hosted deterministic contract and integration checks prove schema validity, employee isolation, unique request behavior, tool selection, no fabricated ticket receipts, and bounded execution.

### 3. AgentCore Runtime invocation

- Package the FastAPI `/ping` and `/invocations` contract in a locked, reproducible container and deploy the runtime through SAM-managed infrastructure.
- Configure execution role permissions, environment, network access, database secret access, and supported observability integration with least privilege.
- Keep direct SDK invocation as the initial caller path. Restrict sandbox invocation to a trusted role; production identity must come from authenticated context, never a client-supplied employee ID.
- Add an AWS-hosted invocation client and smoke checks.

**Exit criteria:** runtime health and invocation work from AWS; invalid requests fail validation; database errors do not produce false success; logs omit credentials and unrestricted sensitive payloads.

### 4. Reliability, security, and observability baseline

- Add correlation IDs, sanitized error mapping, connection lifecycle/pool controls, alarms, and structured traces/metrics for runtime, tools, database pressure, latency, errors, and model usage.
- Verify database TLS using the packaged RDS CA bundle. Document and test secret rotation behavior before production.
- Add CodeBuild jobs for locked dependency install, unit/contract tests, migration-backed integration tests, and separately controlled live Bedrock evaluations.
- Evaluate VPN outage, duplicate request, security incident, prompt injection in retrieved content, approval denial, and database outage cases.

**Exit criteria:** AWS-hosted test reports and traces are available; security and evaluation acceptance criteria are met in an isolated environment.

### 5. Optional capabilities, added incrementally

- **Memory:** add actor-scoped conversation ownership, redacted persistence, pagination/order handling, retention/deletion behavior, and tests against cross-actor access.
- **Gateway/MCP:** add a narrow remote VPN status tool with least-privilege invocation and verified auth transport; test healthy/degraded, timeout, and authorization failure.
- **Human approval:** persist reviewer, actor, tool call, arguments, expiry, decision, and one-time consumption transactionally; demonstrate pending, denial, expiry, and replay rejection using synthetic actions only.
- **Specialist delegation:** add only if evaluation shows measurable benefit; restrict specialist tools and enforce shared usage limits.
- **Application API:** Cognito protects employee-scoped ticket reads and summaries, explicit confirmed ticket creation, ticket-offer dismissal, assistant invocation/history, knowledge articles, VPN status, and notification preferences. Preferences persist, but notification delivery is not configured. Reviewer decisions remain separate and are not exposed to ordinary employees.
- **Frontend hosting:** the independent SAM stack for private S3 + CloudFront/OAC is deployed. Its allow-listed post-stack hook builds and publishes the static Next.js export using API/Cognito stack outputs. The public URL is `https://d3c6fnx70gzs3i.cloudfront.net`; no custom domain is configured.

Each capability gets its own manifest stack/configuration only when independently owned infrastructure is needed. Keep deployment dependencies explicit and avoid turning optional features into prerequisites for the core ticket workflow.

### 6. Capstone and operational readiness

- Demonstrate VPN error 809: inspect existing incidents, search knowledge, retrieve synthetic service status, calculate SLA, and create no more than one authorized ticket.
- Demonstrate a follow-up with preserved authorized context, then a second employee's suspected credential compromise with mandatory escalation and simulated approval.
- Correlate runtime/tool traces with Aurora records and AWS-hosted test output.
- Document costs/quotas, rollback and recovery, backup/retention, teardown order, and retained-data protections before any production rollout.

**Exit criteria:** capstone evidence is repeatable from AWS-hosted clients; runbooks cover deploy, targeted recovery, migrations, observability, and retained data.

## Security and correctness requirements

- Derive caller identity from trusted authentication and authorization context. Never trust request headers or body fields as proof of identity.
- Enforce employee ownership in every repository/service operation; fail closed when identity or approval state is missing.
- Keep model credentials and database credentials out of source, logs, prompts, and deployment context. Grant runtime access through IAM and Secrets Manager.
- Treat model outputs, knowledge articles, and remote MCP responses as untrusted data. Validate all structured output and independently confirm tool results before reporting actions.
- Enforce escalation, approval, idempotency, usage limits, and allowed tool actions in application code and database constraints.
- Use synthetic fixtures for training and simulated protected actions; do not connect exercises to real account disabling or other destructive enterprise actions.

## Verification gates

For implementation changes, follow the SAM skill gates:

1. Run repository tests and infrastructure contract/manifest validation.
2. Run the SAM-only static checker from the skill against the repository.
3. Run non-mutating `sam build` checks for each manifest template when SAM CLI is available.
4. Run AWS-hosted database/runtime/evaluation checks in an isolated environment when that milestone is implemented.
5. SAM deployment is authorized for this project by the user's explicit request; execute the rollout after the preceding gates pass.

## Decisions and remaining production prerequisite

- Use the configured AWS account and credentials, region `us-east-1`, and environment `dev`.
- The project owns its VPC foundation; artifacts use SAM `--resolve-s3`; the runtime defaults to account-enabled Amazon Nova 2 Lite.
- Aurora uses Serverless v2 at 0.5–2 ACU and retains a final snapshot on deletion. NAT, database, AgentCore resources, and inference incur ongoing charges.
- Cognito is the selected identity provider. User provisioning and the employee-ID claim are administrator-managed; reviewer authorization and reviewer decision APIs still need separate role/scopes before approval workflows can be exposed.
- A Cognito user is provisioned with a permanent password and linked to its own employee record; credentials are not stored in repository files. Knowledge and VPN data are synthetic training data; notification preferences save to Aurora but do not trigger delivery.
- The selected SAM/CloudFormation AgentCore Memory, Gateway, and Runtime resource types are deployed successfully in the chosen region.
