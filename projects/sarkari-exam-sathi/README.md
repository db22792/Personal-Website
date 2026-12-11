# Sarkari Exam Sathi

A dark + neon Gen Z exam hub for Indian government exams — built 11 Dec 2026 as part of Daksh Bisht's daily full-stack projects (Day 2 replacement: it replaced the retired Arogya OPD project).

## Live site

- **Public site (Vercel):** https://sarkari-exam-sathi-public-dakshbisht22792-8018s-projects.vercel.app/
- **Portfolio:** https://daksh-bisht-portfolio.vercel.app/

## What it does

- **16 real exams** — UPSC CSE, NDA, CDS, SSC CGL, CHSL, MTS, GD, RRB NTPC, Group D, ALP, IBPS PO, IBPS Clerk, SBI PO, MPSC, UPPSC, CTET — with search and filters
- **Follow / save exams**, countdown timers and a personal deadlines dashboard
- **Study streak** tracker
- **Mock quizzes** (GK, Maths, Reasoning, English) scored in the browser
- **Reels-style 60-second tips feed**
- **4 languages** — Hindi, English, Hinglish and Marathi — with a language switcher; your choice is saved
- Links only to **verified official exam portals** — no fake exam dates or fake links; unverified dates are shown as unverified, never invented

## Security

- All user-entered text is sanitised and escaped on display (XSS-safe)
- No Aadhaar, PAN or bank details are collected anywhere
- No secrets, API keys or personal IP addresses in the code
- HTTPS only

## Honest note about this repo

This repo holds the **public-version code** — a single self-contained `index.html` that runs fully in the browser. Your saved exams, streak, quiz scores and deadlines are stored only in **your own browser (localStorage)**; nothing is shared with other visitors.

The original full-stack version (shared server database) lives in the Muse artifact runtime and its server code is **not exportable** as files, so it is not in this repo. The public version here is the complete, working code that powers the live Vercel site above.

## Tech

Single-file HTML/CSS/JavaScript static app, localStorage persistence, PWA-style installable (Add to Home Screen).
