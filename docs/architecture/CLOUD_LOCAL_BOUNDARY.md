# REPOSOUL — Cloud / Local Capability Boundary

**Version:** 1.0  
**Date:** 2026-12-02  
**Source:** Phase 0 audit of actual source code at `src/services/`

---

## 1. Purpose

This document classifies every REPOSOUL service by where it can safely run:

- **CLOUD_SAFE** — can run on a remote server without access to the user's machine
- **LOCAL_ONLY** — requires the user's local filesystem, local processes, or local hardware
- **HYBRID** — currently local but can be migrated to cloud with a data-layer change
- **DEPRECATED_PATH** — code exists but the feature is non-functional (Groq embeddings)

This classification drives Phase 1 (database), Phase 2 (remote MCP), and Phase 6 (Local Agent) architecture decisions.

---

## 2. Service Classification Table

| Service file | Classification | Reason | Cloud migration path |
|---|---|---|---|
| `github.ts` | **CLOUD_SAFE** | Pure axios HTTP calls to `api.github.com`. No filesystem, no subprocess. | None needed. Already cloud-safe. |
| `analyzer.ts` | **CLOUD_SAFE** | Calls `GitHubService` and `DependencyAnalyzer`. Pure scoring logic. No filesystem writes. | None needed. |
| `dependency-analyzer.ts` | **CLOUD_SAFE** | HTTP calls to npm registry, PyPI, crates.io, Maven. No filesystem. | None needed. |
| `multi-language-analyzer.ts` | **CLOUD_SAFE** | Dispatches to language-specific analyzers. All HTTP. | None needed. |
| `language-analyzers/python-analyzer.ts` | **CLOUD_SAFE** | HTTP to PyPI and OSV. | None needed. |
| `language-analyzers/rust-analyzer.ts` | **CLOUD_SAFE** | HTTP to crates.io and RustSec. | None needed. |
| `language-analyzers/go-analyzer.ts` | **CLOUD_SAFE** | HTTP to `proxy.golang.org`. | None needed. |
| `language-analyzers/java-analyzer.ts` | **CLOUD_SAFE** | HTTP to Maven Central. | None needed. |
| `fork-analyzer.ts` | **CLOUD_SAFE** | Uses `global fetch` to call GitHub API. No filesystem. | None needed. |
| `blueprint-generator.ts` | **CLOUD_SAFE** | Pure computation. No I/O. Takes analysis input, returns blueprint object. | None needed. |
| `blueprint-formatter.ts` | **CLOUD_SAFE** | Pure string formatting. No I/O. | None needed. |
| `repository-ranker.ts` | **CLOUD_SAFE** | Pure scoring function. No I/O. | None needed. |
| `embedding-service.ts` | **CLOUD_SAFE** | Pure computation (256-dim BOW). Groq HTTP path removed. In-memory cache only. | None needed. |
| `query-understanding.ts` | **CLOUD_SAFE** | HTTP to Groq API (chat completions). Falls back to regex if no key. | Move `GROQ_API_KEY` to server env var. Never pass via client header. |
| `semantic-discovery.ts` | **CLOUD_SAFE** | Orchestrates GitHub + embedding + ranker. All HTTP or pure computation. | None needed. |
| `ml-trainer.ts` | **CLOUD_SAFE** | In-process linear/logistic regression. Writes `data/ml-models.json` — acceptable for cloud if path is configurable. | Make model path configurable via env var or object store. |
| `ml-predictor.ts` | **CLOUD_SAFE** | Loads `data/ml-models.json`. Read-only. | Make model path configurable. |
| `organization-scanner.ts` | **CLOUD_SAFE** | Calls `GitHubService` public methods. All HTTP. | None needed. |
| `saved-repo-service.ts` | **HYBRID** | Writes `~/.reposoul/saved-repos.json` via `fs.writeFileSync`. Works locally, fails on stateless cloud. | Phase 1: replace with Supabase `repositories` table, scoped by `user_id`. |
| `search-history-service.ts` | **HYBRID** | Writes `~/.reposoul/search-history.json`. Same pattern as above. | Phase 1: replace with Supabase `search_history` table. |
| `workspace-registry.ts` | **HYBRID** | Writes `~/.reposoul/workspaces.json`. Checks `fs.existsSync` for path reconciliation. | Phase 1: metadata to Supabase `workspaces` table. Path-existence check stays in Local Agent. |
| `workspace-events.ts` | **HYBRID** | In-process `EventEmitter` + ring buffer + `ReadableStream` SSE. Stateful. Only works in a single-process environment. | Phase 2+: replace with Redis pub/sub or managed SSE broker for multi-instance cloud. |
| `workspace-manager.ts` | **LOCAL_ONLY** | Uses `simple-git` to clone repositories to local disk. Writes files to local filesystem. Requires a local Git binary. | Phase 6: Local Agent responsibility. Must not run in cloud. |
| `workspace-monitor.ts` | **LOCAL_ONLY** | Uses `chokidar` to watch local filesystem paths. Requires persistent process and local FS access. | Phase 6: Local Agent responsibility. |
| `kiro-launcher.ts` | **LOCAL_ONLY** | Uses `child_process.execFile` to spawn Kiro or VS Code executable. Requires local binary detection (`which`/`where`). | Phase 6: Local Agent responsibility. |
| `validation-service.ts` | **LOCAL_ONLY** | Uses `child_process.execFile` to run `npm build`, `npm test`, `eslint`, etc. in the cloned workspace. | Phase 6: Local Agent responsibility. Approval gate required. |
| `contribution-report.ts` | **LOCAL_ONLY** | Uses `simple-git` to read local git diff. Requires local cloned repository. | Phase 6: Local Agent responsibility. |
| `tool-integration-service.ts` | **LOCAL_ONLY** | Runs external tools (`eslint`, `semgrep`, `npm audit`) via `execFile` in local workspace. | Phase 6: Local Agent responsibility. |

---

## 3. Summary Counts

| Classification | Count | Services |
|---|---|---|
| CLOUD_SAFE | 18 | github, analyzer, dependency-analyzer, multi-language-analyzer, 4× language-analyzers, fork-analyzer, blueprint-generator, blueprint-formatter, repository-ranker, embedding-service, query-understanding, semantic-discovery, ml-trainer, ml-predictor, organization-scanner |
| HYBRID | 4 | saved-repo-service, search-history-service, workspace-registry, workspace-events |
| LOCAL_ONLY | 6 | workspace-manager, workspace-monitor, kiro-launcher, validation-service, contribution-report, tool-integration-service |

---

## 4. The Cloud/Local Boundary

```
┌─────────────────────────────────────────────────────────┐
│                   REPOSOUL CLOUD                        │
│                                                         │
│  ┌─────────────────────────────────────────────────┐   │
│  │  CLOUD_SAFE SERVICES (18)                       │   │
│  │  GitHub · Analyzer · DependencyAnalyzer         │   │
│  │  ForkAnalyzer · BlueprintGenerator              │   │
│  │  SemanticDiscovery · QueryUnderstanding         │   │
│  │  EmbeddingService · RepositoryRanker            │   │
│  │  MLTrainer · MLPredictor                        │   │
│  │  OrganizationScanner                            │   │
│  └─────────────────────────────────────────────────┘   │
│                                                         │
│  ┌─────────────────────────────────────────────────┐   │
│  │  HYBRID SERVICES (Phase 1 migration target)     │   │
│  │  SavedRepoService → Supabase repositories       │   │
│  │  SearchHistoryService → Supabase search_history │   │
│  │  WorkspaceRegistry → Supabase workspaces        │   │
│  │  WorkspaceEventService → Redis pub/sub          │   │
│  └─────────────────────────────────────────────────┘   │
└─────────────────────────────────────────────────────────┘

──────────────── BOUNDARY ─────────────────────────────────

┌─────────────────────────────────────────────────────────┐
│               REPOSOUL LOCAL AGENT                      │
│                                                         │
│  LOCAL_ONLY SERVICES (6)                                │
│  WorkspaceManager    — git clone                        │
│  WorkspaceMonitor    — chokidar fs watch                │
│  KiroLauncher        — execFile Kiro/VSCode             │
│  ValidationService   — execFile npm/eslint              │
│  ContributionReport  — simple-git diff                  │
│  ToolIntegration     — execFile security tools          │
└─────────────────────────────────────────────────────────┘
```

---

## 5. Architectural Rules Derived from This Classification

**Rule 1:** The Remote MCP server MUST NOT instantiate `WorkspaceManager`, `WorkspaceMonitorService`, `KiroLauncherService`, `ValidationService`, `ContributionReportService`, or `ToolIntegrationService`. These classes will not work in a cloud environment.

**Rule 2:** The Remote MCP server MAY instantiate all 18 CLOUD_SAFE services. These are the only services that belong in the Phase 2 remote MCP server.

**Rule 3:** The 4 HYBRID services must be refactored before Phase 2. Their data must come from a database, not from the local filesystem, for the cloud MCP to serve multiple users.

**Rule 4:** `workspace-events.ts` in its current form (in-process `EventEmitter`) cannot support multiple cloud instances. If SSE is required from the cloud MCP, a managed pub/sub layer (Redis Pub/Sub, Supabase Realtime) must replace it.

**Rule 5:** The existing `src/mcp/server.ts` stdio transport MUST remain unchanged and functional for local development. The cloud remote MCP is a new, separate entry point — not a replacement.

**Rule 6:** `query-understanding.ts` currently reads `GROQ_API_KEY` from `process.env`. In the cloud, this key must be a server-side secret. It must never be passed from the browser to a Next.js API route and forwarded server-side.

**Rule 7:** `ml-trainer.ts` and `ml-predictor.ts` write/read `data/ml-models.json` relative to the working directory. In cloud deployments, this path must be replaced with a configurable object-store reference or the models must be bundled at build time.

---

## 6. What This Means for Each Phase

| Phase | Boundary impact |
|---|---|
| **Phase 1 (Database)** | Migrate 3 HYBRID JSON services to Supabase. Keep local JSON as Local Agent fallback. |
| **Phase 2 (Remote MCP)** | Build new HTTP entry point using only CLOUD_SAFE services. Do not port LOCAL_ONLY tools. |
| **Phase 3 (OAuth)** | No boundary impact. Auth layer wraps the cloud MCP. |
| **Phase 6 (Local Agent)** | Build a separate Node.js process that runs LOCAL_ONLY services and communicates with the cloud via authenticated API. |
