# BusSathi — Local Bus Timing & Fare Finder

**Day 2 of Daksh's daily full-stack projects — 11 Dec 2026**
**Live public site:** https://bussathi-public-dakshbisht22792-8018s-projects.vercel.app/
**Portfolio:** https://daksh-bisht-portfolio.vercel.app/

## What it does

Find local buses without guessing:

- **Route search** — e.g. Kharghar → Vashi — with timetable and **next-bus**
  times
- **Fare calculator** and monthly pass price (e.g. ₹40 per trip, ₹1,600 pass)
- **Favourite routes** saved on the device
- **Admin alerts + route status** behind a demo PIN (`1234`): post service
  alerts and update route status
- PWA — installable on a phone via Add to Home Screen

## Languages

Hindi, English, Hinglish and Marathi — with a language switcher and a saved
language preference, so the app opens in the language the visitor chose last.

## Security

- Input validation and sanitisation on every form and search
- User-entered text is rendered as plain text (XSS protection — verified:
  script/HTML entered in a form shows as harmless text)
- Rate limiting on searches
- No Aadhaar, bank or full-address data is collected
- No secrets, API keys or personal IP addresses in the code

## Honest note about this repo

This repo holds the **public-version code** (`index.html`) — a single-file,
fully working static version of the app. Data in the public version is saved
only in the visitor's own browser (localStorage): there is **no shared
database**, and the admin PIN is a **per-device demo PIN**, not a shared
login. A favourite saved on one phone is not visible on another device.

The running **full-stack version** (with a shared server database and shared
admin alerts) lives in the Muse artifact runtime and its server code is
**not exportable** from Muse, so it is not in this repo. The public version
on Vercel is the same experience, with data kept local to each visitor's
device.

## Run it

Open `index.html` in any modern browser, or visit the live Vercel link above.
No build step, no server needed.

## Built by

Daksh Bisht — Class XI, CBSE. GitHub: https://github.com/db22792 |
Instagram: [@bishtis.here](https://www.instagram.com/bishtis.here)
