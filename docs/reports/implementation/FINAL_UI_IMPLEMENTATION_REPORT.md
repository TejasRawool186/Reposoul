# REPOSOUL — Final UI/UX & Experience Engineering Implementation Report

**Date:** 2026-11-30  
**Product:** REPOSOUL — Open Source Resurrection Workbench  
**Tagline:** Give abandoned software a second life.

---

## 1. Libraries Installed & Existing Stack Reused

### Newly Installed (`web/package.json`)
| Package | Version | License | Purpose |
|---|---|---|---|
| `halloween.js` | `^1.0.3` | MIT | Haunted screen-corner webs, blinking eyes, dropping spider, rising tombstones, year-round date override |
| `lenis` | `^1.3.29` | MIT | Smooth scrolling on editorial & setup routes (`/`, `/landing`, `/setup`) |
| `framer-motion` | `^14.14.0` | MIT | GPU-accelerated entrance transitions, scroll reveals, animated progress bars, `<MotionConfig>` |
| `lucide-react` | `^1.84.0` | ISC | Consistent vector iconography replacing structural Unicode emojis |

### Existing Stack Reused
- Next.js `16.4.6`, React `19.3.1`, TypeScript `5.6.3`, Tailwind CSS `3.4.14`
- `@clerk/nextjs` (`^7.10.10`) authentication & `TokenProvider` (`web/lib/token-context.tsx`)
- All existing Next.js API routes (`web/app/api/**`), SSE hook (`web/lib/use-workspace-events.ts`), and server bindings (`web/lib/reposoul-server.ts`)
- Existing workspace tabs (`OverviewTab.tsx`, `FilesTab.tsx`, `GitTab.tsx`, `ReleaseTab.tsx`, `TasksTab.tsx`)

---

## 2. Components & Utilities Added

| File | Purpose |
|---|---|
| `web/lib/format.ts` | `formatScore`, `formatCompactNumber`, `formatTimeAgo`, `formatAgeFromDays`, `parseOwnerRepo` |
| `web/lib/haptics.ts` | Feature-detected Web Vibration API wrapper (`triggerHaptic`, `isVibrationSupported`) |
| `web/lib/mascot-manifest.ts` | Central manifest mapping all 10 `SoulState` values to GIFs, static PNGs, intrinsic dimensions, and glows |
| `web/components/SoulMascot.tsx` | Reusable state-driven mascot component (`idle`, `detective`, `analyst`, `architect`, `resurrection`, `technician`, `guardian`, `victory`, `broken`, `sleeping`) with reduced-motion static PNG fallback and zero CLS |
| `web/components/AtmosphereProvider.tsx` | Centralized Halloween.js + CSS floating ember + vignette provider with `Calm`, `Haunted`, and `Nightmare` presets, route-scoped intensity, and independent `HauntedVisibilityConfig` state (`witchConfig`, `spiderConfig`) |
| `web/components/HauntedCreatures.tsx` | Dedicated `FlyingWitch` (`haunted-witch.gif`, `z-[2]` behind hero foreground, left-to-right flight) and top-down `HangingSpider` (`haunted-spider-topview.gif`, `z-30`, CSS silk thread descent/pause/retract) |
| `web/components/SmoothScrollProvider.tsx` | Lenis smooth scrolling on editorial routes with nested-scroll exclusions + Framer Motion `<MotionConfig>` |
| `web/components/MotionPrimitives.tsx` | `PageEnter`, `RevealSection`, `AnimatedProgressBar` |
| `web/components/ui/ErrorBanner.tsx` | Structured error recovery panel with `SoulMascot` (`broken`), root cause hint, retry safety, and recovery actions |
| `web/components/LandingExperience.tsx` | Shared landing experience powering `/` and `/landing` |

---

## 3. Components & Pages Updated

### Layout, Navigation & Primitives
- `web/app/layout.tsx` — Wrapped application with `AtmosphereProvider` and `SmoothScrollProvider`.
- `web/app/globals.css` & `web/tailwind.config.ts` — Tuned `--text-3` (`#857F7B`) for WCAG AA contrast on dark surfaces, added purple/orange Soul glow tokens, tactile utilities (`tactile-btn`, `tactile-card`), ember rise keyframes, and `halloween.js` CSS overrides (`--halloween-page-z-index: 15`).
- `web/components/AppShell.tsx` — Centralized layout shell (`z-20`) above atmospheric layers, removed duplicate `<AtmosphereLayer />` mounting.
- `web/components/AtmosphereLayer.tsx` — Converted to compatibility re-export delegating to `AtmosphereProvider` (eliminated `window.location.reload()`).
- `web/components/Sidebar.tsx` & `web/components/MobileNav.tsx` — Replaced Unicode emojis with `lucide-react` icons, `/reposoul-icon.svg`, and `<SoulMascot state="idle" size="xs" />`.
- `web/components/Topbar.tsx` — Added icon + text connection status pills (`GitHub OK` / `GitHub 60/hr`, `AI Active` / `Deterministic`), atmosphere preset chip, and Lucide search icon.
- `web/components/SoulGuide.tsx` — Integrated real `<SoulMascot />` assets mapped to route & application state.
- `web/components/GraveyardCard.tsx` — Added visible fork count (`GitFork`), improved contrast, `lucide-react` icons, and `formatCompactNumber` / `formatTimeAgo`.
- `web/components/ui/Button.tsx` — High-contrast primary button (`#09090B` text on `#F97316`), tactile press state, and haptic click hook.
- `web/components/ui/ScoreRing.tsx` — Rounded values via `formatScore()` (eliminating raw floating-point overflow), accessible `role="img"` + tier label.
- `web/components/workspace/ValidationTab.tsx` — Rounded score formatting, `ErrorBanner`, and `SoulMascot` (`guardian`).

### Pages Redesigned
- `/` (`web/app/page.tsx`) & `/landing` (`web/app/landing/page.tsx`) — Shared `<LandingExperience />` featuring `SoulMascot` (`idle` hero + interactive Soul Guide selector), 6-stage Ritual, Tombstone showcase, Lucide feature grid.
- `/dashboard` (`web/app/dashboard/page.tsx`) — The Crypt with `SoulMascot` (`idle` / `sleeping`), Quick Exhume validation, GitHub/AI status pills, Resurrection Chambers, shortcut cards, and `SoulGuide`.
- `/discover` (`web/app/discover/page.tsx`) — The Graveyard with `SoulMascot` (`detective`), natural-language search, client-side sorting (`Relevance`, `Most Stars`, `Most Forks`, `Oldest Commit`), language filter pills, archived toggle, and `ErrorBanner`.
- `/saved` (`web/app/saved/page.tsx`) — Preserved Souls with `SoulMascot` (`sleeping` when empty, `idle` when populated) and `ErrorBanner`.
- `/investigate/[owner]/[repo]` (`web/app/investigate/[owner]/[repo]/page.tsx`) — Autopsy Room with `SoulMascot` (`analyst`), single `<h1>`, rounded scores, honest heuristic methodology explanation, live `dependencyAnalysis` table/metrics rendering, and `ErrorBanner`.
- `/blueprint/[owner]/[repo]` (`web/app/blueprint/[owner]/[repo]/page.tsx`) — Blueprint with `SoulMascot` (`architect` / `victory`), single `<h1>`, phase filter, persisted action checklist, risk probability/impact, breaking dependency flags, and Kiro workspace launch.
- `/workspaces` (`web/app/workspaces/page.tsx`) & `/workspaces/[id]` (`web/app/workspaces/[id]/page.tsx`) — Resurrection Chambers with `SoulMascot` (`resurrection` / `sleeping` / `broken`), explicit SSE stream state badges, and `[data-lenis-prevent]` around scrollable logs/diffs.
- `/workspaces/[id]/validate` (`web/app/workspaces/[id]/validate/page.tsx`) — Trial by Fire with `SoulMascot` (`guardian` / `victory` / `broken`), Lucide category icons, rounded scores, and `ErrorBanner`.
- `/workspaces/[id]/release` (`web/app/workspaces/[id]/release/page.tsx`) — The Grave Opens with `SoulMascot` (`guardian` / `victory` / `broken`), PR preview, and clipboard feedback.
- `/setup` (`web/app/setup/page.tsx`) — The Ritual 6-step guide with `SoulMascot` (`technician` / `victory` / `broken`), expandable "What / Why / How to obtain / If it fails" guidance per step, live environment & GitHub rate-limit tests, and copyable MCP config.
- `/settings` (`web/app/settings/page.tsx`) — Control Room with `SoulMascot` (`technician`), Calm / Haunted / Nightmare preset switcher, master effects toggle, live preview toggle, **Haunted Creatures** section (independent Flying Witch & Hanging Spider opacity/size/speed/frequency/placement controls + live visibility preview stage), motion preference (`system` / `reduce` / `full`), Lenis toggle, visual tactile & Web Vibration API toggles, credential test/save, and reset control.
- `web/app/error.tsx` & `web/app/not-found.tsx` — Integrated `SoulMascot` (`broken` / `detective`) and recovery links.

---

## 4. Soul Mascot Assets Integrated
All 10 user-provided GIFs in `web/public/mascot/` are integrated via `MASCOT_MANIFEST` (`web/lib/mascot-manifest.ts`), alongside frame-0 transparent static PNG fallbacks in `web/public/mascot/static/` for `prefers-reduced-motion` and `animated={false}` states. `assets/favicon.svg` and `assets/reposoul-icon.svg` were copied into `web/public/` so favicon and brand icon links resolve cleanly.

---

## 5. Haunted Effects & Accessibility
- **Halloween.js integration:** Dynamic client-side import in `AtmosphereProvider.tsx`, year-round operation configured via `data-halloween-start="01-01"` and `data-halloween-end="31-12"` on `<body>`, full class cleanup on route/preset change, `--halloween-page-z-index: 15`, and `pointer-events: none`.
- **Route scoping:** Calm default in `/settings`, minimal clarity in `/setup`, zero moving characters over dense `/workspaces/*` diff/log panels, stronger graveyard/haunted atmosphere on `/`, `/dashboard`, and `/discover`.
- **Accessibility:** Fixed duplicate `<h1>` headings, raised muted text contrast, added `role="img"` & `aria-label` on `ScoreRing`, added icon + text status indicators (no color-only status), preserved keyboard focus rings and skip links, and ensured `prefers-reduced-motion` freezes animated GIFs to static PNGs and disables Lenis & Halloween.js ambient animations.

---

## 6. Regressions Fixed & Known Limitations
- **Fixed:** Raw floating-point scores in Autopsy Room (`abandonmentScore`, `revivalPotential`, `communityEngagement`, `marketRelevance`) are now consistently rounded with `formatScore`.
- **Fixed:** Missing `/favicon.svg` 404 resolved by copying `assets/favicon.svg` to `web/public/favicon.svg`.
- **Fixed:** `web/package.json` `"build"` updated to `"next build --webpack"` because Next.js 16.4.6 Turbopack panics on Windows when spawning its PostCSS Node child process (`next build --webpack` builds all 19 routes cleanly).
- **Known Limitation:** `web/package.json` `"lint": "next lint"` fails in Next.js 16.4.6 because the `next lint` CLI subcommand was removed in Next.js 16; root linting runs cleanly via `npm run lint` (`eslint src tests`).

