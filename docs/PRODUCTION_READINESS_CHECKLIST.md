# REPOSOUL — Production Readiness Checklist

## Build & Quality Gates
- [x] `npm run typecheck && npm run lint && npm run build && npm test` passes at repository root (`22` test files, `489/489` unit tests passed).
- [x] `cd web && npm run typecheck && npm run lint && npm run build` passes with zero errors (`next build --webpack`).
- [ ] `npm audit --omit=dev` passes with zero critical/high production vulnerabilities at root and `web/` *(Current status: root has 3 advisories — `simple-git` critical, `zod` high, `uuid` moderate; `web/` has 1 high advisory — `zod`; `zod` fix is a breaking v4 upgrade).*

## Repository Hygiene
- [x] Root directory contains only `README.md` for project docs (all other docs in `docs/`).
- [x] `.env` and `web/.env.local` are excluded from Git (only `.env.example` tracked).
- [x] `.env.example` and `web/.env.example` contain only safe placeholders.
- [x] All Soul mascot GIFs, static PNG fallbacks, Witch/Spider assets, and brand SVGs exist in `web/public/`.

## Vercel Configuration
- [ ] Vercel Project Root Directory set to `web` *(Configure in Vercel Dashboard during deployment).*
- [x] `web/vercel.json` build command compiles root `dist/` before `web/.next`.
- [ ] Clerk environment variables (`NEXT_PUBLIC_CLERK_PUBLISHABLE_KEY`, `CLERK_SECRET_KEY`, route URLs) configured in Vercel Project Settings.
- [x] Confirmed local-only `/api/setup/check` returns `503 LOCAL_AGENT_REQUIRED` when `VERCEL=1`, Clerk protects `/api/workspaces/**` (`307` unauthenticated redirect) alongside `isVercelServerless()` `503` guards, and `POST /api/search` returns `200` with `VERCEL=1`.

## Runtime Prerequisites & Known Boundaries
- [ ] Persistent multi-user Saved Repos / Search History on Vercel requires configuring an external database (current implementation uses local `~/.reposoul/*.json`).
- [ ] Local repository cloning, live file watching, Kiro IDE launch, and local build/test validation require running the Local REPOSOUL Agent locally.

