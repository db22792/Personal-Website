# Raktdaan Yuva — Blood Donor Pledge & Camp Tracker

Day 9 daily project by Daksh Manish Bisht (27 Dec 2026). A Gen Z blood donor pledge and donation camp tracker for young India.

**Live public version:** https://raktdaan-yuva-public.vercel.app/
**Portfolio:** https://daksh-bisht-portfolio.vercel.app/

## What it does
- Dashboard: pledges, donations done, next-eligible estimate (last donation + 90 days), camps saved
- General eligibility self-check with a clear disclaimer: general information only, not medical advice; final decision is by the blood bank doctor
- Pledge tracker CRUD (nickname, blood group, city, status, last donation date) with search + filters — no phone numbers collected or displayed
- Camp tracker CRUD (Interested/Registered/Attended) with search/filter
- Official links only: e-RaktKosh (eraktkosh.mohfw.gov.in) and NACO (naco.gov.in); no fake donor lists or invented camp dates
- Hindi, English, Hinglish and Marathi switcher, choice saved

## Honest limits
This repo contains the public static version (`index.html`). Data saves only in the visitor's own browser (localStorage) — there is no shared database, and the demo PIN is per-device only. The full-stack original (shared server DB) is a Muse artifact and its server code is not exportable. No APK — use the Add to Home Screen hint. In an emergency, contact the nearest hospital/blood bank directly. Security is application-level protection (input validation, XSS-safe rendering, rate limiting, hashed demo PIN with lockout, long digit sequences blocked), not a "100% hacker-proof" claim.
