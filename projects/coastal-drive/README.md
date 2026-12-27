# Coastal Drive

A full-stack, 100% procedural 3D coastal mountain racing showcase built with **Three.js + TypeScript + Vite**, **Web Audio API**, and **Node.js + Express + SQLite (`sql.js`)**.

## Play

The title screen is just **COASTAL DRIVE + one PLAY button** (it reads
"WARMING SHADERS..." while shaders compile, with a 2.5 s timeout so it never
hangs). PLAY starts straight away with the defaults: **All 11 graphics
upgrades ON, 3-Lap Circuit, Arcade-Sim**.

Everything else lives in the **GFX / MENU** drawer (top-right while driving;
opening it pauses the race and the lap timer):

- **Race Mode** — 3-Lap Circuit / Endless Highway. Changing it restarts the
  race immediately with the new setup (same for Handling Spec).
- **Handling Spec** — Arcade-Sim / Drift Spec.
- **11 Live, Stackable Graphics Upgrades (exact order, no reload)** +
  Baseline (0) / +1 Next stepper / All 11 On + live Before/After
  split-screen comparison slider:
  1. Photoscanned Assets (procedural PBR albedo, roughness & normal maps;
     baseline still shows faint lane markings)
  2. Clearcoat Flake Shader (dual-tone Fresnel pearlescent + micro-flake)
  3. Dynamic Reflections (real-time `CubeCamera`, throttled)
  4. Parallax Occlusion Mapping (6-step tangent-space raymarched depth)
  5. Leaf Translucency (backlit SSS + GPU wind sway on coastal pines)
  6. Cascaded Shadow Maps (two PCF cascades + always-on contact shadow)
  7. Ripple Simulation (dual-direction Gerstner ocean waves + foam)
  8. Volumetric Smoke (instanced billboard tire smoke)
  9. Heat Haze Distortion (post-processing UV shimmer)
  10. God Rays (screen-space volumetric shafts + anamorphic flare)
  11. Motion Blur & Bloom (velocity blur + selective bloom + ACES grade)
- **Time of Day & Weather**: Golden Hour, Coastal Dusk, Misty Dawn, Wet Road.
- **Performance Scaler**: AUTO starts Balanced and measures FPS in 0.8 s
  windows, stepping render scale / post resolution / cube reflections /
  shadow size (off at emergency tier, contact blob keeps the car grounded)
  / god-ray steps down fast when FPS drops and back up only with proven
  headroom. All 11 upgrades stay on at every tier. Low/Medium/High/Ultra
  are fixed tiers; your choice is remembered.
- Leaderboard, Ghosts and Profile tabs.

## Features

- **Scenic Golden-Hour Coastal Highway**: procedural `CatmullRomCurve3`
  closed circuit with banked corners, red-and-white apex rumble curbs,
  reflective bollards, warm sodium streetlamps, checkpoint arches, a stone
  cliff tunnel, stratified sandstone cliffs, grounded multi-tier coastal
  pines and boulders, and a turquoise ocean bay.
- **Sculpted 3D Red Sports Car**: extruded/lathe bodywork, GT wing, twin
  titanium exhausts, outboard multi-spoke alloy rims with brake calipers,
  working steering wheel in cockpit/hood cam, LED DRLs, brake-light bar,
  nitro afterburner cones, and contact shadow blob. AI rivals use the same
  sculpted body/glasshouse with head/tail lights and alloy wheels.
- **Real-time lap timer**: timers advance by real elapsed time even when a
  slow device caps physics substeps — no slow-motion lap times.
- **Procedural Web Audio**: RPM engine synth, gear-shift dips, turbo chirp,
  tire screech, wind rush, guardrail sparks, UI sounds, ambient music loop.
- **Full-Stack Backend** (when the server runs): guest/JWT auth, global
  leaderboard, gzip+base64 ghost replays with anti-cheat validation, saved
  graphics presets CRUD.

## Install as an app (PWA)

The production build is an installable PWA (`public/manifest.webmanifest`,
192/512 icons, `public/sw.js` service worker):

- **Android/Chrome**: open the site → ⋮ menu → "Install app" / "Add to Home
  screen".
- **iPhone/Safari**: Share → "Add to Home Screen".
- After the first online load, the static game works **offline** (app shell
  + runtime cache; `/api/` calls are never cached).

## Quick Start

```bash
npm run install:all   # root + client + server dependencies
npm run seed          # optional: seed leaderboard/ghost data
npm run dev           # Vite client on :5173, API server on :3001
npm run build         # type-check + build client (client/dist) and server
node scripts/headless-test.mjs   # headless CDP verification (SwiftShader)
```

Static deploy (Vercel): `vercel.json` installs `client/` deps, builds the
client and serves `client/dist`. The public static version has no backend —
leaderboard/ghost/preset data then saves only in the visitor's own browser
(localStorage); the shared leaderboard/ghost API only works when the
Express server is running.

## Controls

- **Drive**: `WASD` or `Arrow Keys`
- **Handbrake Drift**: `Space`
- **Nitro Boost**: `Shift`
- **Switch Camera** (Chase / Cockpit-Hood / Orbit): `C`
- **Instant Restart**: `R`
- **Mute Audio**: `M`
- **Gamepad**: left stick steer, RT/LT gas/brake, A drift, B/RB nitro
- **Mobile**: on-screen Steer, Gas, Brake, Drift & Nitro touch pads
  (portrait and landscape; pads stay clear of mini-map and speedometer)
