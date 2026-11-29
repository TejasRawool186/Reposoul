# UI Redesign — Phase 7: Responsive & Mobile Navigation

**Status:** Complete

## Changes

### MobileNav.tsx (new)
- Slide-out drawer navigation for screens narrower than `md` (768px)
- Hamburger button in Topbar, only visible on mobile
- Full-screen backdrop closes drawer on click
- Escape key closes drawer (keyboard accessible)
- Route change auto-closes drawer
- `role="dialog"` with `aria-modal="true"` and `aria-label`
- All nav items include `aria-current="page"` on active route
- Soul Guide stub at drawer bottom

### Topbar.tsx
- MobileNav imported and placed before global search
- Added `type="search"` and `aria-label` to search input
- Status indicators use `role="status"` and `aria-label` on each dot
- Token button uses descriptive `aria-label`

### AppShell.tsx
- Main content padding uses `px-4 sm:px-5` for smaller mobile padding
- `id="main-content"` added to main element (skip-link target)

### Sidebar.tsx
- Changed `minHeight: 100vh` to `position: sticky, top: 0, maxHeight: 100vh, overflowY: auto`
  — sidebar is now scroll-independent on long pages
- Changed `aria-label` to "Primary navigation"
