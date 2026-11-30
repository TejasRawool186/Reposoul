# REPOSOUL — Final UI/UX & Experience Engineering Sprint: Repository & Asset Audit

**Date:** 2026-11-30  
**Scope:** Full-stack repository, asset, reference, and UX audit prior to final UI/UX implementation.

---

## 1. Existing Application Architecture

REPOSOUL is a dual-package TypeScript workspace:

1. **Core CLI, Services & MCP Server (`d:\kraven\src\`)**
   - Compiled to `dist/` via `tsc` and loaded by the Next.js API routes via `web/lib/reposoul-server.ts` (`createRequire`).
   - 24+ services (`analyzer.ts`, `blueprint-generator.ts`, `dependency-analyzer.ts`, `fork-analyzer.ts`, `github.ts`, `kiro-launcher.ts`, `ml-predictor.ts`, `semantic-discovery.ts`, `validation-service.ts`, `workspace-manager.ts`, `workspace-monitor.ts`, `workspace-registry.ts`, `tool-integration-service.ts`, `contribution-report.ts`, etc.).
   - Baseline unit test suite: **22 test files, 489 tests passing** (`npx vitest run`).

2. **Next.js Web Application (`d:\kraven\web\`)**
   - **Framework:** Next.js `16.4.6` (App Router, Turbopack), React `19.3.1`, TypeScript `5.6.3`, Tailwind CSS `3.4.14`.
   - **Auth:** Clerk (`@clerk/nextjs` `^7.10.10`) with GitHub OAuth token extraction in `web/lib/token-context.tsx` and route protection in `web/proxy.ts`.
   - **API Routes (`web/app/api/`):**
     - `/api/search`, `/api/ai-search`, `/api/search-history`, `/api/saved-repos`
     - `/api/analyze`, `/api/blueprint`, `/api/validate`, `/api/setup/check`
     - `/api/workspaces`, `/api/workspaces/[id]`, `/api/workspaces/[id]/status`, `/api/workspaces/[id]/diff`, `/api/workspaces/[id]/events` (SSE), `/api/workspaces/[id]/monitor`, `/api/workspaces/[id]/open`, `/api/workspaces/[id]/release`, `/api/workspaces/[id]/tools`, `/api/workspaces/[id]/validate`
   - **Pages (`web/app/`):**
     - `/` (`app/page.tsx`) — Marketing landing page (standalone without AppShell)
     - `/landing` (`app/landing/page.tsx`) — Duplicate legacy landing page (can share/redirect cleanly)
     - `/dashboard` (`app/dashboard/page.tsx`) — The Crypt (overview dashboard)
     - `/discover` (`app/discover/page.tsx`) — The Graveyard (natural language + AI search)
     - `/saved` (`app/saved/page.tsx`) — Preserved Souls (shortlisted repositories)
     - `/investigate/[owner]/[repo]` (`app/investigate/[owner]/[repo]/page.tsx`) — The Autopsy Room
     - `/blueprint/[owner]/[repo]` (`app/blueprint/[owner]/[repo]/page.tsx`) — The Resurrection Plan
     - `/workspaces` (`app/workspaces/page.tsx`) — Resurrection Chambers list
     - `/workspaces/[id]` (`app/workspaces/[id]/page.tsx`) — 6-tab Workspace Detail (Overview, Files, Git, Validation, Events, Release)
     - `/workspaces/[id]/validate` (`app/workspaces/[id]/validate/page.tsx`) — Trial by Fire (Validation Center)
     - `/workspaces/[id]/release` (`app/workspaces/[id]/release/page.tsx`) — The Grave Opens (Contribution Report)
     - `/setup` (`app/setup/page.tsx`) — The Ritual (6-step setup wizard)
     - `/settings` (`app/settings/page.tsx`) — Control Room
     - `/sign-in`, `/sign-up` — Clerk authentication screens

3. **Existing UI Components & Design Tokens**
   - `AppShell.tsx`, `Sidebar.tsx`, `Topbar.tsx`, `MobileNav.tsx`, `AtmosphereLayer.tsx`, `SoulGuide.tsx`, `GraveyardCard.tsx`, `RepoCard.tsx`, `Header.tsx` (legacy unused header).
   - `components/ui/`: `Badge.tsx`, `Button.tsx`, `Card.tsx`, `Input.tsx`, `ScoreRing.tsx`, `Spinner.tsx`.
   - `components/workspace/`: `OverviewTab.tsx`, `FilesTab.tsx`, `GitTab.tsx`, `ValidationTab.tsx`, `TasksTab.tsx`, `ReleaseTab.tsx`.
   - Design tokens in `web/tailwind.config.ts` and `web/app/globals.css`: `#09090B` background, `#121216` surface, `#1B1A20` elevated, `#2A2630` border, `#F97316` primary ember orange, `#991B1B` blood accent, `#E7E5E4` primary text, `#A8A29E` secondary text, `#57534E` muted text. Fonts: `IM Fell English` (display), `Inter` (sans), `JetBrains Mono` (mono).

---

## 2. Complete Asset Inventory

### 2.1 Soul Mascot GIF Collection (`web/public/mascot/`)

All 10 expected Soul mascot assets are present as true animated transparent GIFs (not static sprite sheets):

| # | Exact File Path | Filename | Format | Dimensions | Size (bytes) | Mode / Transparency | Type / Frames | Intended Mascot State |
|---|---|---|---|---|---|---|---|---|
| 1 | `web/public/mascot/soul-idle.gif` | `soul-idle.gif` | GIF | 418×418 | 342,207 | Palette (`P`), Transparent (`True`) | Individual animated GIF (9 frames) | **Soul Idle** — Dashboard, Sidebar, Landing, idle |
| 2 | `web/public/mascot/soul-detective.gif` | `soul-detective.gif` | GIF | 437×399 | 367,593 | Palette (`P`), Transparent (`True`) | Individual animated GIF (9 frames) | **Soul Detective** — Graveyard discovery, search, empty results |
| 3 | `web/public/mascot/soul-analyst.gif` | `soul-analyst.gif` | GIF | 437×399 | 406,608 | Palette (`P`), Transparent (`True`) | Individual animated GIF (9 frames) | **Soul Analyst** — Autopsy Room, health/dependency analysis |
| 4 | `web/public/mascot/soul-architect.gif` | `soul-architect.gif` | GIF | 437×399 | 425,601 | Palette (`P`), Transparent (`True`) | Individual animated GIF (9 frames) | **Soul Architect** — Blueprint generation, revival planning |
| 5 | `web/public/mascot/soul-resurrection.gif` | `soul-resurrection.gif` | GIF | 437×399 | 391,051 | Palette (`P`), Transparent (`True`) | Individual animated GIF (9 frames) | **Soul Resurrection** — Workspaces, cloning, Kiro launch |
| 6 | `web/public/mascot/soul-technician.gif` | `soul-technician.gif` | GIF | 437×399 | 378,277 | Palette (`P`), Transparent (`True`) | Individual animated GIF (9 frames) | **Soul Technician** — Setup wizard, Control Room config |
| 7 | `web/public/mascot/soul-guardian.gif` | `soul-guardian.gif` | GIF | 437×399 | 391,162 | Palette (`P`), Transparent (`True`) | Individual animated GIF (9 frames) | **Soul Guardian** — Security scanning, Validation, Release gate |
| 8 | `web/public/mascot/soul-victory.gif` | `soul-victory.gif` | GIF | 433×395 | 357,051 | Palette (`P`), Transparent (`True`) | Individual animated GIF (9 frames) | **Soul Victory** — Validation pass, completed tasks, release ready |
| 9 | `web/public/mascot/soul-broken.gif` | `soul-broken.gif` | GIF | 437×399 | 380,553 | Palette (`P`), Transparent (`True`) | Individual animated GIF (9 frames) | **Soul Broken** — Build/validation failure, workspace/API errors |
| 10 | `web/public/mascot/soul-sleeping.gif` | `soul-sleeping.gif` | GIF | 437×399 | 375,673 | Palette (`P`), Transparent (`True`) | Individual animated GIF (9 frames) | **Soul Sleeping** — Empty saved repos, no active workspaces, idle |

### 2.2 Brand & Logo Assets (`assets/`)

| Exact File Path | Filename | Format | Dimensions | Size (bytes) | Transparency | Notes |
|---|---|---|---|---|---|---|
| `assets/annimated_reposoul_logo.gif` | `annimated_reposoul_logo.gif` | GIF | 414×414 | 328,763 | `P` / `True` | Animated brand logo (9 frames) |
| `assets/annimated_reposoul_logo2.gif` | `annimated_reposoul_logo2.gif` | GIF | 414×414 | 322,261 | `P` / `True` | Alternate animated brand logo (9 frames) |
| `assets/reposoul_logo.png` | `reposoul_logo.png` | PNG | 1312×1199 | 1,290,234 | `RGB` / `False` | High-res static logo (opaque background) |
| `assets/favicon.svg` | `favicon.svg` | SVG | vector | 768 | Transparent | Brand icon SVG — **missing from `web/public/favicon.svg`!** |
| `assets/reposoul-icon.svg` | `reposoul-icon.svg` | SVG | vector | 1,190 | Transparent | App icon SVG |
| `assets/reposoul-logo.svg` | `reposoul-logo.svg` | SVG | vector | 2,637 | Transparent | Full vector logo |
| `assets/social-preview.svg` | `social-preview.svg` | SVG | vector | 3,161 | N/A | Social card SVG |

### 2.3 Missing / Gap Findings
- **Zero missing Soul mascot GIFs**: All 10 states exist in `web/public/mascot/`, however **none of them are currently wired into any React component or page** (the UI currently renders hardcoded inline `<svg>` ghosts and Unicode emojis like `🔥`, `👁`, `🪦`).
- **Missing static fallback / reduced-motion frames**: In `prefers-reduced-motion` or `animated={false}` mode, animated GIFs still loop unless we provide static first-frame fallback images (e.g., extracted WebP/PNG frame-0 stills in `web/public/mascot/static/` or a canvas/static asset fallback) so reduced-motion genuinely stops GIF animation!
- **Missing `web/public/favicon.svg`**: `web/app/layout.tsx` sets `icons: { icon: '/favicon.svg' }`, which currently 404s because `assets/favicon.svg` was never copied into `web/public/favicon.svg`.

---

## 3. Reference Material Audit (`.ui-references/`)

1. **`.ui-references/github-graveyard`** (`lassiecoder/github-graveyard`)
   - Present locally. Next.js app with tombstone cards (`Tombstone.tsx`), epitaph generator (`lib/epitaphs.ts`), ghost peeker, dirt mound, grain texture.
   - License: No explicit `LICENSE` file in repo; README uses standard open-source patterns. Courtesy attribution already recorded in `NOTICE.md`.
2. **`.ui-references/hauntedweb`** (`iduyguay/hauntedweb`)
   - Present locally. MIT License (`Copyright (c) 2026 iduyguay`).
   - Provides CRT scanline/vignette/scan-roll atmosphere concepts and `prefers-reduced-motion` guards. Full MIT license text preserved in `NOTICE.md`.
3. **`rogulia/halloween.js`**
   - Not currently installed in `web/package.json` or cloned into `.ui-references/`.
   - Published on npm as `halloween.js@1.0.3` (MIT license, zero dependencies).
   - API operates via `<body>` classes (`halloween`, `halloween-eyes`, `halloween-witches`, `halloween-spider-drop`, `halloween-tombstones`, `halloween-screen-{left|right}-{top|bottom}`), JS exports `halloween()` & `pageEffects`, and year-round override via `data-halloween-start="01-01"` and `data-halloween-end="31-12"`.

---

## 4. Current Dependencies, UX Bugs & Risks

### Dependencies to Add (`web/package.json`)
- `halloween.js` (`^1.0.3`, MIT) — Haunted atmosphere engine.
- `lenis` (`^1.3.29`, MIT) — Smooth scrolling on editorial/long-form routes.
- `motion` or `framer-motion` (`^14.14.0`, MIT, React 19 compatible) — Orchestrated transitions & micro-interactions.
- `lucide-react` (MIT) — Consistent technical SVG iconography replacing structural emojis (`⚙`, `🔥`, `🔨`, `🧪`, etc.).

### Concrete Issues Identified in Existing UI
1. **Unformatted floating-point scores in Autopsy Room (`src/services/analyzer.ts` → `web/app/investigate/[owner]/[repo]/page.tsx` & `ScoreRing.tsx`):**
   - `calculateRevivalPotential` (`starsWeight = min(stars/10, 20)`) and `calculateCommunityEngagement` (`stars / forks / 2`) return raw floats (e.g. `64.38461538461539`). `ScoreRing` and `MetricRow` render the raw float directly, causing visual overflow inside the ring and unreadable metrics.
2. **Duplicate `<h1>` & duplicate route:**
   - `investigate/[owner]/[repo]/page.tsx` and `blueprint/[owner]/[repo]/page.tsx` each render two `<h1>` elements on the same page.
   - `web/app/landing/page.tsx` duplicates `web/app/page.tsx`.
3. **Hardcoded emoji icons in structural navigation & dashboards:**
   - `Sidebar.tsx`, `MobileNav.tsx`, `Topbar.tsx`, `validate/page.tsx`, `dashboard/page.tsx` rely on platform-inconsistent Unicode emojis instead of crisp SVG icons + Soul mascots.
4. **Full-page reload on Calm Mode toggle (`AtmosphereLayer.tsx` & `settings/page.tsx`):**
   - Toggling calm mode calls `window.location.reload()` instead of updating a centralized React `AtmosphereProvider` context instantaneously.
5. **Contrast & accessibility gaps:**
   - `--text-3` (`#57534E`) on `#09090B` / `#121216` is below 4.5:1 WCAG AA contrast for readable labels (contrast ratio ~2.5:1); small `9px–10px` labels hurt legibility.
   - `Tombstone` cards, `Setup` wizard steps, and `Control Room` lack expandable contextual diagnostics, structured error recovery cards, and state-driven `SoulMascot` integration.
6. **Zero usage of `web/public/mascot/*.gif`:**
   - None of the 10 Soul GIFs are integrated anywhere yet.

---

## 5. Phased Implementation Plan

- **Phase 1 (Design Foundation):** Upgrade design tokens (`globals.css`, `tailwind.config.ts`), raise muted text contrast where text must be read, add semantic tactile/focus/elevation utilities, copy `favicon.svg` & `reposoul-icon.svg` to `web/public/`, and add `lib/format.ts` (`formatScore`, `formatAge`, `formatCompactNumber`).
- **Phase 2 (Soul Mascot System):** Generate static first-frame PNG/WebP fallbacks for reduced-motion/non-animated mode from the existing GIFs, build `web/lib/mascot-manifest.ts` and `web/components/SoulMascot.tsx` (lazy loading, `aspect-square`, zero CLS, reduced-motion aware), and upgrade `SoulGuide.tsx` to use real Soul mascots.
- **Phase 3 (Haunted Atmosphere Engine):** Install `halloween.js`, build centralized `AtmosphereProvider` (`web/components/AtmosphereProvider.tsx`) supporting `calm`, `haunted`, and `nightmare` presets, route-specific configuration, year-round `data-halloween-start="01-01"` / `data-halloween-end="31-12"` attributes, custom subtle CSS floating embers & ambient fog, zero pointer-event blocking, automatic route cleanup, and full reduced-motion/disable support.
- **Phase 4 (Motion & Tactile Haptics):** Install `lenis`, `framer-motion`, `lucide-react`. Build `SmoothScrollProvider` (Lenis initialized once on editorial routes `/`, `/landing`, `/setup`, with nested-scroll exclusions for `pre`, `code`, `[data-lenis-prevent]`, dialogs, and dense scrollable tables), `MotionPrimitives`, and `web/lib/haptics.ts` (CSS tactile feedback + optional feature-detected Web Vibration API with user toggle in Control Room).
- **Phase 5 & 6 (Page-by-Page Redesign & Developer Experience):** Upgrade all routes (`/`, `/dashboard`, `/discover`, `/saved`, `/investigate/[owner]/[repo]`, `/blueprint/[owner]/[repo]`, `/workspaces`, `/workspaces/[id]`, `/workspaces/[id]/validate`, `/workspaces/[id]/release`, `/setup`, `/settings`, `error.tsx`, `not-found.tsx`) with state-accurate Soul mascots, clean vector icons, score rounding, structured error recovery panels, and improved setup/settings ergonomics while preserving 100% of API/SSE/Kiro/MCP behavior.
- **Phase 7 & 8 (Optimization, Verification & Cleanup):** Run `tsc --noEmit`, `next build`, `npm run lint`, `vitest run`, verify asset paths, inspect layout/pointer-events/scroll/reduced-motion behavior, remove temporary `.ui-references/` repositories while preserving `NOTICE.md` attributions & `halloween.js` MIT attribution, and deliver all final reports.

