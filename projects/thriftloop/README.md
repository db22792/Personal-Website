# ThriftLoop — Campus Swap & Second-Hand Sprint

Day 12 daily project by Daksh Manish Bisht (30 Dec 2026). Campus buy/sell/swap/donate board for Indian students.

**Live public version:** https://thriftloop-public.vercel.app/
**Portfolio:** https://daksh-bisht-portfolio.vercel.app/

## What it does
- Dashboard: my listings, saved, swaps done, money-saved estimate from user-entered prices only — honest empty state, SAMPLE cards clearly labelled, no fake listings/users/phone numbers
- Listings CRUD with 3-step form + draft autosave/restore, search + category/condition/type filters + price sort, favourites, Available→Reserved→Swapped/Sold/Donated
- Wishlist/match notes, safety checklist (public campus meet, no advance UPI to strangers), e-waste guidance with official links only: https://cpcb.gov.in/ and https://www.meity.gov.in/
- Hindi / English / Hinglish / Marathi switcher, choice saved; Ctrl+K palette, bottom-left Quick-jump, tour, bulk actions, Intl ₹/en-IN dates

## Honest limits
- This repo holds the public static version (`index.html`). Data saves only in the visitor's browser (localStorage) — no shared database, demo PIN per-device only. The full-stack original is a Muse artifact; its server code is not exportable.
- Security: XSS-safe plain-text rendering, 12+ digit sequences blocked, demo PIN hashed with one generic error + lockout, rate limiting, CSP + secure headers on Vercel. App-level protection only — not "100% hacker-proof". WAF/mTLS/multi-region need a real backend and are not claimed.
- No APK. PWA / Add to Home Screen hint included.
