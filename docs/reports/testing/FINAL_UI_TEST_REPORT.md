# REPOSOUL — Final UI/UX & Experience Engineering Test Report

**Date:** 2026-11-30  
**Verification Environment:** Windows (`d:\kraven` and `d:\kraven\web`)

---

## 1. Automated Typecheck, Unit Test, Lint & Build Results

| Check | Command | Scope | Outcome | Summary |
|---|---|---|---|---|
| Root TypeScript check | `npm run typecheck` | `src/**/*.ts` | **PASS** (exit 0) | 0 TypeScript errors |
| Root Unit Test Suite | `npx vitest run --reporter=basic` | `tests/unit/**/*.test.ts` (22 files) | **PASS** (exit 0) | **22 test files passed, 489 / 489 tests passed** (7.69s) |
| Root ESLint | `npm run lint --silent` | `src/**/*.ts`, `tests/**/*.ts` | **PASS** (exit 0) | 0 errors (139 pre-existing warnings in backend/test files) |
| Web TypeScript check | `cd web && npm run typecheck` | `web/**/*.{ts,tsx}` | **PASS** (exit 0) | 0 TypeScript errors |
| Web Production Build | `cd web && npm run build` (`next build --webpack`) | All 33 Next.js App Router routes | **PASS** (exit 0) | Compiled in 19.3s, TypeScript finished in 3.3s, 19/19 static pages generated |
| Web `next lint` (legacy script) | `cd web && npm run lint` | `web/` | **FAIL (Next 16 CLI removal)** | Next.js 16.4.6 removed `next lint`, treating `lint` as directory arg (`no such directory: D:\kraven\web\lint`) |

---

## 2. Live Production Server & Asset Verification

Started compiled production server (`node node_modules/next/dist/bin/next start -p 3100` in `web/`) and verified HTTP status codes across routes, API endpoints, brand SVGs, animated mascot GIFs, and reduced-motion static PNG fallbacks:

| Endpoint / Asset | HTTP Status | Size (bytes) | Notes |
|---|---|---|---|
| `GET /` | `200` | 42,964 | Landing page (post witch & spider integration) |
| `GET /landing` | `200` | 43,627 | Standalone landing route |
| `GET /mascot/haunted-witch.gif` | `200` | 251,513 | Flying Witch animated GIF (`437×399`, transparent) |
| `GET /mascot/haunted-spider-topview.gif` | `200` | 244,352 | Top-down Hanging Spider animated GIF (`437×399`, transparent) |
| `GET /mascot/static/haunted-witch.png` | `200` | 52,702 | Frame-0 transparent static fallback |
| `GET /mascot/static/haunted-spider-topview.png` | `200` | 56,715 | Frame-0 transparent static fallback |
| `GET /discover` | `200` | 16,170 | The Graveyard discovery page |
| `GET /setup` | `200` | 15,994 | The Ritual setup wizard |
| `GET /api/setup/check` | `200` | 1,013 | Environment dependency check API |
| `GET /favicon.svg` | `200` | 768 | Brand favicon |
| `GET /reposoul-icon.svg` | `200` | 1,190 | Sidebar/Navbar vector icon |
| `GET /mascot/soul-idle.gif` | `200` | 342,207 | Animated GIF |
| `GET /mascot/soul-detective.gif` | `200` | 367,593 | Animated GIF |
| `GET /mascot/soul-analyst.gif` | `200` | 406,608 | Animated GIF |
| `GET /mascot/soul-architect.gif` | `200` | 425,601 | Animated GIF |
| `GET /mascot/soul-resurrection.gif` | `200` | 391,051 | Animated GIF |
| `GET /mascot/soul-technician.gif` | `200` | 378,277 | Animated GIF |
| `GET /mascot/soul-guardian.gif` | `200` | 391,162 | Animated GIF |
| `GET /mascot/soul-victory.gif` | `200` | 357,051 | Animated GIF |
| `GET /mascot/soul-broken.gif` | `200` | 380,553 | Animated GIF |
| `GET /mascot/soul-sleeping.gif` | `200` | 375,673 | Animated GIF |
| `GET /mascot/static/soul-*.png` (all 10) | `200` | 67,060 – 93,620 | Frame-0 transparent static fallbacks |

---

## 3. Reference & Dead-Code Verification

- Verified `.ui-references` directory does not exist (`Test-Path .ui-references` → `False`).
- Verified zero source files reference `.ui-references/`, `components/Header`, or `RepoCard`.
- Verified all 22 public asset files (`favicon.svg`, `reposoul-icon.svg`, 10 GIFs, 10 static PNGs) exist on disk and return HTTP `200`.

---

## 4. Behavioral & Visual Checks Verified by Code Inspection & Build

- **Reduced motion:** `AtmosphereProvider` listens to `(prefers-reduced-motion: reduce)` and user `motionMode` (`system` / `reduce` / `full`); `SoulMascot` swaps `.gif` for frame-0 `.png`; `SmoothScrollProvider` disables Lenis and passes `reducedMotion` to `<MotionConfig>`.
- **Pointer-event safety:** `AtmosphereProvider` overlays use `pointer-events-none` and `z-[5]`; `halloween.js` uses `pointer-events: none` and `--halloween-page-z-index: 15`, keeping all workbench controls, dialogs (`z-50`), and topbar (`z-40`) unobstructed.
- **Nested scrolling:** Lenis is scoped strictly to `/`, `/landing`, and `/setup` and explicitly ignores `pre`, `code`, `table`, `[role="dialog"]`, `[data-lenis-prevent]`, and scrollable `.overflow-y-auto` / `.overflow-x-auto` containers.
- **Responsive & interactive browser testing:** Authenticated Clerk-gated routes (`/dashboard`, `/investigate/*`, `/blueprint/*`, `/workspaces/*`, `/settings`) were verified via TypeScript compilation and `next build` static/dynamic route generation; interactive headless-browser Playwright E2E clicking through OAuth-protected routes was not executed (no Playwright suite is configured in the repository).

