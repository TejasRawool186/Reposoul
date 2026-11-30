# REPOSOUL — Graveyard Tombstone Integration Report

**Date:** 2026-11-30  
**Scope:** Landing Page `#graveyard` Section (`web/components/LandingExperience.tsx`, `web/components/GraveyardTombstone.tsx`, `web/lib/graveyard.ts`, `web/app/globals.css`)

---

## 1. Asset Audit & Verification

Inspected all three animated assets via Python Pillow before implementation and preserved the exact original `.gif` binaries unmodified. Extracted frame-0 transparent static `.png` fallbacks under `web/public/mascot/static/` for `prefers-reduced-motion`.

| Asset | Theme / Position | Format | Dimensions | File Size | Frames / Duration | Corner Alpha / Background | Reduced-Motion PNG |
|---|---|---|---|---|---|---|---|
| `web/public/mascot/tombstone-cryptstone.gif` | Blue / Left | `GIF` (`RGBA`) | `418 × 418` | `399,505` B | `9` frames / `1,620ms` (`180ms`/frame) | `0` (transparent, no checkerboard) | `web/public/mascot/static/tombstone-cryptstone.png` (`91,294` B) |
| `web/public/mascot/tombstone-soulstone.gif` | Purple / Middle | `GIF` (`RGBA`) | `420 × 415` | `382,881` B | `9` frames / `1,620ms` (`180ms`/frame) | `0` (transparent, no checkerboard) | `web/public/mascot/static/tombstone-soulstone.png` (`83,281` B) |
| `web/public/mascot/tombstone-rootstone.gif` | Dark Green / Right | `GIF` (`RGBA`) | `418 × 418` | `441,857` B | `9` frames / `1,980ms` (`220ms`/frame) | `0` (transparent, no checkerboard) | `web/public/mascot/static/tombstone-rootstone.png` (`102,754` B) |

**Measured Pedestal Alignment:** Transparent bottom padding measured `5.02%` (`cryptstone`), `5.54%` (`soulstone`), and `10.29%` (`rootstone`). Applied per-variant `baseShiftY` (`0.5%`, `0%`, `5.25%`) so all three sculpted bases align along one horizontal ground line.

---

## 2. Component Architecture & Shared Data Model

1. **[`web/lib/graveyard.ts`](../../web/lib/graveyard.ts)**
   - Consolidated `GraveyardRepo`, `TombstoneRepository`, `causeOfDeath()`, and `resolveTombstoneData()` so both `GraveyardCard` (used on `/discover`, `/dashboard`, `/saved`) and `GraveyardTombstone` share deterministic cause-of-death logic with zero duplication.
   - `resolveTombstoneData()` gracefully omits missing `owner`, `silenceText`, `cause`, `language`, `stargazers_count`, or `forks_count` values instead of fabricating placeholders.
2. **[`web/components/GraveyardTombstone.tsx`](../../web/components/GraveyardTombstone.tsx)**
   - Exports `GraveyardTombstone` (`repository`, `variant`, `imageSrc`, `className`) wrapped inside an accessible `<Link href="/investigate/{owner}/{name}">` with full screen-reader `aria-label` and `alt=""` `aria-hidden="true"` on the artwork.
   - Swaps animated GIFs for static frame-0 transparent PNGs when `useAtmosphere().prefersReducedMotion` is enabled.
3. **[`web/components/GraveyardCard.tsx`](../../web/components/GraveyardCard.tsx)**
   - Re-exports `GraveyardRepo` and uses shared `causeOfDeath` from `web/lib/graveyard.ts` while preserving existing `/discover`, `/dashboard`, and `/saved` behavior.
4. **[`web/components/LandingExperience.tsx`](../../web/components/LandingExperience.tsx)**
   - Replaced the CSS `stone-gothic` / `stone-round` / `stone-slab` cards and `stone-mound` overlays in `#graveyard` (`z-10`, keeping foreground above `z-[2]` flying witch) with the three `GraveyardTombstone` components mapped to the existing showcase records (`acme-labs/flux-store`, `data-guild/py-cluster`, `net-folk/go-router`), preserving heading copy and the `Search the live graveyard →` CTA.

---

## 3. Engraved Typography, Variant Styling & CSS

Added `.tombstone-link`, `.tombstone-stage`, `.tombstone-artwork`, `.tombstone-text`, container-scaled typography (`.tombstone-rip`, `.tombstone-title`, `.tombstone-owner`, `.tombstone-silence`, `.tombstone-cause-label`, `.tombstone-cause`, `.tombstone-meta`), and `.tombstone-ground` rules in [`web/app/globals.css`](../../web/app/globals.css):

- **Engraved Look:** Uses `text-shadow: 0 1px 1px rgba(0, 0, 0, 0.85), 0 -0.5px 0 rgba(255, 255, 255, 0.12)` with no glass panel, badge pill backgrounds, or CSS color filters on the GIF artwork.
- **Container-Query Scaling:** Uses `container-type: inline-size` with `clamp(..., cqw, ...)` typography and `cqw`-scaled vertical margins so text scales proportionally at desktop (`315×315`), tablet (`227×227`), and mobile (`320×320`) without overflowing or touching carved borders.
- **Per-Variant Safe Regions & Palettes:**
  - **Cryptstone (`cryptstone`):** `top: 29.5%`, `bottom: 26.5%`, `left: 26.5%`, `right: 26.5%` (clears top cyan skull & bottom rocks) — Primary `#D5E8F5`, Secondary `#A9C1D4`, Accent `#69D8FF`.
  - **Soulstone (`soulstone`):** `top: 25.5%`, `bottom: 23%`, `left: 26%`, `right: 26%` (clears top flame & side torch columns) — Primary `#F0E5F2`, Secondary `#C5B5D2`, Accent `#FF922E`.
  - **Rootstone (`rootstone`):** `top: 26.5%`, `bottom: 28.5%`, `left: 25%`, `right: 25.5%` with `pr-[12%]` on the bottom metadata row (keeps `go-router` centered under `</>` and keeps `Go ★5.6k ⑂610` clear of the climbing green vine) — Primary `#E0F0D5`, Secondary `#B5C8A8`, Accent `#A3E66A`.
- **Hover & Grounding:** Unified container transitions `translateY(-4px) scale(1.015)` cleanly so engraved text never drifts relative to the stone, while `.tombstone-ground-shadow` and subtle variant ground auras keep the stones grounded on the dark `#09090B` background.

---

## 4. Verification Results

Executed after final code edit:

- `cd web && npm run typecheck && npm run lint`: **Passed** (`0` errors).
- `cd web && npm run build` (`next build --webpack`): **Passed** (`33` routes compiled).
- `npm test` (Vitest): **Passed** (`22` test files, `489/489` tests passed).
- Live HTTP & Headless Edge CDP verification against `next start -p 3106`:
  - `GET /`, `GET /landing`, all 3 `/mascot/tombstone-*.gif`, and all 3 `/mascot/static/tombstone-*.png` returned HTTP `200`.
  - **Desktop (`1280×900`):** `3` tombstones rendered in one horizontal row (`315×315px`, aligned `stageBottom: 683`), `loaded: true`, `textFitsInside: true`, `textScrollOverflow: false`, `overflow: false`.
  - **Tablet (`768×900`):** `3` tombstones side-by-side (`227×227px`), `textScrollOverflow: false`, `overflow: false`.
  - **Mobile (`390×844`):** Clean centered single-column stack (`320×320px`), `textScrollOverflow: false`, `overflow: false`.
  - **Reduced Motion:** Emulated `prefers-reduced-motion: reduce` swapped all 3 `<img>` sources cleanly to `/mascot/static/tombstone-*.png`.
  - **Navigation:** Clicking left Cryptstone routed cleanly to `/sign-in?redirect_url=http%3A%2F%2F127.0.0.1%3A3106%2Finvestigate%2Facme-labs%2Fflux-store` (`href="/investigate/acme-labs/flux-store"`).
- **Visual Comparison Notes:** Compared final rendered Desktop (`graveyard-desktop.png`), Tablet (`graveyard-tablet.png`), and Mobile (`graveyard-mobile.png`) screenshots against the prior CSS `.stone-gothic`/`.stone-round`/`.stone-slab` + `.stone-mound` cards from `LandingExperience.tsx`. The animated sculpted GIFs eliminate the flat polygonal borders and cartoon dirt ovals while keeping all text engraved inside the stone surfaces. *(No separate pre-edit CSS screenshot binary was captured before editing.)*

---

## 5. Known Limitations

- The landing showcase currently displays the three existing curated tombstone records (`acme-labs/flux-store`, `data-guild/py-cluster`, `net-folk/go-router`); clicking one navigates via `/investigate/{owner}/{name}`, which requires Clerk authentication before inspecting live GitHub data.
- Very long repository names beyond the container width truncate cleanly with CSS ellipsis (`truncate`) and expose the full repository name via the `title` attribute and parent link `aria-label`.
