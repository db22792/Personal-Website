# LibraryLoop — Study Room & Book Sprint

Day 9 daily project by Daksh Manish Bisht (27 Dec 2026). A Gen Z study-room, focus timer and book tracker for Indian students.

**Live public version:** https://libraryloop-public.vercel.app/
**Portfolio:** https://daksh-bisht-portfolio.vercel.app/

## What it does
- Dashboard with focus streak, total/today focus minutes, books finished and next session
- Study-space finder with 8 clearly-labelled SAMPLE listings (no fake phone numbers), search + type/budget/AC-Wi-Fi-locker filters, favourites, custom space add/delete
- Seat/session tracker CRUD (Planned/Done/Cancelled) with search/filter
- 25/50-minute Pomodoro timer; completed sprints save to the streak
- Book tracker CRUD with progress bars (Reading/Finished/Wishlist)
- Official learning links only: DIKSHA, SWAYAM, NPTEL homepages
- Hindi, English, Hinglish and Marathi switcher, choice saved

## Honest limits
This repo contains the public static version (`index.html`). Data saves only in the visitor's own browser (localStorage) — there is no shared database, and the demo PIN is per-device only. Sample study spaces are demo listings, not real rooms. The full-stack original (shared server DB) is a Muse artifact and its server code is not exportable. No APK — use the Add to Home Screen hint. Security is application-level protection (input validation, XSS-safe rendering, rate limiting, hashed demo PIN with lockout, 12+ digit sequences blocked), not a "100% hacker-proof" claim.
