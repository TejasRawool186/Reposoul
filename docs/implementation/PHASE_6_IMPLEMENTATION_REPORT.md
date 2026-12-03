# REPOSOUL — Phase 6 Implementation Report
# Optional Local Agent

**Phase:** 6  
**Date:** 2026-12-03  
**Tests before:** 511 / 511 unit  
**Tests after:** 523 / 523 unit + 5 / 5 live local-fallback checks + 4 / 4 live Supabase `005` E2E checks PASSED (against production `next start`)  
**Build (CLI & web):** clean (`tsc` + `next build --webpack`, 60 routes)  
**Typecheck (CLI & web):** clean  
**SQL migration:** `supabase/migrations/005_local_agents.sql` applied & verified live on Supabase

---

## 1. Phase Objective

Build an optional standalone Local Agent (`reposoul agent`) for the user's workstation that executes `LOCAL_ONLY` operations — safe git cloning, `chokidar` file monitoring, Kiro IDE launching, and approved workspace validation — while keeping all cloud REPOSOUL capabilities and remote Kiro MCP (15 tools) functioning independently with no agent installed.

---

## 2. Files Created

| File | Purpose |
|---|---|
| `supabase/migrations/005_local_agents.sql` | Creates `local_agents`, `local_agent_sessions`, `local_agent_pairing_codes`, and `local_agent_commands` tables with indexes, RLS policies, and `updated_at` trigger. |
| `src/agent/path-guard.ts` | Canonical path confinement (`WORKSPACE_DIR_ALLOWLIST`), `resolveCanonicalPath()`, symlink resolution (`fs.realpathSync`), `assertPathInAllowlist()`, `assertValidRepoSlug()`. |
| `src/agent/device-auth.ts` | OS keychain credential storage (`WindowsDpapiBackend` via CurrentUser DPAPI, `MacKeychainBackend`, `LinuxSecretToolBackend`), `DeviceAuthStore` (`load`, `save`, `clear`, `rotate`). |
| `src/agent/pairing.ts` | Device capability detection (`detectAgentCapabilities()` checking `git` and `KiroLauncherService`) and 6-character, 60-second pairing flow (`pairLocalAgent()`). |
| `src/agent/workspace-bridge.ts` | `WorkspaceBridge` bridging `WorkspaceMonitorService` events to `POST /api/agent/events`, polling `GET /api/agent/workspace` for `clone`/`open_kiro`/`validate` commands, enforcing allowlist & `approveValidation` gate, and stopping immediately on HTTP `401`. |
| `src/agent/mcp-local.ts` | Optional local stdio MCP server (`list_local_workspaces`, `get_local_workspace_status`, `open_in_kiro`, `validate_workspace`) enforcing `assertPathInAllowlist()` and `requireApproval: !approved`. |
| `src/agent/main.ts` | `runLocalAgent()` entrypoint with capability checks, interactive pairing, terminal validation approval prompt, and graceful `SIGINT`/`SIGTERM` shutdown. |
| `web/lib/agent/store.ts` | Dual-mode agent store (Supabase PostgreSQL or `~/.reposoul/local-agents.json` fallback) for pairing, one-time token delivery, session rotation, device revocation, and command queuing. |
| `web/app/api/agent/pair/route.ts` | `POST /api/agent/pair` handling agent `start`, `poll`, and Clerk-authenticated dashboard `claim`. |
| `web/app/api/agent/devices/route.ts` | `GET /api/agent/devices` listing user-owned paired and revoked local agents (Clerk auth). |
| `web/app/api/agent/devices/[id]/route.ts` | `DELETE /api/agent/devices/[id]` revoking an agent and its sessions immediately. |
| `web/app/api/agent/rotate/route.ts` | `POST /api/agent/rotate` issuing a fresh `rs_dev_...` credential and revoking the previous session. |
| `web/app/api/agent/events/route.ts` | `POST /api/agent/events` verifying device credential + workspace ownership, persisting task/validation events (`taskKey` from `path`/`taskKey`/`taskId`) via `publishTaskEvent()`, and broadcasting workspace file/git events via Supabase Realtime `workspace:<id>`. |
| `web/app/api/agent/workspace/route.ts` | `GET` (device polls owned workspaces + pending commands) and `POST` (device command completion updates or Clerk user command queuing). |
| `tests/unit/agent/local-agent.test.ts` | 11 unit tests verifying allowlist & symlink escape prevention, keychain storage/rotation, local MCP approval gating, and `WorkspaceBridge` revocation handling. |

---

## 3. Files Modified

| File | Change |
|---|---|
| `src/services/workspace-manager.ts` | Added `'-c', 'core.hooksPath=/dev/null'` to `cloneOptions` in `cloneRepository()` to neutralize malicious git repository hooks during clone. |
| `src/cli.ts` | Added `reposoul agent` subcommands: `start`, `status`, `unpair`, and `mcp`. |
| `web/proxy.ts` | Added `'/api/agent/'` to `PUBLIC_PREFIXES` so agent routes enforce their own Clerk session or `rs_dev_` Bearer token authentication cleanly (`401` JSON rather than Clerk sign-in HTML redirects). |
| `web/app/settings/devices/page.tsx` | Replaced Phase 5 placeholder with interactive Connected Devices UI: CLI quick-start command, 6-character pairing form, paired/revoked device inventory, allowlist display, and instant Revoke button. |
| `tests/unit/services/workspace-manager.test.ts` | Added unit test confirming `-c core.hooksPath=/dev/null` is passed on `cloneOnly()`. |

---

## 4. Security Verification

| Requirement | Implementation & Verification |
|---|---|
| Workspace directory allowlist + `path.resolve()` + symlink resolution | Enforced in `src/agent/path-guard.ts` (`resolveCanonicalPath` + `assertPathInAllowlist`) across `WorkspaceBridge` and `mcp-local.ts`. Tested against `..` traversal and symlinks/junctions pointing outside allowlist. |
| Git hooks disabled on clone | `cloneRepository()` passes `'-c', 'core.hooksPath=/dev/null'`. Verified in `workspace-manager.test.ts`. |
| Validation requires approval | `ValidationService.run({ requireApproval: !approved })` enforced in `WorkspaceBridge` (defaults `approveValidation` to `false`) and `mcp-local.ts` (`approved !== true` forces `requireApproval: true`). Verified in `local-agent.test.ts`. |
| OS keychain device credentials | `DeviceAuthStore` delegates to OS keychain (`WindowsDpapiBackend`, `MacKeychainBackend`, `LinuxSecretToolBackend`), never plaintext JSON. Tested in `local-agent.test.ts`. |
| 60-second pairing expiry & one-time credential delivery | `startAgentPairing()` sets 60s expiry; `pollAgentPairing()` clears encrypted issued token after delivery. Verified live via `POST /api/agent/pair`. |
| Instant revocation (`401`) | `DELETE /api/agent/devices/[id]` sets `revoked_at` on agent and sessions; `authenticateDeviceToken()` rejects immediately; `WorkspaceBridge.pollOnce()` invokes `onRevoked` and stops on `401`. Verified in both `local-agent.test.ts` and live HTTP checks. |
| Cloud MCP independence | Verified `/api/mcp/health` serves all 15 cloud MCP tools with zero local agents paired. |

---

## 5. Verification Results

- **CLI typecheck (`npm run typecheck`):** Exit `0`
- **CLI build (`npm run build`):** Exit `0` (`dist/agent/*` and `dist/cli.js` compiled)
- **Web typecheck (`cd web; npx tsc --noEmit`):** Exit `0`
- **Web build (`cd web; npm run build`):** Exit `0` (`next build --webpack`, 60 compiled routes including `/settings/devices` and `/api/agent/*`)
- **Unit tests (`npm test`):** **523 / 523 passed across 27 test files** (including 11 new tests in `tests/unit/agent/local-agent.test.ts` and 1 new clone-hook test in `tests/unit/services/workspace-manager.test.ts`)
- **Live Phase 6 verification against `next start` (local-fallback mode with `REPOSOUL_DATA_DIR`):** **5 / 5 checks passed**
  1. Cloud MCP (`/api/mcp/health`) reports all 15 tools independently with zero local agents paired.
  2. Unauthenticated requests to all 6 `/api/agent/*` endpoints return `401`.
  3. `POST /api/agent/pair` (`action: 'start'`) returns a 6-character pairing code with 60s TTL; `action: 'poll'` returns `{ status: 'pending' }`.
  4. Device polling (`GET /api/agent/workspace`), credential rotation (`POST /api/agent/rotate` invalidating old credential with `401`), and immediate `401` on revocation verified end-to-end.
  5. Compiled CLI `node dist/cli.js agent status` executes cleanly.
- **Live Supabase `005` E2E verification against `next start` + `https://meksvwjjdkprragjlhmv.supabase.co`:** **4 / 4 checks passed**
  1. All 4 tables from `005_local_agents.sql` (`local_agents`, `local_agent_sessions`, `local_agent_pairing_codes`, `local_agent_commands`) exist and query cleanly.
  2. Cloud MCP (`/api/mcp/health`) operates cleanly against live Supabase with 15 tools.
  3. `POST /api/agent/pair` (`start` + `poll`) persists and reads 6-char pairing codes in `local_agent_pairing_codes`.
  4. Authenticated device polling (`GET /api/agent/workspace`), live `tasks` + Realtime `workspace:<id>` ingestion (`POST /api/agent/events`), token rotation (`POST /api/agent/rotate` invalidating previous token with `401`), and immediate `401` rejection after agent revocation verified with full DB row cleanup.

