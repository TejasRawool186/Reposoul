# REPOSOUL UI Redesign — Phase 1 Audit

**Date:** November 2026  
**Auditor:** Kiro agent

---

## 1. Current application state

### Tech stack
- Next.js 16 App Router, React 18, TypeScript, Tailwind CSS v3
- No component library — all primitives are custom
- No font imports beyond system fonts

### Existing routes

| Route | File | Functionality |
|---|---|---|
| `/` | `app/page.tsx` | Discover page — structured search + saved repos |
| `/discover` | `app/discover/page.tsx` | AI semantic search |
| `/investigate/[owner]/[repo]` | `app/investigate/[owner]/[repo]/page.tsx` | Repository analysis tabs |
| `/blueprint/[owner]/[repo]` | `app/blueprint/[owner]/[repo]/page.tsx` | Revival blueprint |
| `/workspaces` | `app/workspaces/page.tsx` | Workspace list |
| `/workspaces/[id]` | `app/workspaces/[id]/page.tsx` | 6-tab workspace detail |
| `/workspaces/[id]/validate` | `app/workspaces/[id]/validate/page.tsx` | Validation center |
| `/workspaces/[id]/release` | `app/workspaces/[id]/release/page.tsx` | Release/contribution |
| `/settings` | `app/settings/page.tsx` | Token/key/dir config |
| `/setup` | `app/setup/page.tsx` | 6-step onboarding |

### Existing components
- `Header.tsx` — sticky top bar, token management
- `RepoCard.tsx` — repository card with Investigate/Blueprint links
- `ui/Button.tsx` — primary/secondary/ghost/danger variants
- `ui/Badge.tsx` — 6 color variants
- `ui/Card.tsx` — simple border+surface wrapper
- `ui/Input.tsx` — basic input
- `ui/ScoreRing.tsx` — SVG ring for scores
- `ui/Spinner.tsx` — loading spinner
- `components/workspace/` — 6 workspace tab components

### Existing design tokens
- Background: `#090909`, Surface: `#111111`, Elevated: `#191919`
- Primary: `#F97316` (ember orange), Border: `#222222`
- Text: `#F5F5F5` / `#A1A1AA` / `#52525B`
- Font: system-ui only (no gothic fonts loaded)

### Current layout
- `layout.tsx`: Header (top) + `<main>` (centered container, max-w-6xl) + Footer
- No sidebar navigation
- No persistent navigation beyond the header links

---

## 2. Visual System & Motion Design

### Tombstone & Graveyard Design
1. **Tombstone card shape** — `shape-round`, `shape-gothic`, `shape-cross`, and `shape-slab` stone geometry.
2. **Stone color palette** — Muted gothic accents (`#a4adb2`, `#b7ef9e`, `#f06a3a`, `#f4ecdf`, `#cdbdf3`, `#8fa2ab`) integrated into REPOSOUL's dark ember theme.
3. **Ghost peeker & dirt mound** — Animated mascot reveal on hover with SVG mound separation.
4. **Staggered entry animation & typography** — Indexed entrance stagger with `IM Fell English` display headings, `Inter` body text, and `JetBrains Mono` telemetry.
5. **"Cause of death" / epitaph** — Deterministic abandonment diagnosis rendered directly on every discovery card.
6. **CRT & Grain atmosphere** — Low-opacity scanlines, SVG `feTurbulence` grain, vignette, `pointer-events: none` layering, and full `prefers-reduced-motion` support.

---

## 3. Route → redesigned experience mapping

| Old route | New name | UI concept |
|---|---|---|
| `/` | The Crypt (Overview) | Dashboard with active workspaces, recent repos, activity |
| `/discover` | The Graveyard (AI search) | Tombstone cards with natural language search |
| `/investigate/[owner]/[repo]` | The Autopsy Room | Professional technical analysis layout |
| `/blueprint/[owner]/[repo]` | The Resurrection Plan | Engineering document with atmospheric styling |
| `/workspaces` | The Resurrection Chamber (list) | Workspace registry with status indicators |
| `/workspaces/[id]` | The Resurrection Chamber (detail) | 6-tab engineering workstation |
| `/workspaces/[id]/validate` | Trial by Fire | Validation center with fire-inspired transitions |
| `/workspaces/[id]/release` | The Grave Opens | Release and contribution workflow |
| `/settings` | Control Room | Settings with improved organization |
| `/setup` | The Ritual (onboarding) | Existing onboarding, restyled |

**New routes to add:**
- `/` — becomes "The Crypt" dashboard (home is currently the discover page; the new home is an overview)
- Discover moves to `/discover` (already exists as the AI search page; structured search merges in)

---

## 4. Design system plan

### New color tokens
```
background:    #09090B  (slightly blue-black vs current pure black)
surface:       #121216
elevated:      #1B1A20
border:        #2A2630
primary:       #F97316  (keep existing ember orange)
blood:         #991B1B
text-primary:  #E7E5E4
text-secondary: #A8A29E
text-muted:    #57534E
success:       #65A30D
warning:       #CA8A04
error:         #DC2626
```

### New font imports (Google Fonts CDN)
- **Display:** `IM Fell English` (Gothic/editorial serif — open source, free)
- **UI:** `Inter` (readable professional sans-serif — already system-common)
- **Code:** `JetBrains Mono` (monospace — widely used in developer tools)

### New CSS layers
1. `globals.css` — base styles, font imports, CSS variables, grain/CRT utilities
2. `tomb.css` — tombstone card-specific CSS (shapes, mound, peeker)
3. `atmosphere.css` — CRT overlay, grain, scanlines, reduced-motion

### New components needed

| Component | Purpose |
|---|---|
| `AppShell` | Sidebar + topbar layout |
| `Sidebar` | Navigation with haunted labels |
| `GraveyardCard` (Tombstone) | Repository tombstone card |
| `SoulGuide` | Sidebar mascot + expandable panel |
| `AtmosphereLayer` | CRT + grain overlay wrapper |
| `SoundController` | Optional sound system |
| `WorkspacePanel` | Workspace status widget |

---

## 5. What to preserve unchanged

- All API route logic (`web/app/api/**`)
- All server-side data fetching
- `token-context.tsx`
- `lib/api.ts`, `lib/reposoul-server.ts`
- `lib/use-workspace-events.ts`
- `ui/ScoreRing.tsx` (restyled but functional)
- All workspace tab components (OverviewTab, FilesTab, GitTab, etc.) — restyled only
- Validation and release page logic

---

## 6. Licensing

REPOSOUL is licensed under the MIT License (`LICENSE`), with all open-source npm packages tracked in `package.json` and `web/package.json`.

---

## 7. Non-Goals

- Ghost cursor (distracts from developer workflow)
- Text corruption or form manipulation
- Full-screen particle overload
- Auto-playing sound
- Firebase/Firestore integration
- Jumpscares or screen shaking

---

## 8. Implementation order (Phases 2–9)

1. Phase 2: Design tokens, font imports, AppShell (sidebar + topbar)
2. Phase 3: Home dashboard (Crypt) + Graveyard discovery (tombstone cards)
3. Phase 4: Autopsy Room + Resurrection Plan + Workspace pages
4. Phase 5: Validation + Release pages  
5. Phase 6: Soul Guide mascot
6. Phase 7: Atmospheric effects (CRT, grain, scanlines)
7. Phase 8: Responsive + accessibility
8. Phase 9: Reference cleanup, licensing, regression check
