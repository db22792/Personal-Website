# 03 — Cloud playtest (26 Dec 2026, live site)

Played https://coastal-drive-public.vercel.app/ in Muse's cloud browser
(guest only). Software rendering — FPS numbers are not typical-device
performance.

## Worked

Fast load, no warming hang, no crashes/freezes/reloads through every
toggle. Title options, Baseline/All-11 preview, +1 stepper with toast,
split view, camera cycling, mute, restart, mini-map and HUD all
functioned. All-11 vs Baseline difference dramatic and legible.

## Bugs by severity

- **HIGH:** HOOD camera inside car body (red pillar, black mass, glowing
  orb). Green/cyan glow "eye" artifacts on hood/roof/bumper, gone with
  #11 off. 1–3 FPS All-11 in cloud, AUTO scaler never visibly recovered;
  lap timer ran in slow motion under low FPS (dt clamp).
- **MEDIUM:** GFX drawer didn't pause race and covered speedometer.
  Floating/embedded pines and boulders, tan blob clouds, green
  streetlight glow. Chase view: wheels/contact shadow not visible
  (floaty), AI car plain beige box.
- **LOW:** Cliff texture read as wood grain, ocean molten-orange,
  baseline had no lane markings (looked broken), title camera orbit made
  before/after comparison unreliable, menu card hid hero car.

## Untested (not guessed)

Sustained driving at speed (cloud tool sends key taps, not holds),
steering feel, drift scoring, nitro depletion, lap completion, Endless
Highway, Drift Spec, audio quality, mobile/touch, split-slider dragging,
console errors (not exposed in that browser).
