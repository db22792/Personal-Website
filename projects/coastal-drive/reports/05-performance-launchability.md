# 05 — Performance / launchability (27 Dec 2026)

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

## Cloud playtest evidence used (27 Dec, live site, 1920x959 software rendering)
- PLAY-only yes, hood cam fixed, glow eyes gone, GFX pause yes (timer
  frozen 2:10.37 over 10 s; FPS pill partly clipped by drawer — fixed).
- All-11 AUTO 2-3 FPS flat over 2+ min, AUTO never visibly recovered;
  Baseline 0/11 also 3 FPS; manual LOW+baseline 4-5 FPS. Conclusion:
  base scene cost at full backing-store size was the bottleneck.
- Deployments: perf round `dpl_CKt7ij6YVGB7BAGPEVV7byWRskG6` READY,
  bundle index-BvFaDo1q.js verified live byte-identical to local build.
- GitHub: Personal-Website commit
  `e22f3b663e97c2902641431d6fb29eaa253cf9fe` added full source +
  `projects/coastal-drive/reports/` (01-06). Screenshots are PNG binary
  and cannot go through the UTF-8 snapshot push; they live in the
  repo-ready mirror `reports/screenshots/` and the game ZIP.
