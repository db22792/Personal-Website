# YatraYuva — Student Travel Pass, Trip Budget & Safe Journey Sathi

Day 11 daily project by Daksh Manish Bisht (29 Dec 2026). Student safar sorted for young India.

**Live public version:** https://yatrayuva-public.vercel.app/
**Portfolio:** https://daksh-bisht-portfolio.vercel.app/

## What it does
- Dashboard: upcoming trip, budget left (₹ en-IN), expiring passes, packing % — honest empty state
- Travel passes tracker: train/metro/bus, Active/Expiring/Expired, add/edit/delete, search/filter/sort, bulk actions
- Trip planner: 3-step form, Planning/Booked/Done, budget bar, friend split Pending/Settled
- Packing checklist with saved ticks; safe-journey guide with 112 emergency
- Official links only: https://indianrailways.gov.in/ , https://www.irctc.co.in/ , https://msrtc.gov.in/ , https://mmrda.maharashtra.gov.in/ — no invented fares, concessions or dates; check official sites for current rules
- Hindi / English / Hinglish / Marathi switcher, choice saved; Ctrl+K palette, bottom-left Quick-jump, tour, draft autosave, Intl ₹/dates

## Honest limits
- This repo holds the public static version (`index.html`). Data saves only in the visitor's browser (localStorage) — no shared database, demo PIN per-device only. The full-stack original is a Muse artifact; its server code is not exportable.
- Security: XSS-safe plain-text rendering, 12+ digit sequences blocked, demo PIN hashed with one generic error + lockout, rate limiting, CSP + secure headers on Vercel. App-level protection only — not "100% hacker-proof". WAF/mTLS/multi-region need a real backend and are not claimed.
- No APK. PWA / Add to Home Screen hint included.
