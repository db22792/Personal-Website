# KhelKud — Sports Quota & Khelo India Sprint

Gen Z athlete hub for India: Khelo India / SAI / university sports quota / government sports jobs guide, training log with streak, tournament & trial tracker, fitness goals, and a certificate/document checklist.

**Live public version:** https://khelkud-public.vercel.app/

> Honest note: this repo contains the **public static version only** (`index.html`, single file). It saves data **only in the visitor's browser via localStorage** — there is **no shared database / backend**, so data is per-device and not visible to anyone else. There is **no APK** — use the browser or Add to Home Screen (PWA hint in the app).

## Features
- Official-links-only guide: kheloindia.gov.in, sportsauthorityofindia.nic.in, yas.nic.in, ncs.gov.in. No invented trial dates or fees — always confirm on the official portal.
- Training log with day streak.
- Tournament/trial tracker: Interested → Applied → Trial → Selected/Rejected, with add / edit / delete / search / filter.
- Fitness goal tracker with progress.
- Certificate/document checklist.
- Custom opportunity add/delete (official-domain links).
- Honest empty state; any demo data is clearly labelled DEMO.

## Languages
Hindi, English, Hinglish and Marathi with a language switcher. Main UI text is translated in all 4 languages and the choice is saved in localStorage, so it persists on reload.

## Security
- Input validation/sanitisation; user text escaped on display (script/HTML payloads render as harmless plain text — no XSS).
- 12+ digit sequences (Aadhaar/bank-style numbers) are blocked. Never enter Aadhaar, bank details or full address — the app never asks for them.
- Form rate-limiting to reduce spam.
- Admin actions protected by a demo PIN (1234) stored only as a hash; wrong PIN is rejected, repeated wrong attempts lock admin access, unauthorised admin actions are blocked. Change the demo PIN before any real use.
- No plain-text passwords, secrets or personal IPs in code. CSP meta included where possible.
- Application-level protection only — no site is "100% hacker-proof".

## Run locally
Open `index.html` in any browser. No build step, no server needed.

Built by Daksh Manish Bisht (Daksh Web Studio) as part of his daily full-stack projects series.
