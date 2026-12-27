# 04 — PLAY-only + big-three/medium fixes + portfolio (27 Dec 2026)

## Round 27 Dec 2026 — PLAY-only start, medium fixes, PWA (code only, not deployed here)

### PLAY-only start
- Title = COASTAL DRIVE + ONE big PLAY button only ("WARMING SHADERS..."
  on the button until ready, 4 s warm timeout kept). Mode/spec chips,
  baseline/all-11 preview and controls footer removed from title.
- PLAY defaults: All 11 upgrades ON, 3-Lap Circuit, Arcade-Sim.
- Race Mode + Handling Spec switches moved into GFX / MENU drawer (top of
  Graphics tab, controls line there too); changing either restarts the
  race immediately — stated in the drawer UI. 11 upgrades exact order,
  Baseline/+1 Next/All-11 stepper and split slider unchanged in drawer.
- Title camera: fixed rear three-quarter hero framing (car + wing + brake
  bar, road/ocean ahead), very slow tiny drift, no orbit, car clear of
  title and PLAY button.
- Hood/cockpit balance: eye higher/further back, smaller wheel, lower
  dash/hood, headlight dimmed in cockpit (killed the glowing orb);
  road + hood + wheel now share the frame.

### Medium fixes
- Lap timer = real elapsed time: wall-clock `performance.now()` dt feeds
  `sim.advanceTimers()` once per frame; physics accumulator catches up
  with max 12 substeps and drops backlog — no slow-motion lap times at
  low FPS. Tab-hide resets the clock (hidden time never counts).
- AUTO scaler actually scales: 2 s FPS windows, hysteresis (step down
  <45 FPS, up only after 3 windows >58 FPS) + cooldowns, 4 internal
  tiers — pixel ratio 1.5→1.15→0.85→0.65, cube camera every 4→6→10→off,
  far shadow cascade off at low tiers, near shadow 2048→1024. Manual
  Low/Medium/High/Ultra are fixed tiers with the same knobs.
- Green/cyan glow root cause: postfx S-curve is non-monotonic above 1.0,
  so HDR bloom on yellow lane paint / sodium lamps / brake bar wrapped
  the red channel down and flipped green/cyan. Colours are now clamped
  before grading. Streetlamps are deep sodium orange, arm oriented over
  the carriageway.
- Chase wheels: wheels moved outboard (rear ±1.08), lighter rims, stronger
  always-on contact shadow, slight rear three-quarter chase offset.
- Props grounded on the real terrain profile (incl. ridge-noise/crag
  terms per sample): pine trunks sunk into slope, ocean pines further
  out + smaller, bushes/rocks half-buried near the shoulder.
- Clouds: emissive Lambert, soft warm white-gold, fog off, higher/smaller.
  Sparks and dust motes shrunk/dimmed.
- AI cars: sculpted glasshouse, split LED headlights, tail bar, spoiler,
  mirrors, carbon trim, alloy-rim wheels, vivid colours (no beige box).
- Cliff texture: strata now vary across the profile (horizontal layers),
  gentler warp, rare thin fissures (the fbm contour darkening was the
  wood-grain swirl), wider UV stretch. Faint contours remain at grazing
  angles — improved, not perfect.
- Ocean: brighter turquoise shallows, less orange sky reflection and
  broad specular — golden glitter kept, molten look reduced.
- Baseline: faint lane markings show through the flat asphalt colour
  (paint-mask in the PBR/POM shader, asphalt only).

### Smooth / PWA
- Pixel-ratio cap kept, dynamic resolution via AUTO scaler, cube camera
  throttled/off at low tiers, per-frame allocations removed from the
  animate loop (reused input state + cube-camera vector).
- PWA: `public/manifest.webmanifest` (standalone, theme #0c1424),
  procedural 192/512 + maskable icons (`public/icons/`), service worker
  `public/sw.js` (cache-first app shell + runtime cache, `/api/` never
  cached, registered in production only), theme-color + apple-touch-icon
  meta in index.html. Offline after first load for the static game.
- Mobile portrait + landscape compact HUD; touch pads clear of
  mini-map/speedo at 390x844 and 844x390 (rect-verified). Gamepad kept.
- `.gitignore` added (node_modules, client/dist, server/dist, dist, .env).

### Verification (headless SwiftShader = CPU software rendering)
- `tsc --noEmit` 0 errors; `npm run build` client+server clean
  (only the pre-existing chunk-size warning; JS ~727 KB / ~194 KB gzip).
- `node scripts/headless-test.mjs` (CDP, chrome-headless-shell
  --use-angle=swiftshader, serving client/dist): ALL 14 checks PASS,
  exit 0 — PLAY-only title (exactly 1 button), manifest/sw/icons HTTP 200
  + SW registered, PLAY defaults 11/11 circuit/arcade, lap timer ratio
  1.00 vs real time (6631 ms vs 6628 ms) at ~22 FPS with AUTO stepping
  to tier 3, hood cam, GFX pause timer frozen (55214 -> 55214 ms) +
  PAUSED pill + speedo clear of drawer (desktop 910..1280 vs speedo
  ..894; mobile drawer bottom 592 vs speedo top 631), stepper
  0->1->11, toggle #11 11->10->11, split slider on, mode/spec switches
  restart (endless/drift/circuit/arcade), mobile 390x844 + landscape
  844x390 pads clear of mini-map/speedo, 0 console errors (only
  AudioContext autoplay warnings; no KHR_parallel_shader_compile error).
- Screenshots: test-shots/20-play-only.png, 21-hood.png, 22-chase.png,
  23-gfx-pause.png, 23b-split.png, 24-mobile.png, 24b-mobile-drawer.png,
  25-landscape.png.
- SwiftShader FPS (~5-24 in this run) is NOT a real-GPU measure; 60 FPS,
  sustained driving/drift/nitro feel, audio and PWA install on a real
  phone remain Daksh's device check. Static version data stays
  localStorage-only in the visitor's browser.

## Deploy / GitHub / Portfolio (27 Dec 2026)
- Live redeploy: https://coastal-drive-public.vercel.app/ deployment
  `dpl_8PNrSerA7mkksyWVy6C2zRn2En4A` READY production; index/manifest/sw/icon
  HTTP 200, new bundle `assets/index-POtAHrbr.js` (was BldEygkJ).
- Own GitHub repo db22792/coastal-drive: create blocked 403
  "Resource not accessible by integration" (same as other own repos).
  Repo-ready source prepared at ~/workspace/coastal-drive-repo/ (50 files).
- Portfolio: Coastal Drive featured full-width card #02 after YuvaVoice,
  counts 26/22 → 27 projects / 23 live sites (stale hero stat + index head
  fixed too), deployed dpl_3PYUDwTWsEbsaQhC9ZNDxtXinGtE, live verified 200.
- Personal-Website pushed as db22792: commit
  fdfcc6e54d522ba145c68507c90af4ca9770199d (preview_cinematic.html +
  projects/coastal-drive/README.md), read back verified.
