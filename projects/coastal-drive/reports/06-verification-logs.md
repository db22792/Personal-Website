# 06 — Verification logs (26–27 Dec 2026)

## TypeScript / build

- `tsc --noEmit` (client): **0 errors** every round.
- `npm run build` client + server: clean every round (only chunk-size
  warning, later raised; JS ~712 KB total / ~191 KB gzip, split into
  Three.js vendor chunk ~146 KB gzip + game chunk ~49 KB gzip).

## Headless suite (`scripts/headless-test.mjs`, SwiftShader)

14/14 PASS, 0 console errors (only AudioContext autoplay warnings):
PLAY-only title (exactly 1 button), PWA manifest/SW/icons 200 + SW
registered, PLAY defaults 11/11 circuit/arcade, lap timer ratio 1.00 vs
real time, hood cam, GFX pause timer frozen + PAUSED pill + speedo clear
of drawer (desktop + mobile), stepper 0→1→11, toggle #11, split slider,
mode/spec restart, mobile 390×844 + landscape 844×390 pads clear.
Perf round: same 14/14 PASS with AUTO reaching emergency tier 4 in test.

## Perf measurement (`scripts/perf-test.mjs`, 960×540 SwiftShader)

Identical conditions before/after (PLAY + hold W 12 s). Before:
load-to-PLAY 11.2 s, ~11 frames/12 s, 198–536 draw calls, 216k–1.38M
triangles/frame. After: load-to-PLAY ~10.0 s, 42 frames/12 s, 163–185
draw calls, ~132–136k triangles, emergency tier within first 2 s.
Relative numbers only — software rendering, not real-GPU FPS.

## Live / deployment

- Game: https://coastal-drive-public.vercel.app/ — HTTP 200 verified
  each round; deployments `dpl_CN6fm1CtG7yuMCqFvYjFZFiCe7bR` (26 Dec),
  `dpl_8PNrSerA7mkksyWVy6C2zRn2En4A` (27 Dec PLAY-only round, READY),
  `dpl_CKt7ij6YVGB7BAGPEVV7byWRskG6` (27 Dec perf round, READY),
  `dpl_3j4UHiccsXpUyH99TaeDGJKP5Zb5` (27 Dec detailed-spec round, READY,
  bundle index-3xe9xlB-.js verified live).
  Manifest, service worker and PWA icons HTTP 200.
- Portfolio: https://daksh-bisht-portfolio.vercel.app/ — HTTP 200,
  Coastal Drive featured card #02, counts 27 projects / 23 live sites
  verified in live HTML/data.js. Deployment
  `dpl_3PYUDwTWsEbsaQhC9ZNDxtXinGtE`.

## GitHub

- Personal-Website push as db22792: commit
  `fdfcc6e54d522ba145c68507c90af4ca9770199d` (portfolio +
  `projects/coastal-drive/README.md`), read-back verified.
- Own repo `db22792/coastal-drive`: creation blocked 403 "Resource not
  accessible by integration" (same as other own repos). Repo-ready
  source + reports mirrored locally so they push when permission allows.
- Reports folder: `projects/coastal-drive/reports/` in Personal-Website
  (commits `e22f3b663e97c2902641431d6fb29eaa253cf9fe` +
  `69d003983d7b032f488eca25e808423569b9c022`, read-back verified:
  README + 01-06 present), mirrored at
  `reports/` in the repo-ready coastal-drive source.

## Still pending Daksh's device check

Real-GPU FPS/smoothness, drift/nitro feel, audio, phone PWA install and
touch feel. Nothing above claims these.
