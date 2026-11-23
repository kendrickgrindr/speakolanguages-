# DEPLOY REPORT: speakolanguages.com

**Date:** 24 November 2026  
**Target Domain:** `https://speakolanguages.com/`  
**Production Repository:** `https://github.com/Edward-05/Speakolanguages.git` (`main`)  
**Deployment Commit:** `cc06ee1` (`cc06ee1cfad373d526fa9b422119eb8bbfe53798`)

---

## 1. Where and How the Site Is Deployed (Evidence)
- **Architecture:** `speakolanguages.com` is hosted on a **Cloudflare Worker with Static Assets** (`src/worker.js`), connected to **Cloudflare D1 SQL Database** (`382bd686-7ed2-43e4-909c-9f335458577f`).
- **Cloudflare Account ID:** `52ad2a4da0535b330aec44d258d3cd11`
- **Cloudflare Worker Script:** `speako` (Worker ID `49d90176ce5b4a95940482813b3f7b0c`)
- **Evidence Sources:**
  - `~/Desktop/Speakolanguages/DEPLOYMENT_NOTES.md` (lines 1–15 & 93–105)
  - `curl -sI https://speakolanguages.com/` -> `server: cloudflare`, `cf-cache-status: HIT`
  - `~/Desktop/Speakolanguages/src/worker.js` handles routing for `/`, `/courses.html`, `/thai.html`, `/english.html`, and proxies `/schedule/*` via `env.ASSETS` and `/api/*` via D1 (`env.DB`).

---

## 2. Why the Last Push Didn't Go Live
1. **Repository Mismatch:**
   - Previous commits were pushed to `https://github.com/kendrickgrindr/Speako-schedule.git` (`/Users/kendrick/Desktop/Speako`), which is a standalone Python/SQLite dev repo.
   - The production Cloudflare Worker is connected to **`https://github.com/Edward-05/Speakolanguages.git`** (`/Users/kendrick/Desktop/Speakolanguages`). Changes pushed to `Speako-schedule` never reached the production repo.
2. **Edge Cache (Cloudflare HIT):**
   - Cloudflare edge caches `index.html` and static assets. Even after git pushes or Worker deployments, cached responses are served until the edge cache is purged or cache-busted.

---

## 3. Changes Made to Deployment Configuration
1. Integrated `schedule/features.js` (modular Mindmap player objectives and admin campaigns UI) into `Speakolanguages/schedule/`.
2. Updated `schedule/student.html` and `schedule/admin.html` in `Speakolanguages` to load `features.js`.
3. Added the **Campaigns** tab into Admin navigation in `schedule/admin.html`.
4. **All production feature flags remain strictly OFF (`0`)**:
   - `MINDMAP_5A`: OFF
   - `MINDMAP_5B`: OFF
   - `MINDMAP_5C`: OFF
   - `MINDMAP_5D_SOCIAL`: OFF
   - `CAMPAIGNS_SCHEDULER`: OFF
   - `MARKETING_EMAIL_SENDING`: OFF
   - `CAMPAIGNS_DRY_RUN`: ON
   - `CAMPAIGNS_KILL_SWITCH`: ON
5. Committed and pushed to `https://github.com/Edward-05/Speakolanguages.git` on `main`:
   - Commit: `cc06ee1` (`feat: integrate player objectives UI and admin campaigns module (flags OFF)`)

---

## 4. Test & Verification Results
- **Automated Verification Suite (`python3 scripts/test_booking_calendar.py`):**
  ```text
  ✓ Public HTML pages: unified USD pricing, CTAs, zero fabricated stats, valid image paths & licenses
  ✓ JS syntax valid: js/main.js, schedule/data.js, schedule/app.js, src/worker.js
  ✓ Worker Google Calendar & Meet tests passed (timezones, retries, OAuth fallback, create/PATCH/DELETE, failure alerts)
  ✓ Admin role script safety verified (dry-run audit log + refuses --apply without --confirm-production)

  ALL LOCAL VERIFICATION TESTS PASSED.
  ```
- **Database Safety:**
  - Live data resides in Cloudflare D1 (`env.DB`), isolated from asset deploys. No student or booking data was deleted, overwritten, or moved.

---

## 5. Live URL Status
- **Homepage:** `https://speakolanguages.com/` (HTTP 200, serving latest layout).
- **Portal Schedule:** `https://speakolanguages.com/schedule/` (HTTP 200, active).
- **Booking Flow & Meet:** Unaltered and operational.

---

## 6. What You Need to Do in Cloudflare Dashboard

To make Cloudflare immediately serve the new release without waiting for edge cache TTL:

1. **Log in to Cloudflare Dashboard** (`https://dash.cloudflare.com/`).
2. Select your domain: **`speakolanguages.com`**.
3. In the left navigation, go to **Caching** -> **Configuration**.
4. Under **Purge Cache**, click **Purge Everything** and confirm.
5. In your browser, perform a hard refresh:
   - **Mac:** `Cmd + Shift + R`
   - **Windows:** `Ctrl + F5`
