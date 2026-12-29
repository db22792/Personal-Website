# MessMate — Campus Mess, Tiffin & Food-Waste Sathi

Day 11 daily project by Daksh Manish Bisht (29 Dec 2026). Hostel khana sorted for Indian students.

**Live public version:** https://messmate-public.vercel.app/
**Portfolio:** https://daksh-bisht-portfolio.vercel.app/

## What it does
- Dashboard: meals this week, average rating, active tiffins, donated meals, pending kharcha — honest empty state
- Weekly mess menu planner with per-meal star rating, notes, eaten tick
- Tiffin subscription tracker: 3-step add/edit/delete, Active/Paused/Ended, renewal countdown, masked phone, search/filter/sort, bulk actions
- Kharcha split among friends (Pending/Settled); leftover-food donation log (Planned/Given)
- Hygiene checklist with official link only: https://fssai.gov.in/
- Hindi / English / Hinglish / Marathi switcher, choice saved; Ctrl+K palette, bottom-left Quick-jump, tour, draft autosave, Intl ₹/dates

## Honest limits
- This repo holds the public static version (`index.html`). Data saves only in the visitor's browser (localStorage) — no shared database, demo PIN per-device only. The full-stack original is a Muse artifact; its server code is not exportable.
- No fake messes/ratings. Security: XSS-safe plain-text rendering, 12+ digit sequences blocked, demo PIN hashed with one generic error + lockout, rate limiting, CSP + secure headers on Vercel. App-level protection only — not "100% hacker-proof". WAF/mTLS/multi-region need a real backend and are not claimed.
- No APK. PWA / Add to Home Screen hint included.
