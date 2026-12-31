# BuzurgBuddy — Grandparents Pension & Care Sprint

Day 13 daily project by Daksh Manish Bisht (31 Dec 2026). Pension + care tracker for youth helping grandparents in India.

**Live public version:** https://buzurgbuddy-public.vercel.app/
**Portfolio:** https://daksh-bisht-portfolio.vercel.app/

## What it does
- Dashboard: elders, upcoming reminders, checklist %, care streak — honest empty state, no fake elders/pensions
- Elder profiles: multi-step form, nickname/city/pension type only (no Aadhaar/bank/address/phone fields), search/filter/edit/delete
- Pension tracker Interested→Pension Started/Rejected + document checklist; official links only: https://nsap.nic.in/, https://socialjustice.gov.in/, https://jeevanpramaan.gov.in/, https://pmjay.gov.in/ and Elderline 14567 — no invented amounts/eligibility/fees/deadlines
- Care reminders with bulk mark-done, Digital Dost scam-safety checklist, family care log with weekly streak, large-text toggle for elders
- Hindi / English / Hinglish / Marathi switcher, choice saved; Ctrl+K palette, bottom-left Quick-jump, tour, bulk actions, locale dates
- Guidance only — not medical, legal or financial advice.

## Honest limits
- This repo holds the public static version (`index.html`). Data saves only in the visitor's browser (localStorage) — no shared database, demo PIN per-device only. The full-stack original is a Muse artifact; its server code is not exportable.
- Security: XSS-safe plain-text rendering, 12+ digit sequences blocked, demo PIN hashed with one generic error + lockout, rate limiting, CSP + secure headers on Vercel. App-level protection only — not "100% hacker-proof". WAF/mTLS/multi-region need a real backend and are not claimed.
- No APK. PWA / Add to Home Screen hint included.
