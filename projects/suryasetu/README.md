# SuryaSetu — Rooftop Solar & Bijli Bill Sprint

Day 13 daily project by Daksh Manish Bisht (31 Dec 2026). Bijli bill + rooftop solar tracker for young Indian households.

**Live public version:** https://suryasetu-public.vercel.app/
**Portfolio:** https://daksh-bisht-portfolio.vercel.app/

## What it does
- Dashboard: period totals, avg/day, solar readiness %, savings goal — honest empty state, only user-entered data
- Bijli Bill Log: 3-step add form + draft autosave, search/filter/sort, bulk mark-paid, edit/delete
- Appliance Watt Calculator: estimated units/cost using only the user's own ₹/unit rate (labelled estimate, no invented tariff)
- Roommate Bill Split equal/custom with Pending/Settled, energy-saving streak, reminders
- 7-step Solar Sprint Interested→Subsidy Received + document checklist; official links only: https://pmsuryaghar.gov.in/ and https://mnre.gov.in/ — no invented subsidy amounts/fees/deadlines
- Hindi / English / Hinglish / Marathi switcher, choice saved; Ctrl+K palette, bottom-left Quick-jump, tour, bulk actions, Intl ₹/en-IN dates

## Honest limits
- This repo holds the public static version (`index.html`). Data saves only in the visitor's browser (localStorage) — no shared database, demo PIN per-device only. The full-stack original is a Muse artifact; its server code is not exportable.
- Security: XSS-safe plain-text rendering, 12+ digit sequences blocked, demo PIN hashed with one generic error + lockout, rate limiting, CSP + secure headers on Vercel. App-level protection only — not "100% hacker-proof". WAF/mTLS/multi-region need a real backend and are not claimed.
- No APK. PWA / Add to Home Screen hint included.
