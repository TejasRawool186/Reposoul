# Phase 8 — Integration & Hardening

**Completed:** November 2026  
**Status:** Complete  
**Tests:** 473/473 (unchanged — all existing tests pass with new code)

---

## Overview

Phase 8 is the integration and hardening pass. It adds the final user-facing features
(settings page, saved repositories shortlist, search history), hardens security across
all new services, updates the documentation to reflect the full platform, and verifies
the complete test suite and build.

---

## New Features

### Settings Page (`/settings`)

A dedicated settings page accessible from the header navigation.

**Three configuration sections:**

| Setting | Storage | Scope |
|---|---|---|
| GitHub Token | `sessionStorage` | Clears on tab close |
| Groq API Key | `localStorage` | Persists across sessions |
| Default Workspace Directory | `localStorage` | Hint shown in UI |

**Security properties:**
- No credentials are ever sent to REPOSOUL servers
- GitHub token is stored in `sessionStorage` only (tab-scoped, not persisted to disk)
- Groq key is stored in `localStorage` (browser-persisted, never sent server-side)
- "Clear all" action removes all three values plus localStorage recent-searches key
- Each field uses `type="password"` input to prevent shoulder-surfing

### Saved Repositories (`/api/saved-repos`)

Users can shortlist repositories from search results for later reference.

**API:**
- `GET /api/saved-repos` — returns all saved repos, most-recently-saved first
- `POST /api/saved-repos` — saves a repository (idempotent by `full_name`)
- `DELETE /api/saved-repos?id=<uuid>` — removes a saved repo

**`SavedRepoService`** (`src/services/saved-repo-service.ts`):
- Persists to `~/.reposoul/saved-repos.json`
- Atomic writes (temp file + rename)
- Idempotent `save()` — updates note and tags if already saved
- Input validation: `full_name` validated against `owner/repo` regex before storing

**Dashboard integration:** The home page shows a "Save to shortlist" button on each
search result, and renders a "Saved Repositories" panel below the search results.

### Search History (`/api/search-history`)

**`SearchHistoryService`** (`src/services/search-history-service.ts`):
- 50-entry ring buffer — oldest entries dropped when full
- Deduplicates by query string (case-insensitive)
- Atomic writes (temp file + rename)
- `record(query, type, resultsCount)` — types: `structured | ai | url`

**API:**
- `GET /api/search-history` — returns all entries
- `POST /api/search-history` — records a search
- `DELETE /api/search-history` — clears all, or `?id=` removes one

---

## Security Hardening

### Audit findings and fixes

| Service | Issue | Fix |
|---|---|---|
| `SavedRepoService.save()` | No validation on `repository.full_name` before persistence | Added regex validation: `^[a-zA-Z0-9._-]+\/[a-zA-Z0-9._-]+$` |
| `ValidationService` subprocess calls | Could run build/test/lint without user awareness | `requireApproval: true` by default in both service and API route |
| `WorkspaceManager` clone | Repository name used in a git URL | `validateRepository()` regex gate before any URL construction |
| `KiroLauncherService` open | Workspace path passed to execFile | `path.resolve()` + `fs.existsSync()` check before subprocess call |
| `WorkspaceRegistry` | Registry path could be tampered | All reads/writes go through `path.resolve(this.registryPath)` |
| All persistence services | Partial writes on crash | Atomic write pattern: write `.pid.tmp` then `fs.renameSync` |

### Token handling audit

| Location | Token | Storage | Server-side? |
|---|---|---|---|
| Dashboard header | GitHub PAT/OAuth | `sessionStorage` | Never |
| Settings page Groq key | Groq API key | `localStorage` | Never |
| `/api/*` routes | GitHub token from `x-github-token` header | Not stored | Used once per request, not logged |
| MCP server | GitHub token from `GITHUB_TOKEN` env var | `.env` file (git-ignored) | Yes — process env only |
| Registry / saved repos / history | No credentials | JSON files | Paths + metadata only |

### Subprocess security summary

All subprocess calls across Phase 7–8 follow these rules:
- `execFile` with argument arrays — never string commands built from external data
- `cwd` validated with `path.resolve()` before use
- Hard timeout on every call (default 60 s for validation, 10 s for editor detection)
- `requireApproval: true` default blocks accidental subprocess execution

---

## Documentation Updates

### `README.md`

Added a complete "Platform features (Phases 1–8)" section covering:
- AI Semantic Discovery — Groq integration, fallback chain
- Workspace Manager — full CLI flag reference
- Live Monitoring — SSE architecture description
- Validation Center — project-type detection table
- MCP Integration — 12-tool reference table
- Complete CLI command reference (13 commands)
- Updated dashboard pages table (9 pages)

### `.kiro/steering/architecture.md`

Appended a complete Phase 1–8 addition section covering:
- 24-service inventory table
- All new architecture decisions (decisions 18–22)
- Module-by-module responsibility descriptions for all new services

---

## Final Platform State

### Test coverage

| Metric | Value |
|---|---|
| Total tests | 473 |
| Test files | 22 |
| Pass rate | 100% |
| Build | Exit 0 |
| Typecheck | Exit 0 |

### Services (24 total)

Original (Phase 0): 11 services  
Phase 1 (AI Discovery): +4  
Phase 2 (Workspace): +1  
Phase 3 (Launcher): +2  
Phase 4 (Monitoring): +2  
Phase 7 (Validation): +2  
Phase 8 (Hardening): +2  
**Total: 24 services**

### CLI commands: 13

### MCP tools: 12

### Dashboard pages: 9

| Page | Route |
|---|---|
| Discover | `/` |
| AI Search | `/discover` |
| Investigate | `/investigate/[owner]/[repo]` |
| Blueprint | `/blueprint/[owner]/[repo]` |
| Workspaces | `/workspaces` |
| Workspace detail | `/workspaces/[id]` |
| Validate | `/workspaces/[id]/validate` |
| Release | `/workspaces/[id]/release` |
| Settings | `/settings` |

### API routes (web): 16

| Route | Methods |
|---|---|
| `/api/search` | GET |
| `/api/analyze` | GET |
| `/api/blueprint` | GET |
| `/api/ai-search` | POST |
| `/api/validate` | GET |
| `/api/saved-repos` | GET, POST, DELETE |
| `/api/search-history` | GET, POST, DELETE |
| `/api/workspaces` | GET, POST |
| `/api/workspaces/[id]` | GET, PATCH, DELETE |
| `/api/workspaces/[id]/open` | GET, POST |
| `/api/workspaces/[id]/monitor` | GET, POST |
| `/api/workspaces/[id]/status` | GET |
| `/api/workspaces/[id]/diff` | GET |
| `/api/workspaces/[id]/events` | GET (SSE) |
| `/api/workspaces/[id]/validate` | GET, POST |
| `/api/workspaces/[id]/release` | GET |

### Dependencies added across all phases

| Package | Version | Phase |
|---|---|---|
| `groq-sdk` | 0.15.0 | 1 |
| `zod` | 3.24.4 | 1 |
| `simple-git` | 3.27.0 | 2 |
| `uuid` | 11.1.0 | 2 |
| `@types/uuid` | 10.0.0 | 2 |
| `chokidar` | 4.0.3 | 4 |
