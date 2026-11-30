# REPOSOUL — Phase 0: Repository Cleanup & Vercel Readiness Audit

**Date:** 2026-11-30  
**Branch:** `main`  
**Baseline Commit:** `77b0d7252e0b78b521e396d2a21a6db61d79f891`  
**Deployment Target:** Vercel (Web Workbench) + Local Machine (CLI / MCP / Local Agent)

---

## 1. Baseline Git & Security Snapshot

- **Tracked secret scan (`git grep` across HEAD):** Clean (`0` matches for GitHub PAT/OAuth, Groq, or Clerk secret patterns).
- **Environment file history check (`git log --all --stat -- .env web/.env.local`):** Clean (`False` — never committed).
- **Uncommitted user work present at Phase 0 start (MUST BE PRESERVED):**
  - Witch & Spider atmosphere feature (`web/components/HauntedCreatures.tsx`, `web/components/AtmosphereProvider.tsx`, `web/components/AppShell.tsx`, `web/components/LandingExperience.tsx`, `web/app/settings/page.tsx`, `web/app/globals.css`, `web/public/mascot/static/haunted-*.png`, `web/public/mascot/bats.gif`, updated `reports/FINAL_UI_*.md`).
  - Brand assets (`assets/annimated_reposoul_logo.gif`, `assets/annimated_reposoul_logo2.gif`, `assets/reposoul_logo.png`).
  - Prior minor modifications in `web/components/GraveyardCard.tsx`, `MobileNav.tsx`, `Topbar.tsx`, `workspaces/page.tsx`, `workspaces/[id]/page.tsx`.

---

## 2. Complete File & Directory Classification

### A. Core Application Source (`src/`, `web/`, `tests/`, `data/`) — **KEEP**
| Path | Classification | Notes |
|---|---|---|
| `src/**/*.ts` | **KEEP** | Core CLI (`src/cli.ts`), `ReposoulHunter`, 25 services, language analyzers, MCP server (`src/mcp/`), shared types (`src/types/index.ts`). |
| `tests/**/*.ts` | **KEEP** | 22 unit test files (489 passing tests), fixtures, and setup. |
| `data/` | **KEEP** | `ml-models.json`, `training-data.json`, `sample-repositories.txt` used by `MLPredictor` / `MLTrainer`. |
| `web/app/**` | **KEEP / UPDATE** | Next.js 16 App Router pages and 18 API routes. API routes need explicit `runtime = 'nodejs'` and clean Vercel/local-agent boundary guards. |
| `web/components/**` | **KEEP** | All UI components including `SoulMascot`, `AtmosphereProvider`, `HauntedCreatures`, `SmoothScrollProvider`, `GraveyardCard`, workspace tabs. |
| `web/lib/**` | **KEEP / UPDATE** | `api.ts`, `format.ts`, `haptics.ts`, `mascot-manifest.ts`, `reposoul-server.ts`, `token-context.tsx`, `use-workspace-events.ts`. Consolidate duplicated `getRequire()` calls into shared `reposoul-server.ts` / `runtime.ts`. |
| `web/public/**` | **KEEP** | All 10 Soul mascot GIFs, `haunted-witch.gif`, `haunted-spider-topview.gif`, `bats.gif`, static PNGs in `static/`, `favicon.svg`, `reposoul-icon.svg`. |

### B. Configuration, CI & Kiro Infrastructure — **KEEP / UPDATE**
| Path | Classification | Notes |
|---|---|---|
| `package.json`, `package-lock.json` | **KEEP** | Root CLI & services manifest (`reposoul`). |
| `web/package.json`, `web/package-lock.json` | **KEEP / UPDATE** | Web dashboard manifest (`reposoul-dashboard`). Fix broken `"lint": "next lint"` script (removed in Next 16). |
| `.gitignore` | **KEEP / UPDATE** | Exclude generated artifacts (`coverage/`, `dist/`, `web/.next/`, `*.tsbuildinfo`, `.env*`, local workspace dirs). |
| `.env.example` | **UPDATE** | Add Clerk, `REPOSOUL_WORKSPACE_DIR`, and `REPOSOUL_LOCAL_AGENT_URL` placeholders; add `web/.env.example`. |
| `tsconfig.json`, `tsconfig.test.json`, `vitest.config.ts`, `eslint.config.mjs`, `.prettierrc`, `.prettierignore` | **KEEP** | Core TypeScript, Vitest, ESLint, and Prettier config. |
| `web/tsconfig.json`, `web/tailwind.config.ts`, `web/postcss.config.js`, `web/proxy.ts` | **KEEP** | Next.js, Tailwind v3, PostCSS, Clerk middleware (`proxy.ts`). |
| `web/next.config.mjs` | **UPDATE** | Add `outputFileTracingRoot` / `outputFileTracingIncludes` (or `vercel.json`) for tracing `../dist/**` and external packages cleanly on Vercel. |
| `.github/**` | **KEEP / UPDATE** | Keep PR/Issue templates and `ci.yml`; update CI to also typecheck & build `web/`. |
| `.kiro/**` | **KEEP** | Steering files (`architecture.md`, `coding-standards.md`, `licensing-and-attribution.md`, `product.md`, `security.md`) and `.kiro/settings/mcp.json`. |
| `LICENSE`, `NOTICE.md` | **KEEP** | MIT License and third-party copyright/attribution notices. |

### C. Root Documentation & Historical Reports — **KEEP AND REORGANIZE**
Root must contain **only `README.md`** for project documentation (plus legal `LICENSE` and `NOTICE.md`).

| Current Path | Target Path | Classification | Reason |
|---|---|---|---|
| `README.md` | `README.md` | **UPDATE** | Root entry point — update for Web Dashboard, Vercel vs Local Agent architecture, Mascots, and current commands. |
| `DEPLOYMENT.md` | *(Remove — superseded)* | **REMOVE** | Obsolete Phase 1 draft claiming "A web dashboard is planned but not yet implemented"; replaced by `docs/deployment/VERCEL_DEPLOYMENT.md` & `LOCAL_AGENT_DEPLOYMENT.md`. |
| `CONTRIBUTING.md` | `docs/guides/CONTRIBUTING.md` | **KEEP AND REORGANIZE** | Update outdated "No test suite exists yet" note. |
| `GLOBAL_INSTALL.md` | `docs/setup/CLI_GLOBAL_INSTALL.md` | **KEEP AND REORGANIZE** | Global CLI install instructions belong in `docs/setup/`. |
| `SECURITY.md` | `docs/security/SECURITY_OVERVIEW.md` (+ `.github/SECURITY.md`) | **KEEP AND REORGANIZE** | Consolidate security policy and credential handling; keep `.github/SECURITY.md` for GitHub security tab discovery while keeping root clean. |
| `setup-token.md` | `docs/setup/GITHUB_SETUP.md` | **KEEP AND REORGANIZE** | GitHub PAT/OAuth token setup belongs in `docs/setup/`. |
| `examples.md` | `docs/guides/CLI_EXAMPLES.md` | **KEEP AND REORGANIZE** | CLI usage examples belong in `docs/guides/`. |
| `TECH-DEBT-METRICS.md` | `docs/guides/TECH_DEBT_METRICS.md` | **KEEP AND REORGANIZE** | Organization scan metric formulas belong in `docs/guides/`. |
| `docs/ARCHITECTURE.md` | `docs/architecture/SYSTEM_ARCHITECTURE.md` | **KEEP AND REORGANIZE** | Expand with Cloud (Vercel) vs Local Agent runtime boundary. |
| `docs/GETTING_STARTED.md` | `docs/setup/DEVELOPMENT_SETUP.md` | **KEEP AND REORGANIZE** | Consolidate local setup instructions. |
| `docs/KIRO_INTEGRATION.md` | `docs/setup/KIRO_SETUP.md` | **KEEP AND REORGANIZE** | Kiro IDE & 12 MCP tools setup. |
| `docs/SECURITY.md` | `docs/security/CREDENTIAL_HANDLING.md` | **KEEP AND REORGANIZE** | Detailed credential & subprocess security model. |
| `docs/TROUBLESHOOTING.md` | `docs/guides/TROUBLESHOOTING.md` | **KEEP AND REORGANIZE** | Move into `docs/guides/`. |
| `reports/FINAL_*.md`, `reports/*AUDIT*.md` | `docs/reports/audits/` | **KEEP AND REORGANIZE** | Preserve historical & final UI/sprint audit reports. |
| `reports/PHASE_*.md`, `reports/UI_REDESIGN_*.md`, `reports/FINAL_*_IMPLEMENTATION_REPORT.md` | `docs/reports/implementation/` | **KEEP AND REORGANIZE** | Preserve phase implementation reports with dates intact. |
| `reports/FINAL_UI_TEST_REPORT.md` | `docs/reports/testing/` | **KEEP AND REORGANIZE** | Preserve UI verification report. |

### D. Proven Unused / Obsolete Artifacts — **REMOVE**
| Exact Path | Reason | Evidence of Non-Usage | Potential Impact | Safe to Remove? |
|---|---|---|---|---|
| `assets/careerpilot_report.md` | Unrelated report from another project ("CareerPilot AI", resume PDF evaluation) | Zero references in `src/`, `web/`, `tests/`, `docs/`, `.kiro/` (`careerpilot_report: []`) | None | **Yes** |
| `up.ps1` | One-off developer git commit script for an old UI commit (`web/app/page.tsx web/lib/api.ts`) | Zero references anywhere (`up.ps1: []`); hardcodes local path `d:\kraven` | None | **Yes** |
| `bower-blueprint.md` | Generated sample output left in repo root from testing `reposoul blueprint` | Zero references in `src/`, `web/`, `tests/` (`bower-blueprint: []`) | None (CLI generates blueprints on demand) | **Yes** |
| `bower-bower-workspace/` | Generated 3-file sample scaffold (`blueprint.json`, `blueprint.md`, `WORKSPACE.md`) left in repo root | Zero references in `src/`, `web/`, `tests/` (`bower-bower-workspace: []`); not a cloned git repo | None (CLI generates workspaces in `REPOSOUL_WORKSPACE_DIR`) | **Yes** |
| `DEPLOYMENT.md` | Outdated Phase 1 doc ("web dashboard is planned but not yet implemented") | Superseded by `docs/deployment/VERCEL_DEPLOYMENT.md` | None once replaced in `docs/deployment/` | **Yes** |
| `web/.agents/` & `web/skills-lock.json` | Third-party Clerk agent skill markdown bundles downloaded into `web/` | Zero imports in `web/app/`, `web/components/`, `web/lib/`, `tests/` (`skills-lock: []`); bloats `web/` deployment context | None on app runtime or build | **Yes** |

### E. Items Flagged **INVESTIGATE**
| Path | Reason | Action |
|---|---|---|
| `assets/annimated_reposoul_logo.gif`, `assets/annimated_reposoul_logo2.gif`, `assets/reposoul_logo.png`, `assets/reposoul-logo.svg`, `assets/social-preview.svg`, `assets/theme-tokens.json` | User-provided brand/design assets in `assets/` | **RETAIN** per Non-Negotiable Rule 4 ("Preserve all user-created Soul mascot assets, Halloween assets and production UI assets"). |
| `web/public/mascot/bats.gif` | User-added animated GIF (`437×399`, 9 frames) in `web/public/mascot/` | **RETAIN** per Rule 4 (also extract frame-0 static fallback in `web/public/mascot/static/bats.png` for consistency). |

---

## 3. Environment Variables Inventory

| Variable | Required? | Scope | Used In |
|---|---|---|---|
| `GITHUB_TOKEN` | Recommended (required for 5k/hr) | Server-only (CLI / MCP / Node API fallback) | `src/cli.ts`, `src/mcp/server.ts`, `src/reposoul.ts` |
| `GITHUB_OAUTH_TOKEN` | Optional | Server-only | `src/mcp/server.ts`, `src/reposoul.ts` |
| `GITHUB_TOKEN_TYPE` | Optional (`pat` \| `oauth`) | Server-only | `src/reposoul.ts` |
| `GROQ_API_KEY` | Optional | Server-only | `src/services/embedding-service.ts`, `src/services/query-understanding.ts`, `web/app/api/ai-search/route.ts` |
| `GROQ_MODEL` | Optional | Server-only | `src/services/query-understanding.ts` |
| `REPOSOUL_WORKSPACE_DIR` | Optional | Local CLI / Agent only | Local workspace path preference |
| `NEXT_PUBLIC_CLERK_PUBLISHABLE_KEY` | Required for Web Auth | Public client key (Clerk) | Clerk Next.js SDK (`@clerk/nextjs`) |
| `CLERK_SECRET_KEY` | Required for Web Auth | Server-only | Clerk Next.js middleware (`web/proxy.ts`) |
| `NEXT_PUBLIC_CLERK_SIGN_IN_URL` | Required for custom sign-in | Public route path (`/sign-in`) | Clerk routing |
| `NEXT_PUBLIC_CLERK_SIGN_UP_URL` | Required for custom sign-up | Public route path (`/sign-up`) | Clerk routing |
| `NEXT_PUBLIC_CLERK_SIGN_IN_FALLBACK_REDIRECT_URL` | Optional (`/dashboard`) | Public route path | Clerk routing |
| `NEXT_PUBLIC_CLERK_SIGN_UP_FALLBACK_REDIRECT_URL` | Optional (`/dashboard`) | Public route path | Clerk routing |
| `NEXT_PUBLIC_CLERK_AFTER_SIGN_IN_URL` | Optional (`/dashboard`) | Public route path | Clerk routing |
| `NEXT_PUBLIC_CLERK_AFTER_SIGN_UP_URL` | Optional (`/dashboard`) | Public route path | Clerk routing |

---

## 4. Vercel Compatibility & Execution Environment Split

All 18 routes under `web/app/api/` currently load `../dist/` dynamically via `createRequire()` (except `/api/setup/check` which runs `execFile('where'|'which', ...)`).

| Route Group | Execution Environment | Vercel Compatibility | Notes |
|---|---|---|---|
| `/`, `/landing`, `/discover`, `/setup`, `/settings`, `/sign-in`, `/sign-up`, `/dashboard`, `/saved`, `/investigate/*`, `/blueprint/*`, `/workspaces*` | **Vercel (Next.js App Router)** | Compatible | Client/SSR pages work on Vercel; local workspace pages gracefully display Local Agent requirement when hosted remotely. |
| `/api/search`, `/api/ai-search`, `/api/analyze`, `/api/blueprint`, `/api/validate` | **Vercel Serverless (Node.js runtime)** | Compatible *if `dist/` is built & traced* | Pure HTTP (GitHub REST + Groq API) + in-memory ML/blueprint logic. Must enforce `runtime = 'nodejs'` and ensure Vercel build builds root `dist/` and traces `../dist/**` + `data/**`. |
| `/api/saved-repos`, `/api/search-history` | **Vercel Serverless (ephemeral) / External DB needed** | Partial | Currently read/write `~/.reposoul/*.json`. On Vercel serverless, `os.homedir()` is ephemeral/non-persistent across cold starts; safe fallback to `/tmp/.reposoul` works per-instance, while persistent cloud storage requires an external DB (documented as prerequisite). |
| `/api/setup/check`, `/api/workspaces`, `/api/workspaces/[id]`, `/status`, `/diff`, `/events`, `/monitor`, `/open`, `/validate`, `/tools`, `/release` | **Local REPOSOUL Agent ONLY** | **NOT Vercel-runnable** | Require local disk clones, `simple-git`, `chokidar` watchers, long-lived SSE, `kiro`/`code` process launch, or local `npm test`/`eslint`/`audit` subprocesses. Must return explicit `503` diagnostic JSON when `VERCEL=1` rather than failing opaquely or fabricating data. |

