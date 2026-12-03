# Vercel Deployment Guide

## Recommended Project Configuration

Deploy the `web/` Next.js application to Vercel with **Root Directory set to `web`** (live target: `https://reposoul.vercel.app/`).

`web/vercel.json` is preconfigured for this layout:
- **Framework Preset:** `Next.js`
- **Root Directory:** `web`
- **Install Command:** `cd .. && npm ci && cd web && npm ci`
- **Build Command:** `cd .. && npm run build && cd web && npm run build`
- **Function Timeouts:** `60s` `maxDuration` on `/api/ai-search`, `/api/analyze`, `/api/blueprint`, and `/api/mcp`; `30s` on `/api/agent/**`.

---

## Feature Compatibility Matrix on Vercel

| Capability / Route | Status on Vercel | Notes |
|---|---|---|
| Landing (`/`), Discover (`/discover`), Setup (`/setup`), Settings (`/settings/**`), Crypt (`/dashboard`), Auth (`/sign-in`, `/sign-up`), OAuth consent (`/oauth/authorize`) | **Supported** | Static & SSR Next.js App Router pages protected by Clerk |
| `POST /api/search`, `/api/ai-search`, `/api/analyze`, `/api/blueprint`, `/api/validate` | **Supported** | Stateless Node.js serverless (`export const runtime = 'nodejs'`) calling GitHub REST + optional server-side `GROQ_API_KEY` |
| Remote MCP HTTP Server (`POST /api/mcp`, `GET /api/mcp/health`) + OAuth 2.1 (`/.well-known/*`, `/api/oauth/*`) | **Supported** | 15 cloud MCP tools with RS256 JWKS validation, scope enforcement, Supabase `mcp_audit_logs`, and Upstash/in-memory rate limiting |
| Multi-user persistence (`/api/saved-repos`, `/api/search-history`, `/api/workspaces`, `/api/mcp-connections`, `/api/agent/**`) | **Supported (with Supabase)** | Dual-mode adapters persist to Supabase PostgreSQL (`001`–`005` migrations) + Supabase Realtime broadcasts |
| Local disk operations (`/api/setup/check`, server-side git clone, Kiro launch, validation subprocesses) | **Offloaded to Local Agent** | Returns `503 LOCAL_AGENT_REQUIRED` on Vercel (`VERCEL=1`); pair `npx reposoul agent start --server https://reposoul.vercel.app` via `/settings/devices` |

---

## Required Vercel Production Environment Variables

Configure these in **Vercel Dashboard → Project Settings → Environment Variables** (for `Production`):

1. **Clerk (Production Keys):** `NEXT_PUBLIC_CLERK_PUBLISHABLE_KEY` (`pk_live_...`), `CLERK_SECRET_KEY` (`sk_live_...`), plus `/sign-in`, `/sign-up`, `/dashboard` redirect vars.
2. **Supabase (Migrations `001`–`005` applied):** `NEXT_PUBLIC_SUPABASE_URL`, `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY`, `SUPABASE_SECRET_KEY`.
3. **OAuth 2.1 & Remote MCP:**
   - `NEXT_PUBLIC_APP_URL=https://reposoul.vercel.app`
   - `OAUTH_ISSUER_URL=https://reposoul.vercel.app`
   - `MCP_SERVER_URL=https://reposoul.vercel.app/api/mcp`
   - `MCP_RESOURCE_IDENTIFIER=https://reposoul.vercel.app/api/mcp`
   - `OAUTH_SIGNING_PRIVATE_KEY` (generated RS256 JWK JSON or PKCS8 PEM)
   - `OAUTH_TOKEN_ENCRYPTION_KEY` (32+ char CSPRNG secret)
4. **AI & GitHub Server Fallbacks:** `GITHUB_TOKEN`, `GROQ_API_KEY`.
5. **Distributed Rate Limit & Monitoring (Phase 7):** `UPSTASH_REDIS_REST_URL`, `UPSTASH_REDIS_REST_TOKEN`, `SENTRY_DSN`.

See [Environment Variables Reference](ENVIRONMENT_VARIABLES.md), [Incident Response](INCIDENT_RESPONSE.md), and [Rollback Procedure](ROLLBACK_PROCEDURE.md).

---

## Post-Deploy Smoke Checks (`https://reposoul.vercel.app`)

After promoting `main` to production on Vercel:
```bash
curl -fsS https://reposoul.vercel.app/api/mcp/health
curl -fsS https://reposoul.vercel.app/.well-known/oauth-protected-resource
curl -fsS https://reposoul.vercel.app/.well-known/oauth-authorization-server
curl -fsS https://reposoul.vercel.app/.well-known/jwks.json
```
Confirm `health.toolCount === 15`, `health.capabilities.supabaseConfigured === true`, and `issuer` matches `https://reposoul.vercel.app`.
