# REPOSOUL — Architecture

## Overview

REPOSOUL is a local developer tool. The dashboard (Next.js) and the CLI run on the same
machine as the developer. There is no remote agent and no cloud file access.

```
Developer's machine
├── CLI (Node.js)              reposoul hunt / analyze / workspace / validate …
├── MCP server (Node.js)       dist/mcp/server.js — stdio JSON-RPC
├── Dashboard (Next.js)        web/ — http://localhost:3000
│   ├── API routes             /api/* — load from dist/ via createRequire
│   └── Browser                SSE streams, sessionStorage/localStorage
└── Workspaces                 ~/.reposoul/workspaces.json + local repo clones
```

## Layers

### Discovery layer
- `QueryUnderstandingService` — NLP → `SearchIntent` (Groq + regex fallback)
- `EmbeddingService` — text embeddings (Groq + 256-dim BOW fallback)
- `RepositoryRanker` — hybrid scoring: semantic + abandonment + revival + tech debt
- `SemanticDiscoveryService` — full pipeline orchestrator

### Analysis layer
- `RepositoryAnalyzer` — rule-based abandonment/revival/community scoring
- `DependencyAnalyzer` — npm/PyPI/crates.io/Maven dependency health
- `ForkAnalyzer` — fork ecosystem comparison
- `OrganizationScanner` — org-level tech debt metrics
- `MLPredictor` / `MLTrainer` — optional ML scoring blend

### Blueprint layer
- `BlueprintGenerator` — pure transformation, no I/O
- `BlueprintFormatter` — JSON / Markdown / text / report output

### Workspace layer
- `WorkspaceManager` — shallow-clone via simple-git, blueprint files
- `WorkspaceRegistry` — JSON persistence at `~/.reposoul/workspaces.json`
- `KiroLauncherService` — editor detection + workspace open

### Monitoring layer
- `WorkspaceMonitorService` — chokidar file watcher, `getStatus()`, `getDiff()`
- `WorkspaceEventService` — 100-event ring buffer, SSE `ReadableStream` factory

### Validation & release layer
- `ValidationService` — project-type detection + subprocess build/test/lint
- `ToolIntegrationService` — adapter registry (npm audit, ESLint)
- `ContributionReportService` — git diff summary + PR draft

### Persistence layer
- `SavedRepoService` — `~/.reposoul/saved-repos.json`
- `SearchHistoryService` — `~/.reposoul/search-history.json`
- All writes: atomic temp-file + rename pattern

### MCP layer
- `src/mcp/server.ts` — stdio JSON-RPC 2.0
- 12 tools: search, analyze, blueprint, forks, rate-limit, workspaces (7)

## Local/cloud boundary

| Component | Location | Access |
|---|---|---|
| Dashboard UI | Browser | localStorage / sessionStorage |
| Next.js API routes | Local Node.js process | Same machine as workspaces |
| Repository clones | Local filesystem | `WorkspacePath/repo/` |
| Workspace registry | `~/.reposoul/` | Local JSON files |
| GitHub API | Remote | GitHub REST (token from env/header) |
| Groq API | Remote | Per-request from server (key not stored) |

**There is no remote agent.** The dashboard does not access a different machine's
filesystem. All workspace operations (clone, monitor, validate) run on the machine
running the Next.js server.

## Data flow: Workspace creation

```
User: reposoul workspace owner/repo
  └─ ReposoulHunter.generateBlueprint()
       └─ RepositoryAnalyzer + DependencyAnalyzer + ForkAnalyzer
  └─ WorkspaceManager.prepare(repo, blueprint, outputDir)
       └─ simpleGit.clone(url, repoDir, ['--depth=1'])
       └─ Write blueprint.md, blueprint.json, WORKSPACE.md
       └─ Write .reposoul-workspace.json
  └─ WorkspaceRegistry.register(entry)
       └─ Atomic write to ~/.reposoul/workspaces.json
```

## Data flow: Live monitoring

```
Browser → GET /api/workspaces/[id]/events
  └─ WorkspaceMonitorService.start() → chokidar.watch(workspacePath)
  └─ globalEventService.createStream(workspaceId)
       └─ ReadableStream<Uint8Array> (SSE)
            ├─ event: connected
            ├─ Replay buffered events
            └─ Live fan-out as files change
```
