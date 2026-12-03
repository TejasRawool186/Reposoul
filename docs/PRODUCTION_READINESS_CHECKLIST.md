# REPOSOUL — Production Readiness Checklist

## Build & Quality Gates
- [x] `npm run typecheck && npm run build && npm test` passes at repository root (`28` test files, `530/530` unit tests passed).
- [x] `cd web && npx tsc --noEmit && npm run build` passes with zero errors (`next build --webpack`, `60` routes).
- [x] `npm run verify:prod` passes all 4 production suites against live `next start` + Supabase (security headers, cross-user isolation, full OAuth 2.1 + 15-tool MCP + audit log + revocation, 50 concurrent MCP requests + `429` burst rate limiting).
- [ ] `npm audit --omit=dev` advisory tracking: `cross-spawn`, `uuid`, and 6 `simple-git` advisories resolved via non-breaking `npm audit fix`; remaining root advisories (`@simple-git/argv-parser` editor check, `zod <4.6.6`) and `web/` (`zod <4.6.6`) require breaking major upgrades tracked alongside `@modelcontextprotocol/sdk` v2.

## Security & Privacy
- [x] Threat model `T01`–`T15` audited and mitigated (Phase 0 `T02`/`T07`, Phase 1–3 OAuth/ownership, Phase 5 Realtime tasks + audit logs, Phase 6 path allowlist/keychain/hook-free clone, Phase 7 SSRF outbound guard, prompt injection sanitization, structured secret-redacting logger, pairing/OAuth rate limiting, HSTS).
- [x] `.env` and `web/.env.local` excluded from Git; tracked secret scan (`git grep`) clean.
- [x] Every Supabase multi-user migration (`001_initial_schema.sql` through `005_local_agents.sql`) created, documented, and verified live against Supabase.

## Vercel Production Deployment (`https://reposoul.vercel.app/`)
- [ ] Push current `main` (Phases 1–7) and deploy in Vercel with Root Directory set to `web` *(Note: probing `https://reposoul.vercel.app/api/mcp/health` on 2026-12-03 returned `404` with Clerk dev key `pk_test_...`, confirming the currently hosted deployment predates Phases 2–7 and needs redeploy + production env vars)*.
- [ ] Set production Clerk keys (`pk_live_...`, `sk_live_...`), Supabase keys, `OAUTH_SIGNING_PRIVATE_KEY`, `OAUTH_TOKEN_ENCRYPTION_KEY`, `UPSTASH_REDIS_REST_URL`/`TOKEN`, and `SENTRY_DSN` in Vercel Project Settings.
- [x] [Incident Response](deployment/INCIDENT_RESPONSE.md) and [Rollback Procedure](deployment/ROLLBACK_PROCEDURE.md) documented.
