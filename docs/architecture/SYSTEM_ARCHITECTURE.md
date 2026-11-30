# REPOSOUL — System Architecture

## Overview

REPOSOUL consists of two runtime layers built from a shared TypeScript service core:

1. **Hosted Web Workbench (`web/`):** Next.js 16 App Router dashboard for repository discovery, autopsy analysis, blueprint planning, user settings, and Clerk authentication. Compatible with Vercel Node.js serverless runtime for remote GitHub/AI operations.
2. **Local REPOSOUL Agent (`src/` → `dist/` + local `web/` server):** Node.js CLI (`reposoul`), 12-tool stdio MCP server (`dist/mcp/server.js`), and local workspace operations requiring filesystem, `simple-git`, `chokidar`, Kiro IDE launching, and build/test subprocesses.

```text
Developer Machine / Browser
  ├── Vercel-Hosted Web Workbench (web/)
  │     ├── Public & Auth Pages (/, /discover, /setup, /settings, /dashboard, ...)
  │     ├── Cloud-Compatible APIs (Node.js runtime)
  │     │     ├── POST /api/search          → GitHub REST search
  │     │     ├── POST /api/ai-search       → Groq intent + BOW embeddings + ranking
  │     │     ├── GET  /api/analyze         → Repository + dependency + ML analysis
  │     │     ├── GET  /api/blueprint       → Pure transformation revival blueprint
  │     │     └── GET  /api/validate        → Remote GitHub revival checks
  │     └── Local-Agent-Only APIs (return 503 LOCAL_AGENT_REQUIRED when VERCEL=1)
  │           ├── GET  /api/setup/check
  │           └── /api/workspaces/** (registry, diff, status, monitor, SSE events, open, validate, tools, release)
  │
  └── Local Machine (`src/` compiled to `dist/`)
        ├── CLI (`reposoul`) — 13 commands
        ├── MCP Server (`dist/mcp/server.js`) — 12 tools for Kiro IDE
        ├── Local Next.js Server (`cd web && npm run dev|start`) — full workspace parity
        └── Workspaces (`~/.reposoul/workspaces.json` + local repo clones)
```

---

## Core Service Layers (`src/services/`)

### Discovery Layer
- `QueryUnderstandingService` — NLP query parsing (`Groq` chat completion with deterministic regex fallback)
- `EmbeddingService` — Deterministic 256-dim bag-of-words embeddings
- `RepositoryRanker` — Weighted hybrid ranking (semantic + abandonment + revival + opportunity)
- `SemanticDiscoveryService` — End-to-end discovery pipeline

### Analysis & Blueprint Layer
- `RepositoryAnalyzer` — Abandonment, revival potential, community engagement, and market relevance scoring
- `DependencyAnalyzer` & `MultiLanguageAnalyzer` — npm, PyPI, crates.io, Go module proxy, and Maven Central inspection
- `ForkAnalyzer` — Active fork comparison and divergence tracking
- `OrganizationScanner` — Organization-wide tech-debt quantification
- `MLPredictor` / `MLTrainer` — Optional in-process linear/logistic models (`data/ml-models.json`)
- `BlueprintGenerator` & `BlueprintFormatter` — Deterministic blueprint synthesis (JSON / Markdown / text)

### Local Workspace, Monitoring & Validation Layer (Local Agent Only)
- `WorkspaceManager` — Shallow `simple-git` cloning + blueprint/onboarding scaffold generation
- `WorkspaceRegistry` — Atomic JSON persistence at `~/.reposoul/workspaces.json`
- `KiroLauncherService` — Kiro / VS Code detection and launch
- `WorkspaceMonitorService` — `chokidar` watcher, git status, and diff snapshots
- `WorkspaceEventService` — Bounded 100-event ring buffer + SSE `ReadableStream`
- `ValidationService` & `ToolIntegrationService` — Structural checks + explicit `execFile` build/test/lint/npm-audit/eslint runners
- `ContributionReportService` — Changed file stats and PR Markdown draft generation

### Runtime Boundary Helpers (`web/lib/`)
- `web/lib/reposoul-server.ts` — Centralized `getDistModule()` loader with path resolution (`../dist` or `./dist`)
- `web/lib/runtime.ts` — `isVercelServerless()` detection and structured `503 LOCAL_AGENT_REQUIRED` responses for local-only endpoints
- `web/lib/env.ts` — Safe server environment presence checks without exposing secrets
