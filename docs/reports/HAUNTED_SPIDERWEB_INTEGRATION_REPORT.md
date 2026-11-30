# REPOSOUL — Global Haunted Spiderweb Integration Report

**Date:** 2026-11-30  
**Asset Used:** `web/public/mascot/haunted-spiderweb.gif` (`/mascot/haunted-spiderweb.gif`)

---

## 1. Inspected Asset Details

Verified `web/public/mascot/haunted-spiderweb.gif` with Python Pillow and extracted frame-0 transparent static PNG (`web/public/mascot/static/haunted-spiderweb.png`) for `prefers-reduced-motion`:

- **Format:** Animated `GIF` (`9` frames, `180ms` per frame, `1,620ms` continuous loop)
- **Dimensions & Aspect Ratio:** `724 × 241` (`115,066` bytes; static PNG fallback `25,831` bytes)
- **Transparency & Content Bounds:** `corners = [0, 0, 0, 0]` (zero background/checkerboard), drawn orange orb web spans `bbox = (174, 3, 554, 229)` centered horizontally inside the `724px` canvas.
- **Corner Anchoring:** Corner translations (`±30%, ±22%` for top corners, `±36%, ±36%` for bottom corners, `±42%, -50%` for side edges, mirrored via `scaleX(-1)` / `scaleY(-1)`) tuck the radial hub organically into outer page edges so spokes drape inward without floating gaps.

---

## 2. Reusable Component & Layer Architecture

1. **[`web/components/HauntedSpiderWeb.tsx`](../../web/components/HauntedSpiderWeb.tsx)**
   - Props: `position` (`top-left`, `top-right`, `bottom-left`, `bottom-right`, `side-left`, `side-right`), `opacity`, `size` (`small`, `medium`, `large`), `rotation`, `className`, `animated`, `desktopOnly`, `hideOnMobile`.
   - Renders `<img>` with `alt=""`, `aria-hidden="true"`, explicit `width={724} height={241}`, `object-contain`, `pointer-events: none`, and swaps `.gif` → `/mascot/static/haunted-spiderweb.png` when `animated={false}` or `prefersReducedMotion` is active.
   - Top-corner webs use `loading="eager"`; lower and side webs use `loading="lazy"`. Zero CSS blur/box-shadow/JS animation loops.
2. **[`web/components/HauntedWebLayer.tsx`](../../web/components/HauntedWebLayer.tsx)**
   - Centralized route placement registry covering all 10 REPOSOUL route groups (`Landing`, `Dashboard`, `Discovery`, `Investigation`, `Blueprint`, `Saved`, `Workspaces`, `Validate / Release`, `Setup`, `Control Room`).
3. **[`web/components/AppShell.tsx`](../../web/components/AppShell.tsx), [`web/components/LandingExperience.tsx`](../../web/components/LandingExperience.tsx), [`web/components/AtmosphereProvider.tsx`](../../web/components/AtmosphereProvider.tsx), [`web/app/globals.css`](../../web/app/globals.css)**
   - `HauntedWebLayer` sits inside `.haunted-decoration-layer` (`position: absolute; inset: 0; overflow: hidden; pointer-events: none; z-index: 0`), with main UI wrapped in `.page-content` (`z-index: 1`) so Sidebar, Topbar, MobileNav, modals, forms, tombstone cards, and text always remain unobstructed above decorations.
   - Removed legacy `halloween.js` `.halloween-screen-*` CSS pseudo-webs from `AtmosphereProvider.tsx` to avoid duplicate corner overlays.

---

## 3. Page-by-Page Placements & Opacity Strategy

| Route Group | Placements (`size` / `opacity`) | Responsive Adaptation |
|---|---|---|
| **A. Landing (`/`, `/landing`)** | `top-left` (`large`, `0.13`), `top-right` (`medium`, `0.12`), `side-left` (`small`, `0.065`, desktop only), `bottom-right` (`medium`, `0.11`, hidden on mobile) + section boundaries on `#journey` & `#features` (`0.055`, desktop only) | Desktop `6` mounted; Mobile `390×844` shows only `2` top corners (`0.0728` / `0.0672`) |
| **B. Dashboard (`/dashboard`)** | `top-right` (`small`, `0.11`), `bottom-left` (`small`, `0.09`), `side-right` (`small`, `0.06`, desktop only) | Side hidden below `lg:` |
| **C. Discovery (`/discover`)** | `top-right` (`medium`, `0.11`), `bottom-left` (`small`, `0.09`), `side-left` (`small`, `0.06`, desktop only) | Side hidden below `lg:` |
| **D. Investigation (`/investigate/...`)** | `top-right` (`small`, `0.10`), `side-right` (`small`, `0.06`, desktop only), `bottom-left` (`small`, `0.08`) | Side hidden below `lg:` |
| **E. Blueprint (`/blueprint/...`)** | `top-right` (`small`, `0.09`), `bottom-right` (`small`, `0.08`) | Scaled `0.78x` tablet / `0.56x` mobile opacity |
| **F. Saved (`/saved`)** | `top-left` (`small`, `0.10`), `bottom-right` (`small`, `0.09`), `side-right` (`small`, `0.06`, desktop only) | Side hidden below `lg:` |
| **G. Workspaces (`/workspaces`, `/workspaces/[id]`)** | `top-right` (`small`, `0.09`), `bottom-left` (`small`, `0.07`) | Scaled opacity on tablet/mobile |
| **H. Validate & Release (`.../validate`, `.../release`)** | `top-right` (`small`, `0.06`) only | Operational clarity prioritized (`0.034` mobile) |
| **I. Setup (`/setup`)** | `top-right` (`small`, `0.08`), `bottom-left` (`small`, `0.07`) | `0.0624` / `0.0546` on tablet `768×1024` |
| **J. Control Room (`/settings`)** | `top-right` (`small`, `0.08`), `bottom-right` (`small`, `0.06`, `hideOnMobile`) | Hidden on Calm preset / effects disabled |

---

## 4. Atmosphere Integration, Accessibility & Responsive Scaling

- **Responsive Opacity CSS:** Tablet (`≤1023px`) scales opacity by `0.78×`; Mobile (`≤639px`) scales opacity by `0.56×` (landing up to `0.073`, keeping subtle contrast `~0.04–0.08`). Width scales cleanly via `clamp()` while maintaining `aspectRatio: 724 / 241`.
- **Atmosphere Modes:**
  - **Calm (`preset === 'calm'`)** and **Effects Disabled (`!effectsEnabled`)**: returns `null` (0 spiderweb DOM nodes).
  - **Nightmare (`preset === 'nightmare'`)**: `1.15×` opacity multiplier capped cleanly at `≤0.16`.
  - **Reduced Motion (`prefersReducedMotion`)**: disables GIF animation by swapping strictly to `/mascot/static/haunted-spiderweb.png` (`0.72×` opacity).
- **Accessibility:** Strictly non-focusable, non-clickable (`pointer-events: none`), `aria-hidden="true"`, empty `alt=""`, never carries interactive or semantic state.

---

## 5. Verification Results (Latest Runs)

- `cd web && npm run typecheck && npm run lint`: **Passed** (`0` errors).
- `cd web && npm run build` (`next build --webpack`): **Passed** (`33` routes compiled).
- `npm test` (Vitest): **Passed** (`23` test files, `496/496` tests passed).
- **Live Browser Check Across All 5 Viewports (`next start -p 3109` + Edge CDP):**
  - `/mascot/haunted-spiderweb.gif` → `200` (`115,066` B); `/mascot/static/haunted-spiderweb.png` → `200` (`25,831` B).
  - `1920×1080` (`/`): `overflow: false`, `6` webs (`pointerEvents: "none"`).
  - `1440×900` (`/`): `overflow: false`, `6` webs, verified cleanly behind hero/navbar (`web-desktop-1440.png`).
  - `1024×768` (`/discover`): `overflow: false`, `3` webs (`web-tablet-1024.png`).
  - `768×1024` (`/setup`): `overflow: false`, `2` webs at `0.0624` / `0.0546` (`web-tablet-768.png`).
  - `390×844` (`/`): `overflow: false`, `2` corner webs (`0.0728` / `0.0672`, `web-mobile-390.png`).
  - `CALM_WEBS: 0`, `EFFECTS_OFF_WEBS: 0`, and `prefers-reduced-motion` swapped all `6` instances to `/mascot/static/haunted-spiderweb.png`.

---

## 6. Known Limitations

- Authenticated routes (`/dashboard`, `/saved`, `/investigate/*`, `/blueprint/*`, `/workspaces/*`, `/settings`) share the same verified `AppShell` + `HauntedWebLayer` component wrapper tested on `/discover` and `/setup`, while Clerk middleware redirects unauthenticated direct headless visits on those routes to `/sign-in`.

