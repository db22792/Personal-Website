# KisanMitra Yuva — Agri Startup & Mandi Diary Sprint

Day 14 daily project by Daksh Manish Bisht (1 Jan 2027). Agri startup + mandi diary for young Indian agripreneurs and farm-family youth.

**Live public version:** https://kisanmitra-yuva-public.vercel.app/
**Portfolio:** https://daksh-bisht-portfolio.vercel.app/

> Note: `kisanmitra-public.vercel.app` was already taken by an unrelated site, so the public build is deployed as `kisanmitra-yuva-public` (the `kisanmitra-public` Vercel project also holds the same build at its team URL).

## What it does
- Dashboard: crops, profit, checklist %, streak — honest empty state, no fake data
- Crop/season planner CRUD (crop, season, area) with status Planned→Sown→Growing→Harvested→Sold, multi-step form, search/filter/sort, bulk delete
- Expense & income log with ₹ en-IN formatting and automatic profit calculation
- Mandi price diary — USER-entered prices only, clearly labelled; no live prices, no invented mandi rates
- Scheme guide cards with official homepage links only: https://pmkisan.gov.in/, https://agriwelfare.gov.in/, https://agricoop.nic.in/, https://enam.gov.in/, https://pmfby.gov.in/ — no invented amounts/deadlines
- Document checklist ticks, streak/goals, custom notes add/delete
- Hindi / English / Hinglish / Marathi switcher, choice saved; Ctrl+K palette, bottom-left Quick-jump pill, skippable tour, draft autosave, deep links, Intl dates/money
- PWA / Add to Home Screen hint. No APK.

## Honest limits
- This folder holds the public static version (`index.html`, single file). Data saves only in the visitor's browser (localStorage) — no shared database, demo PIN per-device only. The full-stack original is a Muse artifact (`kisanmitra-yuva-agri-sprint`); its server code is not exportable.
- Security (Tier-A): XSS-safe plain-text rendering, 12+ digit sequences blocked, demo PIN 1234 hashed with one generic error + lockout after 5 wrong attempts, rate limiting, CSP + secure headers on Vercel. App-level protection only — not "100% hacker-proof". WAF/mTLS/multi-region need a real backend and are not claimed.
- Mandi prices are whatever the user types in — the app shows no live market data.
