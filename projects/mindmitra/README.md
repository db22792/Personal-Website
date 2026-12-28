# MindMitra — Student Mind Reset

Day 10 daily project by Daksh Manish Bisht (28 Dec 2026). A calm student wellbeing companion for young India.

**Live public version:** https://mindmitra-public.vercel.app/
**Portfolio:** https://daksh-bisht-portfolio.vercel.app/

## What it does
- Dashboard: today's mood/energy, reset streak, breathing minutes, sleep score — honest empty state
- Mood & energy log CRUD with stress triggers, what-helped notes, search/filter, 7-day trend
- Guided breathing reset: box 4-4-4-4 and 4-7-8, animated circle, sessions saved
- Study-break planner with focus blocks, break types and gentle reminders
- Sleep wind-down checklist with target times and streak
- Official support: Tele-MANAS 14416 / 1800-891-4416, https://telemanas.mohfw.gov.in/ , emergency 112
- Hindi / English / Hinglish / Marathi switcher, choice saved

## Honest limits
- This repo holds the public static version (`index.html`). Data saves only in the visitor's browser (localStorage) — no shared database, no account. The full-stack original is a Muse artifact; its server code is not exportable.
- Self-care companion only — not diagnosis, treatment or medical advice. Severe or persistent distress: talk to a trusted adult/professional or call Tele-MANAS 14416.
- Security: XSS-safe rendering, 12+ digit sequences blocked, demo PIN hashed, lockout + rate limiting, CSP + secure headers on Vercel. App-level protection only — not "100% hacker-proof". WAF/mTLS/multi-region need a real backend and are not claimed.
- No APK. PWA / Add to Home Screen hint included.
