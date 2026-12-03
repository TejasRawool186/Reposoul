# REPOSOUL

**Open Source Resurrection Workbench — Give abandoned software a second life.**

REPOSOUL is an AI-powered open-source resurrection workbench combining a Next.js web workbench, a TypeScript CLI, and a Model Context Protocol (MCP) server for Kiro IDE. Discover abandoned GitHub repositories, inspect their technical health and abandonment signals, generate structured revival blueprints, and revive them inside isolated local workspaces.

---

## Problem Statement

Millions of useful open-source repositories quietly stop receiving commits each year. Maintainers move on, dependencies drift, and issues pile up. Finding which abandoned projects are worth reviving — and planning the engineering work required — is usually ad-hoc guesswork. REPOSOUL turns repository discovery, technical autopsy, revival planning, workspace setup, validation, and PR preparation into a structured workbench.

---

## Core Capabilities

- **The Graveyard (Discovery):** Natural-language and structured GitHub search with optional Groq AI query parsing, deterministic 256-dim embeddings, hybrid ranking, sorting, and tombstone presentation.
- **The Autopsy Room (Investigation):** Multi-signal scoring (`abandonmentScore`, `revivalPotential`, `communityEngagement`, `marketRelevance`), issue cadence, and multi-ecosystem dependency analysis (npm, PyPI, crates.io, Go proxy, Maven Central).
- **The Blueprint (Revival Planning):** Prioritized action checklists, risk registers, effort/team estimates, and dependency upgrade targets.
- **Resurrection Chambers (Local Agent / CLI):** Isolated shallow git clones, live `chokidar` file monitoring via SSE, git diff inspection, and direct Kiro IDE launching.
- **Trial by Fire & Release:** Structural and real subprocess validation (`build`, `test`, `lint`, `npm audit`, `eslint`) plus automated contribution reports and PR Markdown drafts.
- **Soul Companion & Atmosphere Engine:** State-driven `SoulMascot` (`idle`, `detective`, `analyst`, `architect`, `resurrection`, `technician`, `guardian`, `victory`, `broken`, `sleeping`), `halloween.js` + Flying Witch & Top-Down Spider layers, `Calm` / `Haunted` / `Nightmare` presets, Lenis smooth scrolling, and configurable Web Haptics.

---

## Architecture Overview

REPOSOUL separates **cloud-runnable discovery/planning** from **local-machine workspace execution**:

```text
┌──────────────────────────────────────────────────────────────────────────┐
│ Hosted Web Workbench (`web/` — Vercel-compatible Node.js runtime)        │
│ • Marketing Landing (/), Crypt (/dashboard), Graveyard (/discover)       │
│ • Autopsy (/investigate/*), Blueprint (/blueprint/*), Setup, Control Room│
│ • Cloud APIs: /api/search, /api/ai-search, /api/analyze, /api/blueprint  │
└──────────────────────────────────┬───────────────────────────────────────┘
                                   │ GitHub REST + Groq API (per-request)
┌──────────────────────────────────▼───────────────────────────────────────┐
│ Local REPOSOUL Agent (`src/` -> `dist/` + local `web/` server)           │
│ • CLI (`reposoul`) & 12-tool MCP Server (`dist/mcp/server.js` for Kiro)  │
│ • Local-only APIs: /api/setup/check, /api/workspaces/** (503 on Vercel)  │
│ • simple-git clones, chokidar SSE file watcher, validation subprocesses  │
└──────────────────────────────────────────────────────────────────────────┘
```

See [System Architecture](docs/architecture/SYSTEM_ARCHITECTURE.md) for full details.

---

## Technology Stack

| Layer | Technology |
|---|---|
| Core CLI & Services | TypeScript 5.9 (strict CommonJS), Node.js 18+ / 20 LTS, Commander 14, Axios, `simple-git`, `chokidar`, `groq-sdk` |
| Web Dashboard (`web/`) | Next.js 16.4.6 (App Router), React 19, TypeScript, Tailwind CSS v3, Clerk (`@clerk/nextjs`), Supabase (`@supabase/supabase-js`) |
| Motion & Atmosphere | `framer-motion`, `lenis`, `halloween.js`, `lucide-react` |
| Testing & Quality | Vitest 3 (`530` unit tests), live E2E (`npm run verify:prod`), ESLint 9, Prettier 3 |

---

## Quick Start

### 1. Prerequisites
- **Node.js 18+** (Node `20` recommended; see [`.nvmrc`](.nvmrc))
- **Git**
- **GitHub Personal Access Token** (`public_repo` scope recommended to raise API quota from 60 to 5,000 req/hr)
- **Kiro IDE** (optional, for automated workspace launch and MCP tools)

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
Fill in your Clerk keys (`NEXT_PUBLIC_CLERK_PUBLISHABLE_KEY`, `CLERK_SECRET_KEY`) and optional `GITHUB_TOKEN` / `GROQ_API_KEY`. See [Environment Variables](docs/deployment/ENVIRONMENT_VARIABLES.md).

### 4. Run the Web Workbench Locally
```bash
cd web
npm ci
npm run dev
```
Open `http://localhost:3000` and visit `/setup` (**The Ritual**) to verify Node, Git, tokens, and Kiro readiness.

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
- **Remote Cloud MCP (Recommended — OAuth 2.1):** Connect Kiro IDE directly to `/api/mcp` (`15` cloud tools) via one-click install at `/settings/integrations/kiro` (`kiro:` protocol deep-link + OAuth 2.1 PKCE + DCR).
- **Local Stdio MCP & Optional Local Agent:** Pair your workstation via `npx reposoul agent start --server https://reposoul.vercel.app` (or run `dist/mcp/server.js` over stdio for local `LOCAL_ONLY` tools). Full guide: [Kiro Setup](docs/setup/KIRO_SETUP.md).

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

The web dashboard (`web/`) is configured for Vercel at **`https://reposoul.vercel.app/`** with **Root Directory set to `web`** using [`web/vercel.json`](web/vercel.json). Cloud discovery, investigation, blueprint generation, OAuth 2.1, Supabase Realtime tasks, and the 15-tool Remote MCP Server run natively on Vercel; local workspace cloning, live `chokidar` file watching, Kiro launching, and approved validation run on your workstation via the optional Local Agent (`reposoul agent`). See [Vercel Deployment Guide](docs/deployment/VERCEL_DEPLOYMENT.md), [Production Readiness Checklist](docs/PRODUCTION_READINESS_CHECKLIST.md), [Incident Response](docs/deployment/INCIDENT_RESPONSE.md), and [Rollback Procedure](docs/deployment/ROLLBACK_PROCEDURE.md).

---

## Security & Privacy

- Credentials (`GITHUB_TOKEN`, `GROQ_API_KEY`, `CLERK_SECRET_KEY`, `SUPABASE_SECRET_KEY`, `OAUTH_SIGNING_PRIVATE_KEY`, `OAUTH_TOKEN_ENCRYPTION_KEY`) are strictly server-side and never exposed via `NEXT_PUBLIC_*` or committed to Git.
- User sessions use Clerk (`httpOnly` cookies); MCP tokens use RS256 OAuth 2.1 JWTs with 1-hour expiry, PKCE S256, per-tool scopes, and instant revocation; GitHub OAuth tokens are AES-256-GCM encrypted in Supabase `profiles`.
- Dependency & language analyzers enforce an HTTPS SSRF outbound allowlist (`src/utils/outbound-guard.ts`), git clones disable hooks (`core.hooksPath=/dev/null`), validation subprocesses require explicit approval (`requireApproval: true`), and Local Agent filesystem access is confined by canonical `WORKSPACE_DIR_ALLOWLIST`.

See [Security Overview](docs/security/SECURITY_OVERVIEW.md), [Credential Handling](docs/security/CREDENTIAL_HANDLING.md), and [Security Threat Model](docs/architecture/SECURITY_THREAT_MODEL.md).

---

## Documentation Index

All project documentation is organized in [`docs/`](docs/README.md):
- [Architecture](docs/architecture/SYSTEM_ARCHITECTURE.md)
- [Development Setup](docs/setup/DEVELOPMENT_SETUP.md) · [GitHub Setup](docs/setup/GITHUB_SETUP.md) · [Kiro & MCP Setup](docs/setup/KIRO_SETUP.md)
- [Vercel Deployment](docs/deployment/VERCEL_DEPLOYMENT.md) · [Local Agent](docs/deployment/LOCAL_AGENT_DEPLOYMENT.md) · [Environment Variables](docs/deployment/ENVIRONMENT_VARIABLES.md)
- [Troubleshooting](docs/guides/TROUBLESHOOTING.md) · [Contributing](docs/guides/CONTRIBUTING.md)
- [Audit & Phase Reports](docs/reports/PRODUCTION_CLEANUP_REPORT.md)

---

## License & Attribution

Released under the [MIT License](LICENSE). Third-party notices and visual/library attributions are preserved in [NOTICE.md](NOTICE.md).
