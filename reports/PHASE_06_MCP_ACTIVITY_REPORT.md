# Phase 6 — MCP Activity Tools

**Completed:** November 2026  
**Status:** Complete  
**Tests added:** 32 (428 total, up from 396)

---

## Overview

Phase 6 extends the REPOSOUL MCP server from 5 tools to 12. The 7 new tools let Kiro
IDE report workspace activity — task lifecycle events (started, progress, completed,
failed) and validation results — back into the REPOSOUL event bus, where they appear
live in the Phase 5 dashboard. They also expose workspace listing and status queries
so Kiro can discover and inspect workspaces without touching the filesystem directly.

---

## New MCP Tools

All 7 tools are defined in `src/mcp/tools.ts` and handled in `src/mcp/handlers.ts`.
They are advertised to Kiro on `initialize` alongside the original 5.

### `list_workspaces`

Lists all REPOSOUL workspaces registered on this machine.

**Parameters (all optional):**
- `repository` — filter by `owner/repo` (case-insensitive)
- `status` — filter by `ready | cloning | error | missing`

**Returns:**
```json
{
  "total": 2,
  "workspaces": [
    { "id": "...", "repository": "owner/repo", "workspacePath": "...",
      "status": "ready", "hasClone": true, "hasBlueprint": true,
      "defaultBranch": "main", "headCommit": "abc123", "tags": [],
      "createdAt": "...", "lastAccessedAt": "..." }
  ]
}
```

### `get_workspace_status`

Returns a git + filesystem snapshot for a workspace.

**Parameters (one required):**
- `workspace_id` — UUID from `list_workspaces`
- `repository` — `owner/repo`; resolves to the most-recently-accessed workspace

**Returns:** `{ workspace: { id, repository, workspacePath, status }, git: WorkspaceStatusSnapshot }`

### `report_task_started`

Publishes a workspace event signalling that a revival task has begun.

**Parameters:** `workspace_id` (required), `task_title` (required), `task_id` (optional)  
**Returns:** `{ published: true, event: { id, type, detail, timestamp } }`  
**Event detail format:** `[STARTED] <task_title>`

### `report_task_progress`

Publishes a progress-update event for an in-progress task.

**Parameters:** `workspace_id` (required), `message` (required), `task_id` (optional)  
**Event detail format:** `[PROGRESS] <message>`

### `report_task_completed`

Publishes a task-completed event.

**Parameters:** `workspace_id` (required), `summary` (required), `task_id` (optional)  
**Event detail format:** `[COMPLETED] <summary>`

### `report_task_failed`

Publishes a task-failure event (type: `error`).

**Parameters:** `workspace_id` (required), `reason` (required), `task_id` (optional)  
**Event detail format:** `[FAILED] <reason>`

### `report_validation_result`

Runs or records validation checks and publishes the result.

**Parameters:**
- `workspace_id` (required)
- `checks` — pre-computed array of `{ name, pass, detail? }` (optional)
- `repository` — if `checks` is omitted, runs live REPOSOUL analysis against this repo

**Returns:**
```json
{
  "published": true,
  "score": 80,
  "passed": 4,
  "failed": 1,
  "allPassed": false,
  "checks": [...],
  "event": { "id": "...", "timestamp": "..." }
}
```

---

## Implementation Details

### `src/mcp/tools.ts`
7 new `McpTool` entries appended. The `checks` array item schema uses `{ type: 'object' }`
(the `McpPropertySchema.items` type constraint does not support nested object properties).

### `src/mcp/handlers.ts`
3 new imports: `WorkspaceRegistry`, `WorkspaceMonitorService`, `globalEventService`.

7 new public methods:
- `listWorkspaces` — `WorkspaceRegistry.reconcile()` + `list()` + optional filters
- `getWorkspaceStatus` — resolves workspace by id or repo name, calls `WorkspaceMonitorService.getStatus()`
- `reportTaskStarted` / `reportTaskProgress` / `reportTaskCompleted` / `reportTaskFailed` — `makeWorkspaceEvent()` + `globalEventService.push()`
- `reportValidationResult` — accepts pre-computed checks or runs live analysis; publishes result event

2 private helpers:
- `requireString(params, key)` — validates required string parameters
- `makeWorkspaceEvent(workspaceId, type, extra)` — builds a `WorkspaceEvent` with `crypto.randomUUID()`

Dispatch table extended with 7 new cases.

---

## Event Types Used

| Tool | Event type |
|---|---|
| `report_task_started` | `git_commit` |
| `report_task_progress` | `git_commit` |
| `report_task_completed` | `git_commit` |
| `report_task_failed` | `error` |
| `report_validation_result` (all pass) | `git_commit` |
| `report_validation_result` (any fail) | `error` |

Events are pushed to `globalEventService` and immediately delivered to any connected
SSE subscribers on the Phase 5 `/workspaces/[id]` detail page.

---

## Tests Added

| File | Tests before | Tests after | New tests |
|---|---|---|---|
| `tests/unit/services/mcp-handlers.test.ts` | 21 | 53 | +32 |

**Coverage added:**
- `listWorkspaces`: returns shape, calls reconcile, filters by repository, filters by status
- `getWorkspaceStatus`: throws on missing params, throws on unknown id, returns workspace+git, resolves by repository, throws when no workspace for repository
- `reportTaskStarted`: published shape, [STARTED] prefix, missing workspace_id, missing task_title, calls globalEventService.push
- `reportTaskProgress`: published shape, [PROGRESS] prefix, missing message
- `reportTaskCompleted`: published shape, [COMPLETED] prefix, missing summary
- `reportTaskFailed`: published shape, [FAILED] prefix, missing reason, event type is `error`
- `reportValidationResult`: throws without repository/checks, pre-computed checks, allPassed=true, publishes event, event has id
- `dispatch`: 7 new tool dispatch smoke tests, all-12-tools loop
- `REPOSOUL_TOOLS`: exports 12 tools, all Phase 6 names present, every tool has required shape

**Two bugs fixed during test run:**
1. `McpPropertySchema.items` does not allow nested `properties` — simplified to `{ type: 'object' }`
2. `vi.mock` insertion accidentally swallowed the outer `describe('McpHandlers', () => {` — restored

---

## MCP Tool Count

| Phase | Tools |
|---|---|
| Phase 5 (original) | 5 |
| Phase 6 (this phase) | +7 |
| **Total** | **12** |
