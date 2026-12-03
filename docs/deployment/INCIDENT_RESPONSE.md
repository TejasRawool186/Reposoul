# REPOSOUL — Incident Response Procedure

**Last updated:** 2026-12-03  
**Applies to:** REPOSOUL Web Dashboard (`https://reposoul.vercel.app`), Remote MCP Server (`/api/mcp`), OAuth 2.1 Server (`/api/oauth/*`), Supabase PostgreSQL, and Local Agent (`reposoul agent`).

---

## 1. Severity Levels

| Severity | Definition | Initial Response Target |
|---|---|---|
| **SEV-1 (Critical)** | Suspected secret/key compromise (`CLERK_SECRET_KEY`, `SUPABASE_SECRET_KEY`, `OAUTH_SIGNING_PRIVATE_KEY`, `OAUTH_TOKEN_ENCRYPTION_KEY`), cross-user data exposure, RCE | Immediate (within 15 minutes) |
| **SEV-2 (High)** | Production outage (`/api/mcp/health` failing), OAuth issuance failure, widespread 5xx responses, Local Agent abuse | Within 1 hour |
| **SEV-3 (Medium)** | Single-component degradation (Groq fallback active, Upstash Redis fallback active, elevated latency) | Within 1 business day |

---

## 2. Emergency Playbooks

### A. OAuth JWT Signing Key (`OAUTH_SIGNING_PRIVATE_KEY`) Compromise
1. **Generate a new RS256 JWK/PKCS8 key** and update `OAUTH_SIGNING_PRIVATE_KEY` in Vercel Production Environment Variables.
2. **Trigger immediate redeployment** (or follow [ROLLBACK_PROCEDURE.md](ROLLBACK_PROCEDURE.md)).
3. Because `verifyAccessToken()` validates against the active JWKS (`/.well-known/jwks.json`), rotating the key immediately invalidates all previously signed access tokens.
4. Optionally revoke active grants in Supabase:
   ```sql
   UPDATE mcp_connections SET revoked_at = NOW() WHERE revoked_at IS NULL;
   UPDATE oauth_refresh_tokens SET revoked_at = NOW() WHERE revoked_at IS NULL;
   ```

### B. `OAUTH_TOKEN_ENCRYPTION_KEY` or `SUPABASE_SECRET_KEY` Exposure
1. Rotate `SUPABASE_SECRET_KEY` (service role) in **Supabase Dashboard → Project Settings → API** and update Vercel Production Env Vars.
2. Rotate `OAUTH_TOKEN_ENCRYPTION_KEY` in Vercel Production Env Vars.
3. Clear encrypted cached GitHub tokens (`UPDATE profiles SET github_token_encrypted = NULL;`) and have users re-authorize Clerk / Kiro MCP connections.

### C. `CLERK_SECRET_KEY` Exposure
1. Rotate Clerk keys in **Clerk Dashboard → API Keys** (`sk_live_...` / `pk_live_...`).
2. Update Vercel Environment Variables and redeploy.
3. Revoke active Clerk sessions if unauthorized token issuance is suspected.

### D. Malicious or Compromised Local Agent Device
1. Revoke the device immediately from **Dashboard → Settings → Connected Devices (`/settings/devices`)** or via Supabase:
   ```sql
   UPDATE local_agents SET revoked_at = NOW() WHERE id = '<agent-uuid>';
   UPDATE local_agent_sessions SET revoked_at = NOW() WHERE agent_id = '<agent-uuid>';
   ```
2. Every subsequent request from that device (`GET /api/agent/workspace`, `POST /api/agent/events`, `POST /api/agent/rotate`) immediately returns HTTP `401`.
3. Inspect `mcp_audit_logs` and `tasks` for any suspicious activity scoped to that `user_id`.

### E. Distributed Rate Limit / Abuse Spike
1. Inspect structured JSON logs (redacted via `web/lib/logger.ts`) in Vercel Logs / Sentry (`SENTRY_DSN`).
2. Confirm `UPSTASH_REDIS_REST_URL` & `UPSTASH_REDIS_REST_TOKEN` are active in `GET /api/mcp/health` (`capabilities.redisConfigured: true`).
3. Temporarily tighten `CONFIGS` limits in `web/lib/mcp/rate-limiter.ts` or revoke abusive `mcp_connections`.

---

## 3. Post-Incident Verification

Run the automated production verification suite after any remediation:
```bash
npm test
npm run verify:prod
```

