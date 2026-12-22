# PadhaiPaisa — Scholarship Sprint

Gen Z scholarship finder + application tracker for Indian students (Class 9–12 and college), built by **Daksh Bisht** (Kharghar, Navi Mumbai) as a Day-3 daily project on 18 Dec 2026.

**Live public version:** https://padhaipaisa-scholarship-sprint-p-dakshbisht22792-8018s-projects.vercel.app/
**Portfolio:** https://daksh-bisht-portfolio.vercel.app/

## What it does
- Browse/search/filter 15 real Indian/Maharashtra scholarships (National Scholarship Portal, MahaDBT, PM YASASVI, Central Sector Scheme, INSPIRE, AICTE Pragati/Saksham, EBC freeship, minority scholarships, NMMS) with official portal links only. Amounts are labelled approximate; no invented deadlines — always check the official portal for current dates.
- Eligibility checker quiz (level, state, category, family income, gender, course) with ranked matches and reasons.
- Save/bookmark scholarships; My Applications tracker (Interested → Documents Ready → Applied → Verified → Approved/Rejected) with application ID, notes and an 8-document checklist (checklist only — document numbers are never collected).
- Dashboard with counts, potential value and next actions; add/delete your own custom opportunity.
- Demo PIN `1234` admin mode for catalogue edits, with lockout after wrong PINs.

## Languages
Hindi, English, Hinglish and Marathi — full UI translation, choice saved on reload.

## Security
Input validation/sanitisation, XSS-safe plain-text display, rate-limited submissions and admin PIN, minimal personal data (never Aadhaar/bank details). Application-level protection only — no site is "100% hacker-proof".

## Honest note about this repo
`index.html` here is the **public static version**: data saves only in each visitor's own browser (localStorage), with no shared database or account. The full-stack original (shared server database) is a Muse artifact and its server code is not exportable. Clearing browser data erases saved applications in the public version.

## Run locally
Open `index.html` in any browser. No build step.
