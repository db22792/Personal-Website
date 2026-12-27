# 01 — Initial review (26 Dec 2026)

Daksh shared `coastal-drive-*.zip` (1.4 MB, 43 files) and asked "do u like
this game i made".

## What was inside

- Three.js + TypeScript + Vite client, Node/Express + SQLite (`sql.js`)
  server, shared types. ~7,900 lines across `src/`, `server/src/`,
  `index.html`.
- 3-Lap Circuit + Endless Highway, Arcade-Sim + Drift Spec, drift/nitro,
  chase/cockpit/orbit cameras, mobile touch pads, procedural Web Audio
  (engine/drift/wind/scrape/music), leaderboard + ghost replays + saved
  graphics presets backend with localStorage fallback.
- 11 live stackable graphics upgrades with Baseline → All-11 switcher,
  "+1 Next" stepper and Before/After split slider.
- Title screen judged premium: golden logo, glass panel, mode/spec and
  Baseline/All-11 preview choices.

## Finding: warming-shaders hang

Headless test (local server + SwiftShader) sat on "WARMING SHADERS..."
for 45+ seconds with zero console errors. Cause: `src/main.ts` awaited
`renderer.compileAsync(scene, camera)` with no timeout, so slow/software
WebGL could block the start gate forever. Also noted: bundle imported
Three.js from a CDN importmap, so offline/CDN failure = no game.

Verdict given to Daksh: genuinely impressive, portfolio-worthy; fix the
start gate with a timeout/fallback before calling it launchable.
Gameplay itself was **not** verified in this round (couldn't get past
the gate headlessly) — stated plainly, not guessed.
