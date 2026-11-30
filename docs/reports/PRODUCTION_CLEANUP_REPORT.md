# REPOSOUL — Production Repository Cleanup & Vercel Readiness Report

**Date:** 2026-11-30  
**Branch:** `main` (base commit `77b0d7252e0b78b521e396d2a21e6db61d79f891`)  
**Audit Reference:** [`docs/REPOSITORY_CLEANUP_AUDIT.md`](../REPOSITORY_CLEANUP_AUDIT.md)

---

## 1. Executive Summary

REPOSOUL has been standardized for maintainability and Vercel deployment while preserving all CLI, MCP server, dashboard UI, Witch & Spider atmosphere effects, Soul mascot assets, and licensing files.

Key outcomes:
- Consolidated all project documentation into `docs/`, leaving only `README.md` (alongside `LICENSE` and `NOTICE.md`) at the repository root.
- Removed verified unused/obsolete files and directories while retaining every Soul mascot GIF/PNG, Witch/Spider GIF/PNG, logo asset, and test suite.
- Defined explicit runtime boundaries between Vercel Node.js serverless API routes and Local REPOSOUL Agent routes (`web/lib/runtime.ts`, `web/lib/reposoul-server.ts`, `web/lib/env.ts`).
- Fixed a critical Webpack server bundling bug (`web/lib/reposoul-server.ts` where Webpack stripped `createRequire` from `'module'` into `void 0`) and a duplicate JSX block in `web/components/Topbar.tsx`, verified afterward with a live HTTP `200` on `POST /api/search` under `VERCEL=1`.
- Configured `web/vercel.json`, `web/next.config.mjs`, `.env.example`, `web/.env.example`, `.nvmrc`, `.gitignore`, and `.github/workflows/ci.yml`.

---

## 2. Root & Directory Standardization

### Final Root Entries (Non-Ignored Tracked Structure)
- Documentation & legal: `README.md`, `LICENSE`, `NOTICE.md`, `docs/`
- Configuration & build: `package.json`, `package-lock.json`, `tsconfig.json`, `tsconfig.test.json`, `vitest.config.ts`, `eslint.config.mjs`, `.prettierrc`, `.prettierignore`, `.nvmrc` (`20`), `.gitignore`, `.env.example`
- Code & assets: `src/`, `tests/`, `web/`, `data/`, `assets/`, `.kiro/`, `.github/`
- Local gitignored artifacts: `.env`, `web/.env.local`, `dist/`, `web/.next/`, `coverage/`, `node_modules/`, `web/node_modules/`

### Removed Unused / Obsolete Files
- `assets/careerpilot_report.md` — Unrelated CareerPilot AI report; zero repo references.
- `up.ps1` — Personal ad-hoc setup script referencing unconfigured paths; superseded by standard setup docs.
- `bower-blueprint.md` — Sample diagnostic output stored at root; zero runtime references.
- `bower-bower-workspace/` — Empty leftover workspace folder (`0` files).
- `DEPLOYMENT.md` — Superseded by `docs/deployment/VERCEL_DEPLOYMENT.md` and `docs/deployment/LOCAL_AGENT_DEPLOYMENT.md`.
- `web/skills-lock.json` and `web/.agents/` — Redundant inside `web/` (`skills-lock.json` referenced external shadcn/UI skill metadata unused by Next.js runtime/build).

### Extracted & Preserved Assets (`web/public/`)
`web/public/` retains all `28` production files:
- Brand SVGs: `favicon.svg`, `reposoul-icon.svg`
- Animated GIFs (`13`): `bats.gif`, `haunted-witch.gif`, `haunted-spider-topview.gif`, plus all 10 Soul mascot states (`soul-idle.gif`, `soul-detective.gif`, `soul-analyst.gif`, `soul-architect.gif`, `soul-resurrection.gif`, `soul-technician.gif`, `soul-guardian.gif`, `soul-victory.gif`, `soul-broken.gif`, `soul-sleeping.gif`)
- Reduced-motion static PNG fallbacks (`13`): `web/public/mascot/static/bats.png` (newly extracted from `bats.gif`) and matching PNGs for `haunted-witch`, `haunted-spider-topview`, and all 10 Soul states.

### Consolidated Documentation (`docs/`)
- Root index: [`docs/README.md`](../README.md), [`docs/REPOSITORY_CLEANUP_AUDIT.md`](../REPOSITORY_CLEANUP_AUDIT.md), [`docs/PRODUCTION_READINESS_CHECKLIST.md`](../PRODUCTION_READINESS_CHECKLIST.md)
- Architecture: [`docs/architecture/SYSTEM_ARCHITECTURE.md`](../architecture/SYSTEM_ARCHITECTURE.md)
- Deployment & env: [`docs/deployment/VERCEL_DEPLOYMENT.md`](../deployment/VERCEL_DEPLOYMENT.md), [`docs/deployment/LOCAL_AGENT_DEPLOYMENT.md`](../deployment/LOCAL_AGENT_DEPLOYMENT.md), [`docs/deployment/ENVIRONMENT_VARIABLES.md`](../deployment/ENVIRONMENT_VARIABLES.md)
- Setup (relocated from root & old `docs/`): [`docs/setup/CLI_GLOBAL_INSTALL.md`](../setup/CLI_GLOBAL_INSTALL.md), [`docs/setup/GITHUB_SETUP.md`](../setup/GITHUB_SETUP.md), [`docs/setup/DEVELOPMENT_SETUP.md`](../setup/DEVELOPMENT_SETUP.md), [`docs/setup/KIRO_SETUP.md`](../setup/KIRO_SETUP.md)
- Guides (relocated): [`docs/guides/CLI_EXAMPLES.md`](../guides/CLI_EXAMPLES.md), [`docs/guides/CONTRIBUTING.md`](../guides/CONTRIBUTING.md), [`docs/guides/TECH_DEBT_METRICS.md`](../guides/TECH_DEBT_METRICS.md), [`docs/guides/TROUBLESHOOTING.md`](../guides/TROUBLESHOOTING.md)
- Security: [`docs/security/SECURITY_OVERVIEW.md`](../security/SECURITY_OVERVIEW.md), [`docs/security/CREDENTIAL_HANDLING.md`](../security/CREDENTIAL_HANDLING.md), and `.github/SECURITY.md` (moved from root `SECURITY.md`)
- Historical sprint reports: `19` reports moved from root `reports/` into `docs/reports/{audits,implementation,testing}/`

---

## 3. Architecture & Vercel Readiness Changes

1. **Runtime Boundaries (`web/lib/runtime.ts`, `web/lib/env.ts`):**
   - `isVercelServerless()` and `localAgentUnavailableResponse()` enforce explicit `503 LOCAL_AGENT_REQUIRED` JSON responses on local-machine-only endpoints (`/api/setup/check` and `/api/workspaces/**`) when `VERCEL=1` or `VERCEL=true`.
   - All `18` Next.js API routes explicitly export `runtime = 'nodejs'` and `dynamic = 'force-dynamic'`.
2. **Webpack / Vercel Module Loading (`web/lib/reposoul-server.ts`, `web/next.config.mjs`, `web/vercel.json`):**
   - `getDistRequire()` uses `__non_webpack_require__('module').createRequire(...)` in Webpack builds so `dist/` CJS modules load cleanly without Webpack stripping `createRequire` into `void 0`.
   - `web/next.config.mjs` sets `serverExternalPackages: ['axios', 'dotenv', 'simple-git', 'chokidar', 'groq-sdk']`, aligns `turbopack.root` with `outputFileTracingRoot` (`repoRoot`), traces `../dist/**/*` and `../data/**/*` for `/api/**`, and enforces security/no-store headers.
   - `web/vercel.json` compiles root `dist/` before `web/.next` (`installCommand`: root + web deps, `buildCommand`: `cd .. && npm run build && cd web && npm run build`) and configures `maxDuration: 60` for `ai-search`, `analyze`, and `blueprint`.
   - Fixed `web/package.json` `"lint"` script from deprecated `next lint` (removed in Next.js 16.4.6) to `tsc --noEmit`.

---

## 4. Verification Results (Latest Runs After Final Code Edit)

| Check | Command | Outcome |
|---|---|---|
| Core TypeScript | `npm run typecheck` | **Passed** (`0` errors) |
| Core ESLint | `npm run lint` | **Passed** (`0` errors, `139` pre-existing warnings) |
| Core Build | `npm run build` | **Passed** (`dist/` compiled) |
| Core Unit Tests | `npm test` | **Passed** (`22` test files, `489/489` tests passed) |
| Web TypeScript & Lint | `cd web; npm run typecheck; npm run lint` | **Passed** (`0` errors) |
| Web Production Build | `cd web; npm run build` (`next build --webpack`) | **Passed** (`0` errors, `0` warnings; `33` routes compiled) |
| Live App Routes & Assets | `next start` probe (`GET /, /landing, /discover, /dashboard, /settings, /setup, /workspaces`, `/mascot/*.gif`, `/mascot/static/*.png`, security headers) | **Passed** (`200 OK`; `X-Frame-Options: SAMEORIGIN`, `X-Content-Type-Options: nosniff`, `Cache-Control: no-store, no-cache, must-revalidate` on `/api/*`) |
| Vercel Boundary (`VERCEL=1`) | `GET /api/setup/check` with `VERCEL=1` | **Passed** (`503` JSON with `code: "LOCAL_AGENT_REQUIRED"`) |
| Vercel Workspace Auth (`VERCEL=1`) | `GET /api/workspaces` without session cookie (`VERCEL=1`) | **Verified** (`307` redirect to `/sign-in` via Clerk middleware; route itself also enforces `isVercelServerless()`) |
| Cloud Search API (`VERCEL=1`) | `POST /api/search` (`{"language":"typescript","limit":1}`, `VERCEL=1`) | **Passed** (`200 OK`, `5136` bytes) |
| Secret Hygiene | `git ls-files .env* "web/.env*"` | **Passed** (only `.env.example` tracked; `.env` and `web/.env.local` ignored) |
| Production Security Audit | `npm audit --omit=dev` (root & `web/`) | **Advisories Present** (Root: `3` — `simple-git` critical, `zod` high, `uuid` moderate; `web/`: `1` — `zod` high; `zod` fix is a breaking v3→v4 change) |

---

## 5. Known Limitations & Follow-Up Recommendations

1. **Production Dependency Advisories:** Schedule a follow-up upgrade to address upstream advisories in `simple-git` / `uuid` (root CLI) and plan the `zod` v3→v4 migration across root and `web/`. Note that `simple-git` is never invoked in Vercel cloud routes.
2. **Ephemeral Persistence on Vercel:** `saved-repos` and `search-history` currently store JSON on local disk (`~/.reposoul`). When deployed across stateless Vercel serverless instances, configure an external datastore (e.g. Postgres / Redis) if server-persisted cross-device history is required.
3. **Vercel Dashboard Setup:** Set Vercel Project Root Directory to `web`, configure Clerk keys and optional AI/GitHub env vars per [`docs/deployment/VERCEL_DEPLOYMENT.md`](../deployment/VERCEL_DEPLOYMENT.md), and keep `.env` / `web/.env.local` untracked locally.

