# REPOSOUL — Phase 3 Implementation Report
# OAuth 2.1 Authorization

**Phase:** 3  
**Date:** 2026-12-02  
**Head commit before phase:** `4a511ee` (Phase 2)  
**Tests before:** 496 / 496 unit  
**Tests after:** 504 / 504 unit + 20 / 20 live OAuth HTTP tests + 8 / 8 live Supabase E2E tests PASSED (against production `next start`)  
**Build (CLI):** clean  
**Build (web):** clean (`next build --webpack`)  
**Typecheck (CLI & web):** clean  

---

## 1. Phase Objective

Protect the remote MCP HTTP endpoint (`/api/mcp`) with OAuth 2.1 Authorization Code + PKCE (`S256`), replace `'anonymous'` user identity and shared `process.env.GITHUB_TOKEN` with per-user Clerk identity (`sub` claim) and per-user GitHub OAuth tokens stored encrypted in Supabase `profiles`, enforce per-tool OAuth scopes, and record authorization grants in `mcp_connections`.

---

## 2. Pre-Code Findings & Architecture Decision

### 2.1 Kiro IDE OAuth Flow Verification

Inspected the installed Kiro IDE (`Kiro v1.0.52`, `kiro.kiro-agent v1.0.104`) MCP client implementation (`@modelcontextprotocol/sdk` `StreamableHTTPClientTransport` + `auth()`) and verified the Phase 2 baseline live on `/api/mcp`:

1. **Discovery (RFC 9728 + RFC 8414):** On HTTP `401 Unauthorized`, Kiro parses `WWW-Authenticate: Bearer resource_metadata="..."` and fetches `/.well-known/oauth-protected-resource/api/mcp` (falling back to `/.well-known/oauth-protected-resource`) with `MCP-Protocol-Version`. It then fetches `/.well-known/oauth-authorization-server` from `authorization_servers[0]` with `MCP-Protocol-Version` and `Accept: application/json`.
2. **Client Registration (RFC 7591 DCR vs pre-registered):** When `mcp.json` omits `oauth.clientId`, Kiro automatically performs Dynamic Client Registration (`POST registration_endpoint`) with:
   ```json
   {
     "redirect_uris": ["http://localhost:<ephemeral_port>/oauth/callback"],
     "client_name": "kiro",
     "grant_types": ["authorization_code", "refresh_token"],
     "response_types": ["code"],
     "scope": "..."
   }
   ```
   Pre-registered `oauth.clientId` in `mcp.json` is also supported.
3. **Authorization & PKCE:** Kiro always runs as a public PKCE (`S256`) client (`token_endpoint_auth_method: "none"`), opening the system browser to `authorization_endpoint` with `response_type=code`, `client_id`, `code_challenge`, `code_challenge_method=S256`, `redirect_uri`, `state`, `scope`, and `resource`.
4. **Token & MCP Headers:** Exchanges the code at `token_endpoint` (`application/x-www-form-urlencoded`) and sends `Authorization: Bearer <access_token>`, `Accept: application/json, text/event-stream`, and `MCP-Protocol-Version` on subsequent `/api/mcp` requests.

### 2.2 Authorization Server Decision: Custom OAuth 2.1 Server (Clerk-authenticated)

| Option | Decision | Reason |
|---|---|---|
| Clerk Machine-to-Machine (M2M) | ❌ Rejected | Uses `client_credentials` (no human browser consent, no PKCE, no Clerk user `sub` claim). |
| Auth0 | ❌ Rejected | Introduces a second external identity provider alongside Clerk, splitting user identity (`auth0\|...` vs `user_...`). |
| **Custom OAuth 2.1 in `web/` + Clerk login** | ✅ **Chosen** | Single Clerk `userId` (`sub`) maps 1:1 to `profiles.clerk_user_id`; native RFC 9728/8414/7591/7009/8707 support; direct `mcp_connections` issuance and instant revocation; dual-mode storage (Supabase + local JSON fallback per AD-02). |

---

## 3. Files Created

| File | Purpose |
|---|---|
| `supabase/migrations/003_oauth_tables.sql` | Adds `profiles.github_token_encrypted`, `profiles.github_token_updated_at`, plus `oauth_clients`, `oauth_authorization_codes`, `oauth_refresh_tokens` tables with RLS. |
| `web/lib/oauth/scopes.ts` | Canonical 7 OAuth scopes, human-readable descriptions, and `TOOL_REQUIRED_SCOPE` map (deny-by-default). |
| `web/lib/oauth/crypto.ts` | AES-256-GCM encryption/decryption (`encryptSecret` / `decryptSecret`) for per-user GitHub OAuth tokens. |
| `web/lib/oauth/keys.ts` | RS256 JWK keypair loader/generator (`OAUTH_SIGNING_PRIVATE_KEY` in prod; `~/.reposoul/oauth-jwk.json` dev fallback). |
| `web/lib/oauth/redirect-uri.ts` | Strict redirect URI validation (`isAllowedRedirectUri`, `matchRegisteredRedirectUri` — T10 mitigation). |
| `web/lib/oauth/store.ts` | Dual-mode OAuth store (Supabase + `~/.reposoul/oauth-store.json` fallback) for DCR clients, PKCE codes, refresh token rotation, `mcp_connections`, and per-user GitHub tokens. |
| `web/lib/oauth/jwt.ts` | `issueAccessToken` and `verifyAccessToken` via `jose` (RS256 signature, `iss`, `aud`, `exp`, `sub`, `connection_id`, plus live `mcp_connections` revocation check). |
| `web/lib/oauth/metadata.ts` | Shared RFC 9728 / RFC 8414 metadata builders and OAuth CORS/error helpers. |
| `web/app/.well-known/oauth-protected-resource/route.ts` | `GET /.well-known/oauth-protected-resource` (RFC 9728). |
| `web/app/.well-known/oauth-protected-resource/api/mcp/route.ts` | `GET /.well-known/oauth-protected-resource/api/mcp` (path-scoped RFC 9728 discovery probed by Kiro). |
| `web/app/.well-known/oauth-authorization-server/route.ts` | `GET /.well-known/oauth-authorization-server` (RFC 8414). |
| `web/app/.well-known/jwks.json/route.ts` | `GET /.well-known/jwks.json` (RS256 public JWKS). |
| `web/app/api/oauth/register/route.ts` | `POST /api/oauth/register` (RFC 7591 Dynamic Client Registration). |
| `web/app/api/oauth/authorize/route.ts` | `POST /api/oauth/authorize` (Clerk-authenticated approval/denial, `mcp_connections` insert, PKCE code issuance, GitHub OAuth token sync). |
| `web/app/api/oauth/token/route.ts` | `POST /api/oauth/token` (`authorization_code` + PKCE `S256` verification; `refresh_token` rotation). |
| `web/app/api/oauth/revoke/route.ts` | `POST /api/oauth/revoke` (RFC 7009 token/connection revocation). |
| `web/app/oauth/authorize/page.tsx` | Clerk-protected OAuth 2.1 consent page. |
| `web/components/OAuthConsentClient.tsx` | Interactive REPOSOUL consent UI with scope descriptions and Approve/Deny actions. |
| `tests/unit/web/oauth-phase3.test.ts` | 8 unit tests covering tool scope map, redirect URI validation (T10), and AES-256-GCM token encryption. |

---

## 4. Files Modified

| File | Change |
|---|---|
| `web/lib/mcp/server-http.ts` | Added OAuth 2.1 Bearer JWT middleware (`verifyAccessToken`), HTTP-layer `tools/call` scope enforcement (403 `insufficient_scope`), real `userId` from JWT `sub`, per-user GitHub token via `resolveUserGitHubToken`, `last_used_at` connection touch, and `__non_webpack_require__` guard for Webpack production builds. |
| `web/lib/mcp/cloud-handlers.ts` | Added `scopes` & `connectionId` to `CloudCallContext`; enforced `hasRequiredScope` inside every handler as defense-in-depth. |
| `web/app/api/mcp/route.ts` | Exposed `WWW-Authenticate` in `Access-Control-Expose-Headers` and allowed `MCP-Protocol-Version` in CORS headers. |
| `web/app/api/mcp/health/route.ts` | Updated `capabilities.oauthEnabled: true` and added `oauth` discovery URLs. |
| `web/app/api/profile/route.ts` | Syncs user's Clerk GitHub OAuth token (`getUserOauthAccessToken`) encrypted into `profiles.github_token_encrypted`. |
| `web/lib/supabase.ts` | Extended `upsertProfile` with optional `githubTokenEncrypted` and added `getProfileGitHubTokenEncrypted`. |
| `web/lib/db/saved-repos-db.ts`, `search-history-db.ts`, `workspaces-db.ts` | Switched broken `../../../../dist/...` relative requires to `getDistModule(...)` so `next build --webpack` succeeds cleanly. |
| `web/proxy.ts` | Added `/.well-known/` and `/api/oauth/` to `PUBLIC_PREFIXES`; kept `/oauth/authorize` protected by Clerk. |
| `web/components/AppShell.tsx` | Added `/oauth` to `isLanding` so consent page renders cleanly without dashboard sidebar. |
| `web/package.json` | Added `jose` as a direct dependency. |
| `.env.example` | Documented `OAUTH_ISSUER_URL`, `OAUTH_SIGNING_PRIVATE_KEY`, `OAUTH_TOKEN_ENCRYPTION_KEY`, `MCP_RESOURCE_IDENTIFIER`. |

---

## 5. Security Controls Implemented

| Threat | Control |
|---|---|
| **T09** — Shared GitHub quota exhaustion | Per-user GitHub OAuth token decrypted from `profiles.github_token_encrypted` (with Clerk OAuth fallback); `process.env.GITHUB_TOKEN` is no longer shared across MCP callers. |
| **T10** — OAuth redirect URI manipulation | Strict allowlist (`http://localhost`, `http://127.0.0.1`, `https://`), no wildcards/fragments/userinfo, exact URI validation on `/oauth/authorize` and `/api/oauth/token`. |
| **T11** — MCP token replay / theft | 1-hour RS256 JWT expiry, `iss` + `aud` validation, single-use PKCE `S256` authorization codes (SHA-256 hashed at rest), refresh token rotation, and live `mcp_connections.revoked_at` check on every request. |
| Scope escalation | Per-tool scope enforcement at HTTP layer (`403` + `WWW-Authenticate: Bearer error="insufficient_scope"`) and inside `CloudMcpHandlers`. |

---

## 6. Verification Results

- **Unit tests (`npm test`):** **504 / 504 passed** (24 test files, including 8 new tests in `tests/unit/web/oauth-phase3.test.ts`).
- **Typechecks:** `npm run typecheck` (CLI) and `web/npx tsc --noEmit` both exited **0 errors**.
- **Builds:** `npm run build` (CLI) and `cd web; npm run build` (`next build --webpack`) both exited **0**.
- **Live OAuth + MCP HTTP suite (against production `next start`):** **20 / 20 passed**:
  - Unauthenticated `POST /api/mcp` → `401` with `WWW-Authenticate` `resource_metadata`
  - Raw GitHub PAT in Bearer header → `401 invalid_token`
  - Protected Resource Metadata (root & `/api/mcp`), Authorization Server Metadata, and JWKS verified
  - DCR rejects unsafe `redirect_uri` (`400`) and registers Kiro loopback `redirect_uri` (`201`)
  - `/oauth/authorize` redirects unauthenticated users to Clerk `/sign-in` (`307`)
  - PKCE `S256` token exchange rejects wrong `code_verifier` (`400`) and single-use code replay (`400`)
  - Official `@modelcontextprotocol/sdk` `StreamableHTTPClientTransport` connects with RS256 JWT, lists 8 tools, and executes `get_rate_limit`
  - Narrow-scope token (`repos:read`) succeeds on `get_rate_limit`, receives `403 insufficient_scope` on `analyze_repository` (`analysis:run`) and `generate_blueprint` (`blueprints:generate`)
  - Expired, wrong-audience, and tampered JWTs rejected (`401`)
  - Refresh token rotates and rejects old token replay (`400`)
  - Revoked token immediately rejected (`401`) and refresh rejected (`400`)

---

## 7. Live Supabase Verification & Next Steps

- **Live Supabase verification (`8 / 8` passed against `next start`):**
  - Confirmed all 9 tables (`profiles`, `repositories`, `search_history`, `workspaces`, `mcp_connections`, `mcp_audit_logs`, `oauth_clients`, `oauth_authorization_codes`, `oauth_refresh_tokens`) and `active_mcp_connections` view exist.
  - Verified Phase 1 cross-user isolation on `repositories`, `workspaces`, and `search_history` (User B sees 0 of User A's rows and cross-user deletes return 0).
  - Verified Phase 3 OAuth persistence: DCR client in `oauth_clients`, `mcp_connections` grant, single-use `oauth_authorization_codes`, `oauth_refresh_tokens`, `last_used_at`, `mcp_audit_logs` entry for `search_repositories`, and immediate `401` rejection after `revoked_at` is set.
- **Kiro IDE local config:** In `.kiro/settings/mcp.json`, Kiro can now connect with zero hardcoded tokens:
  ```json
  {
    "mcpServers": {
      "reposoul-remote": {
        "url": "http://localhost:3000/api/mcp"
      }
    }
  }
  ```
- **Next phase:** Proceed to **Phase 4 — One-Click Kiro Installation** (`https://kiro.dev/launch/mcp/add`).

