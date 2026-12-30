# PawMitra — Street Animal Rescue & Adoption Sprint

Day 12 daily project by Daksh Manish Bisht (30 Dec 2026). Street animal rescue, feeding and adoption tracker for young volunteers in India.

**Live public version:** https://pawmitra-public.vercel.app/
**Portfolio:** https://daksh-bisht-portfolio.vercel.app/

## What it does
- Dashboard: active cases, feeding spots, adoptions, reminders due — honest empty state, SAMPLE examples clearly labelled, no fake animals/NGOs/numbers
- Rescue case CRUD with 3-step form + draft autosave, search/filters/sort, Spotted→Feeding→Vet Visit→Recovering→Adopted/Released pipeline
- Feeding-spot log + streak, vaccination/deworming reminders from user-entered vet dates only (no medical advice — vet decides), adoption checklist + masked-phone enquiry tracker
- Safety guide: 112 emergency, bite = hospital immediately, official links only https://awbi.gov.in/ and https://dahd.nic.in/
- Hindi / English / Hinglish / Marathi switcher, choice saved; Ctrl+K palette, bottom-left Quick-jump, tour, bulk actions, Intl ₹/en-IN dates

## Honest limits
- This repo holds the public static version (`index.html`). Data saves only in the visitor's browser (localStorage) — no shared database, demo PIN per-device only. The full-stack original is a Muse artifact; its server code is not exportable.
- Security: XSS-safe plain-text rendering, 12+ digit sequences blocked, demo PIN hashed with one generic error + lockout, rate limiting, CSP + secure headers on Vercel. App-level protection only — not "100% hacker-proof". WAF/mTLS/multi-region need a real backend and are not claimed.
- No APK. PWA / Add to Home Screen hint included. Not veterinary advice.
