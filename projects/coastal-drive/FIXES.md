# Coastal Drive — Fixes (26 Dec 2026)

Live: https://coastal-drive-public.vercel.app/ (Vercel production, deployment
`dpl_CN6fm1CtG7yuMCqFvYjFZFiCe7bR`, READY; index/JS/fonts HTTP 200).
Static public version: leaderboard/ghost/preset data saves only in the
visitor's browser (localStorage); shared backend only when Express runs.

## Part A — build / deployment
- Removed private `@pillowfort/web-kit/audio`: self-contained Web Audio
  manager in `src/audio.ts` (master/sfx/bgm gains, mute in localStorage
  `coastal_drive_muted`, lazy unlock on gesture, full dispose). All sounds
  preserved; strict-null safe.
- Added `client/tsconfig.json` (strict; paths for three, three/addons/*,
  fflate into client/node_modules); `tsc --noEmit` = 0 errors. Shader
  callbacks typed in carModel/props/track; `@types/node` added.
- index.html: CDN importmap + pillowfort meta removed, entry `/src/main.ts`;
  stale `dist/bundle.js` deleted.
- vite.config: three/addons/fflate aliases; `public/assets/fonts/` served
  via publicDir (fonts never 404). Shipped fonts are Latin-subset copies
  (22–45 KB); full originals stay in `assets/fonts/` + OFL.
- vercel.json: installCommand (client deps) + build + `client/dist`.
- Root install:all installs root too (`concurrently` added; `npm run dev`
  works). Server `npm start` path fixed; seed/health/leaderboard verified.
- Start gate: compileAsync raced vs 4 s timeout + error tap-to-retry state;
  never hangs forever on "WARMING SHADERS...".

## Part B — 11 upgrades (exact order, live-toggleable)
Already present + verified: PBR/POM, clearcoat Fresnel+flake, CubeCamera,
leaf SSS+sway, Gerstner ocean, instanced smoke, heat haze, god rays,
motion blur+bloom+split tone, Baseline/All-11/+1 Next, drag split slider.
Upgraded now:
1. Sculpted extruded greenhouse (was boxy BoxGeometry), A/C pillars, roof
   rails, flared arches; lighter asphalt + calmer normals (golden, not black).
2. Clearcoat roughness 0.06 + micro-flake normal map; sparkle toned down.
3. Cube 128→256 (512 Ultra), every-4th-frame; rims/titanium reflect too.
   envMap/clearcoat never unassigned → zero recompiles on toggle/split.
6. Two shadow cascades (near 2048/34 m + far 1024/90 m, split intensity,
   normalBias). Shadow toggle flips only castShadow. Contact blob always
   on, stronger+larger when CSM off.
10. Subtle anamorphic flare added to god-rays pass.
11. True zero-post baseline: direct-to-screen render when no post/split.
- Exposure/ambient compensation with shadows on, per split half.

## Part C — gameplay / camera / UI
- Verified: Arcade-Sim + Drift Spec, curbs, skidmarks, AI near-miss nitro,
  sparks, ghost, 3-Lap/Endless, chase FOV/sway/shake, cockpit wheel, orbit,
  frosted HUD.
- Mobile 390×844: top HUD no longer overlaps lap panel; pads clear of
  mini-map (12 px) and speedo (9 px); smaller pads ≤480 px.
- Ghost hidden within 6 m of player (blocked camera at spawn before).

## Verification (headless SwiftShader = CPU software rendering)
- install:all + build client+server: 0 errors (only chunk-size warning;
  JS 721 KB / ~192 KB gzip). tsc 0 errors.
- Start ready ~11.6 s headless; drove to 113 km/h; stepper 1→11 exact
  order; all upgrades toggled off/on mid-drive; split 0.25/0.5/0.75;
  0 console errors in every run.
- SwiftShader FPS 4–27 is NOT a real-GPU measure; 60 FPS unproven here.
- Live: HTTP 200 index/JS (same hash as local build)/fonts. Headless
  browser couldn't load external site via sandbox proxy (blank), so live
  in-browser play unverified here — Daksh device check is the real test.
- Screenshots in test-shots/01–09.

## Pending Daksh
Real-GPU FPS, All-11 look on his screen, touch feel, audio/mute, and
portfolio/GitHub decision (not done in this task).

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

## Performance / launchability (27 Dec 2026)
Daksh: "fps and lag is too much, make it launchable". Cloud playtest
(software rendering) showed All-11 AND Baseline both ~3 FPS and AUTO never
visibly recovering — base scene + backing-store size were the bottleneck,
not just post-processing.
- AUTO starts Balanced (tier 1; weak mobile tier 2), never maxed. 0.8 s
  FPS windows; step down 1 tier <45 FPS, 2 tiers <25, straight to
  emergency tier <15; step up only after ~3.2 s above 57 FPS (hysteresis).
  Tiers scale: pixel ratio (cap 1.5 desktop / 1.25 mobile → 0.45 floor),
  post-chain resolution (100% → 45%), cube reflections (256/6 → off),
  shadow cascades (2048+1024 → 512 → OFF with contact blob), god-ray
  steps (14 → 4), motion-blur taps (3 → 1). All 11 upgrades stay ON at
  every tier; only render/effect resolution scales. Quality choice
  persists in localStorage (`coastal_drive_quality`), Auto default.
- MSAA off (post chain bypassed it; was a wasted full-screen resolve),
  stencil off. Bloom quarter-res (was half). POM raymarch computed once
  per fragment (was 3x). Ocean 128→96 segments. HUD DOM/minimap at
  20 Hz. Clouds/gulls instance updates at ~12 Hz. Cube camera skips
  when parked. Physics substep cap 12→8. GFX drawer renders half-rate.
- Loading: PLAY button shows LOADING % through build stages; shader
  warm-up timeout 4 s → 2.5 s.
- Bundle: Three.js vendor chunk split for caching (game chunk ~49 KB
  gzip on repeat visits; total ~191 KB gzip first load).
- Cheap polish: OG/Twitter meta, PLAY press/focus feel, reduced-motion
  (no camera shake), FPS pill no longer clipped by drawer, split labels
  hide when drawer closed, toasts expire while paused, stronger contact
  shadow, rocks/bushes sunk into terrain, whiter clouds.
- Measured headless (960x540 SwiftShader, PLAY + hold W 12 s, identical
  conditions): before load-to-PLAY 11.2 s, ~11 frames/12 s, 198-536 draw
  calls, 216k-1.38M tris/frame (cube frames), scaler reached tier 2 in
  ~6 s. After: load-to-PLAY ~10.0 s, 42 frames/12 s, 163-185 draw calls,
  ~132-136k tris, emergency tier (0.45 pixel ratio, 432x243 backing
  store, shadows off) reached within first 2 s sample. SwiftShader is
  CPU software rendering — these are relative numbers only; real-device
  60 FPS still needs Daksh's phone/laptop check. Low/emergency tiers
  look softer (lower render scale, no shadow maps) by design.
- Verification: tsc 0 errors, build client+server clean, headless suite
  14/14 PASS, 0 console errors, autoTier 4 engaged in test.

## Detailed spec round (27 Dec 2026, perf-budget gated)
- PostFX: proper Narkowicz ACES filmic replaces hard clamp + S-curve
  (monotonic; yellow paint/sodium/brake never flip green/cyan, sun/chrome
  highlights preserved). Motion blur taps tier-gated: 1-3 Low/Auto-low,
  6 jittered High, 8 jittered Ultra only.
- Ocean: second counter-scrolling foam octave (rotated, incommensurate
  scale) — no visible foam tiling.
- Car: airfoil ExtrudeGeometry GT wing + swan-neck uprights + chamfered
  endplates; tapered mirror housings + stalks; chamfered splitter +
  canards; chamfered flush A/C pillars + roof rails; concave multi-spoke
  rims + lug-nut cluster + brighter cross-drilled rotor. Optional Draco
  .glb swap structure documented in code (material slots by mesh name);
  default remains 100% procedural/offline, no runtime model fetch.
- Props: star-profile displaced frond tiers with droop + height tint;
  cypress + palm silhouettes near ocean edge; FBM-displaced sandstone
  boulders + clustered shrubs grounded on terrain. All InstancedMesh
  (+3 draw calls).
- Hygiene: silent catch{} in api/db/validation now dev-only console.debug;
  production static fallback stays silent, no console spam.
- Verification: tsc 0, build client+server clean, headless 14/14 PASS,
  0 console errors, timer ratio 1.00, AUTO emergency tier engaged.
