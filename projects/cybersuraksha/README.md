# CyberSuraksha — Scam Shield for Gen Z

Cyber-safety app for Indian youth by **Daksh Manish Bisht** (Day 5 daily project, 20 Dec 2026).

Spot UPI collect-request scams, OTP fraud, fake KYC/job/delivery-refund and gaming top-up scams before money is lost: on-device Scam Spotter with risk reasons, 6 learn cards, scored quiz with streak, incident tracker, safety checklist, and emergency steps with only official routes (helpline 1930, cybercrime.gov.in, RBI, CERT-In).

- Live public version: https://cybersuraksha-public.vercel.app/
- 4 languages: Hindi, English, Hinglish, Marathi (choice saved)
- Security: input validation, XSS-safe rendering, rate limiting, hashed demo officer PIN with lockout, CSP header, no bank/card/OTP/Aadhaar collection, pasted scam text checked only on-device. App-level protection only — not a "100% hacker-proof" claim, and the Scam Spotter is a helper, not a guarantee.
- Honest limit: this repo contains the public static version code (`index.html`); data lives only in each visitor's browser (localStorage), no shared database. The full-stack original (shared server DB) is a Muse artifact and its server code is not exportable here.
