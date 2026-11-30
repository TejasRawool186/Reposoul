# Vercel Deployment Guide

## Recommended Project Configuration

Deploy the `web/` Next.js application to Vercel with **Root Directory set to `web`**.

`web/vercel.json` is preconfigured for this layout:
- **Framework Preset:** `Next.js`
- **Root Directory:** `web`
- **Install Command:** `cd .. && npm ci && cd web && npm ci`
- **Build Command:** `cd .. && npm run build && cd web && npm run build`
- **Function Timeouts:** `60s` maxDuration on `/api/ai-search`, `/api/analyze`, and `/api/blueprint`

### Why both root and `web/` are built
API routes in `web/app/api/**` load compiled REPOSOUL services from `../dist/` via `web/lib/reposoul-server.ts`. Building root first (`cd .. && npm run build`) generates `dist/`, and `web/next.config.mjs` sets:
- `outputFileTracingRoot`: repository root (`..`)
- `outputFileTracingIncludes`: `'/api/**': ['../dist/**/*', '../data/**/*']`
- `serverExternalPackages`: `['axios', 'dotenv', 'simple-git', 'chokidar', 'groq-sdk']`

This ensures Vercel's serverless tracer packages `../dist/**` and `../data/**` into API functions while keeping Node-only dependencies out of browser bundles.

---

## Feature Compatibility Matrix on Vercel

| Capability / Route | Status on Vercel | Notes |
|---|---|---|
| Landing (`/`), Discover (`/discover`), Setup (`/setup`), Settings (`/settings`), Crypt (`/dashboard`), Auth (`/sign-in`, `/sign-up`) | **Supported** | Static & SSR Next.js App Router pages |
| `POST /api/search`, `POST /api/ai-search`, `GET /api/analyze`, `GET /api/blueprint`, `GET /api/validate` | **Supported** | Stateless Node.js serverless (`export const runtime = 'nodejs'`) calling GitHub REST + optional Groq API |
| `GET/POST/DELETE /api/saved-repos`, `/api/search-history` | **Ephemeral without DB** | Currently writes JSON to `os.homedir()/.reposoul/`. Not durable across Vercel serverless instances; external DB (e.g. Postgres/KV) is required for multi-user cloud persistence |
| `GET /api/setup/check` & all `/api/workspaces/**` routes | **Local Agent Required (`503`)** | Explicitly returns `503 LOCAL_AGENT_REQUIRED` when `VERCEL=1` because local filesystem clones, `chokidar`, `simple-git`, Kiro launching, and test/build subprocesses cannot run inside Vercel serverless |

---

## Required Vercel Environment Variables

Configure these in **Vercel Dashboard → Project Settings → Environment Variables**:

1. `NEXT_PUBLIC_CLERK_PUBLISHABLE_KEY` (required for Clerk auth)
2. `CLERK_SECRET_KEY` (required for Clerk auth — **Server-only**)
3. `NEXT_PUBLIC_CLERK_SIGN_IN_URL=/sign-in`
4. `NEXT_PUBLIC_CLERK_SIGN_UP_URL=/sign-up`
5. `NEXT_PUBLIC_CLERK_SIGN_IN_FALLBACK_REDIRECT_URL=/dashboard`
6. `NEXT_PUBLIC_CLERK_SIGN_UP_FALLBACK_REDIRECT_URL=/dashboard`
7. `NEXT_PUBLIC_CLERK_AFTER_SIGN_IN_URL=/dashboard`
8. `NEXT_PUBLIC_CLERK_AFTER_SIGN_UP_URL=/dashboard`
9. Optional fallbacks: `GITHUB_TOKEN`, `GROQ_API_KEY` (users can also supply per-session keys from the web UI).

See [Environment Variables Reference](ENVIRONMENT_VARIABLES.md) for details.

---

## Remaining Cloud Deployment Prerequisites

1. **External persistent storage (optional/future):** To persist Saved Repositories, Search History, and Workspace metadata across Vercel deployments, replace local JSON file persistence (`~/.reposoul/*.json`) with an external database.
2. **Paired Local Agent tunnel (future):** Hosted `/workspaces` cannot inspect a developer's local disk directly until a secure authenticated local-to-cloud bridge (mTLS / signed pairing token / WebSocket relay) is added. Meanwhile, run `cd web && npm run dev` locally for full workspace resurrection workflows.
3. **Vercel CLI verification:** Run `npx vercel build` locally (when Vercel CLI is authenticated) before promoting preview builds to production.

