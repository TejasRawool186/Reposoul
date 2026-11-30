# UI Redesign — Phase 8: Accessibility

**Status:** Complete

## Changes

### globals.css
- `.skip-to-main` class: visually hidden skip link, animates to visible on focus
- Preserves `prefers-reduced-motion` suppression of all animations and CRT effects
- `::selection` uses REPOSOUL orange at 25% opacity — ensures readable selection highlight

### layout.tsx
- `<a href="#main-content" className="skip-to-main">Skip to main content</a>` added
  as first child of `<body>` — always first in tab order

### AppShell.tsx
- `id="main-content"` on the `<main>` element — skip-link target

### Topbar.tsx
- `type="search"` on search input (semantic input type for screen readers)
- `aria-label="Global repository search"` on search input
- `role="status" aria-label="Connection status"` on status indicator bar
- Each status dot has `role="img"` with descriptive `aria-label`
- Token button has descriptive `aria-label` reflecting current state

### MobileNav.tsx
- `role="dialog"` + `aria-modal="true"` + `aria-label="Navigation menu"` on drawer
- `aria-expanded` on hamburger button
- `aria-controls="mobile-nav-drawer"` on hamburger
- `aria-label` on close button
- `aria-current="page"` on active nav item
- Escape key handler registered on drawer open, cleaned up on close

### GraveyardCard.tsx
- `role="article"` on tombstone face
- `aria-label` describes repo name and cause of death for screen readers
- Interactive buttons have descriptive titles
- Ghost peeker has `aria-hidden`
- Stone color palette icons have `aria-hidden`

### SoulGuide.tsx
- Mascot SVG has `aria-hidden` (decorative)
- Toggle button has `aria-label` for expand/collapse state
- Dismiss button has `aria-label`

### AtmosphereLayer.tsx
- All overlay divs have `aria-hidden`
- `prefers-reduced-motion` media query in both CSS and JavaScript
- Calm mode localStorage key stored as `reposoul:calm-mode`

## Keyboard navigation
- Tab order: skip link → Topbar → Sidebar (desktop) or MobileNav button (mobile) → main content
- All interactive elements reachable by keyboard
- Focus ring: 2px primary orange via `focus-visible` in globals.css
- Escape closes mobile drawer

## Screen reader support
- Page titles set in layout.tsx metadata
- Skip link allows bypassing repeated navigation
- Status indicators use `role="img"` with text alternative
- Tombstone cards expose repo name + cause of death as `aria-label`
- Atmospheric effects are all `aria-hidden` decorative overlays
