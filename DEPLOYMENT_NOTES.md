# Speakolanguages.com Deployment & Release Notes

- **Target Site**: `speakolanguages.com` (`/Users/kendrick/Desktop/Speakolanguages` — isolated from other local projects)
- **GitHub Repository**: `https://github.com/Edward-05/Speakolanguages.git` (`main`)
- **Cloudflare Worker**: `speako` (Worker ID `49d90176ce5b4a95940482813b3f7b0c`, Account ID `52ad2a4da0535b330aec44d258d3cd11`)
- **Live Deployed Version**: **Version 29** (`0da90ac5-5859-460c-85e4-ebbf877bc7bf`, 100% traffic deployment `2562a47c-8c32-4618-b70d-f1765949ec28`)
- **D1 Database**: `382bd686-7ed2-43e4-909c-9f335458577f` (migration `migrations/0002_calendar_and_audit.sql` applied)
- **Git History**:
  - `94c67ce` (`94c67cef68f0e02240f9c3bff159e0d326dcef04`) — Pre-redesign baseline
  - `2c27cbe` — Landing page redesign, design tokens, unified USD pricing, Google Calendar/Meet Worker integration, Portal updates, D1 migration, Admin role CLI script, image licenses, and verification suite
  - `7331b20` (`7331b209d4fc291ad6f5035b20d822128bce86a2`) — Fixed `30-Min Packages` & `Per lesson` toggle attribute lookup (`getAttribute`) in `js/main.js` and bumped `?v=20261123c`
  - `3909c33` — Pre-polish checkpoint
  - **Version 29 Release (Areas 1–3 fixes)** — Google Meet booking diagnostics/auth recovery/backfill sync, copy consistency polish, and visual/contrast/mobile cleanups

---

## 1. Summary of Changes

### A. Area 1 — Google Meet & Calendar Booking Fixes (`src/worker.js`, `schedule/app.js`)
- **Diagnostics on live Worker**:
  - Confirmed `conferenceData.createRequest` (`hangoutsMeet`), `conferenceDataVersion=1`, and `sendUpdates=all` were already present on Calendar event creation, and live `GOOGLE_CLIENT_ID` was configured.
  - Found the root cause blocking live Calendar invites: Cloudflare Worker `speako` had **`secrets: []`** (`GOOGLE_CLIENT_SECRET`, `GOOGLE_REFRESH_TOKEN`, `GOOGLE_CALENDAR_ACCESS_TOKEN`, and `RESEND_API_KEY` were all unset) and D1 table `oauth_tokens` was empty (`[]`). Student booking `bk-2186570c` (`lastpiyah@gmail.com`) therefore stayed in `calendar_status: "pending_oauth"`.
  - Found secondary reliability issues fixed in Version 29:
    1. External email notification tracking in `sendEmails()` previously skipped partial failures unless all recipients failed (`undelivered` list now returned in `email_undelivered`, matching case-insensitively).
    2. `getGoogleCalendarAccessToken()` previously hid missing `GOOGLE_CLIENT_SECRET` when a refresh token was also absent, kept stale cached access tokens on `400`/`401` refresh failures, and did not always force-refresh when Calendar API returned `401`. Added `callCalendarWithAutoRefresh()` and refreshed `refresh_token` persistence (`COALESCE(NULLIF(excluded.refresh_token, ''), oauth_tokens.refresh_token)`).
    3. Deduplicated attendee emails in `buildCalendarAttendees()` (handles self-booking cleanly when student email matches `lastpiyah@gmail.com`).
    4. Added `pending` `conferenceData` polling in `syncGoogleCalendarBooking` (`GET .../events/${id}?conferenceDataVersion=1`, up to 2 x 700ms retries if Google returns `conferenceData.createRequest.status.statusCode === "pending"`).
    5. Added **`POST /api/admin/google-calendar/sync-pending`** + **Sync Pending Meet Links** button in `/schedule/admin.html` (`renderAdminSchedules`) to backfill future `confirmed` bookings missing Calendar events/Meet links once OAuth is connected, plus an inline setup guide modal in `connectAdminGoogleCalendar()` when `GOOGLE_CLIENT_SECRET` is missing.

### B. Area 2 — Copy Consistency & Clarity (`index.html`, `courses.html`, `thai.html`, `english.html`, `js/main.js`, `schedule/app.js`, `schedule/data.js`, `schedule/lesson1.html`, `schedule/lessons/lesson1.html`, `schedule/lessons/lesson 1.html`)
- Aligned trial messaging cleanly: `$0` = 3 free Speako AI lessons (no card needed) vs `$7` = 30-min 1-on-1 live trial (credited back 100% on any package); removed `"Zero commitment after 1st free class"` and `"Book Free Trial"` where referencing live 1-on-1 classes.
- Clarified post-free Speako AI behavior (`3 free lessons ($0)` -> stay on saved notes free or unlock unlimited for `$7.99 / mo` / `$55 / yr`; `1–3 months` of unlimited AI included with live packages with zero auto-charge).
- Removed `"Festival rate"` references across public pages and portal copy.
- Changed `"neural audio"` / `"neural Thai audio"` -> `"natural-sounding Thai audio"` / `"Natural-sounding Thai pronunciation"`.
- Spelled out `"BKK"` -> `"Bangkok"` in the live clock badge (`#bkkClock`) and `js/main.js`.
- Added cancellation and notice-period FAQ (`"What is the cancellation and notice-period policy?"` -> `12 hours' notice` with automatic credit return and Google Calendar invite cancellation/update).
- Removed the empty `"03 · Structured Methodology & Real Outcomes"` tag, renamed `"Teachers"` nav link -> `"About"` across all 4 public HTML pages, trimmed repeated `"Book your first class"` buttons down to Hero + Final CTA on `index.html`, and removed the duplicate hero `"Already have an account? Sign in"` link.

### C. Area 3 — Design, Contrast, Credits & Mobile Cleanups (`css/style.css`, `schedule/styles.css`, `index.html`, `courses.html`, `thai.html`, `english.html`, `js/main.js`, `IMAGE_LICENSES.md`)
- Replaced mixed emoji & checkmark UI chrome with a consistent 2px-stroke inline SVG icon style (`.sp-ico` / `.cp-ico`) and crisp `TH ·` / `EN ·` labels.
- Consolidated **Speako Community & Unity** inside `#courses` and **Speako AI** details/pricing inside `#pricing` to tighten page length.
- Added `alt="Speako Languages logo"` to header & footer logo `<img>` elements on all 4 public HTML pages.
- Darkened small muted text/badges (`--teal-d` to `#096b68`, portal `--muted` to `#475569`, `.pill-tag.amber` to `#854D0E`, `.pill-tag.red` to `#B91C1C`, `.meta li.free` to `#9a3412`, `.save-pill` to `#065f46`, footer text to `#cbd5e1`) to meet WCAG AA (`>= 4.5:1`).
- Linked all Wikimedia Commons & Unsplash photo credits (`IMAGE_LICENSES.md`, `.immersion-license` chips, `.immersion-credit-note`, and `.footer-credits`) directly to their original source pages and photographer profiles.
- Polished `@media (max-width: 640px)` mobile layout for `.bkk-live`, `#sampler` `.phrase-audio-btns`, `#toneLab` (`.tone-wave-box`), and `#immersion` carousels (with `?v=20261123d` cache-busting on public pages and `?v=20261123b`/`c` on `/schedule/*.html`).

### D. Landing Page Foundation & Unified USD Pricing (Retained from `2c27cbe`)
- Unified USD model: Speako AI Free Trial `$0` (`3` lessons), First 1-on-1 Trial `$7` (`$10` std, credited back), Singles `$12` / `$20`, 30-Min Packages `$84` / `$155` / `$219`, 60-Min Packages `$149` / `$279` / `$389`, Speako AI Standalone `$7.99 / mo` & `$55 / yr`.
- **Owner Role Control**: `scripts/toggle_admin_role.py` & audited `/api/admin/user/update` remain intact; confirmed in live D1 that `lastpiyah@gmail.com` (`student-dcdc10fb`) remains `role = 'student'`.

---

## 2. Verification & Test Results (Worker Version 29)

1. **Automated Local Suite (`python3 scripts/test_booking_calendar.py`) — PASSED**:
   - Verified public HTML copy/CTA/image/license assertions across `index.html`, `courses.html`, `thai.html`, `english.html`, `jsc` JS syntax checks (`js/main.js`, `schedule/data.js`, `schedule/app.js`, `src/worker.js`), Worker Google Calendar unit tests (including `4b` cached-token `401` auto-refresh + async `pending` conferenceData GET polling), and admin role CLI safety guards (`0` failures).
2. **Live Browser QA (`https://speakolanguages.com`, Desktop `1440x900` + Mobile `390x844`) — PASSED**:
   - `https://speakolanguages.com/?v=20261123d` (Desktop & Mobile `390x844`): `0` console errors, `0` HTTP `>= 400` errors, `13/13` visible images valid, `scrollWidth === innerWidth` (`1440` desktop, `390` mobile), `20` `.sp-ico` SVGs, `Bangkok` clock, `About` nav, `alt="Speako Languages logo"`, linked photo credits, FAQ cancellation notice, balanced mobile `Listen`/`0.7x Slow` buttons (`42px`), full-width `#toneLab` waveform (`298px`), and `335px` (`~86vw`) carousel cards.
   - `courses.html?v=20261123d`, `thai.html?v=20261123d`, `english.html?v=20261123d`: `0` console errors, `0` failed requests, `8/8`, `7/7`, `7/7` valid images, `"About"` nav, logo alt text, clickable `.footer-credits`, zero stale phrases.
   - `/schedule/student`: `0` console errors, booking `bk-2186570c` intact showing `"Google Meet link pending Calendar setup"`.
   - **Scope limitation note**: Standalone Lighthouse CLI score run and manual Safari/Firefox cross-engine sessions were not run in this environment.
3. **Live Worker API E2E (`https://speako.speakolanguages.workers.dev`, Version 29 + Live D1) — PASSED**:
   - Executed `POST /api/signup` (`200`, `student-c03dac48`) -> `POST /api/book` (`200`, `bk-39b3c65a`, `thai-trial` 30m) -> `POST /api/booking/update` reschedule (`200`, `2026-12-20 15:00`) -> `POST /api/booking/update` cancel (`200`, `status: "cancelled"`).
   - Verified Version 29 diagnostic message (`"Google Calendar OAuth not connected (Missing GOOGLE_CLIENT_SECRET Worker secret and OAuth refresh token)."`), `calendar_event_failed` in `audit_logs`, `calendar_error` notifications, and cleaned up all disposable test rows (`student-c03dac48`, `bk-39b3c65a`, notifications, audit logs, session) while leaving `bk-2186570c` and `lastpiyah@gmail.com` intact.
   - **Live Google Meet note**: Actual Calendar event & Meet link generation against Google servers remains pending owner configuration of `GOOGLE_CLIENT_SECRET` and OAuth consent in `/schedule/admin.html`.

---

## 3. Manual Actions Needed by Owner (How to Enable & Test Live Google Meet Booking)

1. **Add Google Cloud Authorized Redirect URI**:
   - In Google Cloud Console -> APIs & Services -> Credentials -> OAuth Client `79359271791-9vlm6a8gmtbbv5vpa17frd568le3srfl.apps.googleusercontent.com`, confirm the Authorized redirect URI includes:
     `https://speakolanguages.com/api/admin/google-calendar/callback`
2. **Set `GOOGLE_CLIENT_SECRET` on Worker `speako` (and optionally `RESEND_API_KEY` for student emails)**:
   - In Cloudflare Dashboard (**Workers & Pages -> `speako` -> Settings -> Variables and Secrets**) or Wrangler:
     ```bash
     wrangler secret put GOOGLE_CLIENT_SECRET
     # Optional (so student email addresses receive booking confirmations directly):
     wrangler secret put RESEND_API_KEY
     ```
3. **Connect `lastpiyah@gmail.com` Calendar in Admin Portal & Backfill `bk-2186570c`**:
   - Sign in as `admin@speakolanguages.com` on `https://speakolanguages.com/schedule/admin.html`.
   - In **Google Calendar & Meet Integration**, click **Connect Google Calendar** and approve `lastpiyah@gmail.com` for scope `https://www.googleapis.com/auth/calendar.events`.
   - Click **Sync Pending Meet Links** to create the Calendar event + Google Meet link for existing booking `bk-2186570c`.
4. **Test One Live Booking End-to-End**:
   - Book a future 1-on-1 slot on `/schedule/` as a student, confirm the **Join Google Meet ↗** button activates immediately, check `lastpiyah@gmail.com`'s primary Google Calendar for the event + Meet room + attendee invite, then verify reschedule and cancel update/remove that Calendar event cleanly.
5. **Optional — Purge Cloudflare Edge Cache & Owner Role Promotion**:
   - If any edge location serves older HTML, run **Caching -> Purge Everything** in Cloudflare Dashboard.
   - Role promotion for `lastpiyah@gmail.com` (`role = 'student'`) remains left for owner approval via `python3 scripts/toggle_admin_role.py --email lastpiyah@gmail.com --role admin --apply --confirm-production`.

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
