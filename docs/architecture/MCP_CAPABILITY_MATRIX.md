# REPOSOUL — MCP Capability Matrix

**Version:** 1.0  
**Date:** 2026-12-02  
**Source:** Phase 0 audit of `src/mcp/handlers.ts`, `src/mcp/tools.ts`, `src/mcp/server.ts`

---

## 1. Purpose

This document classifies all 12 existing MCP tools by:

- Current transport and execution environment
- Cloud compatibility
- Service dependencies
- Required OAuth scope (target state)
- Approval requirement
- Target deployment (cloud MCP server vs. Local Agent MCP)

---

## 2. Current MCP Server Facts (from source inspection)

| Property | Value |
|---|---|
| Transport | **stdio** — `readline` on `process.stdin`, writes to `process.stdout` |
| Protocol | JSON-RPC 2.0, manual implementation (no official MCP SDK used) |
| Auth | None — token read from `GITHUB_TOKEN` env var at startup |
| Multi-user | No — single process, single token, single machine |
| Session state | None — stateless per-request dispatch |
| HTTP server | **Does not exist** |
| Remote access | **Not possible** in current form |
| Kiro connection | Local only via `.kiro/settings/mcp.json` with `command: "node"` |

The existing server is entirely local. Zero lines of Streamable HTTP transport exist in the codebase today.

---

## 3. Tool Classification Matrix

### Tool 1: `search_repositories`

| Property | Value |
|---|---|
| **Handler** | `McpHandlers.searchRepositories()` |
| **Services called** | `GitHubService.searchRepositories()` |
| **External I/O** | HTTP → `api.github.com` |
| **Filesystem** | None |
| **Child process** | None |
| **Current cloud-safe** | ✅ Yes |
| **Target deployment** | Cloud MCP server |
| **Required scope** | `repos:read` |
| **Approval required** | No |
| **Rate limit concern** | Yes — consumes GitHub API quota |
| **Phase 2 action** | Port as-is to remote MCP |

---

### Tool 2: `analyze_repository`

| Property | Value |
|---|---|
| **Handler** | `McpHandlers.analyzeRepository()` |
| **Services called** | `ReposoulHunter.analyzeRepository()` → `RepositoryAnalyzer`, `GitHubService`, `DependencyAnalyzer`, `MLPredictor` |
| **External I/O** | HTTP → GitHub API + npm/PyPI/crates.io/Maven |
| **Filesystem** | Reads `data/ml-models.json` (optional, non-critical) |
| **Child process** | None |
| **Current cloud-safe** | ✅ Yes (ml-models.json read is optional) |
| **Target deployment** | Cloud MCP server |
| **Required scope** | `analysis:run` |
| **Approval required** | No |
| **Rate limit concern** | Yes — multiple GitHub API calls per invocation |
| **Phase 2 action** | Port to remote MCP. Make ml-models.json path configurable via env var. |

---

### Tool 3: `generate_blueprint`

| Property | Value |
|---|---|
| **Handler** | `McpHandlers.generateBlueprint()` |
| **Services called** | `ReposoulHunter.generateBlueprint()` → `RepositoryAnalyzer`, `BlueprintGenerator`, `BlueprintFormatter` |
| **External I/O** | HTTP → GitHub API (via analysis) |
| **Filesystem** | None |
| **Child process** | None |
| **Current cloud-safe** | ✅ Yes |
| **Target deployment** | Cloud MCP server |
| **Required scope** | `blueprints:generate` |
| **Approval required** | No |
| **Rate limit concern** | Yes — full analysis runs before blueprint generation |
| **Long-running** | Yes — may take 10–30 seconds for complex repos |
| **Phase 2 action** | Port to remote MCP. Consider durable task pattern for Vercel timeout limits. |

---

### Tool 4: `analyze_forks`

| Property | Value |
|---|---|
| **Handler** | `McpHandlers.analyzeForks()` |
| **Services called** | `ForkAnalyzer.analyzeForks()` → `global fetch` → GitHub API |
| **External I/O** | HTTP → `api.github.com` (fork list + per-fork metadata) |
| **Filesystem** | None |
| **Child process** | None |
| **Current cloud-safe** | ✅ Yes |
| **Target deployment** | Cloud MCP server |
| **Required scope** | `analysis:run` |
| **Approval required** | No |
| **Rate limit concern** | Yes — fetches up to 50 fork records |
| **Phase 2 action** | Port as-is to remote MCP |

---

### Tool 5: `get_rate_limit`

| Property | Value |
|---|---|
| **Handler** | `McpHandlers.getRateLimit()` |
| **Services called** | `GitHubService.getRateLimit()` |
| **External I/O** | HTTP → `api.github.com/rate_limit` |
| **Filesystem** | None |
| **Child process** | None |
| **Current cloud-safe** | ✅ Yes |
| **Target deployment** | Cloud MCP server |
| **Required scope** | `repos:read` |
| **Approval required** | No |
| **Phase 2 action** | Port as-is. In cloud mode, rate limit applies per server token, not per user — document this clearly. |

---

### Tool 6: `list_workspaces`

| Property | Value |
|---|---|
| **Handler** | `McpHandlers.listWorkspaces()` |
| **Services called** | `WorkspaceRegistry` (reads `~/.reposoul/workspaces.json`), calls `registry.reconcile()` which calls `fs.existsSync` |
| **External I/O** | None |
| **Filesystem** | ✅ **Reads and writes** `~/.reposoul/workspaces.json` |
| **Child process** | None |
| **Current cloud-safe** | ❌ No — requires local filesystem |
| **Target deployment** | **Local Agent MCP** only |
| **Required scope** | `workspaces:read` |
| **Approval required** | No |
| **Phase 2 action** | **Do not port to remote MCP.** In Phase 1, workspace metadata migrates to Supabase. A new cloud version of this tool will query the database scoped to the authenticated user. The local version remains for Local Agent. |
| **Phase 6 action** | Local Agent exposes this tool, reading from `workspaces.json` and reporting path-existence status |

---

### Tool 7: `get_workspace_status`

| Property | Value |
|---|---|
| **Handler** | `McpHandlers.getWorkspaceStatus()` |
| **Services called** | `WorkspaceRegistry` (filesystem), `WorkspaceMonitorService.getStatus()` (chokidar, `simple-git`) |
| **External I/O** | None |
| **Filesystem** | ✅ Reads `~/.reposoul/workspaces.json`, reads workspace directory, runs `git status` |
| **Child process** | Indirectly — `simple-git` spawns `git` subprocess |
| **Current cloud-safe** | ❌ No — requires local Git binary and local workspace path |
| **Target deployment** | **Local Agent MCP** only |
| **Required scope** | `workspaces:read` |
| **Approval required** | No |
| **Phase 2 action** | **Do not port to remote MCP.** Cloud equivalent will return Supabase workspace metadata only (no git status). Full git status requires Local Agent. |
| **Phase 6 action** | Local Agent runs this tool against the actual cloned repository |

---

### Tool 8: `report_task_started`

| Property | Value |
|---|---|
| **Handler** | `McpHandlers.reportTaskStarted()` |
| **Services called** | `globalEventService.push()` — in-memory `EventEmitter` ring buffer |
| **External I/O** | None |
| **Filesystem** | None |
| **Child process** | None |
| **Current cloud-safe** | ⚠️ **Partial** — stateless execution is fine, but `globalEventService` is in-process only. Events are lost if the process restarts. SSE subscribers in a different process will not receive them. |
| **Target deployment** | Cloud MCP server (with pub/sub replacement) |
| **Required scope** | `tasks:execute` |
| **Approval required** | No |
| **Phase 2 action** | Port execution logic. Replace `globalEventService.push()` with a durable event write (Supabase `tasks` table + Supabase Realtime or Redis Pub/Sub). |

---

### Tool 9: `report_task_progress`

| Property | Value |
|---|---|
| **Handler** | `McpHandlers.reportTaskProgress()` |
| **Services called** | `globalEventService.push()` |
| **External I/O** | None |
| **Filesystem** | None |
| **Child process** | None |
| **Current cloud-safe** | ⚠️ Partial — same in-process limitation as `report_task_started` |
| **Target deployment** | Cloud MCP server (with pub/sub replacement) |
| **Required scope** | `tasks:execute` |
| **Approval required** | No |
| **Phase 2 action** | Same as `report_task_started` |

---

### Tool 10: `report_task_completed`

| Property | Value |
|---|---|
| **Handler** | `McpHandlers.reportTaskCompleted()` |
| **Services called** | `globalEventService.push()` |
| **Current cloud-safe** | ⚠️ Partial |
| **Target deployment** | Cloud MCP server (with pub/sub replacement) |
| **Required scope** | `tasks:execute` |
| **Approval required** | No |
| **Phase 2 action** | Same as `report_task_started` |

---

### Tool 11: `report_task_failed`

| Property | Value |
|---|---|
| **Handler** | `McpHandlers.reportTaskFailed()` |
| **Services called** | `globalEventService.push()` |
| **Current cloud-safe** | ⚠️ Partial |
| **Target deployment** | Cloud MCP server (with pub/sub replacement) |
| **Required scope** | `tasks:execute` |
| **Approval required** | No |
| **Phase 2 action** | Same as `report_task_started` |

---

### Tool 12: `report_validation_result`

| Property | Value |
|---|---|
| **Handler** | `McpHandlers.reportValidationResult()` |
| **Services called** | If `checks` array provided: `globalEventService.push()` only. If `repository` provided: `ReposoulHunter.analyzeRepository()` + `globalEventService.push()` |
| **External I/O** | Optional HTTP → GitHub API (when no pre-computed checks are given) |
| **Filesystem** | None |
| **Child process** | None |
| **Current cloud-safe** | ⚠️ Partial — analysis path is cloud-safe, event push is in-process only |
| **Target deployment** | Cloud MCP server (with pub/sub replacement) |
| **Required scope** | `validation:run` |
| **Approval required** | No (GitHub analysis only — does not run local build/test) |
| **Phase 2 action** | Port. Replace event push with durable write. |

---

## 4. Summary: Remote MCP Tool Availability

| Tool | Phase 2 Remote MCP | Phase 6 Local Agent | Notes |
|---|---|---|---|
| `search_repositories` | ✅ Port as-is | Optional | |
| `analyze_repository` | ✅ Port as-is | Optional | Long-running — consider task pattern |
| `generate_blueprint` | ✅ Port as-is | Optional | Long-running — consider task pattern |
| `analyze_forks` | ✅ Port as-is | Optional | |
| `get_rate_limit` | ✅ Port as-is | Optional | Cloud rate limit is per-server-token |
| `list_workspaces` | ❌ Cloud version needs DB | ✅ Local version unchanged | Two separate implementations |
| `get_workspace_status` | ❌ Metadata only from DB | ✅ Full git status | Two separate implementations |
| `report_task_started` | ✅ With pub/sub | ✅ With pub/sub | Needs durable event layer |
| `report_task_progress` | ✅ With pub/sub | ✅ With pub/sub | Needs durable event layer |
| `report_task_completed` | ✅ With pub/sub | ✅ With pub/sub | Needs durable event layer |
| `report_task_failed` | ✅ With pub/sub | ✅ With pub/sub | Needs durable event layer |
| `report_validation_result` | ✅ With pub/sub | ✅ Full local validation | Cloud = GitHub analysis only |

**Phase 2 remote MCP will expose 10 tools** (5 immediately, 4 task-reporting after pub/sub, 1 `get_rate_limit`).  
`list_workspaces` and `get_workspace_status` require database integration before a cloud version is viable.

---

## 5. New Tools Required for Production (not yet implemented)

The masterplan proposes these additional tools beyond the current 12:

| Proposed tool | Category | Prerequisite | Notes |
|---|---|---|---|
| `search_repositories_semantic` | Discovery | Phase 2 | Wraps `SemanticDiscoveryService`. Already implemented as `/api/ai-search` web route. |
| `get_repository_health` | Investigation | Phase 2 | Extends `analyze_repository` with dependency health detail. |
| `get_revival_recommendations` | Intelligence | Phase 2 | Extracts `recommendations[]` from existing analysis. |
| `save_repository` | Saved data | Phase 1 (DB) | Calls `SavedRepoService` — needs Supabase migration first. |
| `list_saved_repositories` | Saved data | Phase 1 (DB) | Same. |
| `get_search_history` | Saved data | Phase 1 (DB) | Calls `SearchHistoryService` — needs Supabase migration first. |
| `validate_workspace` | Validation | Phase 6 | Calls `ValidationService` — LOCAL_ONLY. Requires explicit user approval. |

---

## 6. OAuth Scope Map

| Scope | Tools that require it |
|---|---|
| `repos:read` | `search_repositories`, `get_rate_limit`, `get_repository_health` |
| `analysis:run` | `analyze_repository`, `analyze_forks`, `get_revival_recommendations` |
| `blueprints:generate` | `generate_blueprint` |
| `repos:write` | `save_repository` |
| `workspaces:read` | `list_workspaces`, `get_workspace_status` |
| `workspaces:manage` | (future: create/delete workspace records) |
| `tasks:execute` | `report_task_started`, `report_task_progress`, `report_task_completed`, `report_task_failed` |
| `validation:run` | `report_validation_result`, `validate_workspace` |
| `release:prepare` | (future: contribution report, PR draft) |

---

## 7. Approval Policy

| Category | Approval required | Reason |
|---|---|---|
| Read-only GitHub data | No | No side effects |
| Analysis + blueprints | No | No side effects |
| Save/delete user data | No | User-owned data, scoped |
| Task lifecycle reporting | No | Reporting only |
| Validation (GitHub analysis) | No | No side effects |
| **Validation (run build/test/lint)** | **Yes** | Executes code on local machine |
| **Workspace clone** | **Yes** | Writes to local filesystem |
| **Open in editor** | **Yes** | Spawns local process |
| **Release / PR creation** | **Yes** | Writes to external service |
