# Phase 5 — Live Dashboard

**Completed:** November 2026  
**Status:** Complete  
**Tests added:** 19 (396 total, up from 377)

---

## Overview

Phase 5 delivers the user-facing side of live monitoring: a workspace detail page
(`/workspaces/[id]`) with six tabs that consume the SSE stream built in Phase 4.
Users can start and stop the filesystem watcher from the browser, see file changes
and git status in real time, run revival validation, review the event log, and follow
the release checklist.

---

## New Client-Side Hook

### `web/lib/use-workspace-events.ts` — `useWorkspaceEvents`

React hook that manages an SSE connection to `/api/workspaces/[id]/events`.

| Feature | Detail |
|---|---|
| Auto-connect | Opens connection on mount; closes on unmount |
| Connection states | `disconnected` → `connecting` → `connected` / `error` |
| Auto-reconnect | Configurable delay (default 3 s), can be disabled |
| Last-Event-ID | Tracked in a ref; browser sends it automatically on reconnect for seamless resume |
| Event ring | Bounded in-memory list (default 100 events); oldest dropped when full |
| Event types | Subscribes to all 9 `WorkspaceEventType` values via named `addEventListener` calls |
| `clearEvents()` | Empties the in-memory list (e.g. when switching workspaces) |
| `autoStart` option | Controls `?autoStart` query param sent to the SSE route |

---

## New Dashboard Page

### `web/app/workspaces/[id]/page.tsx`

Workspace detail page loaded at `/workspaces/<uuid>`.

**Structure:**
- Breadcrumb: Workspaces → repository name
- SSE connection indicator (colour-coded dot + state label + Reconnect button on error)
- 6-tab bar with animated active underline

**Data loaded on mount:**
- `GET /api/workspaces/[id]` — workspace metadata
- `GET /api/workspaces/[id]/status` — initial git status snapshot
- `GET /api/workspaces/[id]/monitor` — current watcher state

**Workspaces list page update:** added **Details** button linking to `/workspaces/[id]`.

---

## Six Tab Components (`web/components/workspace/`)

### OverviewTab
- Workspace metadata table (repo, path, status, clone, blueprint, tags)
- Git section: branch, HEAD, pending changes, snapshot timestamp
- Monitor control: animated pulse dot, Start/Stop button with loading state
- Quick links to Full Analysis and Revival Blueprint pages

### FilesTab
- Live activity list (file_added/changed/deleted/renamed events from SSE, most-recent first)
- Uncommitted diff panel: fetches `/api/workspaces/[id]/diff`, colour-coded entries with unified patch text, Refresh button

### GitTab
- Git status snapshot: branch, HEAD, pending count, colour-coded `git status --short` output
- Auto-refreshes when `git_commit` or `git_branch_changed` SSE events arrive
- Git events log (chronological, most-recent first)

### ValidationTab
- Run button that calls `/api/validate?repo=owner/repo`
- Score display (colour-coded 0–100)
- Per-check result list: name, pass/fail icon, severity badge, detail text

### TasksTab (Events Log)
- Full chronological event log from the SSE stream, most-recent first
- Shows type, path/detail, relative timestamp
- Empty state explains how to start the watcher

### ReleaseTab
- 6-step numbered checklist (blueprint review, validation, commit, fork, PR, update blueprint)
- Steps marked done based on available data (blueprint present, HEAD commit, etc.)
- Quick links: Fork on GitHub, Compare & PR, View Blueprint

---

## New API Routes

### `POST /api/workspaces/[id]/monitor`
Start or stop the filesystem watcher for a workspace.
- Body: `{ action: "start" | "stop" }`
- Returns `{ isWatching, action, workspaceId }`
- Creates and attaches a `WorkspaceMonitorService` to `globalEventService` on first start

### `GET /api/workspaces/[id]/monitor`
Check monitor state without side effects.
- Returns `{ isWatching, subscribers, workspaceId }`

### `GET /api/validate?repo=owner/repo`
Run REPOSOUL's 5 revival validation checks (license, revival score, stars, disabled, description).
- Returns `{ repository, score, checks[], passed, failed }`
- Accepts `x-github-token` header

---

## Tests Added

| File | Tests | Coverage area |
|---|---|---|
| `tests/unit/services/workspace-events-hook.test.ts` | 19 | SSE message format (event:/data:/id:, double-newline), all 9 event types round-trip, sinceId resume (skips old, replays new, unknown id), workspace isolation (buffered + live cross-workspace), subscriber lifecycle, `globalEventService` singleton |

**Total tests: 396 (was 377 before Phase 5)**  
All 396 pass. One fix applied during test run: replaced `toEndWith()` (not a Vitest
matcher) with `toMatch(/\n\n$/)`.

---

## Connection to Phase 4

Phase 5 is the client side of Phase 4's server infrastructure:

| Phase 4 (server) | Phase 5 (client) |
|---|---|
| `WorkspaceMonitorService` (chokidar) | `OverviewTab` start/stop button → `POST /monitor` |
| `WorkspaceEventService` SSE bus | `useWorkspaceEvents` hook → EventSource |
| `GET /api/workspaces/[id]/events` | SSE connection target in hook |
| `GET /api/workspaces/[id]/status` | `GitTab` status snapshot + `OverviewTab` git section |
| `GET /api/workspaces/[id]/diff` | `FilesTab` diff panel |

---

## Navigation

The full dashboard navigation chain is now:

```
/ (Discover)  →  /discover (AI Search)  →  /investigate/[owner]/[repo]
                                        →  /blueprint/[owner]/[repo]
/workspaces   →  /workspaces/[id]       →  tabs: Overview, Files, Git,
                                              Validation, Events, Release
```

Header links: **Discover**, **AI Search**, **Workspaces**
