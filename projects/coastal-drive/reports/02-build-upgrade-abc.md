# 02 — Build & upgrade Part A/B/C (26 Dec 2026)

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
