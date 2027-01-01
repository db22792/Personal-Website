# UdaanYuva — Passport & First Flight Sprint

Day 14 daily project by Daksh Manish Bisht (1 Jan 2027). First-passport + first-flight tracker for young Indians.

**Live public version:** https://udaanyuva-public.vercel.app/
**Portfolio:** https://daksh-bisht-portfolio.vercel.app/

## What it does
- Dashboard: journey/documents/packing progress, trip savings, next appointment — honest empty state, only user-entered data, no fake entries
- Passport Journey: Documents ready → Form filled → Appointment booked → PSK visit done → Police verification → Passport received; user ticks + own dates only, no invented fees/timelines (check official site)
- Document Checklist: birth/address proof, photos etc. — ticks only, never document numbers
- Appointment Reminders: 3-step add/edit form + draft autosave, search/filter/sort, bulk mark-done/delete
- First Flight Kit: packing + airport-day checklists (airline rules disclaimer)
- Trip Budget Saver: own goal, savings entries, % progress, ₹ en-IN Intl formatting
- Official Guides, links only: https://www.passportindia.gov.in/ · https://www.mea.gov.in/ · https://www.dgca.gov.in/ · https://www.civilaviation.gov.in/
- Custom notes add/delete; Hindi / English / Hinglish / Marathi switcher, choice saved; Ctrl+K palette, bottom-left Quick-jump, skippable tour, deep links, bulk actions

## Honest limits
- This folder holds the public static version (`index.html`). Data saves only in the visitor's browser (localStorage) — no shared database, demo PIN per-device only. The full-stack original is a Muse artifact (`udaanyuva-passport-sprint`); its server code is not exportable.
- Security: XSS-safe plain-text rendering, 12+ digit sequences blocked, demo PIN hashed (SHA-256) with one generic error + lockout after 5 wrong tries, rate limiting, CSP + secure headers on Vercel. App-level protection only — not "100% hacker-proof". WAF/mTLS/multi-region need a real backend and are not claimed (Tier-A).
- No APK. PWA / Add to Home Screen hint included.
