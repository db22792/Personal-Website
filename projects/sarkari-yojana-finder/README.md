# Sarkari Yojana Finder

**Day 1 · 10 December 2026 · Daily Full-Stack Projects (2/day) by Daksh Bisht**

A full-stack web app that matches people in India to the government schemes and
scholarships they are actually eligible for.

- **Live portfolio:** https://daksh-bisht-portfolio.vercel.app/
- **Live app:** hosted in Daksh's Muse workspace (artifact slug
  `sarkari-yojana-finder`) — open it from the Muse sidebar/library.
  Full-stack Muse artifacts have no public URL, so the running app lives there,
  not on GitHub Pages.

> **Honest note about this repo:** the running full-stack code (server actions,
> scheme catalogue, database, UI) lives in the Muse artifact runtime and cannot
> be exported as local source files, so this repo does **not** contain a
> deployable copy of the code. It contains the complete project documentation,
> feature spec, scheme list and security notes — everything needed to rebuild or
> audit the app.

## What it does

- **7-question eligibility checker** — age, gender, state, income, category,
  education, occupation — matched server-side against **20 real schemes**.
- Each scheme shows benefits, eligibility, a tickable documents checklist,
  how-to-apply steps, and a link **only** to a verified official portal.
  Schemes without a verifiable link honestly say to check the official
  portal / bank / CSC instead, and no deadlines are invented.
- Keyword search, category chips and state filter.
- **Saved favourites** (persistent, per-session) and a **deadline-reminder
  list** with days-left.
- Verified end-to-end: a 19-year-old OBC student from UP correctly matched
  NSP Post-Matric + Central Sector scholarships; a 45-year-old farmer from
  Bihar matched PM-KISAN, KCC, PM-JAY and PMAY.

## Schemes covered (20)

PM-KISAN, Ayushman Bharat PM-JAY, PM Awas Yojana (Urban/Gramin), NSP
Post-Matric, NSP Merit-cum-Means, NSP Central Sector, Sukanya Samriddhi Yojana,
PM Mudra Yojana, PM Jan Dhan Yojana, PM Vishwakarma, Kanya Sumangala (UP),
Ladli Laxmi (MP), PM Suraksha Bima, PM Jeevan Jyoti Bima, Atal Pension Yojana,
Senior Citizen Savings Scheme, and more — all real, curated, with correct
amounts and rules.

## Languages

Hindi, English, Hinglish and Marathi — a language switcher in the sticky
header, the choice is saved on the device. Not just the chrome: all 20
schemes' full details (benefits, eligibility, documents, steps, deadline
notes) are translated into all four languages.

## Security (tested)

- Strict Zod validation and sanitisation on client and server; React-escaped
  rendering (no XSS); Drizzle parameterised queries (no SQL injection).
- Per-session rate limiting on search/eligibility.
- Favourites/reminders isolated per session by a hashed owner key —
  cross-session reads/deletes proven impossible in testing.
- **No Aadhaar, PAN, bank or address data collected anywhere.**
- Generic error messages, HTTPS-only outbound links, no secrets in code.

## Data model

- `schemes` — curated static catalogue (20 schemes, translated details).
- `favourites` — per-session saved schemes.
- `reminders` — per-session deadline reminders.
- `rate_limits` — per-session rate-limit counters.

## Tech

Full-stack web app (Muse artifact runtime): TypeScript/React frontend,
server actions, Drizzle ORM + database, PWA-style installability
(web app manifest + theme colour + install hint).

## Author

Daksh Bisht — Class XI. Portfolio: https://daksh-bisht-portfolio.vercel.app/ ·
GitHub: https://github.com/db22792 · Instagram: @bishtis.here
