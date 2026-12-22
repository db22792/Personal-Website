# SkillSarkar — Free Govt Courses & Internship Sprint

Gen Z career-sprint app by **Daksh Manish Bisht**: free government skill courses + internship tracking in one place.

**Live public version:** https://skillsarkar-public-dakshbisht22792-8018s-projects.vercel.app/

## What it does
- Catalogue of 12 free/cheap govt-backed learning entries linking only to official portal homepages: Skill India Digital / PMKVY, SWAYAM, NPTEL, DIKSHA, AICTE Internship Portal, National Career Service, PM Internship Scheme. No invented deadlines/fees — always check the official portal.
- Search + filter by goal (coding / design / data / govt job / business), level, certificate.
- My Sprint tracker: Interested → Enrolled → In Progress → Completed → Certificate, progress %, notes.
- Weekly study streak/goals with daily check-in.
- Internship application tracker: Applied → Shortlisted → Interview → Selected/Rejected, deadline, notes.
- Resume-ready skills checklist; custom course/opportunity add/delete.
- 4 languages: Hindi, English, Hinglish, Marathi (choice saved). PWA Add-to-Home-Screen hint.

## Honest limits
- This repo contains the **public static version** (`index.html`). Data is stored only in each visitor's browser (localStorage) — no shared database, no shared accounts.
- Admin delete/reset uses a demo PIN (1234, stored hashed) — per-device demo protection only.
- Security is best-practice app-level protection (input validation/sanitisation, XSS escaping, rate limiting, hashed PIN with lockout). It is **not** "100% hacker-proof".
- No real APK is packaged; install via Add to Home Screen (PWA).
- Course dates, fees, eligibility and deadlines change — verify on the official portal before applying.

Built as part of Daksh's daily full-stack projects (Day 4, 19 Dec 2026). Design: Acid Civic (black / lime #C8F542 / orange #FF7A1A, sticker borders).
