# GrahakDost — Refund & Consumer Rights Sprint

Day 10 daily project by Daksh Manish Bisht (28 Dec 2026). A Gen Z refund and consumer-rights sprint for young India.

**Live public version:** https://grahakdost-public.vercel.app/
**Portfolio:** https://daksh-bisht-portfolio.vercel.app/

## What it does
- Dashboard: total complaints, money stuck (₹ en-IN), resolved, success rate — honest empty state
- Complaint tracker CRUD: Draft → Company ko bola → NCH grievance → e-Jagriti case → Resolved/Rejected, evidence checklist, search/filter/sort, bulk status updates
- Dark Pattern Spotter: flags drip pricing, fake urgency, pre-ticked boxes, subscription traps, disguised ads, confirm-shaming
- Complaint letter generator with copy button; rights cards in simple language
- Official routes only: National Consumer Helpline 1915, https://consumerhelpline.gov.in/ , https://e-jagriti.gov.in/ (e-Daakhil merged into e-Jagriti from 1 Jan 2025), https://consumeraffairs.gov.in/
- Hindi / English / Hinglish / Marathi switcher, choice saved

## Honest limits
- This repo holds the public static version (`index.html`). Data saves only in the visitor's browser (localStorage) — no shared database, no account. The full-stack original is a Muse artifact; its server code is not exportable.
- Guidance only, not legal advice. Confirm current rules on the official portals.
- Security: XSS-safe rendering, 12+ digit sequences blocked, demo PIN hashed, lockout + rate limiting, CSP + secure headers on Vercel. App-level protection only — not "100% hacker-proof". WAF/mTLS/multi-region need a real backend and are not claimed.
- No APK. PWA / Add to Home Screen hint included.
