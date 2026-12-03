# REPOSOUL — Phase 5 Implementation Report
# Integration Management & Cloud Event Bus

**Phase:** 5  
**Date:** 2026-12-03  
**Tests before:** 508 / 508 unit  
**Tests after:** 511 / 511 unit + 5 / 5 live Phase 5 checks + 4 / 4 live Supabase `tasks` E2E checks PASSED (against production `next start`)  
**Build (CLI & web):** clean (`tsc` + `next build --webpack`, 54 routes)  
**Typecheck (CLI & web):** clean  

---

## 1. Phase Objective

1. Build the dashboard management layer (`/settings/integrations`, `/settings/security`, `/settings/devices`, plus `/settings/integrations/kiro` activity feed) and backing APIs (`GET /api/mcp-connections`, `DELETE /api/mcp-connections/[id]`, `GET /api/mcp-audit-logs`).
2. Port cloud versions of `list_workspaces`, `get_workspace_status`, `report_task_started`, `report_task_progress`, `report_task_completed`, `report_task_failed`, and `report_validation_result` to the remote MCP HTTP server (expanding remote MCP from 8 → 15 tools).
3. Replace the in-process `globalEventService` event bus for cloud task reporting with durable persistence in Supabase `tasks` table + Supabase Realtime Broadcast (`channel.httpSend()`), and update the workspace detail live feed (`useWorkspaceEvents`) to load durable task history and subscribe via Supabase Realtime (keeping SSE as local fallback).

---

## 2. Files Created

| File | Purpose |
|---|---|
| `supabase/migrations/004_tasks.sql` | Creates `tasks` table (`user_id`, `workspace_id`, `task_key`, `type`, `status`, `detail`, `metadata`), indexes, RLS policy, and adds `tasks` to `supabase_realtime` publication. |
| `web/lib/supabase-browser.ts` | Client-side Supabase Realtime helper using only `NEXT_PUBLIC_SUPABASE_URL` and `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY` / `NEXT_PUBLIC_SUPABASE_ANON_KEY`. |
| `web/lib/db/tasks-db.ts` | Dual-mode task event store + Realtime broadcaster (`channel.httpSend('workspace_event', event)` in cloud mode; `globalEventService` in local fallback). |
| `web/app/api/mcp-connections/route.ts` | `GET /api/mcp-connections` — lists all user OAuth grants with `'active' \| 'expired' \| 'revoked'` status. |
| `web/app/api/mcp-connections/[id]/route.ts` | `DELETE /api/mcp-connections/[id]` — revokes a specific grant owned by the authenticated user. |
| `web/app/api/mcp-audit-logs/route.ts` | `GET /api/mcp-audit-logs` — returns user-scoped append-only `mcp_audit_logs`. |
| `web/app/api/workspaces/[id]/tasks/route.ts` | `GET /api/workspaces/[id]/tasks` — returns durable cloud task history for an owned workspace. |
| `web/app/settings/integrations/page.tsx` | Integrations overview UI (Kiro IDE, GitHub OAuth, Local Agent, Security & Audit). |
| `web/app/settings/security/page.tsx` | Active sessions, per-connection revocation, and MCP tool audit log table. |
| `web/app/settings/devices/page.tsx` | Connected Devices page (Phase 6 Local Agent preparation). |
| `tests/unit/web/phase5-mcp-tools.test.ts` | 3 unit tests verifying scope mapping and enforcement for the 7 new cloud MCP tools. |

---

## 3. Files Modified

| File | Change |
|---|---|
| `web/lib/oauth/scopes.ts` | Added `workspaces:read`, `tasks:execute`, and `validation:run` to `REMOTE_MCP_SCOPES`. |
| `web/lib/oauth/store.ts` | Added `listUserMcpConnections()` and `listUserAuditLogs()` (scoped to user). |
| `web/lib/kiro-install.ts` | Expanded `REMOTE_MCP_TOOLS` from 8 to 15 tools across Discovery, Analysis, Blueprint, Workspaces, Tasks, and Validation. |
| `web/app/api/mcp/health/route.ts` | Updated `REMOTE_TOOLS` array to report all 15 tools. |
| `web/lib/mcp/cloud-handlers.ts` | Added `requireOwnedWorkspace()` ownership guard (T04 mitigation) and 7 handlers (`listWorkspaces`, `getWorkspaceStatus`, `reportTaskStarted`, `reportTaskProgress`, `reportTaskCompleted`, `reportTaskFailed`, `reportValidationResult`). |
| `web/lib/mcp/server-http.ts` | Registered all 7 new cloud tools on the Streamable HTTP `McpServer`. |
| `web/lib/use-workspace-events.ts` | Loads durable history from `/api/workspaces/[id]/tasks` and subscribes to Supabase Realtime `workspace:<id>` broadcast when configured; falls back to SSE when local. |
| `web/app/workspaces/[id]/page.tsx` | Displays `Realtime Live` vs `SSE Connected` status badge via `transportMode`. |
| `web/app/settings/integrations/kiro/page.tsx` | Added Recent Kiro Activity feed and navigation to `/settings/integrations` & `/settings/security`. |
| `web/app/settings/page.tsx` | Linked Control Room to `/settings/integrations`, `/settings/security`, and `/settings/devices`. |
| `tests/unit/web/kiro-install.test.ts` | Updated expected remote MCP tool list count from 8 to 15. |

---

## 4. Verification Results

- **Unit tests (`npm test`):** **511 / 511 passed** across 26 test files.
- **Typechecks:** `npm run typecheck` and `cd web; npx tsc --noEmit` both exited **0**.
- **Production build (`cd web; npm run build`):** `next build --webpack` exited **0**, building all 54 routes.
- **Live Phase 5 verification (`5 / 5` passed against `next start` + live Supabase):**
  1. `/api/mcp/health` reports `toolCount: 15` and Phase 5 scopes (`workspaces:read`, `tasks:execute`).
  2. `/settings/integrations`, `/settings/security`, `/settings/devices`, `/api/mcp-connections`, `/api/mcp-connections/[id]`, `/api/mcp-audit-logs`, and `/api/workspaces/[id]/tasks` all enforce Clerk authentication.
  3. Narrow-scope token (`repos:read`) receives `403 insufficient_scope` on `list_workspaces` (`scope="workspaces:read"`) and `report_task_started` (`scope="tasks:execute"`).
  4. MCP SDK `tools/list` returns 15 tools; `list_workspaces` returns only User A's workspace; `get_workspace_status` and `report_task_started` reject cross-user `workspace_id` (`wsB.id`) with `isError: true` (T04 verified).
  5. Revoking User A's `mcp_connections` row immediately rejects subsequent MCP requests with `401`.

---

## 5. Live Supabase `tasks` Verification

`supabase/migrations/004_tasks.sql` applied and verified end-to-end (`4 / 4` passed against production `next start`):
1. `tasks` table exists and responds cleanly.
2. `report_task_started`, `report_task_progress`, `report_task_completed`, `report_task_failed`, and `report_validation_result` all persist rows in `tasks` and broadcast via Supabase Realtime (`channel.httpSend()`).
3. `get_workspace_status` returns all 5 persisted task events in chronological order (`task_started`, `task_progress`, `task_completed`, `task_failed`, `validation_completed`).
4. Cross-user isolation on `tasks` confirmed (User B sees 0 rows).

