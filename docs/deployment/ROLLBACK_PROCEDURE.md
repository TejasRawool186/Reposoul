# REPOSOUL — Rollback Procedure

**Last updated:** 2026-12-03

---

## 1. Web Dashboard & Cloud APIs (Vercel)

Because REPOSOUL's Vercel deployment serves stateless App Router pages and API functions (`/api/mcp`, `/api/oauth/*`, `/api/agent/*`):

1. **Instant Rollback (Zero Build Time):**
   - Open **Vercel Dashboard → Project (`reposoul`) → Deployments**.
   - Locate the last known healthy Production deployment.
   - Click **⋮ → Instant Rollback** (or **Promote to Production**).
2. **Verify Post-Rollback Health:**
   ```bash
   curl -fsS https://reposoul.vercel.app/api/mcp/health
   curl -fsS https://reposoul.vercel.app/.well-known/oauth-protected-resource
   ```
   Confirm `status: "ok"`, `toolCount: 15`, and `capabilities.supabaseConfigured: true`.

---

## 2. Git / Codebase Rollback

If a bad commit landed on `main`:
```bash
git revert <bad-commit-sha>
git push origin main
```
Prefer `git revert` over `git reset --hard` on shared `main` so Vercel triggers a clean build (`cd .. && npm run build && cd web && npm run build`) with an intact audit trail.

---

## 3. Supabase Database Migrations (`001`–`005`)

All REPOSOUL migrations (`001_initial_schema.sql` through `005_local_agents.sql`) are additive. In most incidents, **code rollback is safe without dropping tables**.

If a newly added migration must be reverted cleanly (staging/incident recovery):
1. Restore from **Supabase Dashboard → Database → Backups** (Point-in-Time Recovery / daily snapshot), OR
2. Undo additive tables in reverse dependency order only if zero production data relies on them:
   - Migration `005`: `DROP TABLE IF EXISTS local_agent_commands, local_agent_pairing_codes, local_agent_sessions, local_agents CASCADE;`
   - Migration `004`: `DROP TABLE IF EXISTS tasks CASCADE;`
   - Migration `003`: `DROP TABLE IF EXISTS oauth_refresh_tokens, oauth_authorization_codes, oauth_clients CASCADE;`

---

## 4. Database Backup & Restoration Verification

1. Enable **Daily Backups / PITR** in Supabase Project Settings.
2. Periodically test schema reproducibility against a fresh staging database:
   ```bash
   for f in supabase/migrations/00*.sql; do psql "$STAGING_DATABASE_URL" -f "$f"; done
   ```
3. Run `npm run verify:prod` targeting staging to confirm schema + RLS + OAuth + MCP integrity.

