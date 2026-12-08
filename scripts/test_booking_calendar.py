#!/usr/bin/env python3
"""
Verification suite for Speakolanguages.com landing page, unified USD pricing,
image licenses, Google Calendar/Meet Worker integration, and admin role CLI safety.
"""

import json
import os
import re
import subprocess
import sys
import tempfile
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
JSC = "/System/Library/Frameworks/JavaScriptCore.framework/Versions/Current/Helpers/jsc"


def check_static_pricing_and_assets():
    errors = []

    public_pages = ["index.html", "courses.html", "thai.html", "english.html"]
    for rel in public_pages:
        content = (ROOT / rel).read_text(encoding="utf-8")
        if "฿" in content or "THB" in content:
            errors.append(f"{rel}: contains legacy THB currency symbol/text")
        if ".skip-link" not in content and 'class="skip-link"' not in content:
            errors.append(f"{rel}: missing accessibility .skip-link")
        if "/schedule/?mode=signup" not in content:
            errors.append(f"{rel}: missing portal booking CTA")

    index_html = (ROOT / "index.html").read_text(encoding="utf-8")
    if "Book Now" not in index_html:
        errors.append("index.html: missing hero primary CTA 'Book Now'")
    for forbidden_fake in ["@sarah.travels", "Daniel K.", "@alex_bkk", "4.9★", "500+"]:
        if forbidden_fake in index_html:
            errors.append(f"index.html: contains prohibited fabricated claim {forbidden_fake!r}")

    for price_token in ["$0", "$7", "$12", "$20", "$84", "$149", "$155", "$219", "$279", "$389", "$7.99", "$55"]:
        if price_token not in index_html:
            errors.append(f"index.html: missing unified USD price {price_token}")

    licenses_doc = (ROOT / "IMAGE_LICENSES.md").read_text(encoding="utf-8")
    for rel in public_pages:
        content = (ROOT / rel).read_text(encoding="utf-8")
        for m in re.finditer(r'<img[^>]+src="([^"]+)"', content):
            src = m.group(1)
            if src.startswith("data:") or src.startswith("http"):
                continue
            img_path = (ROOT / rel).parent / src
            if not img_path.exists():
                errors.append(f"{rel}: broken image reference {src}")
            if Path(src).name not in licenses_doc:
                errors.append(f"{rel}: image {Path(src).name} missing from IMAGE_LICENSES.md")

    assert not errors, "Static pricing/asset errors:\n  - " + "\n  - ".join(errors)
    print("✓ Public HTML pages: unified USD pricing, CTAs, zero fabricated stats, valid image paths & licenses")


def check_js_syntax():
    if not Path(JSC).exists():
        print("! jsc not found, skipping JS syntax check")
        return

    for rel in ["js/main.js", "schedule/data.js", "schedule/app.js"]:
        code = (ROOT / rel).read_text(encoding="utf-8")
        proc = subprocess.run([JSC, "-e", f"new Function({json.dumps(code)});"], capture_output=True, text=True)
        assert proc.returncode == 0, f"JS syntax error in {rel}:\n{proc.stderr}"

    worker_src = (ROOT / "src/worker.js").read_text(encoding="utf-8")
    sanitized = re.sub(r'^import\s+.*?;\s*$', '', worker_src, flags=re.MULTILINE)
    sanitized = re.sub(r'export default\s*\{', 'const __workerDefault = {', sanitized)
    proc = subprocess.run([JSC, "-e", f"new Function({json.dumps(sanitized)});"], capture_output=True, text=True)
    assert proc.returncode == 0, f"Worker JS syntax error in src/worker.js:\n{proc.stderr}"
    print("✓ JS syntax valid: js/main.js, schedule/data.js, schedule/app.js, src/worker.js")


def run_worker_calendar_unit_tests():
    worker_src = (ROOT / "src/worker.js").read_text(encoding="utf-8")
    sanitized = re.sub(r'^import\s+.*?;\s*$', 'class EmailMessage { constructor(f, t, r) { this.from=f; this.to=t; this.raw=r; } }', worker_src, flags=re.MULTILINE)
    sanitized = re.sub(r'export default\s*\{', 'const __workerDefault = {', sanitized)

    harness = sanitized + r"""
    // Minimal globals for jsc sandbox
    var crypto = {
      getRandomValues(arr) {
        for (let i = 0; i < arr.length; i++) arr[i] = (i * 37 + 13) & 255;
        return arr;
      },
      subtle: {
        async digest() { return new Uint8Array(32).buffer; },
        async importKey() { return {}; },
        async sign() { return new Uint8Array([1,2,3,4]).buffer; },
        async verify() { return true; }
      }
    };
    var TextEncoder = function() {};
    TextEncoder.prototype.encode = function(s) { return new Uint8Array(String(s).split('').map(c => c.charCodeAt(0))); };
    var TextDecoder = function() {};
    TextDecoder.prototype.decode = function(u) { return String.fromCharCode(...new Uint8Array(u)); };
    var btoa = function(s) { return s; };
    var atob = function(s) { return s; };
    var setTimeout = function(fn) { return fn(); };
    var console = { log: function(...a) { print(a.join(" ")); }, error: function(...a) { print(a.join(" ")); } };
    var AbortSignal = { timeout: () => undefined };
    var URLSearchParams = function(init) {
      this._m = new Map();
      if (init && typeof init === 'object') {
        for (const [k, v] of Object.entries(init)) this._m.set(k, String(v));
      }
    };
    URLSearchParams.prototype.toString = function() {
      return [...this._m.entries()].map(([k, v]) => `${encodeURIComponent(k)}=${encodeURIComponent(v)}`).join('&');
    };

    const fetchCalls = [];
    let fetchHandler = async () => ({ ok: true, status: 200, async json() { return {}; } });
    var fetch = async (url, opts) => {
      fetchCalls.push({ url, method: opts?.method || "GET", headers: opts?.headers || {}, body: opts?.body || "" });
      return fetchHandler(url, opts, fetchCalls.length);
    };

    function makeMockDb() {
      const state = {
        bookings: [],
        audit_logs: [],
        notifications: [],
        oauth_tokens: [
          {
            provider: "google_calendar",
            account_email: "lastpiyah@gmail.com",
            refresh_token: "mock-refresh-tok",
            access_token: "",
            expires_at: 0,
            scope: CALENDAR_SCOPE,
            updated_at: "2026-11-23T00:00:00Z"
          }
        ],
        sqlLog: []
      };
      return {
        state,
        prepare(sql) {
          let bound = [];
          const q = {
            bind(...args) { bound = args; return q; },
            async first() {
              state.sqlLog.push({ sql: sql.trim().slice(0, 60), bound });
              if (sql.includes("FROM oauth_tokens")) return state.oauth_tokens[0] || null;
              if (sql.includes("FROM bookings WHERE id")) return state.bookings.find(b => b.id === bound[0]) || null;
              return null;
            },
            async all() {
              if (sql.includes("PRAGMA table_info(bookings)")) {
                return { results: ["duration_min","calendar_event_id","calendar_status","calendar_error","calendar_html_link","credit_used"].map(name => ({ name })) };
              }
              if (sql.includes("PRAGMA table_info(transactions)")) {
                return { results: ["amount_usd","currency","duration_min","validity_days"].map(name => ({ name })) };
              }
              return { results: [] };
            },
            async run() {
              state.sqlLog.push({ sql: sql.trim().slice(0, 60), bound });
              if (sql.includes("INSERT INTO audit_logs")) {
                state.audit_logs.push({ id: bound[0], action: bound[1], target_email: bound[5], new_value: bound[7] });
              }
              if (sql.includes("INSERT INTO notifications")) {
                state.notifications.push({ id: bound[0], type: bound[1], title: bound[2], message: bound[3] });
              }
              if (sql.includes("UPDATE bookings SET meeting_link = ?, calendar_event_id = ?")) {
                const bk = state.bookings.find(b => b.id === bound[4]);
                if (bk) {
                  bk.meeting_link = bound[0];
                  bk.calendar_event_id = bound[1];
                  bk.calendar_status = "created";
                  bk.calendar_html_link = bound[2];
                }
              } else if (sql.includes("UPDATE bookings SET calendar_status = 'updated'")) {
                const bk = state.bookings.find(b => b.id === bound[1]);
                if (bk) bk.calendar_status = "updated";
              } else if (sql.includes("UPDATE bookings SET calendar_status = 'cancelled'")) {
                const bk = state.bookings.find(b => b.id === bound[1]);
                if (bk) bk.calendar_status = "cancelled";
              } else if (sql.includes("UPDATE bookings SET calendar_status = 'pending_oauth'")) {
                const bk = state.bookings.find(b => b.id === bound[1]);
                if (bk) { bk.calendar_status = "pending_oauth"; bk.calendar_error = bound[0]; }
              } else if (sql.includes("UPDATE bookings SET calendar_status = 'failed'")) {
                const bk = state.bookings.find(b => b.id === bound[1]);
                if (bk) { bk.calendar_status = "failed"; bk.calendar_error = bound[0]; }
              }
              return { success: true };
            }
          };
          return q;
        }
      };
    }

    function fail(msg) { throw new Error("ASSERTION FAILED: " + msg); }
    function assert(cond, msg) { if (!cond) fail(msg); }

    let testDone = false;
    let testErr = null;
    (async () => {
      // 1. Timezone + duration slot math
      const t60 = buildCalendarSlotTimes("2026-12-01", "14:00", 60, "America/New_York");
      assert(t60.startIso === "2026-12-01T14:00:00+07:00", "startIso mismatch: " + t60.startIso);
      assert(t60.endIso === "2026-12-01T15:00:00+07:00", "endIso 60m mismatch: " + t60.endIso);
      assert(t60.studentTimezone === "America/New_York", "TZ mismatch: " + t60.studentTimezone);
      assert(t60.studentLocalLabel.includes("America/New_York"), "Local label TZ mismatch: " + t60.studentLocalLabel);

      const t30 = buildCalendarSlotTimes("2026-12-01", "23:45", 30, "Europe/London");
      assert(t30.startIso === "2026-12-01T23:45:00+07:00", "startIso 23:45 mismatch: " + t30.startIso);
      assert(t30.endIso === "2026-12-02T00:15:00+07:00", "endIso rollover mismatch: " + t30.endIso);
      assert(t30.durationMin === 30, "durationMin 30 mismatch");
      assert(t30.studentTimezone === "Europe/London", "Europe/London TZ mismatch");

      // 2. Retry logic on transient 503 then 200
      let attemptCount = 0;
      fetchHandler = async () => {
        attemptCount += 1;
        if (attemptCount < 3) return { ok: false, status: 503, async json() { return {}; } };
        return { ok: true, status: 200, async json() { return { ok: true }; } };
      };
      const retryRes = await fetchWithRetry("https://www.googleapis.com/calendar/v3/test", { method: "GET" }, 3);
      assert(retryRes.status === 200 && attemptCount === 3, "fetchWithRetry did not retry twice before 200");

      // 3. Calendar pending_oauth fallback when unconfigured
      const dbUnconf = makeMockDb();
      dbUnconf.state.oauth_tokens = [];
      const bkUnconf = {
        id: "bk-unconf", student_id: "st-1", student_name: "Alice", student_email: "alice@example.com",
        course_id: "thai", course_title: COURSE_TITLES.thai, lesson_number: 1, lesson_title: "Hello",
        date_str: "2026-12-10", time_slot: "10:00", duration_min: 60, timezone: "America/New_York", meeting_link: ""
      };
      dbUnconf.state.bookings.push(bkUnconf);
      const resUnconf = await syncGoogleCalendarBooking({}, dbUnconf, bkUnconf, { id: "st-1", name: "Alice", email: "alice@example.com", timezone: "America/New_York" }, { name: "Kendrick" });
      assert(resUnconf.ok === false && bkUnconf.calendar_status === "pending_oauth", "Expected pending_oauth fallback");
      assert(dbUnconf.state.notifications.some(n => n.type === "calendar_error"), "Missing calendar_error notification");
      assert(dbUnconf.state.audit_logs.some(a => a.action === "calendar_event_failed"), "Missing calendar_event_failed audit");

      // 4. Calendar creation with OAuth + Meet link + reschedule PATCH + cancel DELETE
      fetchCalls.length = 0;
      const dbOk = makeMockDb();
      const bkOk = {
        id: "bk-ok", student_id: "st-1", student_name: "Bob", student_email: "bob@studentmail.co",
        course_id: "english", course_title: COURSE_TITLES.english, lesson_number: 2, lesson_title: "Daily Life",
        date_str: "2026-12-12", time_slot: "15:00", duration_min: 30, timezone: "Europe/London", meeting_link: ""
      };
      dbOk.state.bookings.push(bkOk);
      const mockEnv = { GOOGLE_CLIENT_SECRET: "sec-test" };
      fetchHandler = async (url, opts) => {
        if (url.includes("oauth2.googleapis.com/token")) {
          return { ok: true, status: 200, async json() { return { access_token: "ya29.mock", expires_in: 3600 }; } };
        }
        if (url.includes("calendars/") && opts.method === "POST") {
          const sent = JSON.parse(opts.body);
          assert(sent.conferenceData?.createRequest?.conferenceSolutionKey?.type === "hangoutsMeet", "Missing hangoutsMeet");
          assert(sent.attendees.some(a => a.email === "bob@studentmail.co"), "Student attendee missing");
          assert(!buildCalendarAttendees({ email: "alex@example.com", name: "Alex" }, { name: "Kendrick" }).some(a => a.email === "alex@example.com"), "Placeholder attendee should be filtered");
          assert(sent.attendees.some(a => a.email === PRIMARY_CALENDAR_EMAIL), "Owner primary calendar missing");
          return { ok: true, status: 200, async json() { return { id: "gcal_evt_123", hangoutLink: "https://meet.google.com/abc-defg-hij", htmlLink: "https://calendar.google.com/event?eid=123" }; } };
        }
        if (url.includes("gcal_evt_123") && opts.method === "PATCH") {
          return { ok: true, status: 200, async json() { return { id: "gcal_evt_123" }; } };
        }
        if (url.includes("gcal_evt_123") && opts.method === "DELETE") {
          return { ok: true, status: 204, async json() { return {}; } };
        }
        return { ok: false, status: 500, async json() { return {}; } };
      };

      const createRes = await syncGoogleCalendarBooking(mockEnv, dbOk, bkOk, { id: "st-1", name: "Bob", email: "bob@studentmail.co", timezone: "Europe/London" }, { name: "Kendrick" });
      assert(createRes.ok === true, "Calendar create failed: " + JSON.stringify(createRes));
      assert(bkOk.meeting_link === "https://meet.google.com/abc-defg-hij", "Meet link not persisted: " + bkOk.meeting_link);
      assert(bkOk.calendar_event_id === "gcal_evt_123", "Event ID not persisted");
      assert(fetchCalls.some(c => c.url.includes("conferenceDataVersion=1")), "Missing conferenceDataVersion=1");

      bkOk.date_str = "2026-12-13";
      bkOk.time_slot = "16:00";
      const patchRes = await updateGoogleCalendarBooking(mockEnv, dbOk, bkOk, { id: "st-1", name: "Bob", email: "bob@example.com", timezone: "Europe/London" }, { name: "Kendrick" });
      assert(patchRes.ok === true && bkOk.calendar_status === "updated", "Calendar reschedule PATCH failed");

      const delRes = await deleteGoogleCalendarBooking(mockEnv, dbOk, bkOk, { id: "st-1", email: "bob@example.com" });
      assert(delRes.ok === true && bkOk.calendar_status === "cancelled", "Calendar cancel DELETE failed");

      // 4b. Pending conferenceData poll + 401 token auto-refresh recovery
      dbOk.state.oauth_tokens[0].access_token = "ya29.stale";
      dbOk.state.oauth_tokens[0].expires_at = Date.now() + 3600000;
      const bkPoll = { ...bkOk, id: "bk-poll", meeting_link: "", calendar_event_id: "" };
      dbOk.state.bookings.push(bkPoll);
      let pollGetCount = 0;
      let saw401Retry = false;
      fetchHandler = async (url, opts) => {
        if (url.includes("oauth2.googleapis.com/token")) {
          return { ok: true, status: 200, async json() { return { access_token: "ya29.fresh", expires_in: 3600 }; } };
        }
        if (url.includes("calendars/") && opts.method === "POST") {
          if (opts.headers?.Authorization === "Bearer ya29.stale") {
            saw401Retry = true;
            return { ok: false, status: 401, async json() { return { error: { message: "Invalid Credentials" } }; } };
          }
          return {
            ok: true,
            status: 200,
            async json() {
              return {
                id: "gcal_evt_poll",
                htmlLink: "https://calendar.google.com/event?eid=poll",
                conferenceData: { createRequest: { status: { statusCode: "pending" } } }
              };
            }
          };
        }
        if (url.includes("gcal_evt_poll") && opts.method === "GET") {
          pollGetCount += 1;
          return {
            ok: true,
            status: 200,
            async json() {
              return {
                id: "gcal_evt_poll",
                hangoutLink: "https://meet.google.com/pol-ledm-eet",
                htmlLink: "https://calendar.google.com/event?eid=poll"
              };
            }
          };
        }
        return { ok: false, status: 500, async json() { return {}; } };
      };
      const pollRes = await syncGoogleCalendarBooking(mockEnv, dbOk, bkPoll, { id: "st-1", name: "Bob", email: "lastpiyah@gmail.com", timezone: "America/New_York" }, { name: "Kendrick" });
      assert(pollRes.ok === true && saw401Retry && pollGetCount >= 1, "401 refresh or pending conferenceData poll failed");
      assert(bkPoll.meeting_link === "https://meet.google.com/pol-ledm-eet", "Polled Meet link not persisted: " + bkPoll.meeting_link);

      // 5. Error handling & Admin alert when Calendar POST fails repeatedly
      const dbErr = makeMockDb();
      const bkErr = { ...bkOk, id: "bk-err", meeting_link: "", calendar_event_id: "" };
      dbErr.state.bookings.push(bkErr);
      fetchHandler = async (url, opts) => {
        if (url.includes("oauth2.googleapis.com/token")) {
          return { ok: true, status: 200, async json() { return { access_token: "ya29.mock", expires_in: 3600 }; } };
        }
        if (url.includes("calendars/")) {
          return { ok: false, status: 503, async json() { return { error: { message: "Backend Error" } }; } };
        }
        return { ok: true, status: 200, async json() { return { success: true }; } };
      };
      const failRes = await syncGoogleCalendarBooking(mockEnv, dbErr, bkErr, { id: "st-1", name: "Bob", email: "bob@example.com", timezone: "Asia/Bangkok" }, { name: "Kendrick" });
      assert(failRes.ok === false && bkErr.calendar_status === "failed", "Expected failed status on 503");
      assert(dbErr.state.notifications.some(n => n.type === "calendar_error"), "Admin failure notification missing");
      assert(dbErr.state.audit_logs.some(a => a.action === "calendar_event_failed"), "Audit failure entry missing");

      print("WORKER_UNIT_TESTS_PASSED");
      testDone = true;
    })().catch(e => { testErr = e; testDone = true; });

    drainMicrotasks();
    if (!testDone || testErr) {
      throw testErr || new Error("Async tests did not complete in microtask turn");
    }
    """

    with tempfile.NamedTemporaryFile("w", suffix=".js", delete=False, encoding="utf-8") as tmp:
        tmp.write(harness)
        tmp_path = tmp.name

    try:
        proc = subprocess.run([JSC, tmp_path], capture_output=True, text=True, timeout=20)
        assert proc.returncode == 0 and "WORKER_UNIT_TESTS_PASSED" in proc.stdout, (
            f"Worker unit tests failed (exit={proc.returncode}):\nSTDOUT:\n{proc.stdout}\nSTDERR:\n{proc.stderr}"
        )
        print("✓ Worker Google Calendar & Meet tests passed (timezones, retries, OAuth fallback, create/PATCH/DELETE, failure alerts)")
    finally:
        Path(tmp_path).unlink(missing_ok=True)


def check_toggle_admin_script_safety():
    script = ROOT / "scripts/toggle_admin_role.py"
    with tempfile.NamedTemporaryFile("w+", suffix=".jsonl", delete=False) as audit_tmp:
        audit_path = Path(audit_tmp.name)
    try:
        dry = subprocess.run(
            [sys.executable, str(script), "--role", "admin", "--audit-file", str(audit_path)],
            capture_output=True,
            text=True,
        )
        assert dry.returncode == 0 and "DRY-RUN MODE" in dry.stdout, f"Dry-run failed: {dry.stderr}"
        lines = [json.loads(line) for line in audit_path.read_text(encoding="utf-8").splitlines() if line.strip()]
        assert len(lines) == 1 and lines[0]["mode"] == "dry_run" and lines[0]["target_email"] == "lastpiyah@gmail.com"

        bad = subprocess.run(
            [sys.executable, str(script), "--apply"],
            capture_output=True,
            text=True,
        )
        assert bad.returncode == 2 and "--confirm-production" in bad.stderr, "Expected refusal without --confirm-production"
        print("✓ Admin role script safety verified (dry-run audit log + refuses --apply without --confirm-production)")
    finally:
        audit_path.unlink(missing_ok=True)


if __name__ == "__main__":
    check_static_pricing_and_assets()
    check_js_syntax()
    run_worker_calendar_unit_tests()
    check_toggle_admin_script_safety()
    print("\nALL LOCAL VERIFICATION TESTS PASSED.")
