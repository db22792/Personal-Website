# VahanMitra — Driving Licence & RTO Sprint

Gen Z first-licence prep app for young India by **Daksh Manish Bisht** (Day 6 daily project, 21 Dec 2026).

First licence ka process confusing hota hai — VahanMitra makes it a sprint: 15-question learner licence mock test with streak/best score/attempts, 7-step LL → permanent licence journey tracker with status, document checklist, 8 traffic-sign flip cards, RTO services guide, challan & safety awareness, and custom reminders (add/edit/delete/search/filter/status).

**Official links only:** https://parivahan.gov.in · https://sarathi.parivahan.gov.in · https://morth.nic.in — no invented fees or dates; always check the official portal for current fees, slots and rules. This is not a government service.

**Privacy first:** licence number / Aadhaar / full address are never collected — 12+ digit sequences are blocked in inputs.

- Live public version: https://vahanmitra-public.vercel.app/
- 4 languages: Hindi, English, Hinglish, Marathi (switcher in app, choice saved, persists on reload)
- Security: input validation/sanitisation, XSS-safe rendering (script payloads show as plain text), rate limiting, hashed demo admin PIN (demo PIN 1234, never stored plain) with lockout after repeated wrong attempts, CSP meta header, minimal personal data. App-level protection only — not a "100% hacker-proof" claim.
- Installable via browser "Add to Home Screen" (PWA hint in app). No real APK exists — do not claim one.
- Honest limit: this repo contains the public static version code only (`index.html`, single file); data lives only in each visitor's browser (localStorage), no shared database, nothing sent to a server. The full-stack original (saved server state) is a Muse artifact and its server code is not exportable here.
