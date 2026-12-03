# REPOSOUL — Phase 7 Implementation Report
# Production Hardening

**Phase:** 7  
**Date:** 2026-12-03  
**Tests before:** 523 / 523 unit  
**Tests after:** 530 / 530 unit (`28` test files) + **4 / 4 live `npm run verify:prod` checks** (including cross-user isolation, full OAuth 2.1 + 15-tool MCP + audit log lifecycle, and 50 concurrent MCP requests + `429` burst rate limiting)  
**Build (CLI & web):** clean (`tsc` + `next build --webpack`, 60 routes)  
**Typecheck (CLI & web):** clean  
**Live Deployment Audit (`https://reposoul.vercel.app/`):** Probed `GET /api/mcp/health` -> returned `404` HTML with Clerk dev key `pk_test_...` (stale prior deployment; requires redeploying updated `main` + setting production env vars in Vercel Dashboard).

---

## 1. Phase Objective

Prepare REPOSOUL for public production launch across code security, distributed rate limiting, structured secret-redacting logging & Sentry integration, automated E2E/cross-user/load verification, non-breaking dependency patching, and operator runbooks.

---

## 2. Files Created

| File | Purpose |
|---|---|
| `src/utils/outbound-guard.ts` | SSRF outbound HTTPS allowlist (`ALLOWED_OUTBOUND_HOSTS`) blocking non-HTTPS, credentials, unlisted hosts, and raw/encoded `..` traversal (`T08`); per-ecosystem package identifier validators; `sanitizeUntrustedPromptText()` (`T05`). |
| `web/lib/logger.ts` | Structured JSON logger (`logInfo`, `logWarn`, `logError`) with `redactSecrets()` scrubbing Bearer JWTs, `rs_dev_`, `ghp_`, `sk_live_`, `sb_secret_`, and `gsk_` tokens (`T12`), plus lightweight serverless Sentry store reporter (`reportServerError`). |
| `tests/unit/security/phase7-hardening.test.ts` | 7 unit tests verifying T08 outbound URL & package guards, T05 prompt sanitization, T12 secret redaction, and T09/T13 Upstash Redis + memory rate limiting. |
| `scripts/verify-production.mjs` | Automated production suite (`npm run verify:prod`): security headers, unauth checks, cross-user Supabase isolation, full OAuth/MCP/audit/revocation lifecycle, and 50-request concurrency + `429` burst test. |
| `docs/deployment/INCIDENT_RESPONSE.md` | Severity tiers and emergency playbooks (OAuth key rotation, DB encryption key rotation, Clerk key compromise, Local Agent device revocation, rate-limit spikes). |
| `docs/deployment/ROLLBACK_PROCEDURE.md` | Instant Vercel deployment rollback, git revert strategy, additive Supabase schema recovery, and backup restoration verification. |

---

## 3. Files Modified

| File | Hardening Change |
|---|---|
| `src/services/dependency-analyzer.ts` | Enforced `assertAllowedOutboundUrl()`, `assertSafeNpmPackage()`, `assertSafeGitHubOwnerRepo()`, and `maxRedirects: 0` on registry & advisory calls (`T08`). |
| `src/services/language-analyzers/go-analyzer.ts` | Enforced `assertAllowedOutboundUrl()`, `assertSafeGoModule()`, and `maxRedirects: 0` (`T08`). |
| `src/services/language-analyzers/java-analyzer.ts` | Enforced `assertAllowedOutboundUrl()`, `assertSafeMavenCoord()`, and `maxRedirects: 0` (`T08`). |
| `src/services/language-analyzers/python-analyzer.ts` | Enforced `assertAllowedOutboundUrl()`, `assertSafePyPiPackage()`, and `maxRedirects: 0` (`T08`). |
| `src/services/language-analyzers/rust-analyzer.ts` | Enforced `assertAllowedOutboundUrl()`, `assertSafeCrateName()`, and `maxRedirects: 0` (`T08`). |
| `src/services/query-understanding.ts` | Applied `sanitizeUntrustedPromptText()` and `<untrusted_query>` delimiter framing (`T05`). |
| `web/lib/mcp/rate-limiter.ts` | Added distributed Upstash Redis REST sliding window (`checkRateLimitAsync`) with graceful in-memory fallback, IP extraction, and `pair` / `oauth` rate limits (`T09`, `T13`). |
| `web/lib/mcp/cloud-handlers.ts` | Added `isRedisConfigured()` async rate checks, error-path + rate-limit denial audit entries (`T15`), and `getRateLimit` audit logging. |
| `web/lib/mcp/server-http.ts` | Added structured logging (`logWarn`, `reportServerError`), audited `403 insufficient_scope` denials to `mcp_audit_logs`, and ensured `mcpServer.close()` runs in `finally`. |
| `web/app/api/mcp/health/route.ts` | Exposed `capabilities.redisConfigured` and `capabilities.sentryConfigured`. |
| `web/app/api/mcp/route.ts` | Added `https://reposoul.vercel.app` and `process.env.NEXT_PUBLIC_APP_URL` to CORS `ALLOWED_ORIGINS`. |
| `web/app/api/agent/pair/route.ts` | Enforced per-IP pairing rate limiting (`429 Retry-After`) (`T13`). |
| `web/app/api/oauth/token/route.ts` & `register/route.ts` | Enforced per-IP OAuth rate limiting (`429 rate_limit_exceeded`). |
| `web/next.config.mjs` | Added `Strict-Transport-Security: max-age=63072000; includeSubDomains; preload`. |
| `web/vercel.json` | Configured `maxDuration: 60` on `/api/mcp` and `maxDuration: 30` on `/api/agent/**`. |
| `package.json`, `package-lock.json`, `.env.example`, `web/.env.example`, `README.md`, `docs/deployment/VERCEL_DEPLOYMENT.md`, `docs/deployment/ENVIRONMENT_VARIABLES.md`, `docs/PRODUCTION_READINESS_CHECKLIST.md`, `PRODUCTION.md` | Added `verify:prod` script, applied non-breaking `npm audit fix` (`simple-git` `3.36.0`, `uuid` `11.1.1`, `cross-spawn` `7.1.2`), updated templates, runbooks, and checklists. |

---

## 4. Verification Results

- **Unit tests (`npm test`):** **530 / 530 passing across 28 test files** (including 7 new tests in `tests/unit/security/phase7-hardening.test.ts`; re-run after `npm audit fix`).
- **CLI typecheck & build (`npm run typecheck && npm run build`):** Exit `0`.
- **Web typecheck & build (`cd web; npx tsc --noEmit` & `next build --webpack`):** Exit `0` (60 routes).
- **Production verification suite (`npm run verify:prod`):** **4 / 4 checks passing** against production `next start` + live Supabase:
  1. Security headers (`HSTS`, `X-Content-Type-Options: nosniff`, `X-Frame-Options: SAMEORIGIN`, `Cache-Control: no-store`) + unauthenticated rejection across user routes.
  2. Cross-user isolation (`User A` vs `User B` across `repositories`, `workspaces`, `tasks`, `local_agents`).
  3. Full OAuth 2.1 DCR → PKCE → 15 MCP tools → `403` scope denial logged in `mcp_audit_logs` → refresh rotation → grant revocation (`401`).
  4. **50 concurrent MCP `tools/list` requests passed 50/50 in 1346ms** + `429 Retry-After` on pairing burst.
- **Tracked secret scan (`git ls-files` + `git grep`):** 0 leaked `.env` files or secret tokens in Git.
- **`npm audit --omit=dev`:** Resolved `cross-spawn` (critical), `uuid` (moderate), and 6 `simple-git` advisories; 2 breaking-only advisories remain documented (`@simple-git/argv-parser` editor check, `zod <4.6.6`).

---

## 5. Action Required on Vercel (`https://reposoul.vercel.app/`)

Probing `https://reposoul.vercel.app/api/mcp/health` returned `404` HTML with Clerk dev key `pk_test_...`, confirming the live deployment is still on an older commit prior to Phases 2–7. To make `https://reposoul.vercel.app/` fully live with all Phase 1–7 features:

1. Push `main` to GitHub (or redeploy from Vercel Dashboard with Root Directory `web`).
2. Add the Vercel Production Environment Variables documented in [`docs/deployment/VERCEL_DEPLOYMENT.md`](../deployment/VERCEL_DEPLOYMENT.md) — specifically production Clerk (`pk_live_...` / `sk_live_...`), Supabase keys (`meksvwjjdkprragjlhmv.supabase.co`), `OAUTH_SIGNING_PRIVATE_KEY`, `OAUTH_TOKEN_ENCRYPTION_KEY`, `NEXT_PUBLIC_APP_URL=https://reposoul.vercel.app`, `OAUTH_ISSUER_URL=https://reposoul.vercel.app`, `MCP_SERVER_URL=https://reposoul.vercel.app/api/mcp`, `GITHUB_TOKEN`, `GROQ_API_KEY`, and optional `UPSTASH_REDIS_REST_*` + `SENTRY_DSN`.
3. Run the post-deploy `curl` checks in [`VERCEL_DEPLOYMENT.md`](../deployment/VERCEL_DEPLOYMENT.md) against `https://reposoul.vercel.app/api/mcp/health`.

