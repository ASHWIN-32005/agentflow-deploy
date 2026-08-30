# Agentic AI Automation Platform (Agentflow_AI) — Specification

Source: "Build Your Own AI Platform" guide doc. This file is the single source
of truth for the build, per Spec Driven Development (SDD): specification
first, code second.

## Project Overview

Build a full-stack AI Operations Automation Platform called **Agentic AI
Automation Platform (Agentflow_AI)** that lets operators describe an
automation in natural language and turn it into an executable visual
workflow. The platform must generate workflow graphs from prompts, render
those graphs on a drag-and-drop canvas, execute them through a chain of
cooperating AI agents, integrate with real third-party tools (Gmail, Slack,
Discord, Google Sheets) over OAuth, queue and retry background jobs, stream
live execution events to the browser, and persist a full timeline of every
step for auditing.

## Tech Stack

- **Frontend:** Next.js (Pages Router), React 19, Tailwind CSS, Zustand,
  Axios, React Flow (`@xyflow/react`), Socket.IO client, lucide-react icons.
- **Backend:** Node.js, Express, MongoDB, Mongoose, JSON Web Tokens, BullMQ
  on Redis (via ioredis), Socket.IO, helmet, morgan, compression,
  express-validator, bcryptjs.
- **AI Integration:** OpenRouter API and Google Generative AI SDK, with
  LangChain / LangGraph available for agentic orchestration.
- **Integrations:** OAuth and bot integrations covering Gmail, Slack,
  Discord, and Google Sheets. Sensitive credentials are encrypted at rest
  with an application-level key.

## Authentication

Registration, login, JWT-based session handling, protected routes, an
`/auth/me` profile endpoint, role separation between `admin` and `operator`,
password hashing with bcrypt at cost factor 12, and persistent login state
on the client through Zustand.

## Workflow Management

Users must be able to create workflows manually, generate workflows from a
natural-language prompt, list and search their workflows, open any workflow
on a React Flow canvas, drag nodes from a palette, configure each node
through a side panel, save, duplicate, version, and delete workflows, and
trigger executions on demand. Every workflow stores its nodes, edges,
trigger configuration, tags, and version number.

## Agentic Orchestration

For agentic execution, the backend must run each workflow through a fixed
chain of agents:

1. **Planner Agent:** Decides node ordering and emits a confidence score.
2. **Execution Agent:** Runs each node against the correct integration or AI
   provider.
3. **Validation Agent:** Verifies required output fields.
4. **Recovery Agent:** Classifies failures (`MISSING_FIELDS`,
   `API_FAILURE`, `AUTH_EXPIRED`, `RATE_LIMIT`, `TRANSIENT`) and decides
   between `retry_with_backoff` and `escalate`.
5. **Monitoring Agent:** Emits timeline events.

LangGraph must be importable as the orchestration substrate, and the
orchestrator must report `langGraph: 'available' | 'not-installed'` with
each run.

## Third-Party Integrations

Gmail (send/read mail), Slack (post messages/subscribe to events), Discord
(post bot messages), Google Sheets (append rows/read ranges). Each provider
supports an OAuth start endpoint, an OAuth callback endpoint, and a
connected/disconnected status. Access and refresh tokens are encrypted at
rest using `CREDENTIAL_ENCRYPTION_KEY`. Connection state is visible from the
integrations page; a missing/expired credential surfaces as
`INTEGRATION_NOT_CONNECTED` or `AUTH_EXPIRED` in the execution timeline
rather than a silent failure.

## Execution Engine

Every run persists as an `Execution` document with status one of `PENDING`,
`RUNNING`, `COMPLETED`, `FAILED`, `RETRYING`, `PAUSED`, `CANCELLED`; records
the workflow snapshot at runtime; captures input, output, error, duration,
retry count; and writes one `ExecutionLog` row per agent event. Users can
pause, resume, cancel a running execution. BullMQ on Redis handles
background scheduling/retry backoff, with an in-memory fallback when Redis
is not configured.

## AI Workflow Generation

On prompt submission the system returns a complete workflow with named
nodes, positions, edges, per-node configuration. Prefers OpenRouter when
`OPENROUTER_API_KEY` is set, falls back to Google Gemini when
`GEMINI_API_KEY` is set, and falls back to a deterministic rule-based
builder when neither is available. The deterministic builder still produces
a runnable graph for common prompts (send email, invoice routing,
Slack/Discord notification, sheet append).

## Real-Time Layer

Socket.IO broadcasts agent events (planner, execution, validation,
recovery, monitoring) for each execution to subscribed clients; the client
renders those as a live timeline. Notifications generated during execution
(success, failure, escalation) persist and appear in a notifications
drawer.

## Frontend Pages (Next.js Pages Router)

- `/` — Landing page, redirects authenticated users to dashboard.
- `/login`, `/register` — auth forms.
- `/dashboard` — MetricGrid, recent executions, AI activity feed.
- `/workflows/builder` — PromptInputPanel, GraphPreviewPanel,
  WorkflowCanvas, WorkflowToolbar.
- `/workflows/[id]` — full editor: palette, canvas, config panel, execution
  controls/logs.
- `/executions` — list with status badges, filters, pagination, live
  updates.
- `/integrations` — Gmail/Slack/Discord/Sheets status + OAuth connect.
- `/settings` — profile, role, key health checks, theme.

## Backend Architecture

- **Routes** → validation (express-validator) + middleware composition.
- **Controllers** → request parsing/response shaping only.
- **Services** → business logic (workflow CRUD, execution lifecycle, token
  encryption, retry classification, notifications, AI generation, log
  aggregation).
- **Agents layer** → planner, execution, validation, recovery, monitoring,
  orchestrator.
- **Integrations layer** → wraps 3rd-party SDKs behind `baseIntegration.js`.
- **Queues layer** → wraps BullMQ/Redis.
- **Config layer** → env vars, Mongo connection (in-memory fallback),
  Socket.IO setup.

## Database Collections

- **Users** — name, email, password (`select:false`), role
  (`admin`/`operator`), lastLogin.
- **Workflows** — name, description, owner, status
  (`draft|active|paused|archived`), triggerConfig, nodes, edges, version,
  tags.
- **Executions** — workflowId, workflow snapshot, status, currentNode,
  startTime, endTime, duration, inputs, outputs, error, retryCount.
- **ExecutionLogs** — executionId, workflowId, nodeId, agent
  (`planner|execution|validation|recovery|monitoring`), level
  (`info|warning|error|success`), message, metadata.
- **Integrations** — owner, provider
  (`gmail|slack|google-sheets|discord|openrouter|gemini`), isConnected,
  scopes, encrypted tokens, expiresAt.
- **Notifications** — owner, workflowId, executionId, type, title, message,
  isRead.
- **AgentMemory** — workflowId, executionId, agentId, key, value,
  confidenceScore.

## API Endpoints

**Health & Auth**
- `GET /api/health`
- `POST /api/auth/register`
- `POST /api/auth/login`
- `GET /api/auth/me`

**Workflows**
- `GET /api/workflows/dashboard`
- `GET /api/workflows`
- `POST /api/workflows`
- `POST /api/workflows/generate`
- `GET /api/workflows/:id`
- `PUT /api/workflows/:id`
- `POST /api/workflows/:id/duplicate`
- `POST /api/workflows/:id/execute`
- `DELETE /api/workflows/:id`

**Executions**
- `GET /api/executions`
- `GET /api/executions/:id`
- `GET /api/executions/:id/timeline`
- `POST /api/executions/:id/pause`
- `POST /api/executions/:id/resume`
- `POST /api/executions/:id/cancel`

**Integrations & Notifications**
- `GET /api/integrations`
- `GET /api/integrations/status`
- `GET /api/integrations/oauth/:provider/start`
- `GET /api/integrations/oauth/:provider/callback`
- `GET /api/integrations/oauth/error`
- `POST /api/integrations`
- `GET /api/notifications`

## Folder Structure

```
client/
  src/
    components/{AppShell,MetricGrid,NodePalette,NodeConfigPanel,WorkflowCanvas,ProtectedRoute}/
    pages/{_app.js,index.js,login.js,register.js,dashboard.js,integrations.js,settings.js,executions/{index.js,[id].js},workflows/{index.js,builder.js,[id].js}}
    store/{authStore.js,workflowStore.js}
    services/{api.js,socket.js}

server/
  src/
    config/{env.js,db.js,socket.js}
    routes/{authRoutes.js,workflowRoutes.js,executionRoutes.js,integrationRoutes.js,notificationRoutes.js}
    controllers/{authController.js,workflowController.js,executionController.js,integrationController.js}
    services/{authService.js,workflowService.js,executionService.js,aiService.js,integrationService.js}
    agents/{orchestrator.js,plannerAgent.js,executionAgent.js,validationAgent.js,recoveryAgent.js,monitoringAgent.js}
    integrations/{baseIntegration.js,gmailIntegration.js,slackIntegration.js,discordIntegration.js,googleSheetsIntegration.js}
    models/{User.js,Workflow.js,Execution.js,ExecutionLog.js,Integration.js,Notification.js}
    queues/executionQueue.js
```

## Development Phases

1. Project setup (Next.js, Express, MongoDB w/ in-memory fallback, JWT auth,
   Zustand auth store, AppShell layout).
2. Workflow CRUD, canvas integration with React Flow, node palette,
   configuration panel, metadata persistence.
3. AI prompt-to-workflow generation (OpenRouter primary, Gemini fallback,
   deterministic rule engine fallback).
4. Multi-agent orchestration engine (planner, executor, validator, recovery,
   monitoring) and execution control lifecycle (pause, resume, cancel).
5. Third-party OAuth integrations (Gmail, Slack, Discord, Google Sheets)
   with credential encryption.
6. BullMQ background queues, Socket.IO real-time event streaming, live
   execution timeline updates, notification drawer.

## UI/UX Requirements

Clean operator-console aesthetic with Tailwind, fully responsive, loading
states/skeletons, React Flow graph with animated edges, drag-from-palette
node creation, right-hand config panel for the selected node, live
execution timeline with color-coded agent badges, notifications drawer in
the AppShell.

## Security Requirements

bcrypt cost 12, JWT sign/verify via `JWT_SECRET`, OAuth tokens encrypted at
rest with `CREDENTIAL_ENCRYPTION_KEY`, helmet security headers, CORS limited
to `CLIENT_URL`, rate-limited auth endpoints (express-rate-limit),
express-validator on every request body, never log decrypted tokens, missing
credentials surface as explicit `INTEGRATION_NOT_CONNECTED` /
`AUTH_EXPIRED` errors rather than generic 500s.

## Final Expected Outcome

An operator describes an automation in plain English, watches it
materialize as a graph on the canvas, saves it, executes it through the
agent chain, sees each agent event stream in real time, recovers/escalates
failures automatically, and receives notifications — all backed by real
OAuth integrations and a full audit trail in MongoDB. Feels like a modern
operations console, close in spirit to n8n/Zapier, with an explicit
agentic execution layer.

## Implementation Rules for the Coding Agent

Build phase by phase. Follow the folder structure strictly. Keep
controllers thin; push logic into services. Keep agents pure (no HTTP
knowledge). Wrap every integration behind the `baseIntegration` interface.
Never call Mongo from a controller. Never call an integration from an agent
without going through the integration service. Treat every secret as
`process.env.*`. Use the in-memory store fallback when Mongo or Redis is
unavailable so local dev still works. Emit a Socket.IO event for every
agent step. Write one `ExecutionLog` per agent event. Report the list of
files created or changed at the end of every phase.
