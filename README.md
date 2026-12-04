<p align="center">
  <img src="web/public/mascot/readme_cover_image.gif" alt="REPOSOUL — Open Source Resurrection Workbench" width="100%" />
</p>

<h1 align="center">REPOSOUL</h1>

<p align="center">
  <strong>Open Source Resurrection Workbench — Give abandoned software a second life.</strong>
</p>

<p align="center">
  <a href="https://reposoul.vercel.app/">Live App</a> •
  <a href="https://reposoul.vercel.app/docs">Interactive Docs</a> •
  <a href="https://reposoul.vercel.app/api/mcp/health">Cloud MCP Health</a>
</p>

---

**REPOSOUL** is an AI-powered open-source resurrection workbench combining a **Next.js 16** cloud web workbench, a **TypeScript CLI**, an **OAuth 2.1 Streamable-HTTP Cloud MCP Server (15 tools)** for **Kiro IDE**, and an optional **Local Agent** daemon. Discover abandoned GitHub repositories, inspect their live health and abandonment signals, synthesize AI-tailored revival blueprints, and modernize projects in real workspaces with live validation streaming.

---

## Problem Statement

Millions of useful open-source repositories quietly stop receiving commits each year. Maintainers move on, dependencies drift, and issues pile up. Finding which abandoned projects are worth reviving — and planning the concrete engineering steps required — is usually ad-hoc guesswork. REPOSOUL turns repository discovery, forensic autopsy, AI-personalized blueprint planning, Kiro IDE execution, validation, and release preparation into one connected workflow.

---

## Core Capabilities

- **The Graveyard (`/discover`):** Natural-language and structured GitHub search with Groq AI intent parsing, deterministic 256-dim embeddings, hybrid ranking, sorting, and forensic tombstone cards displaying *Cause of Death*.
- **The Crypt & Autopsy Room (`/dashboard`, `/investigate/[owner]/[repo]`):** Multi-signal scoring (`abandonmentScore`, `revivalPotential`, `communityEngagement`, `marketRelevance`), issue cadence, fork graph analysis, and multi-ecosystem dependency auditing (npm, PyPI, crates.io, Go proxy, Maven Central).
- **AI-Personalized Revival Blueprints (`/blueprint/[owner]/[repo]`):** Combines deterministic scoring and effort/risk matrices with a lightweight GitHub snapshot (`README.md`, `requirements.txt`, `package.json`) processed by Groq (`openai/gpt-oss-20b`) to produce repository-specific checkmark tasks and a one-click **Copy Kiro Prompt**.
- **Cloud MCP + One-Click Kiro Setup (`/api/mcp`, `/settings/integrations/kiro`):** 15 Streamable-HTTP MCP tools secured by OAuth 2.1 + PKCE, Dynamic Client Registration (`RFC 7591`), and RS256 JWKS signing—plus instant one-click deep-linking into Kiro IDE.
- **Resurrection Chambers (`/workspaces/[id]`):** Real-time **Live Feed** powered by Supabase Realtime / SSE tracking task start, progress, validation runs, and completion from Kiro IDE, alongside local git diffs, `chokidar` file watching, and release readiness checks when paired locally.
- **Public Interactive Documentation (`/docs`):** 11 static-generated documentation guides with `Ctrl+K` / `Cmd+K` instant search, collapsible sidebar navigation, heading TOC tracking, copyable snippets, and an interactive 15-tool Cloud MCP explorer.

---

## System Architecture

```mermaid
flowchart LR
    subgraph Client["User & Developer Clients"]
        Browser["Browser User<br/>Landing / Docs / Workbench"]
        Kiro["Kiro IDE<br/>AI Agent + Local Folder"]
        CLI["REPOSOUL CLI / Local Agent<br/>npx reposoul"]
    end

    subgraph Vercel["REPOSOUL Cloud Workbench (Next.js 16 on Vercel)"]
        Auth["Clerk Auth Gate<br/>+ /__clerk Proxy"]
        Docs["Public Interactive Docs<br/>/docs & 11 SSG Guides"]
        UI["Workbench UI<br/>Crypt · Graveyard · Autopsy<br/>Blueprint · Chambers"]
        API["Cloud APIs & AI Personalizer<br/>/api/search · /api/analyze<br/>/api/blueprint (Groq Context)"]
        MCP["Cloud MCP Server<br/>/api/mcp (15 Tools)<br/>OAuth 2.1 + PKCE + RS256"]
    end

    subgraph Services["External APIs & Persistence"]
        GitHub["GitHub REST API<br/>Repo Telemetry & Manifests"]
        Groq["Groq LLM API<br/>openai/gpt-oss-20b"]
        Supabase["Supabase PostgreSQL + RLS<br/>Workspaces · Saved · OAuth<br/>Realtime Task Feed"]
    end

    Browser -->|Public Read| Docs
    Browser -->|Sign In| Auth
    Auth --> UI
    UI --> API
    Kiro -->|One-Click OAuth 2.1 + Streamable HTTP| MCP
    CLI -->|Pairing + Local Git/Tests| UI
    API --> GitHub
    API --> Groq
    API --> Supabase
    MCP --> GitHub
    MCP --> Groq
    MCP -->|Task & Validation Events| Supabase
    Supabase -.->|Realtime Broadcast| UI
```

REPOSOUL separates **cloud-runnable discovery, AI planning, and MCP orchestration** from **local-machine git & test execution**:

1. **Hosted Cloud Mode (`https://reposoul.vercel.app/`):** Landing, public documentation (`/docs`), Clerk-authenticated workbench, GitHub + Groq analysis/blueprint APIs, Supabase RLS persistence, OAuth 2.1 provider, and the 15-tool Cloud MCP server.
2. **Kiro IDE + Local Execution Mode:** Connect Kiro via `/settings/integrations/kiro`, copy the personalized prompt from any Blueprint, run it in a clean trusted Kiro workspace to clone/fix/test code locally, and watch progress + validation stream live into **Resurrection Chambers**. See [System Architecture](docs/architecture/SYSTEM_ARCHITECTURE.md) for full details.

---

## Technology Stack

| Layer | Technology |
|---|---|
| Core CLI & Engine (`src/` → `dist/`) | TypeScript 5.9 (CommonJS), Node.js 18+ / 20 LTS, Commander 14, Axios, `simple-git`, `chokidar`, `groq-sdk`, `@modelcontextprotocol/sdk` |
| Web Workbench (`web/`) | Next.js 16.4.6 (App Router, Webpack tracing), React 19, Tailwind CSS v3, Clerk (`@clerk/nextjs`), Supabase (`@supabase/supabase-js`), `jose` RS256, `zod` |
| AI & Discovery | GitHub REST API, Groq (`openai/gpt-oss-20b`), 256-dim embeddings & hybrid deterministic scoring |
| Motion & UX | `framer-motion`, `lenis`, `halloween.js`, `lucide-react`, Web Haptics |
| Testing & Quality | Vitest 3 (`530` unit tests across `28` suites), automated Phase 7 OAuth/load suite (`npm run verify:prod`), ESLint 9, Prettier 3 |

---

## Quick Start

### 1. Prerequisites
- **Node.js 18+** (Node `20` recommended; see [`.nvmrc`](.nvmrc))
- **Git**
- **GitHub Personal Access Token** (`public_repo` scope recommended to raise API quota from 60 to 5,000 req/hr)
- **Kiro IDE** (optional, for automated workspace execution and Cloud/Stdio MCP tools)

### 2. Install & Build Core Services
```bash
git clone https://github.com/TejasRawool186/Reposoul.git
cd Reposoul
npm ci
npm run build
```

### 3. Configure Environment
```bash
cp .env.example .env
cp web/.env.example web/.env.local
```
Fill in your Clerk keys (`NEXT_PUBLIC_CLERK_PUBLISHABLE_KEY`, `CLERK_SECRET_KEY`), Supabase credentials, RS256 `OAUTH_SIGNING_PRIVATE_KEY`, and optional `GITHUB_TOKEN` / `GROQ_API_KEY`. See [Environment Variables](docs/deployment/ENVIRONMENT_VARIABLES.md).

### 4. Run the Web Workbench Locally
```bash
cd web
npm ci
npm run dev
```
Open `http://localhost:3000` (browse `/docs` publicly, or sign in via `/dashboard` and inspect `/setup` **The Ritual**).

---

## Local Agent & CLI Setup

```bash
# Optional: link `reposoul` and `reposoul-mcp` globally
npm link

# Discover, investigate, plan, and create a local workspace
reposoul hunt --language typescript --min-stars 100
reposoul analyze owner/repo
reposoul blueprint owner/repo
reposoul workspace owner/repo
reposoul validate owner/repo
```

See [Local Agent Deployment](docs/deployment/LOCAL_AGENT_DEPLOYMENT.md) and [CLI Examples](docs/guides/CLI_EXAMPLES.md).

---

## Kiro IDE & MCP Configuration

REPOSOUL supports two MCP modes:
- **Remote Cloud MCP (Recommended — OAuth 2.1):** Open Control Room → Kiro IDE (`/settings/integrations/kiro`) and click **Add RepoSoul to Kiro** (`https://reposoul.vercel.app/api/mcp`, `15` cloud tools via OAuth 2.1 PKCE + Dynamic Client Registration).
- **Local Stdio MCP & Optional Local Agent:** Pair your workstation via `reposoul agent start` (at `/settings/devices`) or run `dist/mcp/server.js` over stdio. Full guide: [Kiro Setup](docs/setup/KIRO_SETUP.md).

---

## Development & Testing Commands

```bash
# Root CLI & core services
npm run typecheck      # tsc --noEmit
npm run lint           # eslint src tests --ext .ts
npm run build          # compile src/ -> dist/
npm test               # run all 28 Vitest suites (530 tests)
npm run verify:prod    # cross-user isolation + OAuth/MCP E2E + 50-request load test
npm run test:coverage  # V8 coverage report

# Web dashboard (`cd web`)
npm run typecheck      # tsc --noEmit
npm run build          # next build --webpack
npm run dev            # local Next.js dev server on :3000
```

---

## Vercel Deployment

The web dashboard (`web/`) is deployed at **`https://reposoul.vercel.app/`** with **Root Directory set to `web`** using [`web/vercel.json`](web/vercel.json). Public docs (`/docs`), Clerk auth gating, discovery, investigation, Groq-personalized blueprints, OAuth 2.1, Supabase Realtime tasks, and the 15-tool Cloud MCP server run natively on Vercel; local workspace cloning, git diffing, and approved validation run on your workstation via the optional Local Agent (`reposoul agent`) or Kiro IDE. See [Vercel Deployment Guide](docs/deployment/VERCEL_DEPLOYMENT.md), [Production Readiness Checklist](docs/PRODUCTION_READINESS_CHECKLIST.md), [Incident Response](docs/deployment/INCIDENT_RESPONSE.md), and [Rollback Procedure](docs/deployment/ROLLBACK_PROCEDURE.md).

---

## Security & Privacy

- Secrets (`GITHUB_TOKEN`, `GROQ_API_KEY`, `CLERK_SECRET_KEY`, `SUPABASE_SERVICE_ROLE_KEY`, `OAUTH_SIGNING_PRIVATE_KEY`) remain strictly server-side and never appear in `NEXT_PUBLIC_*` variables or Git history.
- Workbench UI and API routes enforce server-side Clerk authentication (`307 -> /sign-in` for pages, `401` for APIs), while `/docs` and OAuth discovery endpoints remain public.
- Remote MCP uses RS256 OAuth 2.1 JWTs, PKCE `S256`, per-tool scopes (`403 insufficient_scope`), and persisted audit logging (`/settings/security`).
- Analyzers enforce an HTTPS SSRF outbound allowlist (`src/utils/outbound-guard.ts`), git clones disable hooks (`core.hooksPath=/dev/null`), validation requires explicit approval, and Local Agent filesystem access is restricted to `WORKSPACE_DIR_ALLOWLIST`.

See [Security Overview](docs/security/SECURITY_OVERVIEW.md), [Credential Handling](docs/security/CREDENTIAL_HANDLING.md), and [Security Threat Model](docs/architecture/SECURITY_THREAT_MODEL.md).

---

## Documentation Index

Interactive docs are available live at **`https://reposoul.vercel.app/docs`**, and repository guides live in [`docs/`](docs/README.md):
- [Architecture](docs/architecture/SYSTEM_ARCHITECTURE.md)
- [Development Setup](docs/setup/DEVELOPMENT_SETUP.md) · [GitHub Setup](docs/setup/GITHUB_SETUP.md) · [Kiro & MCP Setup](docs/setup/KIRO_SETUP.md)
- [Vercel Deployment](docs/deployment/VERCEL_DEPLOYMENT.md) · [Local Agent](docs/deployment/LOCAL_AGENT_DEPLOYMENT.md) · [Environment Variables](docs/deployment/ENVIRONMENT_VARIABLES.md)
- [Troubleshooting](docs/guides/TROUBLESHOOTING.md) · [Contributing](docs/guides/CONTRIBUTING.md)
- [Audit & Phase Reports](docs/reports/PRODUCTION_CLEANUP_REPORT.md)

---

## License

Released under the [MIT License](LICENSE).
