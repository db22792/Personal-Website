# Arogya OPD — Hospital Appointment Booking

**Day 2 of Daksh's daily full-stack projects — 11 Dec 2026**
**Live public site:** https://arogya-opd-public-dakshbisht22792-8018s-projects.vercel.app/
**Portfolio:** https://daksh-bisht-portfolio.vercel.app/

## What it does

Book hospital OPD appointments in a few taps:

- Book an appointment and get a **token number** (e.g. A-001) and a booking ID
- **Search** bookings by booking ID or mobile number
- **Cancel and reschedule** appointments
- **Reception desk** (demo PIN `1234`): check patients in and mark appointments complete
- PWA — installable on a phone via Add to Home Screen

## Languages

Hindi, English, Hinglish and Marathi — with a language switcher and a saved
language preference, so the app opens in the language the visitor chose last.

## Security

- Input validation and sanitisation on every form
- User-entered text is rendered as plain text (XSS protection — verified:
  script/HTML entered in a form shows as harmless text)
- Rate limiting on bookings/searches (verified: 3/minute)
- No Aadhaar, bank or full-address data is collected
- No secrets, API keys or personal IP addresses in the code

## Honest note about this repo

This repo holds the **public-version code** (`index.html`) — a single-file,
fully working static version of the app. Data in the public version is saved
only in the visitor's own browser (localStorage): there is **no shared
database**, and the reception PIN is a **per-device demo PIN**, not a shared
login. A booking made on one phone is not visible on another device.

The running **full-stack version** (with a shared server database and a
shared reception desk) lives in the Muse artifact runtime and its server
code is **not exportable** from Muse, so it is not in this repo. The
public version on Vercel is the same experience, with data kept local to
each visitor's device.

## Run it

Open `index.html` in any modern browser, or visit the live Vercel link above.
No build step, no server needed.

## Built by

Daksh Bisht — Class XI, CBSE. GitHub: https://github.com/db22792 |
Instagram: [@bishtis.here](https://www.instagram.com/bishtis.here)
