# REPOSOUL — Production Implementation Record

**Product:** REPOSOUL — Open Source Resurrection Workbench  
**Repository:** https://github.com/TejasRawool186/Reposoul  
**Document type:** Living implementation record — updated after every phase  
**Last updated:** 2026-12-03  
**Current phase:** Phase 7 COMPLETE — Code & DB Ready for Vercel Production Promotion

---

## Current Build Health

| Check | Status |
|---|---|
| CLI build (`tsc`) | ✅ Clean |
| CLI typecheck (`tsc --noEmit`) | ✅ Clean |
| Web typecheck (`web/npx tsc --noEmit`) | ✅ Clean |
| Web production build (`next build --webpack`) | ✅ Clean (60 routes) |
| Unit tests | ✅ **530 / 530 passing (28 files)** |
| Live MCP / OAuth / Supabase E2E checks | ✅ **Phase 2 (37/37), Phase 3 (20/20), Supabase (8/8 + 4/4 `tasks` + 4/4 `005`), Phase 4 (4/4), Phase 5 (5/5), Phase 6 (5/5), Phase 7 `verify:prod` (4/4 including 50 concurrent MCP requests)** |
| Head commit (prior to Phase 3–7 commit) | `4a511ee` |

---

## Table of Contents

1. [What REPOSOUL is](#1-what-reposoul-is)
2. [Technology stack](#2-technology-stack)
3. [Repository structure](#3-repository-structure)
4. [Phase 0 — Architecture Audit](#4-phase-0--architecture-audit-complete)
5. [Phase 1 — Identity and Database](#5-phase-1--identity-and-database-complete)
6. [Phase 2 — Remote MCP Server](#6-phase-2--remote-mcp-server-next)
7. [Phase 3 — OAuth Authorization](#7-phase-3--oauth-authorization)
8. [Phase 4 — One-Click Kiro Installation](#8-phase-4--one-click-kiro-installation)
9. [Phase 5 — Integration Management](#9-phase-5--integration-management)
10. [Phase 6 — Optional Local Agent](#10-phase-6--optional-local-agent)
11. [Phase 7 — Production Hardening](#11-phase-7--production-hardening)
12. [Architecture decisions log](#12-architecture-decisions-log)
13. [Known issues and limitations](#13-known-issues-and-limitations)
14. [Environment variables reference](#14-environment-variables-reference)
15. [How to run locally](#15-how-to-run-locally)

---

## 1. What REPOSOUL is

REPOSOUL is an Open Source Resurrection Workbench. It helps developers:

1. **Discover** abandoned GitHub repositories using natural-language AI search
2. **Investigate** their technical condition — dependency health, fork activity, security, community
3. **Plan** a revival — structured blueprints with risk registers and prioritised action items
4. **Initialize** — clone into a local workspace, open in Kiro IDE
5. **Resurrect** — Kiro implements the plan, MCP tools report progress back to the dashboard
6. **Validate** — build, test, lint checks confirm revival readiness
7. **Release** — contribution report and PR draft for returning the project to the world

**Core principle:** Cloud capabilities work without installing anything locally. Local capabilities (cloning, launching Kiro, file monitoring) are handled by a separate Local Agent.

---

## 2. Technology Stack

| Layer | Technology |
|---|---|
| Language | TypeScript (strict mode), CommonJS output |
| CLI | Commander.js → `dist/` |
| Web dashboard | Next.js 16 (App Router, Turbopack), React, Tailwind CSS |
| Authentication | Clerk (`@clerk/nextjs` v7, GitHub OAuth) |
| Database | Supabase PostgreSQL (migrations in `supabase/migrations/`) |
| Supabase client | `@supabase/supabase-js` v2 |
| AI — query understanding | Groq API (`openai/gpt-oss-20b`), deterministic regex fallback |
| AI — embeddings | 256-dim deterministic BOW (Groq removed embedding endpoint Nov 2026) |
| GitHub API | axios-based `GitHubService` |
| MCP (current) | Manual JSON-RPC 2.0 over stdio |
| MCP (target) | Official `@modelcontextprotocol/sdk`, Streamable HTTP transport |
| Local Git | `simple-git` |
| File watching | `chokidar` |
| Testing | Vitest 3.x, 496 unit tests |
| Deployment target | Vercel (dashboard + cloud APIs), persistent runtime (remote MCP) |

---

## 3. Repository Structure

```
d:\kraven\
├── src/                        TypeScript source (compiled to dist/)
│   ├── cli.ts                  Commander CLI — 13 commands
│   ├── reposoul.ts             ReposoulHunter orchestrator
│   ├── index.ts                Library exports
│   ├── types/index.ts          All shared TypeScript interfaces
│   ├── services/               24 service modules (see §4 for classification)
│   └── mcp/
│       ├── server.ts           MCP stdio server (current, local only)
│       ├── handlers.ts         12 tool handlers
│       └── tools.ts            Tool definitions + schemas
│
├── web/                        Next.js dashboard (separate package.json)
│   ├── app/
│   │   ├── page.tsx            / — Horror landing page
│   │   ├── dashboard/          /dashboard — The Crypt (overview)
│   │   ├── discover/           /discover — Graveyard search
│   │   ├── saved/              /saved — Preserved Souls
│   │   ├── workspaces/         /workspaces — Resurrection Chambers
│   │   ├── investigate/        /investigate/[owner]/[repo] — Autopsy
│   │   ├── blueprint/          /blueprint/[owner]/[repo] — Revival Plan
│   │   ├── setup/              /setup — Onboarding wizard
│   │   ├── settings/           /settings — Control Room
│   │   ├── sign-in/            /sign-in — Clerk auth
│   │   ├── sign-up/            /sign-up — Clerk auth
│   │   ├── landing/            /landing — Legacy landing route
│   │   └── api/                19 API routes
│   ├── components/             Shared UI components
│   ├── lib/
│   │   ├── supabase.ts         Supabase admin client (Phase 1)
│   │   ├── db/                 Storage adapters (Phase 1)
│   │   │   ├── saved-repos-db.ts
│   │   │   ├── search-history-db.ts
│   │   │   └── workspaces-db.ts
│   │   ├── token-context.tsx   GitHub token (Clerk OAuth or manual)
│   │   ├── reposoul-server.ts  Server-side dist/ loader
│   │   └── runtime.ts          Vercel/local environment detection
│   └── proxy.ts                Clerk middleware (protects dashboard routes)
│
├── supabase/
│   └── migrations/
│       ├── 001_initial_schema.sql   6 tables + RLS (Phase 1)
│       └── 002_rls_helper.sql       set_current_user() + views (Phase 1)
│
├── data/
│   ├── ml-models.json          Trained ML scoring models
│   └── training-data.json      ML training dataset (2.5 MB)
│
├── docs/
│   ├── architecture/
│   │   ├── CLOUD_LOCAL_BOUNDARY.md  (Phase 0)
│   │   ├── MCP_CAPABILITY_MATRIX.md (Phase 0)
│   │   ├── DATA_FLOW.md             (Phase 0)
│   │   └── SECURITY_THREAT_MODEL.md (Phase 0)
│   └── implementation/
│       ├── PHASE_0_AUDIT_REPORT.md
│       └── PHASE_1_IMPLEMENTATION_REPORT.md
│
├── tests/unit/                 496 Vitest unit tests
├── .env                        Local secrets (git-ignored)
├── .env.example                Template with all required vars
└── PRODUCTION.md               This file
```

---

## 4. Phase 0 — Architecture Audit ✅ COMPLETE

**Commits:** `46d94c0`, `1fff2d8`  
**Duration:** 1 session  
**Tests:** 496 / 496 (no code changes in audit itself)

### What was done

Inspected every source file in the repository and produced five architecture documents:

| Document | Key finding |
|---|---|
| `CLOUD_LOCAL_BOUNDARY.md` | Classified all 28 services: 18 CLOUD_SAFE, 4 HYBRID, 6 LOCAL_ONLY |
| `MCP_CAPABILITY_MATRIX.md` | 12 existing tools classified; 7 new tools specified; OAuth scope map |
| `DATA_FLOW.md` | 10 data flows traced current → target state |
| `SECURITY_THREAT_MODEL.md` | 15 threats found, STRIDE-classified, priority matrix |
| `PHASE_0_AUDIT_REPORT.md` | Master audit with acceptance criteria status |

### Critical bugs found and fixed

**T07 — `requireApproval: false`** in `/api/workspaces/[id]/validate route.ts`  
Clicking "Validate" in the web UI executed `npm run build`, `npm test`, `eslint` against a cloned repository **without any user approval**. A malicious repo's `package.json` scripts would run on the developer's machine.  
**Fix:** `requireApproval: true` (one line change, commit `1fff2d8`)

**T02 — Groq API key in client request header**  
The browser sent the Groq key as `x-groq-api-key` header visible in DevTools.  
**Fix:** Removed header pattern. `GROQ_API_KEY` read from `process.env` server-side only. (commit `1fff2d8`)

### Service classification summary

| Classification | Count | Services |
|---|---|---|
| **CLOUD_SAFE** | 18 | github, analyzer, dependency-analyzer, 4× language-analyzers, fork-analyzer, blueprint-generator, blueprint-formatter, repository-ranker, embedding-service, query-understanding, semantic-discovery, ml-trainer, ml-predictor, organization-scanner |
| **HYBRID** | 4 | saved-repo-service, search-history-service, workspace-registry, workspace-events |
| **LOCAL_ONLY** | 6 | workspace-manager, workspace-monitor, kiro-launcher, validation-service, contribution-report, tool-integration-service |

### Key architectural fact established

The existing MCP server uses **stdio transport** (readline on stdin/stdout). No HTTP server exists. The server cannot be reached remotely in its current form. Phase 2 must build a new HTTP entry point from scratch.

---

## 5. Phase 1 — Identity and Database ✅ COMPLETE

**Commits:** `7d16ad1`  
**Duration:** 1 session  
**Tests before:** 496 / 496  
**Tests after:** 496 / 496  

### What was done

#### Database schema (`supabase/migrations/`)

Two SQL migration files ready to apply to any Supabase project:

**`001_initial_schema.sql`** — 6 tables with Row Level Security:

| Table | Purpose | Key constraint |
|---|---|---|
| `profiles` | One row per REPOSOUL user | UNIQUE(clerk_user_id) |
| `repositories` | Saved repositories per user | UNIQUE(user_id, full_name); format CHECK |
| `search_history` | Last 50 searches per user | type IN ('structured','ai','url') |
| `workspaces` | Workspace metadata per user | status CHECK constraint |
| `mcp_connections` | Kiro OAuth grants (Phase 3) | — |
| `mcp_audit_logs` | Append-only tool audit log | No UPDATE/DELETE policy |

**`002_rls_helper.sql`** — `set_current_user()` function and `active_mcp_connections` view.

#### Supabase client (`web/lib/supabase.ts`)

- `getSupabaseAdmin()` — service-role client, server-side only, throws clearly if env vars missing
- `isSupabaseConfigured()` — returns true only when both Supabase env vars are set
- `getProfileId(clerkUserId)` — resolves Clerk user ID → Supabase profile UUID
- `upsertProfile(params)` — idempotent profile creation/update

#### Dual-mode storage adapters (`web/lib/db/`)

Three adapters, each with identical public API regardless of storage backend:

```
isSupabaseConfigured() = true  → Supabase Postgres, all queries scoped by profileId
isSupabaseConfigured() = false → Local ~/.reposoul/*.json files (unchanged behaviour)
```

| Adapter | Supabase table | Local service |
|---|---|---|
| `saved-repos-db.ts` | `repositories` | `SavedRepoService` |
| `search-history-db.ts` | `search_history` | `SearchHistoryService` |
| `workspaces-db.ts` | `workspaces` | `WorkspaceRegistry` |

All Supabase queries include `.eq('user_id', profileId)`. The `profileId` is resolved server-side from the Clerk JWT — never accepted as a client parameter.

#### Updated API routes

Five routes updated to enforce user identity:

| Route | Before | After |
|---|---|---|
| `GET/POST/DELETE /api/saved-repos` | No identity, direct JSON service | `auth()` + ownership via adapter |
| `GET/POST/DELETE /api/search-history` | No identity, direct JSON service | `auth()` + ownership via adapter |
| `GET/POST /api/workspaces` | No identity, direct JSON service | `auth()` + ownership via adapter |
| `GET/PATCH/DELETE /api/workspaces/[id]` | No identity, direct JSON service | `auth()` + ownership via adapter |
| `GET/POST /api/profile` | **Did not exist** | Created — upserts profile on sign-in |

#### Dashboard profile upsert

`web/app/dashboard/page.tsx` now calls `POST /api/profile` once on mount (idempotent). This creates the Supabase `profiles` row on first sign-in without requiring a separate onboarding step.

#### `.env.example` updated

Added Section 5 (Supabase: `NEXT_PUBLIC_SUPABASE_URL`, `NEXT_PUBLIC_SUPABASE_ANON_KEY`, `SUPABASE_SERVICE_ROLE_KEY`) and Section 6 (Production deployment variables).

### Security improvements in Phase 1

| Threat | Fix |
|---|---|
| T03: No server-side user identity | `auth()` on all 5 data routes |
| T04: Cross-user workspace access | `.eq('user_id', profileId)` on every Supabase query |
| T12: Service role key exposure | Documented as server-only; never in NEXT_PUBLIC_ |

### Supabase verification status ✅ VERIFIED

1. **Supabase project provisioned** (`meksvwjjdkprragjlhmv.supabase.co`, `ap-southeast-1`)
2. **Migrations applied:** `001_initial_schema.sql`, `002_rls_helper.sql`, and `003_oauth_tables.sql` — all 9 tables + `active_mcp_connections` view verified (`200 OK`)
3. **Configured in `web/.env.local`:** `NEXT_PUBLIC_SUPABASE_URL`, `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY` / `NEXT_PUBLIC_SUPABASE_ANON_KEY`, `SUPABASE_SECRET_KEY` / `SUPABASE_SERVICE_ROLE_KEY`
4. **Live cross-user isolation verified:** User A (`profileAId`) vs User B (`profileBId`) tested against `repositories`, `workspaces`, and `search_history` — User B sees 0 of User A's rows and cross-user delete affects 0 rows.

---

## 6. Phase 2 — Remote MCP Server ✅ COMPLETE

**Commits:** `6b5b9d4`  
**Tests:** 496 / 496 unit + 37 / 37 live HTTP  
**Build:** clean | **Typecheck:** clean

### What was built

**New files:**
- `web/lib/mcp/server-http.ts` — Streamable HTTP transport, 8 tool registrations, audit writer, context resolver
- `web/lib/mcp/cloud-handlers.ts` — 8 tool handlers using `getDistModule`, rate limiting, audit timing
- `web/lib/mcp/rate-limiter.ts` — per-user sliding window limiter (in-memory, Redis upgrade path)
- `web/app/api/mcp/route.ts` — Next.js route: pre-parses body, adds CORS, delegates to server-http.ts
- `web/app/api/mcp/health/route.ts` — health check endpoint

**Modified:** `web/proxy.ts` — `/api/mcp` added to public paths

### Tools available at `POST /api/mcp`

| Tool | Category | Rate limit |
|---|---|---|
| `search_repositories` | Discovery | 60/hour |
| `search_repositories_semantic` | Discovery (AI) | 30/hour |
| `analyze_repository` | Analysis | 20/hour |
| `get_repository_health` | Analysis | 20/hour |
| `generate_blueprint` | Blueprint | 10/hour |
| `get_revival_recommendations` | Blueprint | 10/hour |
| `analyze_forks` | Analysis | 20/hour |
| `get_rate_limit` | Utility | unlimited |

### How to connect Kiro locally

```json
{
  "mcpServers": {
    "reposoul-remote": {
      "url": "http://localhost:3000/api/mcp",
      "headers": { "Authorization": "Bearer ${env:GITHUB_TOKEN}" }
    }
  }
}
```

### Key architecture decision

The `@modelcontextprotocol/sdk` is ESM-only and caused Node.js OOM crashes when included in the CLI's CommonJS TypeScript compilation. The HTTP MCP server lives in `web/lib/mcp/` where Next.js handles ESM imports natively. The SDK is loaded via `createRequire` from absolute paths into `web/node_modules/`. The stdio server in `src/mcp/` is completely untouched.

**Status:** Not started  
**Prerequisite:** Phase 1 Supabase provisioned and cross-user isolation verified

### Objective

Build a new MCP server entry point that communicates over **Streamable HTTP** instead of stdio. This is the transport Kiro uses when connecting to a remote server via URL.

The existing `src/mcp/server.ts` stdio server is **not modified**. The new HTTP server is a separate file.

### What to build

#### New files

| File | Purpose |
|---|---|
| `src/mcp/server-http.ts` | Streamable HTTP entry point using `@modelcontextprotocol/sdk` |
| `src/mcp/session-manager.ts` | Per-session state (user identity, rate limit counters) |
| `web/app/api/mcp/route.ts` | Next.js route that delegates to the MCP HTTP handler (or separate server) |

#### Install

```bash
npm install @modelcontextprotocol/sdk
```

#### Architecture of the HTTP server

```
POST https://api.reposoul.com/mcp
  │
  ├─ Parse Authorization: Bearer <token>
  ├─ Validate token (Phase 3 adds full OAuth; Phase 2 uses Clerk session token)
  ├─ Resolve user identity from token claims
  ├─ Route to McpHandlers (CLOUD_SAFE tools only)
  └─ Return JSON-RPC response (or SSE stream for initialize)
```

#### Tools to expose in Phase 2 (cloud-safe only)

| Tool | Existing handler | Phase 2 action |
|---|---|---|
| `search_repositories` | `McpHandlers.searchRepositories` | Port as-is |
| `analyze_repository` | `McpHandlers.analyzeRepository` | Port as-is |
| `generate_blueprint` | `McpHandlers.generateBlueprint` | Port, add timeout guard |
| `analyze_forks` | `McpHandlers.analyzeForks` | Port as-is |
| `get_rate_limit` | `McpHandlers.getRateLimit` | Port as-is |
| `search_repositories_semantic` | New — wraps SemanticDiscoveryService | New handler |
| `get_repository_health` | New — extends analyze_repository | New handler |

**Do not port** `list_workspaces` or `get_workspace_status` — these require local filesystem access. Cloud versions will query Supabase `workspaces` table (Phase 5).

**Do not port** `report_task_*` — these require the pub/sub event layer (Phase 5).

#### Vercel constraint

`generate_blueprint` and `analyze_repository` can take 15–30 seconds. Vercel serverless functions have a 10-second timeout on the Hobby plan (60s on Pro). Options:

- **Option A:** Deploy the MCP HTTP server to a separate persistent runtime (Railway, Render, Fly.io) that has no timeout. Recommended.
- **Option B:** Use Vercel Pro + background functions for long-running tools.
- **Option C:** Return a task ID immediately and implement polling. More complex.

Document the chosen option in the Phase 2 report.

#### Phase 2 task list

1. `npm install @modelcontextprotocol/sdk` in root
2. Write `src/mcp/server-http.ts` — Streamable HTTP transport, initialize handshake
3. Write `src/mcp/session-manager.ts` — per-session identity and GitHub token resolution
4. Port 5 existing cloud-safe tool handlers to the new session-aware pattern
5. Add `search_repositories_semantic` handler wrapping `SemanticDiscoveryService`
6. Add request-level rate limiting (20 analysis calls/hour/user)
7. Add structured audit log entry per tool call to `mcp_audit_logs`
8. Add health endpoint: `GET /mcp/health` → `{ status: "ok", tools: 7 }`
9. Test `initialize` + `tools/list` from curl
10. Test `search_repositories` tool call from curl
11. Deploy to chosen persistent runtime
12. Test from actual Kiro IDE (configure `mcp.json` with `url:` transport)
13. Write `PHASE_2_IMPLEMENTATION_REPORT.md`

#### Exit criteria

- Kiro can connect to `https://your-mcp-url/mcp` via URL (not `command:`)
- `tools/list` returns at least 5 tools
- `search_repositories` executes and returns real GitHub data
- The stdio server still works unchanged for local dev

---

## 7. Phase 3 — OAuth Authorization ✅ COMPLETE

**Status:** Complete (code + live production HTTP verification; Supabase migration `003_oauth_tables.sql` ready to apply with Phase 1 migrations)  
**Prerequisite:** Phase 2 remote MCP working  
**Tests:** 504 / 504 unit + 20 / 20 live OAuth HTTP tests against `next start`

### Objective

Protect the remote MCP endpoint with OAuth 2.1. When Kiro connects to the remote MCP URL, it initiates an OAuth authorization-code flow with PKCE (`S256`), the user approves in a browser, and Kiro receives an RS256 JWT access token that it sends on every subsequent MCP request.

### Decisions made

1. **Kiro OAuth flow verified:** Inspected installed Kiro IDE (`Kiro v1.0.52`, `kiro.kiro-agent v1.0.104`). Kiro uses `@modelcontextprotocol/sdk`'s `StreamableHTTPClientTransport` + `auth()`, probing `/.well-known/oauth-protected-resource/api/mcp` and `/.well-known/oauth-protected-resource`, discovering `/.well-known/oauth-authorization-server`, registering via **RFC 7591 DCR** (`http://localhost:<port>/oauth/callback`) when no `oauth.clientId` is configured, and running PKCE `S256` with `token_endpoint_auth_method: "none"`.
2. **Authorization server choice:** **Custom OAuth 2.1 Authorization Server in `web/` backed by Clerk user authentication** (`AD-17`). Chosen over Clerk M2M (no user PKCE flow) and Auth0 (would split user identity from Clerk). Shares Clerk's `userId` (`sub`) 1:1 with `profiles.clerk_user_id`, records/checks `mcp_connections` directly, and supports dual-mode storage (Supabase + `~/.reposoul/oauth-store.json` local fallback).
3. **Token validation:** RS256 JWTs signed and verified via `jose` (`iss`, `aud`, `exp`, `sub`, `connection_id`, plus live `mcp_connections.revoked_at` check).

### What was built

| Component | File(s) | Purpose |
|---|---|---|
| Protected Resource Metadata | `web/app/.well-known/oauth-protected-resource/route.ts`, `.../api/mcp/route.ts` | RFC 9728 metadata pointing to authorization server & scopes |
| Authorization Server Metadata & JWKS | `web/app/.well-known/oauth-authorization-server/route.ts`, `web/app/.well-known/jwks.json/route.ts` | RFC 8414 discovery + RS256 public keys |
| DCR endpoint | `web/app/api/oauth/register/route.ts`, `web/lib/oauth/redirect-uri.ts` | RFC 7591 Dynamic Client Registration + strict redirect URI allowlist |
| Consent UI & Auth endpoint | `web/app/oauth/authorize/page.tsx`, `web/components/OAuthConsentClient.tsx`, `web/app/api/oauth/authorize/route.ts` | Clerk-protected consent screen, `mcp_connections` insert, PKCE code issuance |
| Token & Revocation endpoints | `web/app/api/oauth/token/route.ts`, `web/app/api/oauth/revoke/route.ts` | PKCE `S256` token exchange, refresh token rotation, RFC 7009 revocation |
| JWT & Scope enforcement | `web/lib/oauth/jwt.ts`, `web/lib/oauth/scopes.ts`, `web/lib/mcp/server-http.ts`, `web/lib/mcp/cloud-handlers.ts` | RS256 validation, HTTP `401`/`403 insufficient_scope`, handler scope checks |
| Per-user GitHub token storage | `supabase/migrations/003_oauth_tables.sql`, `web/lib/oauth/crypto.ts`, `web/lib/oauth/store.ts`, `web/app/api/profile/route.ts` | AES-256-GCM encrypted GitHub OAuth token in `profiles`, synced from Clerk |

See [PHASE_3_IMPLEMENTATION_REPORT.md](docs/implementation/PHASE_3_IMPLEMENTATION_REPORT.md) for full details and verification output.

---

## 8. Phase 4 — One-Click Kiro Installation ✅ COMPLETE

**Status:** Complete  
**Prerequisite:** Phase 3 OAuth working  
**Tests:** 508 / 508 unit + 4 / 4 live Phase 4 endpoint checks + 8 / 8 live Supabase E2E checks

### Objective

Add an **"Add RepoSoul to Kiro"** button to the dashboard that generates the official Kiro installation URL and opens the Kiro installation flow — no manual JSON editing required.

### What was built

| Component | File(s) | Purpose |
|---|---|---|
| Kiro install link generator | `web/lib/kiro-install.ts` | Generates credential-free `https://kiro.dev/launch/mcp/add` and `kiro://kiro.mcp/add` URLs + `REMOTE_MCP_TOOLS` metadata |
| Connection state machine | `web/lib/mcp/connection-state.ts`, `web/lib/oauth/store.ts` | Implements all 7 states (`not_connected`, `link_opened`, `oauth_pending`, `connected`, `expired`, `revoked`, `error`) from `mcp_connections` |
| Connection API | `web/app/api/mcp-connection/route.ts` | Clerk-protected `GET/POST/DELETE` for polling, recording link opens, and revoking grants |
| Kiro integration UI | `web/app/settings/integrations/kiro/page.tsx`, `web/app/settings/page.tsx`, `web/app/setup/page.tsx` | One-click install button, 2s polling, granted scopes, 8-tool status grid, Disconnect & Revoke |

See [PHASE_4_IMPLEMENTATION_REPORT.md](docs/implementation/PHASE_4_IMPLEMENTATION_REPORT.md) for full details.

---

## 9. Phase 5 — Integration Management ✅ COMPLETE

**Status:** Complete (all migrations `001`–`004` applied on Supabase; live verification passing)  
**Prerequisite:** Phase 4  
**Tests:** 511 / 511 unit + 5 / 5 live Phase 5 checks + 4 / 4 live Supabase `tasks` E2E checks against `next start`

### Objective

Build the management layer (integrations overview, Kiro activity, active sessions & revocation, audit log, devices prep), port `list_workspaces`, `get_workspace_status`, `report_task_*`, and `report_validation_result` to the remote MCP server (15 tools total), and replace the in-process event bus with Supabase `tasks` + Supabase Realtime.

### What was built

| Component | File(s) | Purpose |
|---|---|---|
| Cloud tasks migration | `supabase/migrations/004_tasks.sql` | `tasks` table with RLS and `supabase_realtime` publication |
| Cloud task store & Realtime | `web/lib/db/tasks-db.ts`, `web/lib/supabase-browser.ts`, `web/lib/use-workspace-events.ts`, `web/app/api/workspaces/[id]/tasks/route.ts` | Durable `tasks` persistence + `channel.httpSend()` broadcast + browser Realtime subscription (SSE fallback in local mode) |
| Remote MCP workspace & task tools | `web/lib/mcp/cloud-handlers.ts`, `web/lib/mcp/server-http.ts`, `web/lib/oauth/scopes.ts` | 7 cloud tools (`list_workspaces`, `get_workspace_status`, `report_task_started/progress/completed/failed`, `report_validation_result`) with strict ownership checks (T04) |
| Management APIs | `web/app/api/mcp-connections/route.ts`, `web/app/api/mcp-connections/[id]/route.ts`, `web/app/api/mcp-audit-logs/route.ts` | Session listing, individual revocation, and append-only audit log API |
| Management UI | `web/app/settings/integrations/page.tsx`, `web/app/settings/security/page.tsx`, `web/app/settings/devices/page.tsx`, `web/app/settings/integrations/kiro/page.tsx`, `web/app/settings/page.tsx` | Integrations overview, security & audit log, connected devices prep, and Kiro recent activity |

See [PHASE_5_IMPLEMENTATION_REPORT.md](docs/implementation/PHASE_5_IMPLEMENTATION_REPORT.md) for full details.

---

## 10. Phase 6 — Optional Local Agent ✅ COMPLETE

**Status:** Complete (verified with 523/523 unit tests + 5/5 local-fallback checks + 4/4 live Supabase `005` E2E checks against `next start`; `supabase/migrations/005_local_agents.sql` applied & verified)  
**Prerequisite:** Phase 5 (cloud event bus must be ready for agent → cloud events)

### Objective

Build a standalone Node.js application that runs on the user's machine and handles all LOCAL_ONLY operations: Git cloning, file monitoring, Kiro launching, and local validation. The cloud MCP server must continue working without it.

### What the Local Agent does

| Capability | Service used |
|---|---|
| Detect Git | Subprocess check |
| Detect Kiro | `KiroLauncherService` |
| Clone repository | `WorkspaceManager` |
| Watch file changes | `WorkspaceMonitorService` (chokidar) |
| Read git status/diff | `WorkspaceMonitorService` (simple-git) |
| Run validation | `ValidationService` (execFile, with approval) |
| Generate contribution report | `ContributionReportService` |
| Run external tools | `ToolIntegrationService` |
| Report events to cloud | `POST https://api.reposoul.com/api/agent/events` |

### Device pairing flow

```
1. User clicks "Enable Local Development" in dashboard
2. Dashboard explains what the Local Agent can do
3. User downloads installer for their platform
4. Agent starts, generates a 6-character pairing code (60-second expiry)
5. User enters code in dashboard
6. Dashboard verifies code, creates `local_agents` DB record
7. Agent receives a device-scoped credential (long-lived, rotatable)
8. Dashboard shows device as paired
9. Agent can now POST events to cloud with its device credential
```

### New files

| File | Purpose |
|---|---|
| `src/agent/main.ts` | Local Agent entry point + `reposoul agent` CLI integration |
| `src/agent/path-guard.ts` | `WORKSPACE_DIR_ALLOWLIST`, `resolveCanonicalPath()`, symlink check |
| `src/agent/pairing.ts` | Device pairing flow + git/Kiro capability detection |
| `src/agent/device-auth.ts` | OS keychain device credential storage (`DPAPI` / `Keychain` / `secret-tool`) and rotation |
| `src/agent/workspace-bridge.ts` | Bridges local events → `POST /api/agent/events` & polls `/api/agent/workspace` |
| `src/agent/mcp-local.ts` | Optional: local MCP server for `LOCAL_ONLY` tools |
| `supabase/migrations/005_local_agents.sql` | `local_agents`, `local_agent_sessions`, `local_agent_pairing_codes`, `local_agent_commands` |
| `web/lib/agent/store.ts` & `web/app/api/agent/*` | Dual-mode pairing, device listing, revocation, rotation, workspace queue, event ingestion |
| `web/app/settings/devices/page.tsx` | Connected Devices pairing & revocation dashboard UI |

See [PHASE_6_IMPLEMENTATION_REPORT.md](docs/implementation/PHASE_6_IMPLEMENTATION_REPORT.md) for full details.

### Security requirements

- Workspace directory **allowlist** — agent only operates in approved directories
- All paths validated with `path.resolve()` and checked against allowlist before any file operation
- Symlinks resolved before path comparison
- Git hooks disabled during clone (`--no-hooks` or `core.hooksPath=/dev/null`)
- `ValidationService` subprocess execution requires explicit per-operation approval
- Device credential stored in OS keychain (not plain JSON)
- Pairing codes expire after 60 seconds
- Agent can be revoked from dashboard — further events are rejected

### Phase 6 task list

1. Design agent-to-cloud authenticated API (`/api/agent/events`, `/api/agent/workspace`)
2. Add migration `004_local_agents.sql`
3. Build pairing flow (code generation, verification, device credential issuance)
4. Build `WorkspaceBridge` — sends `WorkspaceEvent` from chokidar → cloud
5. Build agent entry point with graceful shutdown
6. Test: clone a repository from the dashboard → verify files appear in workspace
7. Test: modify a file → verify event appears in dashboard within 1 second
8. Test: revoke device → verify next agent request is rejected (401)
9. Test: cloud MCP works with agent disconnected
10. Write `PHASE_6_IMPLEMENTATION_REPORT.md`

#### Exit criteria

- Cloud MCP works with no agent installed (verified by test)
- Agent can clone and open a repository in Kiro
- File changes appear in dashboard in real time via Supabase Realtime
- Revoking the agent stops it from reporting events
- Workspace path allowlist prevents path traversal

---

## 11. Phase 7 — Production Hardening ✅ COMPLETE (Code, Tests & Runbooks; Vercel Env Promotion Pending)

**Status:** Code & live E2E/load suite complete (`530/530` unit + `4/4` `verify:prod`); live host `https://reposoul.vercel.app/` needs push/redeploy + Vercel Production Env Vars (`pk_live_...`/`sk_live_...`, `OAUTH_SIGNING_PRIVATE_KEY`, etc.)  
**Prerequisite:** All previous phases ✅

### Objective

Prepare for public launch: security hardening (`T05`, `T08`, `T09`, `T12`, `T13`, `T15`), distributed rate limiting, structured logging & monitoring hooks, automated cross-user isolation + concurrency testing, and operator documentation.

### What was built

- **SSRF & Prompt Guardrails (`src/utils/outbound-guard.ts`):** Strict HTTPS host allowlist (`ALLOWED_OUTBOUND_HOSTS`), package identifier validators, `maxRedirects: 0`, and raw/encoded `..` traversal rejection across `dependency-analyzer.ts` and all 4 `language-analyzers/*.ts`; `<untrusted_query>` prompt framing + sanitization in `query-understanding.ts`.
- **Distributed Rate Limiting (`web/lib/mcp/rate-limiter.ts`):** Upstash Redis REST sliding window (`UPSTASH_REDIS_REST_URL`/`TOKEN`) with automatic in-memory fallback, plus per-IP `429 Retry-After` rate limiting on `/api/agent/pair`, `/api/oauth/token`, and `/api/oauth/register`.
- **Structured Logging, Monitoring & Headers (`web/lib/logger.ts`, `web/next.config.mjs`, `web/vercel.json`, `web/app/api/mcp/health/route.ts`):** Automatic secret redaction (`redactSecrets`), optional `SENTRY_DSN` reporting, `Strict-Transport-Security`, complete audit logging (`T15` including `denied:insufficient_scope` and errors), and `maxDuration` Vercel routing.
- **Automated Verification (`tests/unit/security/phase7-hardening.test.ts`, `scripts/verify-production.mjs`):** Added `npm run verify:prod` covering headers, cross-user isolation, full OAuth 2.1 + 15-tool MCP + audit log + revocation, and 50 concurrent MCP requests + pairing `429` burst.
- **Operator Runbooks:** Created [INCIDENT_RESPONSE.md](docs/deployment/INCIDENT_RESPONSE.md) and [ROLLBACK_PROCEDURE.md](docs/deployment/ROLLBACK_PROCEDURE.md), updated [VERCEL_DEPLOYMENT.md](docs/deployment/VERCEL_DEPLOYMENT.md), [ENVIRONMENT_VARIABLES.md](docs/deployment/ENVIRONMENT_VARIABLES.md), [PRODUCTION_READINESS_CHECKLIST.md](docs/PRODUCTION_READINESS_CHECKLIST.md), [README.md](README.md), and [PHASE_7_IMPLEMENTATION_REPORT.md](docs/implementation/PHASE_7_IMPLEMENTATION_REPORT.md).

#### Exit criteria (Definition of Done from masterplan §17)

- User can sign in with GitHub ✅ (Clerk)
- User can click Add RepoSoul to Kiro ✅ (Phase 4)
- OAuth authorization works ✅ (Phase 3)
- Kiro can discover RepoSoul tools ✅ (Phase 2 & 5 — 15 tools)
- Token signatures/issuer/audience/expiry validated ✅ (Phase 3)
- Revoked tokens rejected ✅ (Phase 3 & 6)
- Scopes enforced ✅ (Phase 3 & 5)
- User ownership enforced ✅ (Phase 1, 5, 6)
- Sensitive actions require approval ✅ (`T07` + Phase 6 Local Agent)
- Cross-user access tests pass ✅ (`npm run verify:prod`)
- Production build passes ✅ (`tsc` + `next build --webpack`, 60 routes)
- Database migrations reproducible ✅ (`001`–`005` applied & verified live on Supabase)
- Logs and monitoring configured ✅ (`web/lib/logger.ts` + `SENTRY_DSN` hook + `mcp_audit_logs`; attach Sentry DSN & Clerk live keys in Vercel Dashboard when promoting `https://reposoul.vercel.app/`)

---

## 12. Architecture Decisions Log

| ID | Decision | Phase | Reason |
|---|---|---|---|
| AD-01 | MCP stdio server unchanged for local dev | Phase 2 | Existing Kiro integration must keep working |
| AD-02 | Dual-mode storage (Supabase + local JSON) | Phase 1 | Local developers should not need Supabase to run |
| AD-03 | profileId resolved from Clerk JWT, never from client | Phase 1 | Security: T03/T04 |
| AD-04 | No direct `x-groq-api-key` header | Phase 0 | Security: T02 |
| AD-05 | `requireApproval: true` by default for subprocess | Phase 0 | Security: T07 |
| AD-06 | Cloud-safe tools only in remote MCP Phase 2 | Phase 2 | LOCAL_ONLY tools cannot run on cloud server |
| AD-07 | `workspace-events.ts` NOT ported to cloud | Phase 2 | In-process EventEmitter incompatible with multi-instance cloud |
| AD-08 | Supabase Realtime replaces SSE for cloud events | Phase 5 | Persistent pub/sub required for multi-instance |
| AD-09 | Local Agent is opt-in, never required | Architecture | Cloud must remain useful without it |
| AD-10 | MCP `generate_blueprint` needs timeout guard | Phase 2 | Vercel serverless 10s limit |
| AD-11 | `mcp_audit_logs` append-only via service role | Phase 1 | Audit integrity — users cannot delete their own log |
| AD-12 | Groq key server-side env var only | Phase 0 | Never in browser, never in headers |
| AD-17 | Custom OAuth 2.1 Authorization Server in `web/` backed by Clerk login | Phase 3 | Preserves single Clerk `sub` identity, native DCR/PKCE, and direct `mcp_connections` revocation without external IdP split |

---

## 13. Known Issues and Limitations

| ID | Issue | Severity | Phase to fix |
|---|---|---|---|
| KI-01 | ~~Phase 1 Supabase not provisioned yet~~ | ✅ Fixed | Supabase provisioned, migrations 001–003 applied, cross-user isolation & OAuth E2E verified (8/8) |
| KI-02 | ~~No cross-user integration test automated~~ | ✅ Fixed | Automated in `scripts/verify-production.mjs` (`npm run verify:prod`) across `repositories`, `workspaces`, `tasks`, `local_agents` |
| KI-03 | ~~`workspace-events.ts` globalEventService is in-process~~ | ✅ Fixed | Cloud `tasks` table (`004_tasks.sql`) + Supabase Realtime broadcast (`tasks-db.ts` + `use-workspace-events.ts`) |
| KI-04 | ML models at fixed path `data/ml-models.json` — not cloud-deployable | Low | Phase 2 (make path configurable) |
| KI-05 | ~~No integration or E2E tests — only unit tests~~ | ✅ Fixed | `npm run verify:prod` + `tests/unit/security/phase7-hardening.test.ts` (OAuth, MCP, concurrency, SSRF, cross-user isolation) |
| KI-06 | Clerk development keys (`pk_test_...`) still live on `https://reposoul.vercel.app/` | High | Switch Vercel Env Vars to claimed `pk_live_...` / `sk_live_...` and redeploy `main` |
| KI-07 | `generate_blueprint` can exceed Vercel 10s timeout | High | Phase 2 |
| KI-08 | ~~`list_workspaces` and `get_workspace_status` MCP tools are LOCAL_ONLY~~ | ✅ Fixed | Cloud DB versions (`workspaces-db.ts` + `tasks-db.ts`) ported to remote MCP with T04 ownership checks |
| KI-09 | No rate limiting on GitHub API calls per user | High | Phase 2 |
| KI-10 | Profile not found error not shown to user in dashboard | Low | Phase 5 |

---

## 14. Environment Variables Reference

### CLI and MCP server (`.env` in repo root)

| Variable | Required | Description |
|---|---|---|
| `GITHUB_TOKEN` | Recommended | GitHub PAT (`public_repo` scope) or OAuth token |
| `GITHUB_OAUTH_TOKEN` | Optional | Alternative OAuth token |
| `GROQ_API_KEY` | Optional | Groq API key for AI query understanding |
| `GROQ_MODEL` | Optional | Override Groq model (default: `openai/gpt-oss-20b`) |

### Web dashboard (`web/.env.local`)

| Variable | Required | Description |
|---|---|---|
| `NEXT_PUBLIC_CLERK_PUBLISHABLE_KEY` | ✅ Yes | Clerk publishable key (safe for browser) |
| `CLERK_SECRET_KEY` | ✅ Yes | Clerk secret key — **server-side only** |
| `NEXT_PUBLIC_CLERK_SIGN_IN_URL` | Yes | `/sign-in` |
| `NEXT_PUBLIC_CLERK_SIGN_UP_URL` | Yes | `/sign-up` |
| `NEXT_PUBLIC_CLERK_SIGN_IN_FALLBACK_REDIRECT_URL` | Yes | `/dashboard` |
| `NEXT_PUBLIC_CLERK_SIGN_UP_FALLBACK_REDIRECT_URL` | Yes | `/dashboard` |
| `NEXT_PUBLIC_SUPABASE_URL` | Cloud mode | `https://your-project.supabase.co` |
| `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY` / `NEXT_PUBLIC_SUPABASE_ANON_KEY` | Cloud mode | Supabase publishable/anon key (safe for browser) |
| `SUPABASE_SECRET_KEY` / `SUPABASE_SERVICE_ROLE_KEY` | Cloud mode | **Server-side only** — never expose |
| `GROQ_API_KEY` | Optional | AI query understanding (server-side only from Phase 1) |
| `GITHUB_TOKEN` | Optional | Fallback GitHub token when user has no OAuth token |
| `VERCEL` | Auto | Set to `1` by Vercel — do not set manually |

### Future (Phase 2+)

| Variable | Phase | Description |
|---|---|---|
| `MCP_SERVER_URL` | 2 | Public URL of the remote MCP endpoint |
| `MCP_RESOURCE_IDENTIFIER` | 3 | OAuth resource identifier for token audience |
| `OAUTH_ISSUER_URL` | 3 | Authorization server issuer URL |
| `OAUTH_SIGNING_PRIVATE_KEY` | 3 | RS256 JWK JSON or PKCS8 PEM (auto-generated locally in `~/.reposoul/oauth-jwk.json` if unset) |
| `OAUTH_TOKEN_ENCRYPTION_KEY` | 3 | Secret for AES-256-GCM encryption of per-user GitHub OAuth tokens in `profiles` |
| `OAUTH_SIGNING_KEY_REFERENCE` | 3 | Optional alias/reference for JWT signing key |
| `REDIS_URL` | 2 | Rate limiting and session cache |
| `SENTRY_DSN` | 7 | Error monitoring |

---

## 15. How to Run Locally

### Prerequisites

- Node.js ≥ 18 (v24 recommended)
- Git
- A GitHub account

### CLI

```bash
# Clone
git clone https://github.com/TejasRawool186/Reposoul
cd Reposoul

# Install
npm install

# Configure
cp .env.example .env
# Edit .env — add GITHUB_TOKEN

# Build
npm run build

# Use
npx reposoul hunt --language typescript --min-stars 500
npx reposoul analyze lodash/lodash
npx reposoul blueprint lodash/lodash
```

### Web dashboard

```bash
# In repo root — build the services the web app loads from dist/
npm run build

# In web/
cd web
npm install

# Configure
# Create web/.env.local from .env.example
# Minimum required: NEXT_PUBLIC_CLERK_PUBLISHABLE_KEY + CLERK_SECRET_KEY
# Optional: NEXT_PUBLIC_SUPABASE_URL + keys (for cloud/multi-user mode)

# Run
npm run dev
# → http://localhost:3000
```

### MCP server (local Kiro integration)

```bash
# Build first
npm run build

# Configure in .kiro/settings/mcp.json:
{
  "mcpServers": {
    "reposoul": {
      "command": "node",
      "args": ["dist/mcp/server.js"],
      "env": { "GITHUB_TOKEN": "${env:GITHUB_TOKEN}" }
    }
  }
}
```

### Apply Supabase migrations (optional — only for multi-user cloud mode)

```bash
# After creating a Supabase project:
psql $DATABASE_URL -f supabase/migrations/001_initial_schema.sql
psql $DATABASE_URL -f supabase/migrations/002_rls_helper.sql
psql $DATABASE_URL -f supabase/migrations/003_oauth_tables.sql
psql $DATABASE_URL -f supabase/migrations/004_tasks.sql
psql $DATABASE_URL -f supabase/migrations/005_local_agents.sql
```

### Run tests

```bash
npm test          # 523 unit tests
npm run typecheck # TypeScript check (CLI)
cd web; npx tsc --noEmit  # TypeScript check (web)
```
