# REPOSOUL — Phase 4 Implementation Report
# One-Click Kiro Installation

**Phase:** 4  
**Date:** 2026-12-02  
**Tests before:** 504 / 504 unit  
**Tests after:** 508 / 508 unit + 4 / 4 live Phase 4 checks + 8 / 8 live Supabase E2E checks PASSED (against production `next start`)  
**Build (CLI & web):** clean (`tsc` + `next build --webpack`)  
**Typecheck (CLI & web):** clean  

---

## 1. Phase Objective

Provide a one-click **"Add RepoSoul to Kiro"** integration flow in the dashboard (`/settings/integrations/kiro`) that generates Kiro's official launch URL (`https://kiro.dev/launch/mcp/add` and `kiro://kiro.mcp/add`) without embedding any user credentials, tracks real OAuth connection states (`not_connected`, `link_opened`, `oauth_pending`, `connected`, `expired`, `revoked`, `error`) against `mcp_connections`, displays granted scopes and all 8 remote MCP tools, and supports instant revocation.

---

## 2. Files Created

| File | Purpose |
|---|---|
| `web/lib/kiro-install.ts` | Generates credential-free Kiro MCP launch URLs (`https://kiro.dev/launch/mcp/add` + `kiro://kiro.mcp/add`), validates URLs/patterns to prevent credential leakage, and defines `REMOTE_MCP_TOOLS` descriptors. |
| `web/lib/mcp/connection-state.ts` | 7-state Kiro connection state machine backed by `mcp_connections`, `oauth_refresh_tokens`, `oauth_authorization_codes` (dual-mode Supabase + local JSON fallback) plus transient pre-OAuth install attempt tracking. |
| `web/app/api/mcp-connection/route.ts` | Clerk-authenticated `GET / POST / DELETE` endpoint returning live connection state, tool permission status, credential-free install links, and disconnect/revoke actions. |
| `web/app/settings/integrations/kiro/page.tsx` | Kiro IDE integration page with one-click install button, automatic polling while `link_opened`/`oauth_pending`, granted scopes view, 8-tool permission grid, disconnect/revoke button, and manual `mcp.json` fallback. |
| `tests/unit/web/kiro-install.test.ts` | 4 unit tests verifying official Kiro launch URLs, zero-credential enforcement, rejection of unsafe URLs, and 8-tool metadata. |

---

## 3. Files Modified

| File | Change |
|---|---|
| `web/lib/oauth/store.ts` | Added `getUserOAuthConnectionSummary()` and `revokeAllUserMcpConnections()` supporting both Supabase and local JSON fallback. |
| `web/app/oauth/authorize/page.tsx` | Marks `oauth_pending` when the browser consent screen opens so the polling integration page updates immediately. |
| `web/app/api/oauth/authorize/route.ts` | Clears transient install attempt state on approval when `mcp_connections` row is created. |
| `web/app/settings/page.tsx` | Added **Integrations — Kiro IDE** section linking directly to `/settings/integrations/kiro`. |
| `web/app/setup/page.tsx` | Added **One-Click Remote MCP Setup (Recommended)** banner in Step 5 linking to `/settings/integrations/kiro`. |

---

## 4. Connection State Machine

| State | Trigger / Source | UI Behavior |
|---|---|---|
| `not_connected` | No rows in `mcp_connections` and no pending attempt | Shows **"Add RepoSoul to Kiro"** button |
| `link_opened` | `POST /api/mcp-connection { action: 'link_opened' }` | Shows **"Waiting for Kiro to confirm…"** and polls every 2s |
| `oauth_pending` | `/oauth/authorize` opened or unused `oauth_authorization_codes` row exists | Shows **"Authorize REPOSOUL in the browser window"** and polls every 2s |
| `connected` | Active `mcp_connections` row (`revoked_at IS NULL`) with valid refresh/access window | Green badge, last verified time, granted scopes, 8 tools grid, Disconnect button |
| `expired` | Active `mcp_connections` row without active refresh token past access TTL | Shows **"Session expired — Reconnect"** button |
| `revoked` | Latest `mcp_connections` row has `revoked_at` set (`DELETE /api/mcp-connection`) | Shows **"Disconnected"** + Add button |
| `error` | Explicit error reported via `POST /api/mcp-connection { action: 'error' }` | Actionable error + troubleshooting steps + Reset button |

---

## 5. Verification Results

- **Unit tests (`npm test`):** **508 / 508 passed** (25 test files, including 4 new tests in `tests/unit/web/kiro-install.test.ts`).
- **Typechecks:** `npm run typecheck` and `web/npx tsc --noEmit` both exited **0**.
- **Production build (`cd web; npm run build`):** `next build --webpack` exited **0**, building `/settings/integrations/kiro` and `/api/mcp-connection`.
- **Live checks against `next start`:**
  - `4 / 4` Phase 4 auth-protection checks passed (`/settings/integrations/kiro` redirects unauthenticated users to Clerk `/sign-in`; `GET/POST/DELETE /api/mcp-connection` reject unauthenticated callers).
  - `8 / 8` live Supabase E2E checks passed (Phase 1 isolation + Phase 3 OAuth/MCP persistence).

