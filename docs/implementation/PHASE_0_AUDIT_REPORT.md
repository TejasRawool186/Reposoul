# REPOSOUL — Phase 0 Implementation Report
# Architecture Audit and Cloud Readiness

**Phase:** 0  
**Date:** 2026-12-02  
**Author:** Kiro (from source code inspection)  
**Repository:** https://github.com/TejasRawool186/Reposoul  
**Head commit at audit:** `559b0fb`  
**Tests at audit:** 496 passing, 0 failing  
**Build at audit:** `tsc` exits 0, `npm run typecheck` exits 0

---

## 1. Phase Objective

Inspect the entire REPOSOUL codebase, classify every service and MCP tool by cloud compatibility, trace all data flows and credential handling, identify security vulnerabilities, and produce the five architecture documents required before Phase 1 begins.

No code was changed during this phase. Every finding is based on reading actual source files.

---

## 2. Existing Code Inspected

| File / Directory | Lines read | Purpose |
|---|---|---|
| `src/services/github.ts` | Full | GitHub REST client |
| `src/services/analyzer.ts` | Full | Rule-based scoring engine |
| `src/services/dependency-analyzer.ts` | Full | npm / multi-ecosystem dependency health |
| `src/services/multi-language-analyzer.ts` | Full | Language dispatch |
| `src/services/language-analyzers/python-analyzer.ts` | Full | PyPI + OSV |
| `src/services/language-analyzers/rust-analyzer.ts` | Full | crates.io + RustSec |
| `src/services/language-analyzers/go-analyzer.ts` | Full | Go module proxy |
| `src/services/language-analyzers/java-analyzer.ts` | Full | Maven Central |
| `src/services/fork-analyzer.ts` | Full | Fork ecosystem comparison |
| `src/services/blueprint-generator.ts` | Full | Pure blueprint derivation |
| `src/services/blueprint-formatter.ts` | Full | Markdown/text formatting |
| `src/services/repository-ranker.ts` | Full | Hybrid scoring ranker |
| `src/services/embedding-service.ts` | Full | 256-dim BOW embeddings |
| `src/services/query-understanding.ts` | Full | Groq LLM + regex fallback |
| `src/services/semantic-discovery.ts` | Full | AI discovery orchestrator |
| `src/services/ml-trainer.ts` | Full | Linear/logistic regression |
| `src/services/ml-predictor.ts` | Full | Model loading + prediction |
| `src/services/organization-scanner.ts` | Full | Org/user tech-debt scanning |
| `src/services/saved-repo-service.ts` | Full | JSON persistence: saved repos |
| `src/services/search-history-service.ts` | Full | JSON persistence: search history |
| `src/services/workspace-registry.ts` | Full | JSON persistence: workspaces |
| `src/services/workspace-events.ts` | Full | In-process SSE event bus |
| `src/services/workspace-manager.ts` | Full | simple-git clone + scaffold |
| `src/services/workspace-monitor.ts` | Full | chokidar filesystem watcher |
| `src/services/kiro-launcher.ts` | Full | execFile: Kiro/VSCode detection |
| `src/services/validation-service.ts` | Full | execFile: build/test/lint |
| `src/services/contribution-report.ts` | Full | simple-git diff + PR draft |
| `src/services/tool-integration-service.ts` | Full | execFile: eslint/semgrep/etc. |
| `src/mcp/server.ts` | Full | MCP stdio transport |
| `src/mcp/handlers.ts` | Full | Tool dispatch + 12 handlers |
| `src/mcp/tools.ts` | Full | Tool definitions (schemas) |
| `src/reposoul.ts` | Full | ReposoulHunter orchestrator |
| `src/types/index.ts` | Full | All TypeScript interfaces |
| `web/app/api/` (all 18 routes) | Full | Next.js API routes |
| `web/lib/token-context.tsx` | Full | GitHub token storage |
| `web/app/layout.tsx` | Full | ClerkProvider + AppShell |
| `web/components/AppShell.tsx` | Full | Route-based chrome toggle |
| `web/.env.local` | Headers only (no secrets printed) | Active environment config |
| `.env` / `.env.example` | Full | Root env config |

---

## 3. Files Created in This Phase

| File | Purpose |
|---|---|
| `docs/architecture/CLOUD_LOCAL_BOUNDARY.md` | Service classification: 18 CLOUD_SAFE, 4 HYBRID, 6 LOCAL_ONLY |
| `docs/architecture/MCP_CAPABILITY_MATRIX.md` | All 12 MCP tools classified + 7 new tools specified |
| `docs/architecture/DATA_FLOW.md` | 10 data flows: tokens, search, analysis, blueprint, persistence, MCP, SSE |
| `docs/architecture/SECURITY_THREAT_MODEL.md` | 15 threats, STRIDE-classified, with priority matrix |
| `docs/implementation/PHASE_0_AUDIT_REPORT.md` | This document |

---

## 4. Files Modified in This Phase

None. Phase 0 is read-only.

---

## 5. Architecture Findings

### 5.1 Service inventory

| Classification | Count | Key services |
|---|---|---|
| CLOUD_SAFE | 18 | github, analyzer, dependency-analyzer, 4× language-analyzers, fork-analyzer, blueprint-generator, blueprint-formatter, repository-ranker, embedding-service, query-understanding, semantic-discovery, ml-trainer, ml-predictor, organization-scanner |
| HYBRID | 4 | saved-repo-service, search-history-service, workspace-registry, workspace-events |
| LOCAL_ONLY | 6 | workspace-manager, workspace-monitor, kiro-launcher, validation-service, contribution-report, tool-integration-service |

The 18 CLOUD_SAFE services form the core of what can be deployed to the remote MCP server immediately in Phase 2. No rewriting is required for these — they are already architecturally sound.

### 5.2 MCP transport

The current MCP server (`src/mcp/server.ts`) uses **stdio transport exclusively**. It reads from `process.stdin` via `readline` and writes to `process.stdout`. There is no HTTP server, no network socket, no port opened. The official MCP TypeScript SDK is not used — the protocol is implemented manually.

**This means:** The existing MCP server cannot be reached remotely. Phase 2 must build a new entry point using Streamable HTTP transport. The stdio server must remain untouched for local development.

### 5.3 Persistence layer

All user data is stored in three JSON files in `~/.reposoul/`:

```
~/.reposoul/workspaces.json        (WorkspaceRegistry)
~/.reposoul/saved-repos.json       (SavedRepoService)
~/.reposoul/search-history.json    (SearchHistoryService)
```

All three use an identical atomic write pattern: write to `<path>.<pid>.tmp`, then `fs.renameSync` to the target path. This is correct for single-process local use but incompatible with cloud deployments where:
- Multiple server instances cannot share a local file
- Files don't persist across serverless function invocations
- Files are not scoped per user

Phase 1 must migrate these to Supabase PostgreSQL.

### 5.4 Authentication state

Clerk is installed (`@clerk/nextjs` v7.10.10). `ClerkProvider` wraps the application in `layout.tsx`. GitHub OAuth is configured via Clerk. The middleware (`proxy.ts`) protects `/dashboard`, `/workspaces`, `/saved`, `/settings`, `/investigate/*`, `/blueprint/*`.

However, no Next.js API route currently calls `auth()` to verify the user identity server-side. All routes accept `x-github-token` header and use it directly with no ownership enforcement. This is correct for a single-user local tool but is a critical gap for multi-user cloud.

### 5.5 Groq integration status

`query-understanding.ts` calls `https://api.groq.com/openai/v1/chat/completions` with model `openai/gpt-oss-20b`. This is functional.

`embedding-service.ts` previously called Groq's embedding endpoint but that endpoint was removed from all Groq plans in November 2026. The code now always uses the deterministic 256-dim BOW fallback. The `isAvailable` property returns `true` unconditionally.

The Groq API key is currently passed from browser `localStorage` → `x-groq-api-key` request header → Next.js API route. This path must be replaced with a server-side environment variable in Phase 1.

### 5.6 Web API route inventory

| Route | Methods | Service called | Cloud-safe |
|---|---|---|---|
| `/api/search` | POST | GitHubService | ✅ |
| `/api/ai-search` | POST | SemanticDiscoveryService | ✅ (key must move server-side) |
| `/api/analyze` | GET | ReposoulHunter | ✅ |
| `/api/blueprint` | GET | ReposoulHunter | ✅ |
| `/api/validate` | GET | GitHubService + ValidationService | ⚠️ GitHub part only is cloud-safe |
| `/api/saved-repos` | GET/POST/DELETE | SavedRepoService | ⚠️ HYBRID — needs DB |
| `/api/search-history` | GET/POST/DELETE | SearchHistoryService | ⚠️ HYBRID — needs DB |
| `/api/workspaces` | GET/POST | WorkspaceRegistry | ⚠️ HYBRID — needs DB |
| `/api/workspaces/[id]` | GET/PATCH/DELETE | WorkspaceRegistry | ⚠️ HYBRID — needs DB |
| `/api/workspaces/[id]/status` | GET | WorkspaceMonitor | ❌ LOCAL_ONLY |
| `/api/workspaces/[id]/diff` | GET | WorkspaceMonitor | ❌ LOCAL_ONLY |
| `/api/workspaces/[id]/open` | GET/POST | KiroLauncher | ❌ LOCAL_ONLY |
| `/api/workspaces/[id]/monitor` | GET/POST | WorkspaceMonitor | ❌ LOCAL_ONLY |
| `/api/workspaces/[id]/events` | GET (SSE) | WorkspaceEventService | ❌ LOCAL_ONLY |
| `/api/workspaces/[id]/tools` | GET/POST | ToolIntegrationService | ❌ LOCAL_ONLY |
| `/api/workspaces/[id]/validate` | GET/POST | ValidationService | ❌ LOCAL_ONLY |
| `/api/workspaces/[id]/release` | GET | ContributionReport | ❌ LOCAL_ONLY |
| `/api/setup/check` | GET | Node/Git/Kiro detection | ❌ LOCAL_ONLY |

---

## 6. Database Changes

None in Phase 0. The target Supabase schema is specified in the masterplan (Section 8.1). Full design and migration creation is Phase 1 work.

---

## 7. Security Changes

One critical bug identified during audit. It existed before Phase 0 and was not introduced during this phase.

**T07 — `requireApproval: false` in validation route (CRITICAL)**

Location: `web/app/api/workspaces/[id]/validate/route.ts`  
The POST handler passes `requireApproval: false` to `ValidationService.run()`. This means clicking "Run Validation" in the web UI executes `npm run build`, `npm test`, and `eslint` against the cloned repository without any user confirmation. A malicious repository's `package.json` scripts would execute on the user's machine.

This bug must be fixed before the web dashboard is shared with any other user. The fix is a one-line change: `requireApproval: true`. The user must explicitly approve subprocess execution.

---

## 8. Tests Added

None in Phase 0. No code changes.

---

## 9. Commands Executed

```bash
# Verify baseline health before audit
cd d:\kraven
npm run build         # exit 0 — tsc compiles cleanly
npm run typecheck     # exit 0 — no source errors
npx vitest run        # 496 passed, 0 failed

# Directory inspection
Get-ChildItem src\services -Filter "*.ts" | Select-Object Name
Get-ChildItem src\mcp -Filter "*.ts" | Select-Object Name
Get-ChildItem web\app -Recurse -Filter "page.tsx"
Get-ChildItem web\app\api -Recurse -Filter "route.ts"

# Source reading (all files listed in §2 above)
# No write operations performed
```

---

## 10. Test Results

| Check | Result |
|---|---|
| `npm run build` | ✅ Exit 0 |
| `npm run typecheck` | ✅ Exit 0 |
| `npx vitest run` | ✅ 496 / 496 passed |
| Web typecheck (`npx tsc --noEmit` in `web/`) | ✅ 0 source errors |

---

## 11. Manual Verification

| Claim | Verified | Method |
|---|---|---|
| MCP transport is stdio only | ✅ | Read `src/mcp/server.ts` — `readline` on `process.stdin` |
| No HTTP server exists | ✅ | Grep for `http.createServer`, `express`, `fastify`, `@modelcontextprotocol/sdk` — none found |
| JSON files in `~/.reposoul/` | ✅ | Read persistence service constructors — all use `path.join(os.homedir(), '.reposoul', ...)` |
| Atomic writes (tmp+rename) | ✅ | Read `writeAll()` in all three persistence services |
| `requireApproval: false` bug | ✅ | Read `web/app/api/workspaces/[id]/validate/route.ts` |
| Groq key sent as header | ✅ | Read `/api/ai-search/route.ts` line: `req.headers.get('x-groq-api-key')` |
| No `auth()` calls in API routes | ✅ | Grep for `auth()` in `web/app/api/` — 0 results |
| Clerk installed + provider active | ✅ | Read `web/app/layout.tsx` — `ClerkProvider` present |
| Embedding service BOW-only | ✅ | Read `src/services/embedding-service.ts` — Groq path removed, `isAvailable` always true |

---

## 12. Known Limitations

1. **ML models are path-relative.** `data/ml-models.json` is read by `MLPredictor` relative to the process working directory. In cloud deployments this path will not exist. Models must be bundled at build time or served from an object store.

2. **No MCP SDK.** The MCP server implements JSON-RPC 2.0 manually. This is functional but means the server will not automatically benefit from protocol updates in the official `@modelcontextprotocol/sdk`. Phase 2 should adopt the SDK for Streamable HTTP transport.

3. **workspace-events singleton.** `globalEventService` is a process-level singleton exported from `workspace-events.ts`. It is imported directly by both `src/mcp/handlers.ts` and `web/app/api/workspaces/[id]/events/route.ts`. This tight coupling must be broken before the services are deployed to separate processes.

4. **No integration or E2E tests.** All 496 tests are unit tests. No test exercises a full request through a Next.js route. No test covers the MCP server's stdio protocol. This is a gap for Phase 2.

5. **Clerk development keys only.** `web/.env.local` contains `pk_test_` and `sk_test_` Clerk keys. These have strict usage limits and must not be used in production. Production keys require a claimed Clerk application and a verified domain.

6. **GitHub rate limits under shared token.** The root `.env` contains a single `GITHUB_TOKEN`. All web API requests and all MCP tool calls use this same token. The 5000 req/hour limit is shared across all activity. In a multi-user cloud this would exhaust quickly.

---

## 13. Unresolved Risks

| Risk | Impact | Resolution phase |
|---|---|---|
| Vercel timeout for long-running analysis | Medium — `analyze_repository` + `generate_blueprint` can take 15–30s | Phase 2 — durable task pattern or dedicated runtime |
| Kiro's exact OAuth client registration support | High — if Kiro doesn't support DCR, Phase 3 approach changes | Phase 3 — test against actual Kiro version before design |
| Supabase Realtime vs Redis for event bus | Medium — affects Phase 2 SSE architecture | Phase 2 — evaluate based on Supabase plan limits |
| ML model accuracy without training data | Low — fallback to rule-based scores | Acceptable for Phase 1–2 |
| `simple-git` subprocess security in Local Agent | Medium — git can follow symlinks, execute hooks | Phase 6 — disable git hooks in clone operations |

---

## 14. Acceptance Criteria Status

Per the masterplan Phase 0 exit criteria:

| Criterion | Status |
|---|---|
| Every existing MCP tool is classified | **IMPLEMENTED AND VERIFIED** — all 12 tools in MCP_CAPABILITY_MATRIX.md |
| Every local-only operation is identified | **IMPLEMENTED AND VERIFIED** — 6 LOCAL_ONLY services in CLOUD_LOCAL_BOUNDARY.md |
| Every cloud-compatible operation has a service contract | **IMPLEMENTED AND VERIFIED** — 18 CLOUD_SAFE services documented |
| No architectural assumptions remain unverified | **IMPLEMENTED AND VERIFIED** — all claims backed by source code reading |

---

## 15. Next Phase Recommendations

### Phase 1 — Identity and Database (recommended start immediately)

**Prerequisite actions before writing any Phase 1 code:**

1. Fix T07: change `requireApproval: false` → `requireApproval: true` in the validation route. One line. Do it now.
2. Remove `x-groq-api-key` header pattern. Move to `process.env.GROQ_API_KEY` in `/api/ai-search`. One file change.

**Phase 1 scope (in recommended order):**

1. Create Supabase project. Configure connection string in env.
2. Write migration 001: `profiles`, `repositories`, `search_history`, `workspaces` tables with RLS.
3. Update `SavedRepoService` to accept an abstract storage adapter. Implement Supabase adapter. Keep local JSON adapter for Local Agent.
4. Repeat for `SearchHistoryService` and `WorkspaceRegistry`.
5. Update all Next.js API routes to call `const { userId } = await auth()` from Clerk, then pass `userId` to the storage adapter. Every query must be `WHERE user_id = $userId`.
6. Write cross-user isolation tests: create two users, verify User A cannot read User B's data.
7. Confirm Clerk `afterSignOutUrl`, `forceRedirectUrl` point to correct routes.
8. Write migration 002: `mcp_connections`, `mcp_audit_logs`.

**What Phase 1 does NOT include:**
- Remote MCP server (Phase 2)
- OAuth for MCP (Phase 3)
- Any change to `src/mcp/server.ts`
- Any change to LOCAL_ONLY services

**Phase 1 completion test:**
A user signs in on Machine A, saves a repository. Signs in on Machine B. The saved repository appears. A second user account cannot see the first user's data.

---

## 16. Document Index

All Phase 0 deliverables:

```
docs/
  architecture/
    CLOUD_LOCAL_BOUNDARY.md      ← service classification (18/4/6)
    MCP_CAPABILITY_MATRIX.md     ← all 12 tools + 7 proposed + scope map
    DATA_FLOW.md                 ← 10 flows: current + target state
    SECURITY_THREAT_MODEL.md     ← 15 threats + priority matrix
  implementation/
    PHASE_0_AUDIT_REPORT.md      ← this document
```
