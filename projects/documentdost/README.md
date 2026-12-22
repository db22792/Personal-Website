# DocumentDost — Document Readiness Vault

Gen Z document-readiness tracker for Indian youth by **Daksh Manish Bisht** (Day 5 daily project, 20 Dec 2026).

Students miss college, job, passport and scholarship deadlines because documents are scattered. DocumentDost shows a readiness score, goal checklists (College Admission, First Job, Passport, Scholarship, Bank Account), a document vault with status/expiry tracking, renewal reminders, and official guide cards (UIDAI, Income Tax, ECI, DigiLocker, Passport Seva, Aaple Sarkar).

**Privacy first:** document numbers are never collected — 12+ digit sequences are blocked. This is not a government service.

- Live public version: https://documentdost-public.vercel.app/ (verify alias if clean URL differs)
- 4 languages: Hindi, English, Hinglish, Marathi (choice saved)
- Security: input validation, XSS-safe rendering, rate limiting, hashed demo admin PIN with lockout, CSP header, minimal personal data. App-level protection only — not a "100% hacker-proof" claim.
- Honest limit: this repo contains the public static version code (`index.html`); data lives only in each visitor's browser (localStorage), no shared database. The full-stack original (shared server DB) is a Muse artifact and its server code is not exportable here.
