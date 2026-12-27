# Coastal Drive — Reports

Everything done on Coastal Drive (Daksh's 3D coastal racing game), dated
and honest. Live game: https://coastal-drive-public.vercel.app/
Portfolio: https://daksh-bisht-portfolio.vercel.app/ (featured card #02,
27 projects / 23 live sites).

| # | Report | Date |
|---|--------|------|
| 01 | [Initial review](01-initial-review.md) — ZIP inspection, warming-shaders hang | 26 Dec 2026 |
| 02 | [Build & upgrade Part A/B/C](02-build-upgrade-abc.md) — private dep removal, 11 upgrades, first live deploy | 26 Dec 2026 |
| 03 | [Cloud playtest](03-cloud-playtest.md) — bugs by severity, untested list | 26 Dec 2026 |
| 04 | [PLAY-only + fixes + portfolio](04-play-only-fixes-portfolio.md) | 27 Dec 2026 |
| 05 | [Performance / launchability](05-performance-launchability.md) — before/after numbers | 27 Dec 2026 |
| 06 | [Verification logs](06-verification-logs.md) — tsc/build/headless/live checks, deployment IDs, commits | 26–27 Dec 2026 |

## Screenshots

- ![PLAY-only start](screenshots/20-play-only.png) — start page: title + one PLAY button
- ![Chase driving All-11](screenshots/22-chase.png) — chase cam, all 11 upgrades on
- ![Hood cam](screenshots/21-hood.png) — driver-eye hood/cockpit cam after fix
- ![GFX pause](screenshots/23-gfx-pause.png) — GFX drawer open, race paused, speedo visible
- ![Mobile](screenshots/24-mobile.png) — 390px mobile HUD + touch pads
- ![Baseline driving](screenshots/03-driving-baseline.png) — Baseline 0/11
- ![All-11 driving](screenshots/04-driving-all11.png) — All 11 upgrades on

## Honest limits (apply to every report)

- Headless/cloud tests use CPU software rendering (SwiftShader). FPS there
  is **not** real-GPU FPS; smooth 60 FPS on a real phone/laptop is still
  Daksh's device check.
- The public static version saves leaderboard/ghost/preset data only in
  the visitor's browser (localStorage). The shared backend only works
  when the Express server runs.
- Own GitHub repo `db22792/coastal-drive` creation is blocked (403
  "Resource not accessible by integration"). Reports therefore live in
  Personal-Website at `projects/coastal-drive/reports/` and are mirrored
  in the repo-ready source folder so they push with the coastal-drive
  repo when permission allows.
