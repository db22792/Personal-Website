# Project Standards Retrofit Report — 27 Dec 2026

Daksh's instruction (27 Dec 2026, confirmed same day): retrofit ALL existing
projects with `DAKSH-PROJECT-STANDARDS.md`, and every upcoming project
inherits them. Tier honesty rules apply: never fake backend features in
static builds; delivery matrix per project = done-verified / N-A-why /
needs-backend-or-approval.

## Method (verified end-to-end on LibraryLoop first)

- One reusable dependency-free kit: `standards-kit.js` (Ctrl+K palette,
  skippable first-visit tour, hidden Advanced options, draft autosave/restore
  — never password/PIN/OTP fields, deep links, tooltips, bulk select bar
  where real checkboxes exist, locale date/money via Intl en-IN/₹ default,
  expiring signed screen link, device-only hash-chained audit trail).
  Inlined into single-file apps (their CSP meta allows inline, blocks
  external); external file where header CSP is `script-src 'self'` (BrewOS).
- Security headers via `vercel.json` in each deploy (CSP, nosniff,
  Referrer-Policy, X-Frame-Options, Permissions-Policy, HSTS).
- Source backed up to `backups/<app>/` before editing (`tools/inject.py`),
  deployed to the EXISTING Vercel project (`tools/deploy.py`), live-verified
  HTTP 200 + kit marker + headers + title unchanged.
- Upcoming projects: standards referenced in
  `~/workspace/goals/daily-full-stack-projects/GOAL.md`; new builds include
  the kit + this delivery matrix from day one.

## Inventory (27 portfolio projects / 23 live + 3 extra live)

Live in portfolio (22 links + portfolio itself): YuvaVoice, Coastal Drive,
PadhaiPaisa, GigKamai, RoomieRadar, SkillSarkar, DocumentDost, CyberSuraksha,
VahanMitra, KhelKud, HackSprint India, ReelRights, StartupSathi, GreenYuva,
LibraryLoop, Raktdaan Yuva, CodeValley, Daksh Web Studio, SevaSetu, Sarkari
Yojana Finder, Sarkari Exam Sathi, BrewOS, Portfolio.
Non-live portfolio cards: ROBOBEAST (hardware), Pocket Rave, Keyframe
Animation, Next Experiment.
Extra live (retired/not in portfolio): Arogya OPD, BusSathi, Midnight Chai Adda.
Excepted (personal, untouched): Tanu's sorry site.

## Progress

- ✅ LibraryLoop — https://libraryloop-public.vercel.app/ — kit inlined,
  headers live (CSP/nosniff/Referrer/X-Frame/Permissions/HSTS verified by
  curl), HTTP 200, title unchanged, backup in `backups/libraryloop/`.
  Bulk bar applies (7 checkboxes), search exists, PIN error generic
  (wrongPin, no enumerating text found).
- ⏳ Batches A–E running: A flagship (YuvaVoice/Portfolio/Web Studio/BrewOS),
  B SevaSetu→RoomieRadar, C SkillSarkar→HackSprint, D ReelRights→Midnight
  Chai, E Coastal/CodeValley/non-live cards.

## Needs-backend / approval (applies to all Tier A static builds)

WAF, DDoS beyond host edge, mTLS, field-level encryption at rest,
logged-in-devices with revoke, admin access gateway, restricted egress,
multi-region compute, per-customer limits, cache-stampede protection,
job priorities/pools, event streaming, auto-archive, service discovery,
materialized views — none of these exist in a static/localStorage build.
Each needs a real hosted backend (and Daksh's approval for any cost/account).
Vercel's global edge + the headers above are the current layer; that is
reported as-is, never dressed up as WAF/multi-region.

## Completion — 27 Dec 2026 (all batches done, coordinator-verified)

Coordinator re-checked every live URL by curl after all batches:
**26/26 live sites HTTP 200, 6/6 security headers on all 26, standards kit
present on 24** (Coastal Drive + CodeValley = headers only, kit N-A for
zero-lag/fullscreen reasons). Batch detail: `batches/batch-a.md` … `batch-e.md`.

| Project | Live | Result |
|---|---|---|
| YuvaVoice | yuvavoice-civic-hub-public…vercel.app | ✅ kit+headers; **login errors were enumerating accounts — fixed to one generic text ×4 languages**; one Google button + GIS verified |
| Portfolio | daksh-bisht-portfolio.vercel.app | ✅ kit+headers; 27/23 counts, data.js byte-identical |
| Daksh Web Studio | daksh-web-studio-public…vercel.app | ✅ kit+headers; ₹4,999/₹9,999/₹19,999 + order form intact, draft autosave |
| BrewOS | cafe-finder-public.vercel.app | ✅ external kit (Spotlight keeps Ctrl+K), strict CSP unchanged; **SSRF audit: no hole** (hardcoded allowlist, validated coords, radius whitelist); API 22 cafes live |
| SevaSetu, Yojana Finder, Exam Sathi, PadhaiPaisa, GigKamai, RoomieRadar | (batch B URLs) | ✅ kit+headers, PIN errors already generic |
| SkillSarkar, DocumentDost, CyberSuraksha, VahanMitra, KhelKud, HackSprint | (batch C) | ✅ kit+headers (4 staged split for upload size, verbatim) |
| ReelRights, StartupSathi, GreenYuva, Raktdaan, Arogya, BusSathi, Midnight Chai | (batch D) | ✅ kit+headers; Midnight form/bulk items N-A (atmospheric, 0 fields) |
| LibraryLoop | libraryloop-public.vercel.app | ✅ kit+headers (coordinator pilot) |
| Coastal Drive | coastal-drive-public.vercel.app | ✅ headers added, identical file set, headless 14/14 PASS 0 console errors, PLAY-only/11 upgrades unchanged; kit N-A (lag) |
| CodeValley | valley-code-only-public.vercel.app | ✅ already stricter headers than template — not redeployed (would weaken); kit N-A |
| ROBOBEAST | hardware | ➖ N-A — confirmed code locked, untouched |
| Pocket Rave / Keyframe / Next Experiment | portfolio cards only | ➖ N-A — no deployable source/live site |

### Matrix summary (Tier A, per typical app)
- ✅ Done-verified: Ctrl+K palette, onboarding tour, hidden Advanced options,
  draft autosave/restore, deep links, tooltips, locale date/money, expiring
  signed screen link, device-only hash-chained audit, security headers/CSP,
  one generic login/PIN error, XSS-safe spot-checks, search filters
  (existing where present + palette), bulk bar where real checkboxes exist.
- ➖ N-A with reason: multi-step forms (no genuinely long single form found;
  longest 9 fields), bulk where 0 checkboxes, kit inside games, form items
  on Midnight Chai.
- ⏳ Needs real backend + Daksh approval (none faked): WAF, DDoS beyond
  Vercel edge, mTLS, field encryption at rest, logged-in devices/revoke,
  admin gateway, restricted egress, multi-region compute, per-customer
  limits, cache-stampede protection, job priorities/pools, event streaming,
  auto-archive, service discovery, materialized views.

### Open items for Daksh
1. Phone check: Quick-jump pill + tour on his Oppo (esp. Midnight Chai mood,
   YuvaVoice login screen) — one-line revert from `backups/<app>/` if disliked.
2. Backend tier decision: WAF/multi-region/devices etc. need a hosted backend
   + possible cost — approve a project (YuvaVoice first?) to pilot Tier B.
3. Coastal Drive language switcher: product call, not done.
4. Own-repo GitHub creation still blocked (403 known) — kit+report pushed to
   db22792/Personal-Website `project-standards/` instead.
