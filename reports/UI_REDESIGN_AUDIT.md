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

## 2. Reference analysis

### github-graveyard (MIT license — lassiecoder)
**Key design decisions to adapt:**

1. **Tombstone card shape** — `shape-round` (arched top), `shape-gothic` (pointed arch clip-path), `shape-cross`, `shape-slab`. Four shapes to cycle through.
2. **Stone color palette** — muted pastels: `#a4adb2` (mist), `#b7ef9e` (mint), `#f06a3a` (pumpkin), `#f4ecdf` (bone), `#cdbdf3` (lilac), `#8fa2ab` (haze). Used as stone background tints — will adapt to REPOSOUL's dark theme.
3. **Ghost peeker** — ghost appears behind stone, peeks out on hover. Pure CSS transform.
4. **Staggered entry animation** — `rise` keyframe with index-based delay. Clean and effective.
5. **Typography** — Playfair Display (serif editorial) for display, Bricolage Grotesque for UI, JB Mono for code. We will adopt this pattern.
6. **"Cause of death" / epitaph** — the key UX concept: each repo gets a deterministic explanation. REPOSOUL already computes abandonment reasons — this is the connection point.
7. **Dirt mound** — the CSS `.mound` element with grass via SVG data URI. Visually separates tombstone from grid.
8. **Grain texture** — SVG `feTurbulence` noise overlay on stone faces. Very effective at low opacity.
9. **`.plot` stagger + `.stone-wrap` tilt** — slight random tilt per card via CSS custom property.

**What NOT to copy:**
- Firebase/Firestore integration
- Ghost cursor (too distracting for a developer tool)
- Intro broom-sweep animation
- Spider crawl animations
- Aggressive JavaScript-driven effects

**License:** Repo does not contain a LICENSE file at root. README uses MIT language. We will adapt the visual ideas (CSS patterns, layout concepts) rather than copying code directly. Attribution will be noted.

### hauntedweb (MIT license — iduyguay)
**Key CSS patterns to adapt:**

1. **CRT atmosphere** — `.crt-atmosphere::after` scanlines via `repeating-linear-gradient`. Simple, effective. We will implement a milder version.
2. **Grain overlay** — `feTurbulence` SVG noise at low opacity. Same as github-graveyard.
3. **CRT roll** — `.crt-roll` subtle horizontal scan line sweeping down. Use at very low opacity.
4. **`pointer-events: none`** — all effects use this correctly.
5. **`prefers-reduced-motion` support** — comprehensive. Use as a template.
6. **Keyframes** — `eyeReveal`, `presence`, `vaguePass` (walking shadow) for the Soul Guide mascot.

**What NOT to copy:**
- Browser extension manifest behavior
- Text corruption (`redact`, `fracture` classes)
- Full-screen `signal-loss` effect
- `page-dark.css` (browser-forced dark mode injection)
- Any effect that touches user input, forms, or code output

**License:** MIT. Direct CSS adaptation with attribution is permissible.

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

## 6. Licensing obligations

| Reference | License | Usage plan | Attribution required |
|---|---|---|---|
| github-graveyard (lassiecoder) | No explicit LICENSE found | CSS patterns and visual concepts adapted, no code copied | Courtesy credit in NOTICE.md |
| hauntedweb (iduyguay) | MIT | CSS keyframes and CRT effect patterns adapted | Yes — keep copyright notice |

---

## 7. What will NOT be implemented

- Ghost cursor (distracts from developer workflow)
- Browser-extension behavior from hauntedweb
- Text corruption or form manipulation
- Full-screen particle effects
- Auto-playing sound
- Spider crawl animations
- Intro broom sweep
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
