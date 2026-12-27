# Daksh Project Standards — Every Project, Every Time

Set by Daksh on 27 Dec 2026, confirmed same day: retrofit ALL existing
projects with this, and apply it to every upcoming/new project. Remembered
permanently in MEMORY.md and the daily-projects goal.

## How to apply it honestly (no fake ticks)

Projects come in three shapes. Apply every item that the shape can really
support, and say plainly in the delivery report which items are **done**,
which are **not applicable yet** (and why), and which need a **paid/hosted
backend or Daksh's approval** before they can exist. Never fake a backend
feature in a static/localStorage build, and never claim 100% hacker-proof.

- **Tier A — Static / PWA / localStorage (most current Vercel builds):**
  everything in the UI list, plus security headers/CSP, input validation,
  XSS-safe rendering, generic login errors, signed/expiring links where the
  app itself mints links, local audit trail (labelled device-only), rate
  limiting only where a real endpoint exists. WAF/DDoS/mTLS/multi-region/
  service discovery/materialized views do **not** exist at this tier — the
  host's edge (e.g. Vercel) is the only layer; report it as such.
- **Tier B — Real backend + login/admin:** add WAF + DDoS protection at the
  host/Cloudflare layer, SSRF blocking on any server-side URL fetch,
  field-level encryption for sensitive data, expiring signed URLs, one
  generic login error, logged-in devices list with revoke, admin access
  gateway (auth + role + IP/2FA where supported), restricted egress,
  tamper-evident audit log (append-only + hash chain), per-customer limits,
  job priorities + separate pools, cache stampede protection
  (request coalescing / stale-while-revalidate / locks).
- **Tier C — Real users/customers at scale:** multi-region deployment,
  event streaming, automatic archiving of old data, service discovery,
  mTLS between services, materialized views for heavy read paths. Only when
  there is a real multi-service backend and Daksh approves the hosting cost.

## 1) Security checklist (Daksh's list, 27 Dec 2026)

1. Firewall (WAF) in front of the app/API.
2. DDoS protection (host/edge layer; rate limits in app).
3. Block SSRF in link/URL requests (allowlist, no private/metadata IPs,
   re-check after redirects/DNS).
4. Encrypt sensitive data fields (at rest; keys outside the repo).
5. mTLS between services (Tier C multi-service only).
6. Signed URLs that expire (files/downloads/private links).
7. Every login error shows one generic text (no user-enumeration hints).
8. Show all logged-in devices, with revoke/logout-others.
9. Access gateway on admin (separate auth, roles, least privilege).
10. Restrict outgoing traffic (egress allowlist from the server).
11. Tamper-proof audit log (append-only, hash-chained, admin actions logged).

Plus the standing 10 Dec 2026 rules: input validation/sanitisation, XSS +
SQL-injection protection, no plain-text passwords, no secrets in code,
HTTPS + secure headers, minimal personal data, security test before delivery.

## 2) Scale / backend checklist

- Run the app/web in many regions (Tier C; static builds already serve from
  the host's global edge — say so, don't claim multi-region compute).
- Set a limit for each customer (rate/quota per account or tenant).
- Prevent cache stampedes (coalescing, SWR, jittered TTLs, locks).
- Give background jobs a priority (queues with priority lanes).
- Add event streaming (Tier C; Tier B may use a simple event/outbox table).
- Archive old data automatically (retention policy + scheduled archive).
- Add service discovery (Tier C multi-service only).
- Give each job type its own pool (separate workers/queues per job class).
- Use materialized views for heavy dashboards/reports (Tier B/C with SQL).

## 3) Premium UI checklist

Premium UI is the default look (with Daksh's design system: preview first,
attractive well-defined doodle, not loud/"too much").

- Ctrl+K command palette (search + jump to any screen/action).
- Onboarding tour for first-time users (skippable, never blocking).
- Hide advanced options behind an "Advanced" toggle/section.
- Autosave and restore drafts (forms survive reload/close).
- Break long forms into steps (progress shown, back/next, validation per step).
- Filters on search (and sort where it helps).
- Deep links to every screen (shareable URL per view/state).
- Tooltips on buttons/icons (especially icon-only controls).
- Bulk actions on lists (select many → one action, with confirm).
- Dates and money shown by country/locale (Intl formatting; India default:
  ₹, en-IN dates; language switcher Hindi/English/Hinglish/Marathi with
  saved choice, per the standing rule).

## Delivery report format for every project

For each of the three lists, report: ✅ done (how verified) · ➖ not
applicable at this tier (why) · ⏳ needs backend/cost/approval (what exactly).
No item silently dropped, no item claimed without a test or live check.
