# Speakolanguages.com Deployment & Release Notes

- **Target Site**: `speakolanguages.com` (`/Users/kendrick/Desktop/Speakolanguages` — isolated from other local projects)
- **GitHub Repository**: `https://github.com/Edward-05/Speakolanguages.git` (`main`)
- **Cloudflare Worker**: `speako` (Worker ID `49d90176ce5b4a95940482813b3f7b0c`, Account ID `52ad2a4da0535b330aec44d258d3cd11`)
- **Live Deployed Version**: **Version 28** (`0e779cdc-22d5-4cb1-8d9c-8d5883d4830a`, 100% traffic deployment `2deafaa4-d019-4b87-9d72-e6b33716db4b`)
- **D1 Database**: `382bd686-7ed2-43e4-909c-9f335458577f` (migration `migrations/0002_calendar_and_audit.sql` applied)
- **Git Commits**:
  - `94c67ce` (`94c67cef68f0e02240f9c3bff159e0d326dcef04`) — Pre-redesign baseline
  - `2c27cbe` — Landing page redesign, design tokens, unified USD pricing, Google Calendar/Meet Worker integration, Portal updates, D1 migration, Admin role CLI script, image licenses, and verification suite
  - `7331b20` (`7331b209d4fc291ad6f5035b20d822128bce86a2`) — Fixed `30-Min Packages` & `Per lesson` toggle attribute lookup (`getAttribute`) in `js/main.js` and bumped `?v=20261123c`

---

## 1. Summary of Changes

### A. Landing Page Redesign & Unified USD Pricing
- **Design Tokens & Visual System (`css/style.css`, `index.html`, `courses.html`, `thai.html`, `english.html`, `js/main.js`)**:
  - Updated typography, spacing, WCAG AA contrast, responsive mobile-first layouts, `.skip-link` + `#main-content` accessibility landmarks across all 4 public HTML pages, subtle `prefers-reduced-motion` scroll reveals/transitions, and real-only `.proof-grid` social proof (removed fabricated student counts/ratings/reviews).
  - Updated hero with primary CTA `"Book your first class"` and secondary CTA `"Explore pricing & packages"`.
  - Standardized all pricing to the official USD model across public pages and portal:
    - Speako AI Free Trial: `$0`
    - First 1-on-1 Trial (30 min): `$7` (`$10` standard, `$5` festival, 100% credited back)
    - Pay-As-You-Go Singles: 30-min `$12` (`$14` std), 60-min `$20` (`$24` std)
    - 30-Min Packages: Starter 8 `$84` (`$99` std, 60d), Standard 16 `$155` (`$185` std, 90d), Pro 24 `$219` (`$259` std, 120d)
    - 60-Min Packages: Starter 8 `$149` (`$179` std, 60d), Standard 16 `$279` (`$329` std, 90d), Pro 24 `$389` (`$459` std, 120d)
    - Speako AI Standalone (`.ai-standalone-banner` on `index.html` and Student Portal Credits): `$7.99 / mo` (`$9.99` std, `$5.99` festival) and `$55 / yr` (`$69` std, `$39` festival); included free with 1-on-1 packages.
  - Added licensed imagery (`assets/images/thai-night-market.jpg`, `assets/images/thai-floating-market.jpg`, `assets/images/english-lesson-online.jpg`) with full attribution/license documentation in [`IMAGE_LICENSES.md`](IMAGE_LICENSES.md).

### B. Student Portal: Google Meet, Google Calendar & USD Flow
- **Backend Worker (`src/worker.js`, `migrations/0002_calendar_and_audit.sql`)**:
  - Added OAuth 2.0 flow with minimum required scope `https://www.googleapis.com/auth/calendar.events` (`GET/POST /api/admin/google-calendar/connect`, `/api/admin/google-calendar/callback`, `/api/admin/google-calendar/status`), HMAC-SHA256 state verification, and server-side token persistence in D1 `oauth_tokens`.
  - Auto-creates Google Calendar events on `lastpiyah@gmail.com`'s primary calendar with Google Meet (`hangoutsMeet`, `conferenceDataVersion=1`) and student attendee on booking; includes Meet link in booking responses and confirmation emails; handles IANA timezone conversion accurately (`normalizeIanaTimezone`, `buildCalendarSlotTimes`).
  - Retries transient 429/5xx Google API failures (`fetchWithRetry`, up to 3 attempts), logs failures in `audit_logs`, creates `calendar_error` admin alerts/notifications, and falls back gracefully to `calendar_status = 'pending_oauth'` or `'failed'` when Calendar API/OAuth is unavailable.
  - Handles rescheduling (`PATCH` calendar event + confirmation email) and cancellation (`DELETE` calendar event + confirmation email + `credit_used`-accurate credit restoration) via `/api/booking/update`.
- **Portal Frontend (`schedule/data.js`, `schedule/app.js`, `schedule/*.html`)**:
  - Unified USD pricing packages, 60m/30m duration filters, Meet link badge (`renderMeetBadge`), Student Reschedule modal, Admin Google Calendar OAuth connection card, Admin Security & Calendar Audit Trail viewer, and Owner Role Control panel.

### C. Owner Admin Role Toggle & Safety Script (NOT Applied to Production)
- Added `scripts/toggle_admin_role.py` (dry-run by default; appends local JSONL audit records and refuses production changes unless both `--apply` and `--confirm-production` are passed alongside `CLOUDFLARE_API_TOKEN`) plus audited `/api/admin/user/update` role toggling (`user_role_changed` in `audit_logs`).
- **Confirmed in live D1**: `lastpiyah@gmail.com` (`student-dcdc10fb`) remains `role = 'student'`. No role change was applied to production.

---

## 2. Verification & Test Results

1. **Automated Local Suite (`python3 scripts/test_booking_calendar.py`) — PASSED**:
   - Public HTML check (`index.html`, `courses.html`, `thai.html`, `english.html`): zero THB/THB legacy references, all unified USD figures present, `.skip-link` and `"Book your first class"` CTAs present, zero fabricated stats/ratings/quotes, all `<img src>` paths valid and documented in `IMAGE_LICENSES.md`.
   - JavaScript syntax validation (`jsc`): `js/main.js`, `schedule/data.js`, `schedule/app.js`, and `src/worker.js` valid.
   - Worker Google Calendar/Meet unit tests (`jsc` harness with mocked D1 & Google API `fetch`): verified timezone & duration slot math (`60m` & `30m` overnight rollover), `fetchWithRetry` recovery after 503s, `pending_oauth` fallback with `calendar_error` notification + `calendar_event_failed` audit entry, Calendar `POST` with `hangoutsMeet` + `conferenceDataVersion=1`, reschedule `PATCH`, cancel `DELETE`, and repeated 503 failure alert handling.
   - Admin role CLI safety check: dry-run exits `0` cleanly and logs JSONL; `--apply` without `--confirm-production` exits `2`.

2. **Live Browser QA (`https://speakolanguages.com/?v=20261123c` & subpages via Chromium browser subagent) — PASSED**:
   - Verified desktop (`1440x900`) & mobile (`390x844`) on `https://speakolanguages.com/?v=20261123c`:
     - Default 60-Min Packages: `$149` (`$179`), `$279` (`$329`), `$389` (`$459`).
     - `30-Min Packages`: `$84` (`$99`), `$155` (`$185`), `$219` (`$259`).
     - `Per lesson`: `$10.50` / `$9.69` / `$9.13` (30m) and `$18.63` / `$17.44` / `$16.21` (60m).
     - `.ai-standalone-banner`: `$7.99 / mo` and `$55 / yr`.
     - Hero H1, `"Book your first class"` CTA, `"Explore pricing & packages"` CTA visible; `0` console errors; `0` HTTP `>= 400` errors; `12/12` visible images loaded; zero horizontal overflow (`scrollWidth` fits `1440` desktop and `390` mobile).
   - Verified `https://speakolanguages.com/english.html?v=20261123c`, `thai.html?v=20261123c`, and `courses.html?v=20261123c`: `0` console errors, `0` broken images (`7/7`, `7/7`, `8/8`), 30m/60m & per-lesson toggles verified on `english.html`. (Note: `.ai-standalone-banner` appears on `index.html` `/` and in the portal Credits view, not on `/english.html`.)
   - **Scope limitation note**: Standalone Lighthouse audit score run and manual Safari/Firefox cross-engine browser sessions were not executed in this environment.

3. **Live Worker API End-to-End Test (`https://speako.speakolanguages.workers.dev`, Version 28 + Live D1) — PASSED**:
   - `POST /api/signup` (`200`), `GET /api/state` (`200`), `POST /api/book` (`200`, `bk-7466d431`, 30 min, `America/New_York`), `POST /api/booking/update` (`200`, reschedule `2026-11-28 14:00` BKK -> `02:00 America/New_York`), `POST /api/booking/update` (`200`, cancel `status: "cancelled"`).
   - Confirmed expected unconfigured-OAuth handling in live D1 (`calendar_status: "pending_oauth"`, `calendar_event_failed` in `audit_logs`, `calendar_error` notification in `notifications`, and booking/reschedule/cancel email notifications sent).
   - All disposable E2E D1 test rows (`student-c0d6aac4`, `bk-7466d431`, `tx-563eb687`, notifications, audit logs, session) were deleted afterward.
   - **Live Google Meet note**: Real Google Calendar event & Meet link creation against live Google API awaits configuring `GOOGLE_CLIENT_SECRET` + completing OAuth consent in `/schedule/admin.html`.

---

## 3. Manual Actions Needed by Owner

1. **Configure Google OAuth Client Secret on Worker `speako`**:
   - Worker secret `GOOGLE_CLIENT_SECRET` is not yet set in Cloudflare Worker bindings (`AI`, `ASSETS`, `DB`, `EMAIL`).
   - Add it via Wrangler or Cloudflare Dashboard:
     ```bash
     wrangler secret put GOOGLE_CLIENT_SECRET
     ```
2. **Connect Google Calendar in `/schedule/admin.html`**:
   - Open `https://speakolanguages.com/schedule/admin.html` as `admin@speakolanguages.com`, scroll to the **Google Calendar & Meet Integration** card, and click **Connect Google Calendar**.
   - Authorize `lastpiyah@gmail.com` for scope `https://www.googleapis.com/auth/calendar.events` (callback URI: `https://speakolanguages.com/api/admin/google-calendar/callback`).
3. **Optional — Purge Cloudflare Edge Cache**:
   - If any browser/edge location still serves cached HTML prior to Version 28, run **Caching -> Purge Everything** (or purge `/`, `/index.html`, `/courses.html`, `/thai.html`, `/english.html`) in the Cloudflare Dashboard for `speakolanguages.com`.
4. **Optional — Apply Owner Admin Role Promotion for `lastpiyah@gmail.com` (Intentionally Left as `student`)**:
   - Dry-run first (writes audit entry without modifying live DB):
     ```bash
     python3 scripts/toggle_admin_role.py --email lastpiyah@gmail.com --role admin
     ```
   - Apply manually when ready:
     ```bash
     CLOUDFLARE_API_TOKEN=<token> python3 scripts/toggle_admin_role.py --email lastpiyah@gmail.com --role admin --apply --confirm-production
     ```
   - Alternatively, sign in as `admin@speakolanguages.com` in `/schedule/admin.html` and use the **Owner Role Control (`lastpiyah@gmail.com`)** card.

---

## 4. Rollback Plan

### Option 1: Instant Worker Rollback via Cloudflare Dashboard / API (Zero Code Build)
1. **Cloudflare Dashboard**: Go to **Workers & Pages -> `speako` -> Deployments / Version History** -> select **Version 26 (`cde50c91-34be-4852-b8e7-74c78d7d096f`)** -> **Deploy to 100%**.
2. **Cloudflare REST API**:
   ```bash
   curl -X POST "https://api.cloudflare.com/client/v4/accounts/52ad2a4da0535b330aec44d258d3cd11/workers/scripts/speako/deployments" \
     -H "Authorization: Bearer <CLOUDFLARE_API_TOKEN>" \
     -H "Content-Type: application/json" \
     -d '{"strategy":"percentage","versions":[{"version_id":"cde50c91-34be-4852-b8e7-74c78d7d096f","percentage":100}],"annotations":{"workers/message":"Rollback to baseline Version 26"}}'
   ```
   *(D1 migration `0002_calendar_and_audit.sql` only adds additive tables/columns, so Version 26 continues working without schema rollback.)*

### Option 2: Git Repository Rollback
```bash
git revert --no-commit 94c67ce..HEAD
git commit -m "Rollback speakolanguages.com redesign and Calendar integration"
git push origin main
```
Or reset/branch from baseline commit `94c67cef68f0e02240f9c3bff159e0d326dcef04` and redeploy from CI/Wrangler.
