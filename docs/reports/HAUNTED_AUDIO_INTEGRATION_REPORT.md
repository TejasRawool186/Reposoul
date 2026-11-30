# REPOSOUL — Haunted Audio Synchronization Report

**Date:** 2026-11-30  
**Scope:** Landing Page Audio Sync (`web/lib/haunted-audio.ts`, `web/components/AtmosphereProvider.tsx`, `web/components/HauntedCreatures.tsx`, `web/components/HauntedSpiderEncounter.tsx`, `web/components/HauntedSoundControl.tsx`, `web/components/LandingExperience.tsx`, `web/proxy.ts`)

---

## 1. Inspected Audio Assets

Probed both existing audio files directly with `ffprobe` and `ffmpeg` (`silencedetect` at `-45 dB`), keeping original files completely unmodified:

| Asset | File Size | Format / Codec | Sample Rate / Bitrate | Exact Duration | Leading / Trailing Silence | Loop Setting |
|---|---|---|---|---|---|---|
| `web/public/mascot/witch_laugh.mp3` | `56,050` B | MP3 stereo | `44,100 Hz` / `128 kb/s` (`129.5 kb/s` fmt) | `3.461s` (`3,461 ms`) | `0.345s` leading (`0–0.345s`) + `0.078s` micro-gap (`0.377–0.455s`); `0s` trailing | `loop: false` |
| `web/public/mascot/spider-walking.mp3` | `70,804` B | MP3 stereo (`+ 200×185` PNG cover stream) | `44,100 Hz` / `96 kb/s` audio (`121.1 kb/s` fmt) | `4.676s` (`4,676 ms`) | `<0.02s` leading (`start: 0.012s`); `0.171s` trailing (`4.492–4.664s`) | `loop: false` |

---

## 2. Animation Lifecycle Synchronization Strategy

- **Witch Flight ([`web/components/HauntedCreatures.tsx`](../../web/components/HauntedCreatures.tsx)):**
  - `witch_laugh.mp3` (`3.461s`) is synchronized via CSS keyframe lifecycle handlers (`onAnimationStart` / `onAnimationEnd`) on the `witchFlightLTR` wrapper (`8s–12s` flight, guarded per `witchRunKey` via `witchSoundPlayedRunRef`).
  - Plays strictly once per landing flight without `setTimeout` drift, stops immediately on flight end or component unmount, and never fires on non-landing routes.
- **Approaching Spider ([`web/components/HauntedSpiderEncounter.tsx`](../../web/components/HauntedSpiderEncounter.tsx)):**
  - Triggered via explicit `onStageChange(stage)` lifecycle hook.
  - Since `spider-walking.mp3` (`4.676s`) is longer than `approaching + hold` (`1,800ms + 450ms = 2,250ms`), playback starts at `stage === 'approaching'`, continues through `'hold'`, and stops + rewinds immediately (`stopSound('spider')`) on `'dissolve'` or `'idle'` rather than looping or restarting abruptly.

---

## 3. `HauntedAudioController` Architecture & Anti-Overlap

Implemented in [`web/lib/haunted-audio.ts`](../../web/lib/haunted-audio.ts) and hosted as a single shared instance inside [`web/components/AtmosphereProvider.tsx`](../../web/components/AtmosphereProvider.tsx):

- **Single Active Sound Policy (Anti-Overlap):** Calling `playSound(sound)` stops the opposite sound internal instance (`pause()`, `currentTime = 0`) and clears its active state before starting the requested cue.
- **Duplicate Guard:** If `sound` is already active and unpaused (`activeSound === sound && !current.paused`), duplicate triggers during the same flight or stage are ignored cleanly.
- **Lazy Audio Creation & Cleanup:** Audio elements are instantiated lazily only when unlocked and permitted (`masterEnabled && interactedInSession && perSoundEnabled`). Muted visitors allocate zero audio elements. `dispose()` pauses playback, detaches listeners, and clears `src` on unmount.
- **Route, Visibility & Preset Guards:** Stops all active audio immediately on route navigation off `/` or `/landing`, when `document.hidden` becomes `true`, or when Calm preset / global effects off / `prefers-reduced-motion` is active.

---

## 4. Landing Sound Control UI & Preference Persistence

- **UI Control ([`web/components/HauntedSoundControl.tsx`](../../web/components/HauntedSoundControl.tsx), [`web/components/LandingExperience.tsx`](../../web/components/LandingExperience.tsx)):**
  - Rendered as a single compact speaker toggle icon button (`36×36px`) pinned cleanly in the top-most right corner of the landing navbar (`z-50`) for both desktop and mobile—one click toggles all creature sounds on/off with `aria-pressed` state.
- **Persistence & Browser Autoplay Policy:**
  - Stored locally under `reposoul:haunted-audio` (`DEFAULT_HAUNTED_AUDIO_SETTINGS`: `masterEnabled: true`, `witchEnabled: true`, `spiderEnabled: true`), also reset cleanly in Control Room **Reset creature defaults**.
  - `interactedInSession` starts `false` until the visitor's first page gesture so audio never triggers blocked autoplay on initial load, then plays automatically on Witch flight / Spider approach while toggled on.
- **Middleware Audio Routing Fix ([`web/proxy.ts`](../../web/proxy.ts)):**
  - Added `/mascot/` to `PUBLIC_PREFIXES` and `mp3|wav|ogg` to the middleware matcher exclusion regex so Clerk does not redirect `/mascot/*.mp3` fetches to `/sign-in` for signed-out visitors.

---

## 5. Verification Results (Latest Runs)

- **Unit Tests (`tests/unit/web/haunted-audio.test.ts` + Core Suite):** `npm test` passed (`23` test files, `496/496` tests passed), covering first-visit mute, zero allocation while muted, returning-user gesture gate, single active sound anti-overlap, per-sound/master mute, dissolve stop boundary, autoplay rejection handling, and `dispose()`.
- **Typecheck, Lint & Production Build:** `cd web && npm run typecheck && npm run lint` (`0` errors) and `cd web && npm run build` (`33` routes compiled) passed.
- **Live Server & Browser Verification (`next start -p 3108` + Edge CDP):**
  - `/mascot/witch_laugh.mp3` → `200` (`56,050` bytes, `audio/mpeg`).
  - `/mascot/spider-walking.mp3` → `200` (`70,804` bytes, `audio/mpeg`).
  - First visit showed `Sound muted` (`aria-pressed="false"`, `stored: null`); toggling Master ON + Witch OFF stored `{"masterEnabled":true,"witchEnabled":false,"spiderEnabled":true}`; after reload showed `Click to unmute` with zero autoplay; hidden on `/discover`; zero mobile overflow at `390×844`.

---

## 6. Known Limitations

- Audio timing accuracy relies on HTML5 `<audio>` decoding after browser gesture unlock; if the browser blocks `play()` despite an indirect page gesture, toggling the Hero Sound Effects button unlocks playback directly on click.
- No server-side storage is used for sound preferences (local browser `localStorage` only, matching existing atmosphere controls).

