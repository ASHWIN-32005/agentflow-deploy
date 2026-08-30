# Agentflow_AI — Agentic AI Automation Platform

## Problem statement

Operations teams end up gluing tools like Gmail, Slack, Discord, and Google
Sheets together by hand — copy an email, paste it into Slack, update a
sheet, repeat. Agentflow_AI lets an operator describe an automation in plain
English ("when an invoice email arrives, extract the amount and notify
#finance on Slack if it's over $1,000") and turns that into an executable
visual workflow: a graph of trigger/action/AI/logic nodes that runs through
a cooperating chain of AI agents, with every step streamed live and a full
audit trail kept for every run.

## Features

**Core**
- Email/password auth with JWT sessions, bcrypt (cost 12), role separation
  (`admin` / `operator`), persistent client-side session (Zustand).
- Prompt-to-workflow generation: OpenRouter → Gemini → deterministic
  rule-based builder, so it always produces a runnable graph even with no
  API keys configured.
- Drag-and-drop workflow canvas (React Flow) with a node palette, a
  right-hand config panel per node, save/duplicate/delete/version.
- Five-agent execution chain — **Planner** (topological ordering +
  confidence score) → **Execution** (runs the right integration/AI call) →
  **Validation** (checks required output fields) → **Recovery** (classifies
  failures: `MISSING_FIELDS`, `API_FAILURE`, `AUTH_EXPIRED`, `RATE_LIMIT`,
  `INTEGRATION_NOT_CONNECTED`; retries with backoff or escalates) →
  **Monitoring** (writes the `ExecutionLog` timeline + emits the matching
  Socket.IO event).
- Live execution timeline with color-coded agent badges, pause/resume/
  cancel controls that actually interrupt a running (or backing-off) job.
- Real OAuth integrations for Gmail, Slack, Discord (bot token), and Google
  Sheets, wrapped behind a common `baseIntegration` interface. Tokens are
  encrypted at rest (AES-256-GCM) with `CREDENTIAL_ENCRYPTION_KEY`.
- Notifications drawer with a live unread badge, pushed over Socket.IO the
  moment an execution succeeds, fails, or escalates.
- Dashboard with workflow/execution metrics, recent runs, and a
  workflows-by-status breakdown.
- Settings page with profile info and a live system/key health panel (which
  providers are configured — never the secret values themselves) plus a
  light/dark theme toggle.

**Bonus / resilience**
- Every collection (Users, Workflows, Executions, ExecutionLogs,
  Integrations, Notifications, AgentMemory) works against MongoDB **or**
  a zero-dependency in-memory fallback store, chosen automatically at
  runtime — so the whole app runs locally with no database installed.
- BullMQ/Redis background queue for executions, with an in-process fallback
  when `REDIS_URL` isn't set.
- `langGraph: 'available' | 'not-installed'` reported on every execution
  (optionally install `@langchain/langgraph` + `langchain` to flip it on).

## Technology stack

- **Frontend:** Next.js 14 (Pages Router), React 18, Tailwind CSS, Zustand,
  Axios, React Flow (`@xyflow/react`), Socket.IO client, lucide-react.
- **Backend:** Node.js, Express, Mongoose/MongoDB (with in-memory
  fallback), JSON Web Tokens, bcryptjs, BullMQ on Redis (with in-memory
  fallback), Socket.IO, helmet, morgan, compression, express-validator,
  express-rate-limit.
- **AI:** OpenRouter API, Google Generative AI SDK (Gemini), with an
  optional LangGraph orchestration substrate.
- **Integrations:** `googleapis` (Gmail, Google Sheets), Slack Web API,
  Discord REST API.

## Live demo / backend

Deployed on the architecture described below:

- **Live app (Vercel):** https://agentflow-deploy-five.vercel.app
- **Backend API (Render):** https://agentflow-deploy.onrender.com
- **Database:** MongoDB Atlas (free M0 cluster)

Note: the backend is on Render's free tier, so it spins down after
inactivity — the first request after a period of idle time can take
~50 seconds to wake it back up.

## Screenshots

_Add screenshots of the dashboard, workflow builder, canvas editor,
execution timeline, and integrations page here once you've run the app._

## Project structure

```
agentflow_ai/
├── client/     # Next.js frontend (Pages Router)
├── server/     # Express backend (agents, integrations, queues, sockets)
├── spec.md     # The full specification this project was built from
└── README.md
```

See `spec.md` for the complete original specification (tech stack, data
models, API endpoints, folder structure, phases) this build follows.

## Setup instructions

### Prerequisites
- Node.js 18.18+
- (Optional) MongoDB — Atlas or local. Without it, the app runs on an
  in-memory store (data resets on restart).
- (Optional) Redis — without it, executions run in-process instead of via
  BullMQ.

### 1. Install dependencies
```bash
npm run setup          # installs server/ and client/ deps
# or individually:
cd server && npm install
cd ../client && npm install
```

### 2. Configure environment variables
```bash
cp server/.env.example server/.env
cp client/.env.example client/.env
```
Fill in `server/.env` with real values as you connect each piece (see
**Environment variables** below). Every value has a safe default for local
dev except the OAuth client secrets, which you only need once you actually
want to connect Gmail/Slack/Discord/Sheets.

### 3. Run it
```bash
npm run dev             # runs client + server together (needs `concurrently`, already in root deps)
# or in two terminals:
npm run dev:server      # http://localhost:5000
npm run dev:client      # http://localhost:3000
```
Register an account at `http://localhost:3000/register`, then explore the
dashboard, generate a workflow from a prompt, open it on the canvas, and
run it.

### 4. Deploy
Follow the standard architecture: **GitHub → Vercel (frontend) + Render
(backend) → MongoDB Atlas**. Steps:
1. Push this repo to GitHub (`.env` files are already git-ignored).
2. Create a MongoDB Atlas cluster, get the connection string.
3. Deploy `server/` to Render as a Web Service (`Root Directory: server`,
   `Build Command: npm install`, `Start Command: npm start`). Add every
   variable from `server/.env.example` as a Render environment variable,
   using your real `MONGODB_URI`.
4. Deploy `client/` to Vercel (`Root Directory: client`). Add
   `NEXT_PUBLIC_API_URL=https://<your-render-app>.onrender.com`.
5. Back on Render, set `CLIENT_URL=https://<your-vercel-app>.vercel.app` so
   CORS allows it, and set each provider's `*_REDIRECT_URI` to point at the
   Render URL.
6. Redeploy both, then test the full flow on the live URLs.

## Environment variables

See `server/.env.example` and `client/.env.example` for the full, commented
list. Summary:

| Variable | Purpose |
| --- | --- |
| `MONGODB_URI` | MongoDB connection string (omit for in-memory fallback) |
| `REDIS_URL` | Redis connection string (omit for in-process queue fallback) |
| `JWT_SECRET` / `JWT_EXPIRES_IN` | Auth token signing |
| `CREDENTIAL_ENCRYPTION_KEY` | Encrypts OAuth tokens at rest |
| `OPENROUTER_API_KEY` / `GEMINI_API_KEY` | AI workflow generation + node execution |
| `GMAIL_CLIENT_ID` / `GMAIL_CLIENT_SECRET` / `GMAIL_REDIRECT_URI` | Gmail OAuth |
| `GOOGLE_SHEETS_CLIENT_ID` / `_CLIENT_SECRET` / `_REDIRECT_URI` | Sheets OAuth |
| `SLACK_CLIENT_ID` / `SLACK_CLIENT_SECRET` / `SLACK_REDIRECT_URI` | Slack OAuth |
| `DISCORD_CLIENT_ID` / `DISCORD_CLIENT_SECRET` / `DISCORD_BOT_TOKEN` / `DISCORD_REDIRECT_URI` | Discord OAuth + bot posting |
| `NEXT_PUBLIC_API_URL` (client) | Where the frontend calls the backend |

No values are ever committed — `.env` is git-ignored on both sides.

## Design notes / known scope limits

- **Pause** takes effect at the next node boundary; **cancel** takes effect
  immediately, including mid-retry-backoff. A pause mid-retry is treated as
  a cancel-safe point rather than interrupting an in-flight API call.
- **Discord** posts through a single server-wide bot token (Discord bots
  aren't per-user OAuth for posting) — the OAuth flow records a connection
  for status purposes, but the bot must be invited to the target server and
  `DISCORD_BOT_TOKEN` set for the post action to work.
- The in-memory data/queue fallbacks are for local development and small
  deployments; they reset on process restart. Set `MONGODB_URI` and
  `REDIS_URL` for real persistence.
- Dark theme is wired through the app shell (sidebar/header/background);
  a few inner cards keep their light styling — extend with more `dark:`
  utility classes where you want full coverage.

Built with AI coding assistance per Spec Driven Development (see
`spec.md`); understand, customize, and test before submitting as your own.
