# RoomieRadar — PG, Roommate & Rent Split

Gen Z campus-life app for Indian students and young workers: explore PG / shared-room / flat listings, match with roommates, and split rent + expenses without the awkward maths.

**Live public version:** https://roomieradar-public.vercel.app/ (also https://roomieradar-public-dakshbisht22792-8018s-projects.vercel.app/)

## Features
- PG / shared / flat listings with search + filters (city, area, budget, type, gender preference) and saved favourites
- Roommate match quiz (sleep, cleanliness, budget, veg/non-veg, study vibe) with % match scores
- Rent + expenses split calculator with saved splits and Pending/Settled settle-up status
- Add-your-own listing form (saved, deletable with owner demo PIN)
- Safety checklist: visit first, verify owner, written agreement, deposit receipt
- 4 languages: Hindi, English, Hinglish, Marathi — switcher in-app, choice saved on reload
- PWA / Add to Home Screen hint (no real APK)

## Honest limits
- This repo contains the **public static version's code only** (`index.html`). The full-stack version (shared server state) is a Muse artifact (`roomieradar-pg-roommate-rent-split`); its server code is not exportable.
- Public version data lives **only in each visitor's browser (localStorage)** — there is no shared database, and favourites/splits/listings are not visible to anyone else.
- Seeded listings are **clearly labelled sample/demo listings** to explore the app — they are NOT real available rooms. No fake phone numbers; contact is masked / via app.
- No Aadhaar, bank details or full addresses are collected.

## Security
- Input validation/sanitisation and escaped rendering (script/HTML payloads show as harmless plain text — tested)
- Rate-limited submissions; owner/admin actions protected by a demo PIN (1234) stored hashed, wrong PIN rejected, lockout after repeated wrong attempts
- No plain-text passwords, no secrets/IPs in code, minimal personal data, phones masked
- These are application-level protections — no site is "100% hacker-proof", and this app does not claim that.

Built by Daksh Manish Bisht (Day 4 daily project, 19 Dec 2026) with the Daksh Design System (Doodle Notebook identity).
