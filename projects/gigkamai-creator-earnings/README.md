# GigKamai — Creator Earnings

Earnings, client and invoice tracker for young Indian creators and freelancers (video editors, designers, website makers, tutors, Instagram creators), built by **Daksh Bisht** (Kharghar, Navi Mumbai) as a Day-3 daily project on 18 Dec 2026.

**Live public version:** https://gigkamai-creator-earnings-public.vercel.app/
**Portfolio:** https://daksh-bisht-portfolio.vercel.app/

## What it does
- Dashboard: total earned, pending payments, this-month income, monthly goal progress, last-6-months paid chart from your real entered data (starts empty — no fake demo earnings), copy-ready payment reminders.
- Gigs/clients with status flow Lead → In Progress → Delivered → Paid/Overdue, search/filter, phone numbers masked to last 2 digits and never required.
- Invoice generator: auto invoice number, amount in words, WhatsApp copy-as-text, print/Save-as-PDF, .txt download. Bank details are never collected or stored.
- Rate calculator with editable presets (reel edit, website, logo, tutoring session).
- Sarkari Guide with verified official links only: Udyam/MSME registration (free), GST threshold explainer, PAN for minors/students, current vs savings account, ITR basics for freelancers. Not tax advice — check the official portal or a CA.
- Demo PIN `1234` admin mode for guide edits, with lockout after wrong PINs.

## Languages
Hindi, English, Hinglish and Marathi — full UI translation, choice saved on reload.

## Security
Input validation/sanitisation, XSS-safe plain-text display, rate-limited submissions and admin PIN, minimal personal data (never Aadhaar/bank details/full addresses). Application-level protection only — no site is "100% hacker-proof".

## Honest note about this repo
`index.html` here is the **public static version**: data saves only in each visitor's own browser (localStorage), with no shared database or account. The full-stack original (shared server database) is a Muse artifact and its server code is not exportable. Clearing browser data erases saved gigs/invoices in the public version.

## Run locally
Open `index.html` in any browser. No build step.
