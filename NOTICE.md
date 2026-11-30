# NOTICE

REPOSOUL
Copyright (c) 2026 TejasRawool186

This project is released under the MIT License. See the LICENSE file for details.

---

## Third-party dependencies

Runtime and development dependencies are listed in `package.json`. Each package carries
its own license. To review all dependency licenses:

```bash
npx license-checker --summary
```

Key runtime dependencies and their licenses:

| Package | License |
|---|---|
| axios | MIT |
| chalk | MIT |
| commander | MIT |
| dotenv | BSD-2-Clause |
| groq-sdk | MIT |
| ora | MIT |
| simple-git | MIT |
| uuid | MIT |
| chokidar | MIT |
| semver | ISC |

---

## Brand assets

The REPOSOUL logo, icon, favicon, and social preview images in `assets/` are original
works created for this project.

---

## UI design references and attributions

The UI redesign (web/components/, web/app/globals.css, web/tailwind.config.ts) draws
visual inspiration from two open-source projects. No source code was directly copied
into production. Visual concepts (layout patterns, color naming, CSS animation
principles) were adapted and re-implemented.

### github-graveyard

- **Author:** lassiecoder (https://github.com/lassiecoder/github-graveyard)
- **Repository:** https://github.com/lassiecoder/github-graveyard
- **Concepts adapted:**
  - Tombstone card shape vocabulary (round, gothic, slab arch clip-paths)
  - Stone color palette naming (mist, mint, pumpkin, bone, lilac, haze)
  - Ghost peeker behind tombstone on hover
  - Staggered `rise` entrance animation with index-based delay
  - Dirt mound SVG below tombstone cards
  - SVG `feTurbulence` grain texture overlay technique
  - `--tilt` CSS custom property for per-card rotation variance
- **License:** No explicit LICENSE file found in repository. Visual concepts adapted
  as interface design patterns. No code blocks were reproduced verbatim.
  Attribution provided out of courtesy to the original author.

### hauntedweb

- **Author:** iduyguay (https://github.com/iduyguay/hauntedweb)
- **Repository:** https://github.com/iduyguay/hauntedweb
- **License:** MIT — Copyright (c) 2026 iduyguay
- **Concepts adapted:**
  - CRT scanline overlay technique (`repeating-linear-gradient` pattern)
  - Vignette effect (radial gradient darkening)
  - Slow scan roll animation approach
  - `pointer-events: none` layering strategy for atmospheric overlays
  - `prefers-reduced-motion` suppression pattern
- **What was NOT copied:** browser-extension manifest behavior, text corruption
  classes, `page-dark.css`, signal-loss effect, any element touching user input.

The MIT License from hauntedweb requires this notice be preserved. Full text:

> MIT License
>
> Copyright (c) 2026 iduyguay
>
> Permission is hereby granted, free of charge, to any person obtaining a copy
> of this software and associated documentation files (the "Software"), to deal
> in the Software without restriction, including without limitation the rights
> to use, copy, modify, merge, publish, distribute, sublicense, and/or sell
> copies of the Software, and to permit persons to whom the Software is
> furnished to do so, subject to the following conditions:
>
> The above copyright notice and this permission notice shall be included in all
> copies or substantial portions of the Software.
>
> THE SOFTWARE IS PROVIDED "AS IS", WITHOUT WARRANTY OF ANY KIND, EXPRESS OR
> IMPLIED, INCLUDING BUT NOT LIMITED TO THE WARRANTIES OF MERCHANTABILITY,
> FITNESS FOR A PARTICULAR PURPOSE AND NONINFRINGEMENT. IN NO EVENT SHALL THE
> AUTHORS OR COPYRIGHT HOLDERS BE LIABLE FOR ANY CLAIM, DAMAGES OR OTHER
> LIABILITY, WHETHER IN AN ACTION OF CONTRACT, TORT OR OTHERWISE, ARISING FROM,
> OUT OF OR IN CONNECTION WITH THE SOFTWARE OR THE USE OR OTHER DEALINGS IN THE
> SOFTWARE.

### halloween.js

- **Author:** Iurii Rogulia (https://github.com/rogulia/halloween.js)
- **Package:** `halloween.js` (`^1.0.3`, MIT License)
- **Usage:** Integrated via `web/components/AtmosphereProvider.tsx` for corner webs, blinking eyes, dropping spider, and rising tombstones, configured year-round (`data-halloween-start="01-01"`, `data-halloween-end="31-12"`) and scoped under Calm / Haunted / Nightmare presets.

> MIT License
>
> Copyright (c) 2026 Iurii Rogulia
>
> Permission is hereby granted, free of charge, to any person obtaining a copy
> of this software and associated documentation files (the "Software"), to deal
> in the Software without restriction, including without limitation the rights
> to use, copy, modify, merge, publish, distribute, sublicense, and/or sell
> copies of the Software, and to permit persons to whom the Software is
> furnished to do so, subject to the following conditions:
>
> The above copyright notice and this permission notice shall be included in all
> copies or substantial portions of the Software.
>
> THE SOFTWARE IS PROVIDED "AS IS", WITHOUT WARRANTY OF ANY KIND, EXPRESS OR
> IMPLIED, INCLUDING BUT NOT LIMITED TO THE WARRANTIES OF MERCHANTABILITY,
> FITNESS FOR A PARTICULAR PURPOSE AND NONINFRINGEMENT. IN NO EVENT SHALL THE
> AUTHORS OR COPYRIGHT HOLDERS BE LIABLE FOR ANY CLAIM, DAMAGES OR OTHER
> LIABILITY, WHETHER IN AN ACTION OF CONTRACT, TORT OR OTHERWISE, ARISING FROM,
> OUT OF OR IN CONNECTION WITH THE SOFTWARE OR THE USE OR OTHER DEALINGS IN THE
> SOFTWARE.

### Additional Web UI Dependencies (`web/package.json`)

| Package | License | Purpose |
|---|---|---|
| `lenis` | MIT | Smooth scrolling on editorial & setup routes |
| `framer-motion` | MIT | GPU-accelerated transitions & progress animations |
| `lucide-react` | ISC | Technical SVG iconography |
