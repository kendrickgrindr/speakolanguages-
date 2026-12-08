/**
 * Speako Languages — Role-Separated Private Portal Engine
 * Pages:
 *   - /index.html   -> Private Sign In & Student Sign-Up Gateway (auto-routes by role)
 *   - /student.html -> Private Student Portal (only their own schedule, booking, class details/slides, credits & refunds)
 *   - /teacher.html -> Teacher Workspace (student schedules, fix/reschedule/cancel, availability hours, slides)
 *   - /admin.html   -> Main Admin Control Center (all accounts, credits/packages, trash/recover, all schedules, teachers, email alerts)
 */

const PORTAL_BASE = window.location.pathname.startsWith("/schedule") ? "/schedule" : "";

const PORTAL_PAGES = {
  student: "student.html",
  teacher: "teacher.html",
  admin: "admin.html",
};

const ALL_HOURS = [
  "08:00", "09:00", "10:00", "11:00", "12:00",
  "13:00", "14:00", "15:00", "16:00", "17:00",
  "18:00", "19:00", "20:00", "21:00"
];

const DAYS_SHORT = ["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"];

const MASCOT_POSES = {
  happy: "mascot/cartoon/transparent/01_very_happy.png",
  curious: "mascot/cartoon/transparent/02_curious.png",
  excited: "mascot/cartoon/transparent/03_excited.png",
  laughing: "mascot/cartoon/transparent/04_laughing.png",
  surprised: "mascot/cartoon/transparent/05_surprised.png",
  confused: "mascot/cartoon/transparent/06_confused.png",
  thinking: "mascot/cartoon/transparent/07_thinking.png",
  sad: "mascot/cartoon/transparent/08_sad.png",
  crying: "mascot/cartoon/transparent/09_crying.png",
  angry: "mascot/cartoon/transparent/10_angry.png",
  sleepy: "mascot/cartoon/transparent/11_sleepy.png",
  embarrassed: "mascot/cartoon/transparent/12_embarrassed.png",
  proud: "mascot/cartoon/transparent/13_proud.png",
  shy: "mascot/cartoon/transparent/14_shy.png",
  scared: "mascot/cartoon/transparent/16_scared.png",
  bored: "mascot/cartoon/transparent/17_bored.png",
  winking: "mascot/cartoon/transparent/18_winking.png",
  determined: "mascot/cartoon/transparent/19_determined.png",
  relaxed: "mascot/cartoon/transparent/20_relaxed_calm.png",
  writing: "mascot/cartoon/transparent/24_writing_pencil.png",
  picked_up: "mascot/cartoon/transparent/36_picked_up.png",
};

function mascotSrc(pose = "happy") {
  return MASCOT_POSES[pose] || MASCOT_POSES.happy;
}

function mascotImg(pose = "happy", cls = "", alt = "Speako Mascot") {
  return `<img src="${mascotSrc(pose)}" class="mascot-sticker ${cls}" alt="${esc(alt)}" loading="lazy" />`;
}

const STATE = {
  portal: document.body.dataset.portal || "login",
  token: localStorage.getItem("speako_token") || "",
  tab: "",
  authMode: "signin", // 'signin' | 'signup'
  user: null,
  teachers: [],
  busy: [],
  bookings: [],
  transactions: [],
  notifications: [],
  users: [],
  students: [],
  my_teacher: null,
  notify_emails: ["lastpiyah@icloud.com", "lastpiyah@gmail.com"],
  main_admin_id: "admin-main",

  // Booking wizard state (Student)
  bookTeacherId: "teacher-piya",
  scheduleTeacherId: "",
  bookCourseId: "thai",
  bookDurationMin: 60,
  bookLessonNum: 1,
  bookDateOffset: 0,
  bookSelectedDate: "",
  bookSelectedTime: "10:00",
  bookSelectedPackageId: "",
  bookNotes: "",

  // Teacher availability editor state
  teacherAvailSelectedDate: "",
  adminEditingTeacherId: "",

  // Invite onboarding state
  inviteToken: "",
  inviteData: null,
  inviteError: "",
  invitations: [],

  // Curriculum & Pricing filter
  curriculumCourse: "thai",
  pricingCourse: "thai",
  pricingDuration: "60",

  // Admin filters
  adminRoleFilter: "all",
  adminSearch: "",
  adminShowTrash: false,
  adminJournalFilter: "pending",
  posts: [],
  pending_posts_count: 0,
  audit_logs: [],
  gcal_status: null,
  stagedAvatarUrl: undefined,

  // Student Portal UI states (in-memory only, no localStorage)
  prepChecklist: { 0: false, 1: false, 2: false },
  confirmCancelBookingId: "",
};

function formatTxAmount(tx) {
  if (tx && tx.amount_usd != null && (Number(tx.amount_usd) > 0 || tx.currency === "USD")) {
    return `$${Number(tx.amount_usd).toLocaleString("en-US", { maximumFractionDigits: 2 })} USD`;
  }
  if (tx && Number(tx.amount_thb || 0) > 0) {
    return `฿${Number(tx.amount_thb).toLocaleString("en-US")} THB`;
  }
  return "$0 USD";
}

function renderMeetBadge(b, large = false) {
  const link = b?.meeting_link || "";
  const calUrl = b?.calendar_html_link || "";
  if (link && link.includes("meet.google.com")) {
    return `
      <a href="${esc(link)}" target="_blank" rel="noopener" class="btn btn-primary ${large ? "" : "btn-sm"}">Join Google Meet ↗</a>
      ${calUrl ? `<a href="${esc(calUrl)}" target="_blank" rel="noopener" class="pill-tag" style="font-size:11px;">Google Calendar Event ↗</a>` : `<span class="pill-tag" style="font-size:11px;">Google Calendar Synced</span>`}
    `;
  }
  if (link) {
    return `<a href="${esc(link)}" target="_blank" rel="noopener" class="btn btn-primary ${large ? "" : "btn-sm"}">Join Class ↗</a>`;
  }
  if (b?.calendar_status === "failed") {
    return `<span class="pill-tag red" style="font-size:11.5px;">Calendar sync retry queued</span>`;
  }
  return `<span class="pill-tag amber" style="font-size:11.5px;">Google Meet link pending Calendar setup</span>`;
}

const PREP_CHECKLIST_ITEMS = [
  "Test your mic and camera",
  "Have a notebook ready",
  "Find a quiet place",
];

function formatConsistentDateTime(dateStr, timeSlot) {
  const dt = new Date(`${dateStr}T${timeSlot || "00:00"}:00+07:00`);
  if (isNaN(dt.getTime())) return `${dateStr}, ${timeSlot}`;
  const wk = dt.toLocaleDateString("en-GB", { weekday: "short", timeZone: "Asia/Bangkok" });
  const day = dt.toLocaleDateString("en-GB", { day: "2-digit", timeZone: "Asia/Bangkok" });
  const mon = dt.toLocaleDateString("en-GB", { month: "short", timeZone: "Asia/Bangkok" });
  return `${wk} ${day} ${mon}, ${timeSlot}`;
}

function getLessonCountdown(dateStr, timeSlot) {
  const targetMs = new Date(`${dateStr}T${timeSlot || "00:00"}:00+07:00`).getTime();
  if (isNaN(targetMs)) return { label: "", state: "future" };
  const diffMin = Math.floor((targetMs - Date.now()) / 60000);
  if (diffMin <= 0 && diffMin > -60) return { label: "In progress", state: "live" };
  if (diffMin <= -60) return { label: "Completed", state: "past" };
  if (diffMin < 15) return { label: "Starts soon", state: "soon" };
  const days = Math.floor(diffMin / 1440);
  const hours = Math.floor((diffMin % 1440) / 60);
  const mins = diffMin % 60;
  if (days > 0) return { label: `Starts in ${days} day${days > 1 ? "s" : ""} ${hours} hr`, state: "future" };
  if (hours > 0) return { label: `Starts in ${hours} hr ${mins} min`, state: "future" };
  return { label: `Starts in ${mins} min`, state: "future" };
}

function getLessonObj(courseId, lessonNum) {
  const course = getCourse(courseId);
  const lessons = course?.lessons || [];
  return lessons.find((l) => Number(l.number) === Number(lessonNum)) || lessons[0] || null;
}

function getLessonGoalText(courseId, lessonNum) {
  const found = getLessonObj(courseId, lessonNum);
  return found?.lessonGoal || found?.goal || "";
}

function syncModalLessonSelect(courseSelectId, lessonSelectId) {
  const cEl = document.getElementById(courseSelectId);
  const lEl = document.getElementById(lessonSelectId);
  if (!cEl || !lEl) return;
  const course = getCourse(cEl.value);
  const currentVal = Number(lEl.value) || 1;
  lEl.innerHTML = (course?.lessons || [])
    .map(
      (l) =>
        `<option value="${l.number}" ${l.number === currentVal ? "selected" : ""}>Lesson ${l.number}: ${esc(l.title)}</option>`
    )
    .join("");
}

// =========================================================
// UTILITIES & API CLIENT
// =========================================================
function esc(str) {
  return String(str ?? "")
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;");
}

function getCourse(courseId) {
  const courses = window.SPEAKO_DATA?.courses || {};
  if (Array.isArray(courses)) {
    return courses.find((c) => c.id === courseId) || courses[0];
  }
  return courses[courseId] || courses.thai || Object.values(courses)[0];
}

function asArray(val) {
  if (Array.isArray(val)) return val;
  if (val) return [String(val)];
  return [];
}

function getBangkokNowKey() {
  const bkk = new Date(Date.now() + 7 * 3600 * 1000);
  const pad = (n) => String(n).padStart(2, "0");
  return `${bkk.getUTCFullYear()}-${pad(bkk.getUTCMonth() + 1)}-${pad(bkk.getUTCDate())}T${pad(bkk.getUTCHours())}:${pad(bkk.getUTCMinutes())}`;
}

function getUpcomingDays(count = 7, startOffset = 0) {
  const out = [];
  const bkkNow = new Date(Date.now() + 7 * 3600 * 1000);
  const baseUtc = Date.UTC(bkkNow.getUTCFullYear(), bkkNow.getUTCMonth(), bkkNow.getUTCDate());
  const dows = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"];
  const months = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];
  for (let i = 0; i < count; i++) {
    const d = new Date(baseUtc + (startOffset + i) * 86400 * 1000);
    const yyyy = d.getUTCFullYear();
    const mm = String(d.getUTCMonth() + 1).padStart(2, "0");
    const dd = String(d.getUTCDate()).padStart(2, "0");
    const dow = dows[d.getUTCDay()];
    const monthShort = months[d.getUTCMonth()];
    const dom = d.getUTCDate();
    out.push({
      dateStr: `${yyyy}-${mm}-${dd}`,
      dow,
      dom,
      monthShort,
      fullLabel: `${dow}, ${monthShort} ${dom}`,
    });
  }
  return out;
}

function getTeacherSlotsForDate(teacher, dateStr, dow) {
  const avail = teacher?.availability || {};
  const overrides = avail._dates && typeof avail._dates === "object" && !Array.isArray(avail._dates) ? avail._dates : null;
  if (overrides && Object.prototype.hasOwnProperty.call(overrides, dateStr) && Array.isArray(overrides[dateStr])) {
    return overrides[dateStr];
  }
  return Array.isArray(avail[dow]) ? avail[dow] : [];
}

function getOpenSlotsForDate(teacher, dateStr, dow, excludeBookingId = "") {
  const rawSlots = getTeacherSlotsForDate(teacher, dateStr, dow);
  const nowKey = getBangkokNowKey();
  return [...new Set(rawSlots)]
    .filter((slot) => `${dateStr}T${slot}` > nowKey)
    .filter(
      (slot) =>
        !STATE.busy.some(
          (b) =>
            b.teacher_id === teacher?.id &&
            b.date_str === dateStr &&
            b.time_slot === slot &&
            (!excludeBookingId || b.id !== excludeBookingId)
        )
    )
    .sort();
}

function formatSlotEndTime(slot, durationMin = 60) {
  const [hh, mm] = String(slot || "00:00").split(":").map(Number);
  if (isNaN(hh) || isNaN(mm)) return slot;
  const total = hh * 60 + mm + Number(durationMin || 60);
  const eh = String(Math.floor(total / 60) % 24).padStart(2, "0");
  const em = String(total % 60).padStart(2, "0");
  return `${slot}–${eh}:${em}`;
}

function parseDateBadge(dateStr) {
  const d = new Date(`${dateStr}T00:00:00`);
  if (isNaN(d)) return { m: "DAY", d: "--", dow: "" };
  return {
    m: d.toLocaleDateString("en-US", { month: "short" }),
    d: d.getDate(),
    dow: d.toLocaleDateString("en-US", { weekday: "short" }),
  };
}

function encodeUserHeader(u) {
  if (!u || !u.id) return "";
  try {
    const raw = JSON.stringify({
      id: u.id,
      name: u.name,
      email: u.email,
      phone: u.phone || "",
      role: u.role || "student",
      timezone: u.timezone || "Thailand (GMT+7)",
      thai_credits: u.thai_credits || 0,
      english_credits: u.english_credits || 0,
      avatar: u.avatar || "ST",
    });
    return btoa(unescape(encodeURIComponent(raw)))
      .replace(/\+/g, "-")
      .replace(/\//g, "_")
      .replace(/=+$/, "");
  } catch (_) {
    return "";
  }
}

async function api(path, body = null) {
  const headers = { Accept: "application/json" };
  const tok = STATE.token || localStorage.getItem("speako_token") || "";
  if (tok) {
    STATE.token = tok;
    headers["Authorization"] = `Bearer ${tok}`;
    let cachedUser = STATE.user;
    if (!cachedUser) {
      try {
        cachedUser = JSON.parse(localStorage.getItem("speako_user_cache") || "null");
      } catch (_) {}
    }
    const userHdr = encodeUserHeader(cachedUser);
    if (userHdr) {
      headers["X-Speako-User"] = userHdr;
    }
  }
  const vault = localStorage.getItem("speako_vault_v3") || "";
  if (vault) {
    headers["X-Speako-Vault"] = vault;
  }
  const opts = { method: body ? "POST" : "GET", headers };
  if (body) {
    headers["Content-Type"] = "application/json";
    opts.body = JSON.stringify(body);
  }
  const url = path.startsWith("/") ? `${PORTAL_BASE}${path}` : path;
  const res = await fetch(url, opts);
  const data = await res.json().catch(() => ({}));
  if (data && data.vault) {
    localStorage.setItem("speako_vault_v3", data.vault);
  }
  if (data && data.user) {
    localStorage.setItem("speako_user_cache", JSON.stringify(data.user));
  }
  if (!res.ok) {
    if (res.status === 401 && STATE.portal !== "login" && path === "/api/state") {
      localStorage.removeItem("speako_token");
      window.location.href = "index.html";
    }
    throw new Error(data.error || `Request failed (${res.status})`);
  }
  return data;
}

function showToast(msg) {
  const wrap = document.getElementById("toast-container");
  if (!wrap) return;
  const t = document.createElement("div");
  t.className = "toast";
  t.textContent = msg;
  wrap.appendChild(t);
  setTimeout(() => {
    t.classList.add("fade-out");
    setTimeout(() => t.remove(), 260);
  }, 3400);
}

function openModal(html, fullscreen = false) {
  const bd = document.getElementById("modal-backdrop");
  const sheet = document.getElementById("modal-sheet");
  if (!bd || !sheet) return;
  bd.classList.remove("closing");
  sheet.className = fullscreen ? "modal-sheet fullscreen-deck" : "modal-sheet";
  sheet.innerHTML = html;
  bd.classList.add("open");
}

function closeModal() {
  const bd = document.getElementById("modal-backdrop");
  if (!bd || !bd.classList.contains("open")) return;
  bd.classList.add("closing");
  setTimeout(() => {
    bd.classList.remove("open", "closing");
    const sheet = document.getElementById("modal-sheet");
    if (sheet) sheet.innerHTML = "";
  }, 210);
}

function openSlideDeck(url, title) {
  window.SPEAKO_FEATURES?.trackActivitySilent?.("lesson", `deck:${url}`);
  openModal(
    `
    <div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:12px;padding:0 6px;">
      <div>
        <span class="pill-tag">Interactive Slide Deck</span>
        <strong style="margin-left:10px;font-size:16px;">${esc(title)}</strong>
      </div>
      <div style="display:flex;gap:8px;">
        <a href="${esc(url)}" target="_blank" class="btn btn-ghost btn-sm">Open Full Tab ↗</a>
        <button class="btn btn-dark btn-sm" onclick="closeModal();renderCurrentPortal(false)">Done</button>
      </div>
    </div>
    <iframe class="deck-iframe" src="${esc(url)}" title="${esc(title)}"></iframe>
  `,
    true
  );
}

// =========================================================
// INITIALIZATION & STRICT ROLE GUARD
// =========================================================
async function initPortal() {
  const params = new URLSearchParams(window.location.search);
  const qMode = params.get("mode");
  const qCourse = params.get("course");
  const qTab = params.get("tab");
  const qPkg = params.get("pkg");
  if (qMode === "signup" || qMode === "signin") STATE.authMode = qMode;
  if (qCourse === "thai" || qCourse === "english") {
    STATE.bookCourseId = qCourse;
    STATE.pricingCourse = qCourse;
    STATE.curriculumCourse = qCourse;
  }
  if (qPkg) STATE.bookSelectedPackageId = qPkg;

  const officialLink = document.querySelector('a[href*="speakolanguages.com"]');
  if (officialLink && PORTAL_BASE) {
    officialLink.setAttribute("href", "/");
    officialLink.removeAttribute("target");
    officialLink.removeAttribute("rel");
  }

  const days = getUpcomingDays(7, 0);
  STATE.bookSelectedDate = days[1]?.dateStr || days[0].dateStr;

  if (STATE.portal === "login") {
    const qInvite = (params.get("invite") || "").trim();
    if (qInvite) {
      STATE.inviteToken = qInvite;
      STATE.inviteData = null;
      STATE.inviteError = "";
      try {
        const res = await api(`/api/invite/info?token=${encodeURIComponent(qInvite)}`);
        STATE.inviteData = res.invitation || null;
        if (STATE.inviteData && STATE.inviteData.status !== "pending") {
          STATE.inviteError = `This invitation has already been ${STATE.inviteData.status}.`;
        }
      } catch (err) {
        STATE.inviteError = err.message || "Invitation link is invalid or expired.";
      }
      renderLoginGateway();
      return;
    }

    if (STATE.token) {
      try {
        const { user } = await api("/api/me");
        if (user && PORTAL_PAGES[user.role]) {
          const suffix = qTab && user.role === "student" ? `?tab=${encodeURIComponent(qTab)}${qCourse ? `&course=${encodeURIComponent(qCourse)}` : ""}` : "";
          window.location.href = `${PORTAL_PAGES[user.role]}${suffix}`;
          return;
        }
      } catch (_) {
        localStorage.removeItem("speako_token");
        STATE.token = "";
      }
    }
    renderLoginGateway();
    return;
  }

  // Protected role portals (student.html / teacher.html / admin.html)
  if (!STATE.token) {
    window.location.href = "index.html";
    return;
  }

  try {
    await refreshState();
  } catch (err) {
    localStorage.removeItem("speako_token");
    window.location.href = "index.html";
    return;
  }

  // Strict Role Separation Check: redirect if logged-in role doesn't match current page
  const actualRole = STATE.user?.role;
  if (actualRole !== STATE.portal) {
    window.location.href = PORTAL_PAGES[actualRole] || "index.html";
    return;
  }

  const defaultTabs = {
    student: "schedule",
    teacher: "schedule",
    admin: "accounts",
  };
  const allowedTabs = {
    student: ["schedule", "book", "lessons", "credits"],
    teacher: ["schedule", "availability", "students", "slides"],
    admin: ["accounts", "schedules", "teachers", "invoices", "campaigns", "journal", "alerts"],
  };
  STATE.tab =
    qTab && (allowedTabs[STATE.portal] || []).includes(qTab)
      ? qTab
      : defaultTabs[STATE.portal] || "schedule";
  document.querySelectorAll(".seg-btn").forEach((btn) => {
    btn.classList.toggle("active", btn.dataset.tab === STATE.tab);
  });
  updateTopNavbar();
  renderCurrentPortal(false);
}

async function refreshState() {
  const data = await api("/api/state");
  STATE.user = data.user;
  STATE.teachers = data.teachers || [];
  STATE.busy = data.busy || [];
  STATE.bookings = data.bookings || [];
  STATE.transactions = data.transactions || [];
  STATE.notifications = data.notifications || [];
  STATE.users = data.users || [];
  STATE.students = data.students || [];
  STATE.posts = data.posts || [];
  STATE.pending_posts_count = Number(data.pending_posts_count || 0);
  STATE.audit_logs = data.audit_logs || [];
  STATE.gcal_status = data.gcal_status || null;
  STATE.my_teacher = data.my_teacher || STATE.teachers[0] || null;
  STATE.flags = data.flags || {};
  STATE.gamification = data.gamification || null;
  STATE.voice_recordings = data.voice_recordings || [];
  STATE.phrase_scores = data.phrase_scores || [];
  STATE.custom_decks = data.custom_decks || [];
  STATE.preferences = data.preferences || null;
  STATE.social_profile = data.social_profile || null;
  STATE.leaderboard_weekly = data.leaderboard_weekly || [];
  STATE.leaderboard_all = data.leaderboard_all || [];
  STATE.study_notes = data.study_notes || [];
  STATE.peer_practice = data.peer_practice || [];
  STATE.campaigns = data.campaigns || [];
  STATE.campaign_logs = data.campaign_logs || [];
  STATE.scholar_pass = data.scholar_pass || null;
  STATE.scholar_pool = data.scholar_pool || null;
  STATE.invitations = data.invitations || [];
  if (data.notify_emails) STATE.notify_emails = data.notify_emails;
  if (data.main_admin_id) STATE.main_admin_id = data.main_admin_id;
  if (STATE.teachers.length && !STATE.teachers.some((t) => t.id === STATE.bookTeacherId)) {
    STATE.bookTeacherId = STATE.teachers[0].id;
  }
  if (STATE.teachers.length && !STATE.teachers.some((t) => t.id === STATE.scheduleTeacherId)) {
    STATE.scheduleTeacherId = STATE.teachers[0].id;
  }
  if (!STATE._courseAutoPicked && STATE.user?.role === "student") {
    STATE._courseAutoPicked = true;
    const th = Number(STATE.user.thai_credits || 0);
    const en = Number(STATE.user.english_credits || 0);
    if (en > 0 && th === 0) STATE.bookCourseId = "english";
    else if (th > 0 && en === 0) STATE.bookCourseId = "thai";
  }
  try {
    if (data.user) localStorage.setItem("speako_user_cache", JSON.stringify(data.user));
  } catch (_) {}
  updateTopNavbar();
}

function updateTopNavbar() {
  if (!STATE.user) return;
  const av = document.getElementById("nav-avatar");
  const nm = document.getElementById("nav-user-name");
  const cr = document.getElementById("nav-user-credits");
  if (av) {
    const isKendrick =
      STATE.portal === "teacher" ||
      STATE.portal === "admin" ||
      (STATE.user.name || "").toLowerCase().includes("kendrick");
    const customAvatar = STATE.user.avatar_url || "";
    if (customAvatar) {
      av.classList.add("has-photo");
      av.innerHTML = `<img src="${esc(customAvatar)}" alt="${esc(STATE.user.name || "Avatar")}" />`;
    } else if (isKendrick) {
      av.classList.add("has-photo");
      av.innerHTML = `<img src="portrait.png" alt="Kendrick" />`;
    } else {
      av.classList.remove("has-photo");
      av.textContent = STATE.user.avatar || "SP";
    }
  }
  if (nm) nm.textContent = (STATE.user.name || "").split(" (")[0].split(" ")[0] || STATE.user.name;

  if (STATE.portal === "student" && cr) {
    const total = (STATE.user.thai_credits || 0) + (STATE.user.english_credits || 0);
    cr.textContent = `${total} cr`;
  } else if (STATE.portal === "teacher" && cr) {
    const upcomingCount = STATE.bookings.filter((b) => b.status === "confirmed").length;
    cr.textContent = `${upcomingCount}`;
  } else if (STATE.portal === "admin") {
    const unread = STATE.notifications.filter((n) => !n.is_read).length;
    const badge = document.getElementById("admin-unread-badge");
    if (badge) {
      badge.innerHTML = unread > 0 ? `<span class="notif-badge">${unread}</span>` : "";
    }
    const postBadge = document.getElementById("admin-pending-posts-badge");
    if (postBadge) {
      const pendingPosts = Number(STATE.pending_posts_count || 0);
      postBadge.innerHTML = pendingPosts > 0 ? `<span class="notif-badge">${pendingPosts}</span>` : "";
    }
  }
}

function switchTab(tabName) {
  const wasEditingTeacher = Boolean(STATE.adminEditingTeacherId);
  STATE.adminEditingTeacherId = "";
  _availDraft = null;
  _availDraftTeacherId = "";
  _availDirty = false;
  if (STATE.tab === tabName && !wasEditingTeacher) return;
  STATE.tab = tabName;
  document.querySelectorAll(".seg-btn").forEach((btn) => {
    btn.classList.toggle("active", btn.dataset.tab === tabName);
  });
  renderCurrentPortal(true);
}

let _hasRenderedPortal = false;
function renderCurrentPortal(withFade = false) {
  const main = document.getElementById("app-main");
  if (!main) return;

  const shouldAnimate = withFade || !_hasRenderedPortal;
  _hasRenderedPortal = true;
  main.classList.toggle("no-reanim", !shouldAnimate);

  const paint = () => {
    if (STATE.portal === "student") renderStudentPortal(main);
    else if (STATE.portal === "teacher") renderTeacherPortal(main);
    else if (STATE.portal === "admin") renderAdminPortal(main);
    else renderLoginGateway();
  };

  paint();
  if (withFade) {
    window.scrollTo({ top: 0, behavior: "smooth" });
  }
}

async function signOut() {
  try {
    await api("/api/logout", {});
  } catch (_) {}
  localStorage.removeItem("speako_token");
  localStorage.removeItem("speako_user_cache");
  STATE.token = "";
  window.location.href = "index.html";
}

// =========================================================
// 1. PRIVATE LOGIN & SIGN-UP GATEWAY (/index.html)
// =========================================================
const GOOGLE_CLIENT_ID = "79359271791-9vlm6a8gmtbbv5vpa17frd568le3srfl.apps.googleusercontent.com";
let _hasRenderedLogin = false;
let _gsiInitialized = false;
let _gsiPollTimer = 0;

function renderLoginGateway() {
  const main = document.getElementById("app-main");
  if (!main) return;
  main.classList.toggle("no-reanim", _hasRenderedLogin);
  _hasRenderedLogin = true;

  if (STATE.inviteToken) {
    const inv = STATE.inviteData;
    const roleLabel = inv?.role === "admin" ? "Admin" : "Teacher";
    const isValid = Boolean(inv && inv.status === "pending" && !STATE.inviteError);
    main.innerHTML = `
      <div style="max-width:460px;width:100%;margin:0 auto;" class="anim-up">
        <div style="text-align:center;margin-bottom:20px;">
          ${mascotImg(isValid ? "excited" : "confused", "mascot-login-hero", "Speako Invitation")}
          <div style="display:inline-flex;align-items:center;gap:8px;margin-bottom:4px;">
            <img src="Speako logo.png" alt="Speako" style="width:28px;height:28px;object-fit:contain;" />
            <h1 style="font-size:clamp(24px,5vw,30px);margin:0;">Team Invitation</h1>
          </div>
          <p style="font-size:14.5px;color:var(--muted);margin-top:6px;">
            ${isValid ? `You've been invited to join Speako as a <strong>${esc(roleLabel)}</strong>.` : "Invitation link issue"}
          </p>
        </div>

        <div class="card" style="padding:26px 22px;">
          ${
            !isValid
              ? `
            <div style="text-align:center;padding:8px 0;">
              <span class="pill-tag red" style="margin-bottom:12px;">Invitation Unavailable</span>
              <p style="font-size:14.5px;color:var(--muted);margin-bottom:18px;">${esc(STATE.inviteError || "This invitation link is invalid or has expired.")}</p>
              <a href="index.html" class="btn btn-primary" style="width:100%;">Go to Sign In</a>
            </div>
          `
              : `
            <div style="display:flex;align-items:center;justify-content:space-between;gap:10px;padding:12px 14px;border-radius:14px;background:var(--bg);margin-bottom:16px;flex-wrap:wrap;">
              <div>
                <div style="font-size:12px;color:var(--muted);font-weight:600;">Invited Email</div>
                <div style="font-size:14px;font-weight:700;">${esc(inv.email)}</div>
              </div>
              <span class="role-portal-badge ${esc(inv.role)}">${esc(roleLabel)}</span>
            </div>

            <div id="google-signin-slot" class="google-signin-slot">
              <div class="google-signin-loading">Loading Google Sign-In…</div>
            </div>

            <div class="auth-divider"><span>or set your password</span></div>

            <form onsubmit="handleAcceptInvite(event)" style="display:flex;flex-direction:column;gap:14px;">
              <div>
                <label style="font-size:12.5px;font-weight:600;color:var(--muted);display:block;margin-bottom:6px;">Your Full Name</label>
                <input id="invite-name" type="text" class="input-clean" value="${esc(inv.name || "")}" placeholder="e.g. Kru Fai" autocomplete="name" required />
              </div>
              <div>
                <label style="font-size:12.5px;font-weight:600;color:var(--muted);display:block;margin-bottom:6px;">Create Password (min 6 characters)</label>
                <input id="invite-password" type="password" class="input-clean" placeholder="At least 6 characters" autocomplete="new-password" required minlength="6" />
              </div>
              <button type="submit" class="btn btn-primary btn-lg" style="width:100%;margin-top:4px;">Accept &amp; Open ${esc(roleLabel)} Portal</button>
            </form>
          `
          }
        </div>
      </div>
    `;
    if (isValid) mountGoogleSignInButton();
    return;
  }

  main.innerHTML = `
    <div style="max-width:440px;width:100%;margin:0 auto;" class="anim-up">
      <div style="text-align:center;margin-bottom:20px;">
        ${mascotImg(STATE.authMode === "signup" ? "excited" : "happy", "mascot-login-hero", STATE.authMode === "signup" ? "Speako Mascot Excited" : "Speako Mascot Welcome")}
        <div style="display:inline-flex;align-items:center;gap:8px;margin-bottom:4px;">
          <img src="Speako logo.png" alt="Speako" style="width:28px;height:28px;object-fit:contain;" />
          <h1 style="font-size:clamp(26px,5vw,32px);margin:0;">Speako Portal</h1>
        </div>
        <p style="font-size:14.5px;color:var(--muted);margin-top:6px;">
          ${STATE.authMode === "signup" ? "Create a free account — let's start speaking Thai or English!" : "Sign in or create a free account to pick your class time."}
        </p>
      </div>

      <div class="card" style="padding:26px 22px;">
        <div class="segmented-nav" style="width:100%;margin-bottom:18px;">
          <button class="seg-btn ${STATE.authMode === "signin" ? "active" : ""}" style="flex:1;" onclick="STATE.authMode='signin';renderLoginGateway()">Sign In</button>
          <button class="seg-btn ${STATE.authMode === "signup" ? "active" : ""}" style="flex:1;" onclick="STATE.authMode='signup';renderLoginGateway()">Sign Up</button>
        </div>

        <div id="google-signin-slot" class="google-signin-slot">
          <div class="google-signin-loading">Loading Google Sign-In…</div>
        </div>

        <div class="auth-divider"><span>or continue with email</span></div>

        ${
          STATE.authMode === "signin"
            ? `
          <form onsubmit="handleSignIn(event)" style="display:flex;flex-direction:column;gap:14px;">
            <div>
              <label style="font-size:12.5px;font-weight:600;color:var(--muted);display:block;margin-bottom:6px;">Email Address</label>
              <input id="login-email" type="email" class="input-clean" placeholder="you@example.com" autocomplete="email" required />
            </div>
            <div>
              <label style="font-size:12.5px;font-weight:600;color:var(--muted);display:block;margin-bottom:6px;">Password</label>
              <input id="login-password" type="password" class="input-clean" placeholder="••••••••" autocomplete="current-password" required />
            </div>
            <button type="submit" class="btn btn-primary btn-lg" style="width:100%;margin-top:4px;">Sign In</button>
          </form>
        `
            : `
          <form onsubmit="handleSignUp(event)" style="display:flex;flex-direction:column;gap:14px;">
            <div>
              <label style="font-size:12.5px;font-weight:600;color:var(--muted);display:block;margin-bottom:6px;">Your Name</label>
              <input id="signup-name" type="text" class="input-clean" placeholder="e.g. Sarah Jenkins" autocomplete="name" required />
            </div>
            <div>
              <label style="font-size:12.5px;font-weight:600;color:var(--muted);display:block;margin-bottom:6px;">Email Address</label>
              <input id="signup-email" type="email" class="input-clean" placeholder="sarah@example.com" autocomplete="email" required />
            </div>
            <div>
              <label style="font-size:12.5px;font-weight:600;color:var(--muted);display:block;margin-bottom:6px;">Password (min 6 characters)</label>
              <input id="signup-password" type="password" class="input-clean" placeholder="At least 6 characters" autocomplete="new-password" required minlength="6" />
            </div>
            <button type="submit" class="btn btn-primary btn-lg" style="width:100%;margin-top:4px;">Create Free Account</button>
          </form>
        `
        }

        <div style="margin-top:18px;padding-top:14px;border-top:1px solid var(--line);text-align:center;font-size:12.5px;color:var(--muted);">
          3 free Speako AI lessons ($0, no card needed) · $7 30-min live trial (100% credited back)
        </div>
      </div>
    </div>
  `;

  mountGoogleSignInButton();
}

function mountGoogleSignInButton(attempt = 0) {
  if (_gsiPollTimer) {
    clearTimeout(_gsiPollTimer);
    _gsiPollTimer = 0;
  }
  const slot = document.getElementById("google-signin-slot");
  if (!slot) return;

  if (window.google?.accounts?.id) {
    if (!_gsiInitialized) {
      window.google.accounts.id.initialize({
        client_id: GOOGLE_CLIENT_ID,
        callback: handleGoogleCredentialResponse,
        ux_mode: "popup",
      });
      _gsiInitialized = true;
    }
    const slotWidth = Math.min(348, Math.max(220, Math.floor((slot.clientWidth || 348) - 8)));
    slot.innerHTML = "";
    window.google.accounts.id.renderButton(slot, {
      type: "standard",
      theme: "outline",
      size: "large",
      shape: "pill",
      text: STATE.inviteToken || STATE.authMode === "signup" ? "signup_with" : "continue_with",
      logo_alignment: "left",
      locale: "en",
      width: slotWidth,
    });
    return;
  }

  if (attempt < 45) {
    _gsiPollTimer = setTimeout(() => mountGoogleSignInButton(attempt + 1), 150);
  } else {
    slot.innerHTML = `<div class="google-signin-loading">Google Sign-In unavailable — use email below</div>`;
  }
}

let _walkingLoaderTimer = null;

function stopWalkingLoader() {
  if (_walkingLoaderTimer) {
    clearInterval(_walkingLoaderTimer);
    _walkingLoaderTimer = null;
  }
}

function showWalkingLoader({ badge = "Loading", title = "Kendrick is on the way!", subtitle = "", steps = ["Just a moment..."] } = {}) {
  stopWalkingLoader();
  let stepIdx = 0;
  openModal(`
    <div class="booking-loader-wrap">
      <span class="pill-tag">${esc(badge)}</span>
      <h2 style="font-size:23px;margin-top:10px;color:var(--navy);">${esc(title)}</h2>
      ${subtitle ? `<p style="color:var(--muted);font-size:14px;margin-top:4px;">${subtitle}</p>` : ""}
      <div class="booking-walk-track" aria-hidden="true">
        <img class="booking-walker" src="mascot/cartoon/transparent/walking.png" alt="Kendrick walking" />
      </div>
      <div class="booking-progress-bar"><div class="booking-progress-fill"></div></div>
      <div class="booking-loader-step" id="bookingLoaderStep">${esc(steps[0] || "Loading...")}</div>
      <p style="font-size:12.5px;color:var(--muted);margin-top:6px;">Hang tight—this only takes a moment!</p>
    </div>
  `);
  if (steps.length > 1) {
    _walkingLoaderTimer = setInterval(() => {
      stepIdx = (stepIdx + 1) % steps.length;
      const el = document.getElementById("bookingLoaderStep");
      if (el) el.textContent = steps[stepIdx];
    }, 950);
  }
}

async function handleGoogleCredentialResponse(resp) {
  if (!resp || !resp.credential) {
    showToast("Could not verify your Google account. Please try again.");
    return;
  }
  const qpCourse = new URLSearchParams(window.location.search).get("course");
  const course = qpCourse && qpCourse.toLowerCase() === "english" ? "english" : "thai";
  showWalkingLoader({
    badge: "Signing In",
    title: "Welcome back!",
    subtitle: "Opening your Speako Portal...",
    steps: ["Verifying your Google account...", "Loading your schedule & lessons..."]
  });
  try {
    const payload = { credential: resp.credential };
    if (STATE.inviteToken) payload.invite_token = STATE.inviteToken;
    const res = await api("/api/auth/google", payload);
    localStorage.setItem("speako_token", res.token);
    STATE.token = res.token;
    if (res.is_new && !res.invite_accepted) {
      window.location.href = `student.html?tab=book&course=${course}`;
    } else {
      window.location.href = PORTAL_PAGES[res.user?.role] || "student.html";
    }
  } catch (err) {
    stopWalkingLoader();
    closeModal();
    showToast(err.message || "Could not sign in with Google.");
  }
}

async function handleAcceptInvite(e) {
  e.preventDefault();
  const name = document.getElementById("invite-name")?.value.trim();
  const password = document.getElementById("invite-password")?.value;
  try {
    const res = await api("/api/invite/accept", {
      token: STATE.inviteToken,
      name,
      password,
    });
    localStorage.setItem("speako_token", res.token);
    STATE.token = res.token;
    window.location.href = PORTAL_PAGES[res.user?.role] || "teacher.html";
  } catch (err) {
    showToast(err.message || "Could not accept invitation.");
  }
}

async function handleSignIn(e) {
  e.preventDefault();
  const email = document.getElementById("login-email")?.value.trim();
  const password = document.getElementById("login-password")?.value;
  await performLogin(email, password);
}

async function performLogin(email, password) {
  showWalkingLoader({
    badge: "Signing In",
    title: "Opening your portal...",
    subtitle: "Getting your classes and lessons ready",
    steps: ["Checking your account...", "Loading your Speako schedule..."]
  });
  try {
    const res = await api("/api/login", { email, password });
    localStorage.setItem("speako_token", res.token);
    STATE.token = res.token;
    const target = PORTAL_PAGES[res.user.role] || "student.html";
    window.location.href = target;
  } catch (err) {
    stopWalkingLoader();
    closeModal();
    showToast(err.message);
  }
}

async function handleSignUp(e) {
  e.preventDefault();
  const name = document.getElementById("signup-name")?.value.trim();
  const email = document.getElementById("signup-email")?.value.trim();
  const password = document.getElementById("signup-password")?.value;
  const qpCourse = new URLSearchParams(window.location.search).get("course");
  const course = qpCourse && qpCourse.toLowerCase() === "english" ? "english" : "thai";
  showWalkingLoader({
    badge: "Creating Account",
    title: "Welcome to Speako!",
    subtitle: "Setting up your personal student portal",
    steps: ["Creating your student profile...", "Preparing your booking calendar..."]
  });
  try {
    const res = await api("/api/signup", { name, email, password });
    localStorage.setItem("speako_token", res.token);
    STATE.token = res.token;
    window.location.href = `student.html?tab=book&course=${course}`;
  } catch (err) {
    stopWalkingLoader();
    closeModal();
    showToast(err.message);
  }
}

// =========================================================
// 2. STUDENT PORTAL (/student.html)
//    Strictly Private to the Logged-In Student:
//    - My Schedule & Timetable
//    - Book a Private 1-on-1 Class
//    - Class Details & Interactive Slides
//    - Credits, Packages & Refunds
// =========================================================
function renderStudentPortal(main) {
  if (STATE.tab === "schedule") renderStudentSchedule(main);
  else if (STATE.tab === "book") renderStudentBooking(main);
  else if (STATE.tab === "lessons") renderStudentLessons(main);
  else if (STATE.tab === "credits") renderStudentCredits(main);
}

function renderStudentSchedule(main) {
  const u = STATE.user;
  const upcoming = STATE.bookings.filter((b) => b.status === "confirmed");
  const past = STATE.bookings.filter((b) => b.status !== "confirmed");
  const nextClass = upcoming[0] || null;
  const teacher = STATE.teachers.find((t) => t.id === STATE.scheduleTeacherId) || STATE.teachers[0] || {
    id: "teacher-piya",
    name: "Kendrick",
    title: "Founder & Lead Thai / English Teacher",
    avatar: "portrait.png",
    availability: {},
  };

  const cd = nextClass ? getLessonCountdown(nextClass.date_str, nextClass.time_slot) : null;
  const isUrgentOrLive = cd && (cd.state === "soon" || cd.state === "live");
  const nextLessonObj = nextClass ? getLessonObj(nextClass.course_id, nextClass.lesson_number) : null;
  const lessonGoal = nextClass ? getLessonGoalText(nextClass.course_id, nextClass.lesson_number) : "";
  const totalCourseLessons = 8;
  const currentLessonNum = nextClass ? Math.min(totalCourseLessons, Math.max(1, Number(nextClass.lesson_number) || 1)) : 1;
  const progressRatio = (currentLessonNum / totalCourseLessons).toFixed(2);
  const hasEmptyCredit = (u.thai_credits || 0) <= 0 || (u.english_credits || 0) <= 0;
  const allPrepDone = PREP_CHECKLIST_ITEMS.every((_, idx) => !!STATE.prepChecklist[idx]);
  const nextCardMood = isUrgentOrLive ? "excited" : allPrepDone ? "determined" : "writing";

  main.innerHTML = `
    <div class="page-hero">
      <div>
        <span class="pill-tag">🔒 Private Portal</span>
        <h1 style="margin-top:8px;">Hi, ${esc(u.name.split(" ")[0])}.</h1>
        <p>Your private 1-on-1 schedule, timetable, and class credits.</p>
      </div>
      <div style="display:flex;gap:10px;flex-wrap:wrap;">
        <button class="btn btn-ghost" onclick="switchTab('credits')">Credits</button>
        <button class="btn btn-primary" onclick="switchTab('book')">+ Book</button>
      </div>
    </div>

    <!-- Top Bento: Next Class + Remaining Credits -->
    <div class="bento-grid anim-up">
      ${
        nextClass
          ? `
        <div class="card next-class-card">
          <div>
            <div style="display:flex;justify-content:space-between;align-items:center;gap:10px;flex-wrap:wrap;">
              <span class="pill-tag dark"><span class="live-dot"></span> Next Class · ${esc(formatConsistentDateTime(nextClass.date_str, nextClass.time_slot))}</span>
              ${
                cd && cd.label
                  ? `<span id="next-class-countdown" class="np-countdown ${cd.state === "soon" ? "soon" : cd.state === "live" ? "live" : ""}">${esc(cd.label)}</span>`
                  : ""
              }
            </div>
            <div class="mascot-card-row" style="margin-top:14px;">
              <div class="mascot-card-copy">
                <h2 style="font-size:26px;">Lesson ${nextClass.lesson_number}: ${esc(nextClass.lesson_title)}</h2>
                ${lessonGoal ? `<p class="np-goal">${esc(lessonGoal)}</p>` : ""}
                <p style="color:rgba(255,255,255,0.78);font-size:14px;margin-top:8px;">
                  ${esc(nextClass.course_title)} · Teacher: <strong>${esc(nextClass.teacher_name)}</strong>
                </p>
              </div>
              ${mascotImg(nextCardMood, "mascot-card-figure", "Speako Study Buddy")}
            </div>

            <!-- Course Progress Bar -->
            <div class="np-progress">
              <div class="np-progress-label">
                <span>Lesson ${currentLessonNum} of ${totalCourseLessons}</span>
                <span>${Math.round((currentLessonNum / totalCourseLessons) * 100)}%</span>
              </div>
              <div class="np-progress-track">
                <div class="np-progress-fill" style="--p:${progressRatio};"></div>
              </div>
            </div>

            <!-- 3-Item Prep Checklist -->
            <ul class="np-checklist">
              ${PREP_CHECKLIST_ITEMS.map((item, idx) => {
                const done = !!STATE.prepChecklist[idx];
                return `
                  <li>
                    <button type="button" class="np-check ${done ? "done" : ""}" onclick="togglePrepChecklist(${idx})">
                      <span class="box">${done ? `<span>✓</span>` : ""}</span>
                      <span class="label">${esc(item)}</span>
                    </button>
                  </li>
                `;
              }).join("")}
            </ul>
          </div>

          <div style="display:flex;flex-wrap:wrap;gap:10px;margin-top:22px;align-items:center;">
            ${
              nextClass.meeting_link
                ? `<a href="${esc(nextClass.meeting_link)}" target="_blank" rel="noopener" class="btn ${isUrgentOrLive ? "btn-primary btn-join-active" : "btn-white"}">Join Google Meet ↗</a>`
                : `<span class="pill-tag dark" style="border:1px solid rgba(255,255,255,0.28);">⏳ Meet link pending Calendar sync</span>`
            }
            ${
              nextLessonObj?.slideDeckUrl
                ? `<button class="btn btn-outline" onclick="openSlideDeck('${esc(nextLessonObj.slideDeckUrl)}','Lesson ${nextClass.lesson_number}: ${esc(nextClass.lesson_title)}')">Slides ↗</button>`
                : ""
            }
            <button class="btn btn-outline" onclick="openStudentRescheduleModal('${esc(nextClass.id)}')">Reschedule</button>
            <button class="btn btn-outline" onclick="openStudentLessonDetail('${esc(nextClass.course_id)}', ${nextClass.lesson_number})">Details</button>
          </div>
        </div>
      `
          : `
        <div class="card next-class-card">
          <div class="mascot-card-row">
            <div class="mascot-card-copy">
              <span class="pill-tag dark">Private 1-on-1</span>
              <h2 style="font-size:26px;margin-top:14px;">No upcoming class</h2>
              <p style="color:rgba(255,255,255,0.78);font-size:14.5px;margin-top:8px;max-width:460px;">
                Pick any open time slot on ${esc(teacher.name)}'s live weekly schedule to book your next lesson.
              </p>
            </div>
            ${mascotImg("curious", "mascot-card-figure", "Curious Speako Mascot")}
          </div>
          <div style="margin-top:22px;display:flex;gap:10px;flex-wrap:wrap;">
            <button class="btn btn-primary" onclick="switchTab('book')">Book →</button>
            <button class="btn btn-outline" onclick="switchTab('lessons')">Lessons</button>
          </div>
        </div>
      `
      }

      <!-- Right Column: Empty-Credit Banner + Credits Summary -->
      <div style="display:flex;flex-direction:column;gap:14px;">
        ${
          hasEmptyCredit
            ? `
          <div class="credit-banner">
            <div style="display:flex;align-items:center;gap:10px;flex:1;min-width:180px;">
              ${mascotImg("sad", "mascot-inline-sm", "Low Credits Mascot")}
              <span><span class="dot"></span>You have no credits left. Top up to book your next lesson.</span>
            </div>
            <button class="btn btn-primary btn-sm" onclick="switchTab('credits')">Top Up</button>
          </div>
        `
            : ""
        }
        <div class="card" style="flex:1;display:flex;flex-direction:column;justify-content:space-between;">
          <div>
            <div style="display:flex;justify-content:space-between;align-items:center;">
              <span style="font-size:12.5px;font-weight:700;text-transform:uppercase;letter-spacing:0.05em;color:var(--muted);">Credits</span>
              <button class="btn btn-ghost btn-sm" onclick="switchTab('credits')">+ Top Up</button>
            </div>
            <div class="grid-2" style="margin-top:16px;gap:12px;">
              <div style="padding:16px;border-radius:16px;background:rgba(255,255,255,0.55);">
                <div style="font-size:12px;font-weight:600;color:var(--muted);">🇹🇭 Thai</div>
                <div style="font-size:32px;font-weight:800;font-family:var(--font-display);margin-top:4px;color:var(--navy);">${u.thai_credits}</div>
                <div style="font-size:11.5px;color:var(--muted);">remaining</div>
              </div>
              <div style="padding:16px;border-radius:16px;background:rgba(255,255,255,0.55);">
                <div style="font-size:12px;font-weight:600;color:var(--muted);">🇬🇧 English</div>
                <div style="font-size:32px;font-weight:800;font-family:var(--font-display);margin-top:4px;color:var(--teal-dark);">${u.english_credits}</div>
                <div style="font-size:11.5px;color:var(--muted);">remaining</div>
              </div>
            </div>
          </div>
          <div style="margin-top:16px;padding-top:14px;border-top:1px solid var(--line);display:flex;align-items:center;justify-content:space-between;font-size:13px;">
            <div style="display:flex;align-items:center;gap:10px;">
              <div class="avatar-circle has-photo" style="width:32px;height:32px;">
                <img src="${esc(teacher.avatar || "portrait.png")}" alt="${esc(teacher.name)}" />
              </div>
              <span style="color:var(--muted);">Teacher: <strong style="color:var(--ink);">${esc(teacher.name)}</strong></span>
            </div>
            <span class="pill-tag">1-on-1</span>
          </div>
        </div>
      </div>
    </div>

    <!-- Upcoming Bookings List -->
    <div style="margin-bottom:36px;" class="anim-up">
      <div style="display:flex;justify-content:space-between;align-items:baseline;margin-bottom:14px;flex-wrap:wrap;gap:8px;">
        <h3 style="font-size:20px;">Upcoming (${upcoming.length})</h3>
        <span class="tz-note">Bangkok time (UTC+7)</span>
      </div>
      ${
        upcoming.length === 0
          ? `<div class="card mascot-empty-state">
              ${mascotImg("thinking", "", "Thinking Speako Mascot")}
              <div style="font-weight:700;color:var(--navy);font-size:15px;">No upcoming bookings yet</div>
              <div style="font-size:13.5px;color:var(--muted);">Tap any teal <strong>+ Open</strong> slot below or book a lesson whenever you're ready.</div>
            </div>`
          : `
        <div class="list-group">
          ${upcoming
            .map((b) => {
              const db = parseDateBadge(b.date_str);
              const isConfirming = STATE.confirmCancelBookingId === b.id;
              const bkLesson = getLessonObj(b.course_id, b.lesson_number);
              return `
              <div class="list-row">
                <div style="display:flex;align-items:center;gap:16px;">
                  <div class="date-badge">
                    <span class="m">${esc(db.m)}</span>
                    <span class="d">${esc(db.d)}</span>
                  </div>
                  <div>
                    <div style="display:flex;align-items:center;gap:8px;flex-wrap:wrap;">
                      <span class="pill-tag">${b.course_id === "thai" ? "🇹🇭 Thai" : "🇬🇧 English"}</span>
                      <strong style="font-size:15.5px;">Lesson ${b.lesson_number}: ${esc(b.lesson_title)}</strong>
                    </div>
                    <div style="font-size:13px;color:var(--muted);margin-top:4px;">
                      <strong>${esc(formatConsistentDateTime(b.date_str, b.time_slot))}</strong> · ${esc(b.teacher_name)}
                    </div>
                  </div>
                </div>
                ${
                  isConfirming
                    ? `
                  <div class="cancel-confirm">
                    ${mascotImg("crying", "mascot-inline-xs", "Sad Cancel Mascot")}
                    <span>Cancel this lesson? You’ll get 1 credit back.</span>
                    <button class="btn btn-primary btn-sm" style="background:var(--coral);border-color:transparent;" onclick="studentCancelBooking('${esc(b.id)}')">Yes, cancel</button>
                    <button class="btn btn-outline btn-sm" onclick="STATE.confirmCancelBookingId='';renderCurrentPortal(false)">Keep</button>
                  </div>
                `
                    : `
                  <div class="upcoming-actions">
                    ${renderMeetBadge(b)}
                    ${
                      bkLesson?.slideDeckUrl
                        ? `<button class="btn btn-outline btn-sm" onclick="openSlideDeck('${esc(bkLesson.slideDeckUrl)}','Lesson ${b.lesson_number}: ${esc(b.lesson_title)}')">Slides</button>`
                        : ""
                    }
                    <button class="btn btn-outline btn-sm" onclick="openStudentRescheduleModal('${esc(b.id)}')">Reschedule</button>
                    <button class="btn btn-outline btn-sm" onclick="openStudentLessonDetail('${esc(b.course_id)}', ${b.lesson_number})">Details</button>
                    <button type="button" class="link-cancel" onclick="STATE.confirmCancelBookingId='${esc(b.id)}';renderCurrentPortal(false)">Cancel</button>
                  </div>
                `
                }
              </div>
            `;
            })
            .join("")}
        </div>
      `
      }
    </div>

    <!-- Interactive Weekly Timetable & Teacher Availability Matcher -->
    <div style="margin-bottom:36px;" class="anim-up">
      <div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:14px;flex-wrap:wrap;gap:10px;">
        <div>
          <h3 style="font-size:20px;">My Weekly Timetable &amp; ${esc(teacher.name)}'s Open Slots</h3>
          <p style="font-size:13.5px;color:var(--muted);">Click any teal <strong>+ Open</strong> slot to book your private 1-on-1 lesson at that time.</p>
        </div>
        <div style="display:flex;gap:12px;font-size:12.5px;align-items:center;flex-wrap:wrap;">
          ${
            STATE.teachers.length > 1
              ? `<select class="input-clean" style="width:auto;min-height:36px;padding:6px 12px;font-size:13px;" onchange="STATE.scheduleTeacherId=this.value;renderCurrentPortal(false)">
                  ${STATE.teachers.map((t) => `<option value="${esc(t.id)}" ${t.id === teacher.id ? "selected" : ""}>${esc(t.name)}</option>`).join("")}
                </select>`
              : ""
          }
          <span><span style="display:inline-block;width:10px;height:10px;border-radius:3px;background:var(--navy);margin-right:5px;"></span>My Booked Class</span>
          <span><span style="display:inline-block;width:10px;height:10px;border-radius:3px;background:var(--teal);margin-right:5px;"></span>Open Slot</span>
        </div>
      </div>
      ${renderStudentWeeklyTimetable(teacher)}
    </div>

    <!-- Completed & Cancelled Class History + Teacher Feedback -->
    ${
      past.length > 0
        ? `
      <div class="anim-up">
        <h3 style="font-size:20px;margin-bottom:14px;">Past &amp; Cancelled Classes (${past.length})</h3>
        <div class="list-group">
          ${past
            .map((b) => {
              const db = parseDateBadge(b.date_str);
              const bkLesson = getLessonObj(b.course_id, b.lesson_number);
              return `
              <div class="list-row">
                <div style="display:flex;align-items:center;gap:16px;">
                  <div class="date-badge" style="opacity:0.7;">
                    <span class="m">${esc(db.m)}</span>
                    <span class="d">${esc(db.d)}</span>
                  </div>
                  <div>
                    <div style="display:flex;align-items:center;gap:8px;flex-wrap:wrap;">
                      <strong style="font-size:15px;">Lesson ${b.lesson_number}: ${esc(b.lesson_title)}</strong>
                      <span class="pill-tag ${b.status === "completed" ? "" : "red"}">${esc(b.status)}</span>
                    </div>
                    <div style="font-size:13px;color:var(--muted);margin-top:3px;">
                      ${esc(formatConsistentDateTime(b.date_str, b.time_slot))} · Teacher: ${esc(b.teacher_name)}
                    </div>
                    ${
                      b.teacher_feedback
                        ? `<div style="margin-top:8px;padding:8px 12px;border-radius:10px;background:var(--teal-soft);color:var(--navy);font-size:13px;"><strong>Teacher Note:</strong> ${esc(b.teacher_feedback)}</div>`
                        : ""
                    }
                  </div>
                </div>
                <div style="display:flex;gap:8px;align-items:center;flex-wrap:wrap;">
                  ${
                    bkLesson?.slideDeckUrl
                      ? `<button class="btn btn-outline btn-sm" onclick="openSlideDeck('${esc(bkLesson.slideDeckUrl)}','Lesson ${b.lesson_number}: ${esc(b.lesson_title)}')">Slides</button>`
                      : ""
                  }
                  <button class="btn btn-outline btn-sm" onclick="openStudentLessonDetail('${esc(b.course_id)}', ${b.lesson_number})">Details</button>
                </div>
              </div>
            `;
            })
            .join("")}
        </div>
      </div>
    `
        : ""
    }
    ${window.SPEAKO_FEATURES ? window.SPEAKO_FEATURES.renderDashboardGamification() : ""}
    ${window.SPEAKO_FEATURES ? window.SPEAKO_FEATURES.renderMascotAndTopicsCard() : ""}
    ${window.SPEAKO_FEATURES ? window.SPEAKO_FEATURES.renderSocialCard() : ""}
  `;
}

function togglePrepChecklist(idx) {
  STATE.prepChecklist[idx] = !STATE.prepChecklist[idx];
  renderCurrentPortal(false);
  const doneCount = PREP_CHECKLIST_ITEMS.filter((_, i) => !!STATE.prepChecklist[i]).length;
  if (STATE.prepChecklist[idx]) {
    if (doneCount === PREP_CHECKLIST_ITEMS.length) {
      setMascotMood("excited", "พร้อมเรียนแล้ว! (phróm rian láew!)", "All prepped — you're ready for class!");
    } else {
      setMascotMood("proud", "เก่งมาก! (gèng mâak!)", `${doneCount}/${PREP_CHECKLIST_ITEMS.length} prep steps checked off!`);
    }
  }
}

function renderStudentWeeklyTimetable(teacher) {
  const days = getUpcomingDays(7, 0);
  const nowKey = getBangkokNowKey();
  const hourSet = new Set();
  for (const d of days) {
    for (const hr of getTeacherSlotsForDate(teacher, d.dateStr, d.dow)) {
      hourSet.add(hr);
    }
    for (const bk of STATE.bookings) {
      if (bk.date_str === d.dateStr && bk.status === "confirmed" && bk.time_slot) {
        hourSet.add(bk.time_slot);
      }
    }
  }
  const hours = hourSet.size > 0
    ? Array.from(hourSet).sort()
    : ["09:00", "10:00", "11:00", "14:00", "15:00", "16:00", "19:00", "20:00"];

  let html = `<div class="timetable-wrap"><div class="tt-grid">`;
  html += `<div class="tt-cell tt-head">UTC+7</div>`;
  for (const d of days) {
    html += `<div class="tt-cell tt-head"><span>${esc(d.dow)}</span><strong>${esc(d.monthShort)} ${d.dom}</strong></div>`;
  }

  for (const hr of hours) {
    html += `<div class="tt-cell" style="font-weight:600;color:var(--muted);background:#FAFAFC;">${hr}</div>`;
    for (const d of days) {
      const myBk = STATE.bookings.find(
        (b) => b.date_str === d.dateStr && b.time_slot === hr && b.status === "confirmed"
      );
      const slotUnavailable = STATE.busy.some(
        (b) => b.teacher_id === teacher.id && b.date_str === d.dateStr && b.time_slot === hr
      );
      const teacherOpen = getTeacherSlotsForDate(teacher, d.dateStr, d.dow).includes(hr);
      const isFuture = `${d.dateStr}T${hr}` > nowKey;

      if (myBk) {
        html += `<div class="tt-cell"><div class="tt-chip-booked" onclick="openStudentLessonDetail('${esc(myBk.course_id)}', ${myBk.lesson_number})" title="Lesson ${myBk.lesson_number}: ${esc(myBk.lesson_title)}">My Class · L${myBk.lesson_number}</div></div>`;
      } else if (teacherOpen && !slotUnavailable && isFuture) {
        html += `<div class="tt-cell"><button class="tt-chip-open" onclick="jumpToBookSlot('${d.dateStr}','${hr}','${esc(teacher.id)}')">+ Open</button></div>`;
      } else {
        // Strictly private: never expose other students' bookings
        html += `<div class="tt-cell"><span style="color:var(--line-strong);">—</span></div>`;
      }
    }
  }
  html += `</div></div>`;
  return html;
}

function jumpToBookSlot(dateStr, timeSlot, teacherId = "") {
  if (teacherId) STATE.bookTeacherId = teacherId;
  STATE.bookSelectedDate = dateStr;
  STATE.bookSelectedTime = timeSlot;
  switchTab("book");
}

const PORTAL_WEB3FORMS_KEY = "80eb59e8-9b95-46ba-9c0d-8c84d49e4889";

function dispatchEmailFallback(res) {
  if (!res || res.email_sent || !res.email_payload) return;
  const p = res.email_payload;
  try {
    fetch("https://api.web3forms.com/submit", {
      method: "POST",
      keepalive: true,
      headers: { "Content-Type": "application/json", Accept: "application/json" },
      body: JSON.stringify({
        access_key: PORTAL_WEB3FORMS_KEY,
        from_name: "Speako Languages Portal",
        botcheck: "",
        ...p,
      }),
    }).catch(() => {});
  } catch (_) {}
}

function selectBookingTimeSlot(slot) {
  STATE.bookSelectedTime = slot;
  document.querySelectorAll(".time-grid .time-pill").forEach((btn) => {
    btn.classList.toggle("selected", btn.dataset.slot === slot);
  });
  const sumEl = document.getElementById("summary-selected-time");
  if (sumEl) sumEl.textContent = `${slot} (${STATE.bookDurationMin || 60} min · GMT+7)`;
}

async function studentCancelBooking(bookingId) {
  const bk = STATE.bookings.find((b) => b.id === bookingId);
  showWalkingLoader({
    badge: "Cancelling Class",
    title: "Updating your schedule...",
    subtitle: bk ? `<strong>Lesson ${bk.lesson_number}: ${esc(bk.lesson_title)}</strong> · ${esc(bk.date_str)} at ${esc(bk.time_slot)}` : "",
    steps: [
      "Cancelling your private time slot...",
      "Updating Google Calendar & refunding credit...",
      "Notifying Kendrick..."
    ]
  });
  try {
    STATE.confirmCancelBookingId = "";
    const res = await api("/api/booking/update", { booking_id: bookingId, action: "cancel" });
    stopWalkingLoader();
    closeModal();
    if (res.user && STATE.portal === "student") {
      STATE.user = res.user;
      updateTopNavbar();
    }
    dispatchEmailFallback(res);
    await refreshState();
    renderCurrentPortal(false);
    showToast(
      res.credit_refunded > 0
        ? "Class cancelled — +1 credit refunded automatically!"
        : "Class cancelled — Calendar event updated."
    );
    setMascotMood("relaxed", "ไม่เป็นไรครับ (mâi bpen rai)", "Class updated — rebook anytime!");
  } catch (err) {
    stopWalkingLoader();
    closeModal();
    showToast(err.message);
  }
}

function openStudentRescheduleModal(bookingId) {
  const bk = STATE.bookings.find((b) => b.id === bookingId);
  if (!bk) return;
  const teacher = STATE.teachers.find((t) => t.id === bk.teacher_id) || STATE.teachers[0] || { availability: {} };
  const days = getUpcomingDays(14, 0);
  const availDays = days.map((d) => {
    const open = getOpenSlotsForDate(teacher, d.dateStr, d.dow, bk.id);
    return { ...d, open };
  });
  const firstDay = availDays.find((d) => d.dateStr === bk.date_str && d.open.length) || availDays.find((d) => d.open.length) || availDays[0];
  window._reschedAvail = availDays;
  openModal(`
    <div>
      <div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:12px;">
        <span class="pill-tag">📅 Reschedule 1-on-1 Class</span>
        <button class="btn btn-ghost btn-sm" onclick="closeModal()">✕ Close</button>
      </div>
      <h2 style="font-size:22px;">Move Lesson ${bk.lesson_number}: ${esc(bk.lesson_title)}</h2>
      <p style="font-size:13.5px;color:var(--muted);margin-top:4px;margin-bottom:16px;">
        Current slot: <strong>${esc(bk.date_str)} at ${esc(bk.time_slot)} (GMT+7)</strong>. Google Calendar &amp; your Meet link update automatically.
      </p>
      <div style="display:flex;flex-direction:column;gap:12px;">
        <div>
          <label style="font-size:12px;font-weight:700;color:var(--muted);display:block;margin-bottom:6px;">New Date</label>
          <select id="resched-date" class="input-clean" onchange="syncRescheduleTimeSelect('${esc(bk.id)}')">
            ${availDays
              .filter((d) => d.open.length > 0)
              .map((d) => `<option value="${esc(d.dateStr)}" ${d.dateStr === firstDay.dateStr ? "selected" : ""}>${esc(d.fullLabel)} (${d.open.length} open)</option>`)
              .join("")}
          </select>
        </div>
        <div>
          <label style="font-size:12px;font-weight:700;color:var(--muted);display:block;margin-bottom:6px;">New Time Slot (Bangkok UTC+7)</label>
          <select id="resched-time" class="input-clean">
            ${(firstDay?.open || []).map((s) => `<option value="${esc(s)}">${esc(s)} (${bk.duration_min || 60} min · GMT+7)</option>`).join("")}
          </select>
        </div>
        <button class="btn btn-primary btn-lg" onclick="submitStudentReschedule('${esc(bk.id)}')">Save New Date &amp; Time</button>
      </div>
    </div>
  `);
}

function syncRescheduleTimeSelect() {
  const dVal = document.getElementById("resched-date")?.value;
  const tEl = document.getElementById("resched-time");
  if (!tEl || !window._reschedAvail) return;
  const found = window._reschedAvail.find((d) => d.dateStr === dVal);
  tEl.innerHTML = (found?.open || []).map((s) => `<option value="${esc(s)}">${esc(s)} (GMT+7)</option>`).join("");
}

async function submitStudentReschedule(bookingId) {
  const date_str = document.getElementById("resched-date")?.value;
  const time_slot = document.getElementById("resched-time")?.value;
  if (!date_str || !time_slot) return showToast("Please pick a date and open time slot.");
  showWalkingLoader({
    badge: "Rescheduling Class",
    title: "Moving your class...",
    subtitle: `New time: <strong>${esc(date_str)} at ${esc(time_slot)}</strong>`,
    steps: [
      "Reserving your new time slot...",
      "Updating your Google Calendar & Meet link...",
      "Notifying Kendrick..."
    ]
  });
  try {
    const res = await api("/api/booking/update", {
      booking_id: bookingId,
      action: "reschedule",
      date_str,
      time_slot,
      timezone: STATE.user?.timezone || "Thailand (GMT+7)",
    });
    stopWalkingLoader();
    dispatchEmailFallback(res);
    closeModal();
    await refreshState();
    renderCurrentPortal(false);
    showToast(`Rescheduled to ${date_str} at ${time_slot}!`);
  } catch (err) {
    stopWalkingLoader();
    closeModal();
    showToast(err.message);
  }
}

// ---------------- STUDENT: BOOK A PRIVATE CLASS ----------------
function renderStudentBooking(main) {
  const teacher = STATE.teachers.find((t) => t.id === STATE.bookTeacherId) || STATE.teachers[0] || {
    id: "teacher-piya",
    name: "Kendrick",
    title: "Founder & Lead Thai / English Teacher",
    bio: "Live 1-on-1 Thai and English lessons tailored to your pace.",
    avatar: "portrait.png",
    availability: {},
  };
  const course = getCourse(STATE.bookCourseId);
  const lessons = course?.lessons || [];
  const days = getUpcomingDays(7, STATE.bookDateOffset).map((d) => ({
    ...d,
    openSlots: getOpenSlotsForDate(teacher, d.dateStr, d.dow),
  }));
  if (!days.some((d) => d.dateStr === STATE.bookSelectedDate)) {
    const firstWithOpen = days.find((d) => d.openSlots.length > 0);
    STATE.bookSelectedDate = (firstWithOpen || days[0]).dateStr;
  }
  const selectedDayObj = days.find((d) => d.dateStr === STATE.bookSelectedDate) || days[0];
  const openSlots = selectedDayObj.openSlots || [];
  if (openSlots.length && !openSlots.includes(STATE.bookSelectedTime)) {
    STATE.bookSelectedTime = openSlots[0];
  } else if (!openSlots.length) {
    STATE.bookSelectedTime = "";
  }

  const creditsForCourse =
    STATE.bookCourseId === "thai" ? STATE.user.thai_credits : STATE.user.english_credits;
  const allPkgsForCourse = window.SPEAKO_DATA?.pricing?.[STATE.bookCourseId] || [];
  const pkgsForCourse = allPkgsForCourse.filter(
    (p) => String(p.id || "").endsWith("-trial") || Number(p.durationMin || 60) === Number(STATE.bookDurationMin || 60)
  );
  const selectedLessonObj = lessons.find((l) => l.number === STATE.bookLessonNum) || lessons[0] || {
    number: 1,
    title: "Lesson 1",
    goal: "",
  };

  main.innerHTML = `
    <div class="page-hero">
      <div>
        <span class="pill-tag">1-on-1 Private Booking</span>
        <h1 style="margin-top:8px;">Book Your Private Class</h1>
        <p>Choose your course, lesson topic, and preferred time with ${esc(teacher.name)}.</p>
      </div>
    </div>

    <!-- Meet Your Teacher Card -->
    <div class="card anim-up" style="margin-bottom:24px;">
      <div style="display:flex;justify-content:space-between;align-items:center;flex-wrap:wrap;gap:16px;">
        <div style="display:flex;align-items:center;gap:18px;">
          <div class="teacher-photo-frame">
            <img src="${esc(teacher.avatar || "portrait.png")}" alt="${esc(teacher.name)}" />
          </div>
          <div>
            <div style="display:flex;align-items:center;gap:8px;flex-wrap:wrap;">
              <span class="pill-tag">Your Teacher</span>
              <span style="font-size:13px;font-weight:600;color:var(--amber);">★★★★★ 5.0</span>
            </div>
            <h3 style="font-size:22px;margin-top:4px;">${esc(teacher.name)}</h3>
            <p style="font-size:13.5px;color:var(--muted);max-width:560px;margin-top:2px;">${esc(teacher.bio)}</p>
          </div>
        </div>
        ${
          STATE.teachers.length > 1
            ? `
          <div>
            <label style="font-size:12px;font-weight:600;color:var(--muted);display:block;margin-bottom:4px;">Choose Teacher</label>
            <select class="input-clean" onchange="STATE.bookTeacherId=this.value;renderCurrentPortal(false)">
              ${STATE.teachers
                .map(
                  (t) =>
                    `<option value="${esc(t.id)}" ${t.id === teacher.id ? "selected" : ""}>${esc(t.name)} — ${esc(t.title)}</option>`
                )
                .join("")}
            </select>
          </div>
        `
            : `<span class="pill-tag">🔒 1-on-1 Private Session</span>`
        }
      </div>
    </div>

    <div class="bento-grid anim-up">
      <!-- Left: Course, Lesson, Date & Time -->
      <div class="card" style="display:flex;flex-direction:column;gap:24px;">
        <!-- 1. Choose Language Course -->
        <div>
          <label style="font-size:12.5px;font-weight:700;text-transform:uppercase;letter-spacing:0.05em;color:var(--muted);display:block;margin-bottom:10px;">
            1. Choose Course &amp; Session Length
          </label>
          <div class="choice-pills">
            <button type="button" class="choice-card ${STATE.bookCourseId === "thai" ? "selected" : ""}" onclick="STATE.bookCourseId='thai';STATE.bookSelectedPackageId='';renderCurrentPortal(false)">
              <div>
                <div style="font-weight:700;font-size:15px;">🇹🇭 Basic Thai</div>
                <div style="font-size:12.5px;color:var(--muted);">Daily &amp; Survival Speaking (8 Lessons)</div>
              </div>
              <span class="pill-tag">${STATE.user.thai_credits} credits</span>
            </button>
            <button type="button" class="choice-card ${STATE.bookCourseId === "english" ? "selected" : ""}" onclick="STATE.bookCourseId='english';STATE.bookSelectedPackageId='';renderCurrentPortal(false)">
              <div>
                <div style="font-weight:700;font-size:15px;">🇬🇧 Basic English</div>
                <div style="font-size:12.5px;color:var(--muted);">Daily Conversation &amp; Intro (8 Lessons)</div>
              </div>
              <span class="pill-tag">${STATE.user.english_credits} credits</span>
            </button>
          </div>
          <div class="segmented-nav" style="margin-top:12px;">
            <button type="button" class="seg-btn ${Number(STATE.bookDurationMin || 60) === 60 ? "active" : ""}" onclick="STATE.bookDurationMin=60;STATE.bookSelectedPackageId='';renderCurrentPortal(false)">60 Minutes (Full Session)</button>
            <button type="button" class="seg-btn ${Number(STATE.bookDurationMin || 60) === 30 ? "active" : ""}" onclick="STATE.bookDurationMin=30;STATE.bookSelectedPackageId='';renderCurrentPortal(false)">30 Minutes (Focus Session)</button>
          </div>
        </div>

        <!-- 2. Choose Lesson Topic -->
        <div>
          <label style="font-size:12.5px;font-weight:700;text-transform:uppercase;letter-spacing:0.05em;color:var(--muted);display:block;margin-bottom:8px;">
            2. Select Lesson Topic (Lessons 1–8)
          </label>
          <select class="input-clean" onchange="STATE.bookLessonNum=Number(this.value);renderCurrentPortal(false)">
            ${lessons
              .map(
                (l) =>
                  `<option value="${l.number}" ${l.number === STATE.bookLessonNum ? "selected" : ""}>Lesson ${l.number}: ${esc(l.title)} — ${esc(l.goal)}</option>`
              )
              .join("")}
          </select>
        </div>

        <!-- 3. Select Date -->
        <div>
          <div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:10px;">
            <label style="font-size:12.5px;font-weight:700;text-transform:uppercase;letter-spacing:0.05em;color:var(--muted);">
              3. Pick a Date
            </label>
            <div style="display:flex;gap:6px;">
              <button type="button" class="btn btn-ghost btn-sm" ${STATE.bookDateOffset <= 0 ? "disabled" : ""} onclick="STATE.bookDateOffset=Math.max(0,STATE.bookDateOffset-7);renderCurrentPortal(false)">← Prev</button>
              <button type="button" class="btn btn-ghost btn-sm" onclick="STATE.bookDateOffset+=7;renderCurrentPortal(false)">Next 7 Days →</button>
            </div>
          </div>
          <div class="date-strip">
            ${days
              .map(
                (d) => `
              <button type="button" class="day-pill ${d.dateStr === STATE.bookSelectedDate ? "selected" : ""} ${d.openSlots.length === 0 ? "no-slots" : ""}" onclick="STATE.bookSelectedDate='${d.dateStr}';renderCurrentPortal(false)">
                <div class="dow">${esc(d.dow)}</div>
                <div class="dom">${d.dom}</div>
                <div class="dow" style="font-size:10px;">${esc(d.monthShort)}</div>
                <div class="day-slot-count">${d.openSlots.length > 0 ? `${d.openSlots.length} open` : "Off"}</div>
              </button>
            `
              )
              .join("")}
          </div>
        </div>

        <!-- 4. Select Teacher Available Time Slot -->
        <div>
          <label style="font-size:12.5px;font-weight:700;text-transform:uppercase;letter-spacing:0.05em;color:var(--muted);display:block;margin-bottom:10px;">
            4. Available Time Slots (${esc(selectedDayObj.fullLabel)} · ${openSlots.length} open · Bangkok GMT+7)
          </label>
          ${
            openSlots.length === 0
              ? `<div style="padding:18px;border-radius:14px;background:var(--bg);color:var(--muted);font-size:14px;">No open slots left on ${esc(selectedDayObj.fullLabel)}. Please select another highlighted day above.</div>`
              : `
            <div class="time-grid">
              ${openSlots
                .map((slot) => {
                  const isSelected = STATE.bookSelectedTime === slot;
                  return `
                  <button type="button" class="time-pill ${isSelected ? "selected" : ""}" data-slot="${slot}" onclick="selectBookingTimeSlot('${slot}')">
                    <div>${slot}</div>
                    <div style="font-size:11px;font-weight:500;opacity:0.75;margin-top:2px;">${esc(formatSlotEndTime(slot, STATE.bookDurationMin || 60))}</div>
                  </button>
                `;
                })
                .join("")}
            </div>
          `
          }
        </div>

        <!-- Optional Package Selection if student has 0 credits -->
        ${
          creditsForCourse <= 0
            ? `
          <div style="padding:18px;border-radius:18px;background:#FFF8EB;border:1px solid rgba(255,149,0,0.25);">
            <div style="font-weight:700;font-size:14px;color:#9A5B00;margin-bottom:6px;">
              You currently have 0 ${STATE.bookCourseId === "thai" ? "Thai" : "English"} credits.
            </div>
            <div style="font-size:13px;color:var(--muted);margin-bottom:12px;">
              You can book your class slot right now! Optionally select a package below — Kendrick will receive an email to continue with fees &amp; payment and add the credits to your account.
            </div>
            <div style="display:flex;flex-direction:column;gap:8px;">
              ${pkgsForCourse
                .map(
                  (p) => `
                <div class="choice-card ${STATE.bookSelectedPackageId === p.id ? "selected" : ""}" style="padding:12px 16px;" onclick="STATE.bookSelectedPackageId='${p.id}';renderCurrentPortal(false)">
                  <div>
                    <strong>${esc(p.title)}</strong> (${p.lessons} lesson${p.lessons > 1 ? "s" : ""} · ${p.durationMin || 60}m)
                    ${p.unit ? `<div style="font-size:11.5px;color:#0A7E5E;font-weight:600;">${esc(p.unit)}</div>` : ""}
                  </div>
                  <div style="text-align:right;">
                    ${p.standardPrice && p.standardPrice > p.price ? `<span style="font-size:12px;color:var(--muted);text-decoration:line-through;margin-right:4px;">$${p.standardPrice}</span>` : ""}
                    <strong style="color:var(--navy);">$${p.price} USD</strong>
                  </div>
                </div>
              `
                )
                .join("")}
            </div>
          </div>
        `
            : ""
        }

        <div>
          <label style="font-size:12.5px;font-weight:600;color:var(--muted);display:block;margin-bottom:6px;">Private Note for ${esc(teacher.name)} (Optional)</label>
          <input type="text" class="input-clean" placeholder="e.g. I want to focus on pronunciation and ordering food" value="${esc(STATE.bookNotes)}" oninput="STATE.bookNotes=this.value" />
        </div>
      </div>

      <!-- Right: Summary Card -->
      <div class="card" style="display:flex;flex-direction:column;justify-content:space-between;height:fit-content;position:sticky;top:88px;">
        <div>
          <span class="pill-tag">🔒 Private 1-on-1 Summary</span>
          <h3 style="font-size:22px;margin-top:12px;">${esc(course?.shortTitle || "Course")}</h3>
          <p style="font-size:14px;color:var(--muted);margin-top:4px;">
            Lesson ${selectedLessonObj.number}: ${esc(selectedLessonObj.title)}
          </p>

          <div style="margin-top:20px;padding-top:16px;border-top:1px solid var(--line);display:flex;flex-direction:column;gap:12px;font-size:14px;">
            <div style="display:flex;justify-content:space-between;">
              <span style="color:var(--muted);">Student</span>
              <strong>${esc(STATE.user.name)} (Private)</strong>
            </div>
            <div style="display:flex;justify-content:space-between;">
              <span style="color:var(--muted);">Teacher</span>
              <strong>${esc(teacher.name)}</strong>
            </div>
            <div style="display:flex;justify-content:space-between;">
              <span style="color:var(--muted);">Date</span>
              <strong>${esc(STATE.bookSelectedDate)}</strong>
            </div>
            <div style="display:flex;justify-content:space-between;">
              <span style="color:var(--muted);">Time</span>
              <strong id="summary-selected-time">${esc(STATE.bookSelectedTime)} (${STATE.bookDurationMin || 60} min · GMT+7)</strong>
            </div>
            <div style="display:flex;justify-content:space-between;">
              <span style="color:var(--muted);">Classroom</span>
              <strong>Google Meet (Calendar Invite)</strong>
            </div>
            <div style="display:flex;justify-content:space-between;">
              <span style="color:var(--muted);">Your Credits</span>
              <strong>${creditsForCourse > 0 ? `${creditsForCourse} available` : "0 (Admin will grant after payment)"}</strong>
            </div>
          </div>
        </div>

        <button class="btn btn-primary btn-lg" style="width:100%;margin-top:24px;" ${openSlots.length === 0 ? "disabled" : ""} onclick="submitStudentBooking()">
          Confirm Private Booking
        </button>
      </div>
    </div>
  `;
}

async function submitStudentBooking() {
  if (STATE.bookingSubmitting) return;
  STATE.bookingSubmitting = true;
  const course = getCourse(STATE.bookCourseId);
  const lessonObj = (course?.lessons || []).find((l) => l.number === STATE.bookLessonNum) || course?.lessons?.[0];
  const lessonTitle = lessonObj?.title || `Lesson ${STATE.bookLessonNum}`;

  const steps = [
    "Reserving your private 1-on-1 time slot...",
    "Creating your Google Meet & Calendar invite...",
    "Notifying Kendrick & preparing your confirmation..."
  ];
  let stepIdx = 0;
  openModal(`
    <div class="booking-loader-wrap">
      <span class="pill-tag">Booking Your Class</span>
      <h2 style="font-size:23px;margin-top:10px;color:var(--navy);">Kendrick is on the way!</h2>
      <p style="color:var(--muted);font-size:14px;margin-top:4px;">
        <strong>Lesson ${STATE.bookLessonNum}: ${esc(lessonTitle)}</strong> · ${esc(STATE.bookSelectedDate)} at ${esc(STATE.bookSelectedTime)}
      </p>
      <div class="booking-walk-track" aria-hidden="true">
        <img class="booking-walker" src="mascot/cartoon/transparent/walking.png" alt="Kendrick walking" />
      </div>
      <div class="booking-progress-bar"><div class="booking-progress-fill"></div></div>
      <div class="booking-loader-step" id="bookingLoaderStep">${steps[0]}</div>
      <p style="font-size:12.5px;color:var(--muted);margin-top:6px;">Hang tight—this only takes a moment!</p>
    </div>
  `);
  const stepTimer = setInterval(() => {
    stepIdx = (stepIdx + 1) % steps.length;
    const el = document.getElementById("bookingLoaderStep");
    if (el) el.textContent = steps[stepIdx];
  }, 950);

  try {
    const res = await api("/api/book", {
      teacher_id: STATE.bookTeacherId,
      course_id: STATE.bookCourseId,
      lesson_number: STATE.bookLessonNum,
      lesson_title: lessonTitle,
      date_str: STATE.bookSelectedDate,
      time_slot: STATE.bookSelectedTime,
      duration_min: STATE.bookDurationMin || 60,
      timezone: STATE.user?.timezone || "Thailand (GMT+7)",
      package_id: STATE.bookSelectedPackageId || undefined,
      student_notes: STATE.bookNotes,
      scholar_session_key: localStorage.getItem("speako_scholar_session_key") || "",
    });
    clearInterval(stepTimer);
    if (res.user) {
      STATE.user = res.user;
      updateTopNavbar();
    }
    dispatchEmailFallback(res);
    setMascotMood("excited", "เย้! จองเรียนแล้ว (Yêe!)", "Class booked — see you soon!");
    const meetUrl = res.booking?.meeting_link || "";
    const calHtmlUrl = res.booking?.calendar_html_link || "";
    const calStatus = res.booking?.calendar_status || res.calendar_sync?.status || "pending";
    const calError = res.booking?.calendar_error || res.calendar_sync?.error || "";
    const studentEmail = (res.booking?.student_email || STATE.user?.email || "").toLowerCase();
    const emailedStudent = (res.emailed_to || []).some((e) => String(e).toLowerCase() === studentEmail);
    const totalLeft = (Number(STATE.user?.thai_credits) || 0) + (Number(STATE.user?.english_credits) || 0);
    const creditUsedNow = Number(res.booking?.credit_used || 0) > 0;
    openModal(`
      <div style="text-align:center;padding:12px 6px;">
        ${mascotImg("excited", "mascot-modal-hero", "Excited Speako Mascot")}
        <span class="pill-tag">Confirmed · ${creditUsedNow ? `−1 Credit (${totalLeft} left)` : `${esc(res.booking.teacher_name)} Notified`}</span>
        <h2 style="font-size:26px;margin-top:10px;">Your Private Class is Booked!</h2>
        <p style="color:var(--muted);font-size:14.5px;margin-top:6px;">
          <strong>Lesson ${res.booking.lesson_number}: ${esc(res.booking.lesson_title)}</strong> (${res.booking.duration_min || 60} min) with <strong>${esc(res.booking.teacher_name)}</strong>
        </p>
        <div style="margin:20px 0;padding:16px;border-radius:16px;background:var(--bg);font-size:14px;text-align:left;">
          <div><strong>Date &amp; Time:</strong> ${esc(res.booking.date_str)} at <strong>${esc(res.booking.time_slot)} (Bangkok GMT+7)</strong></div>
          <div style="margin-top:8px;">
            <strong>Google Meet:</strong>
            ${
              meetUrl
                ? `<a href="${esc(meetUrl)}" target="_blank" rel="noopener" style="color:var(--teal);font-weight:700;">${esc(meetUrl)} ↗</a>`
                : `<span style="color:var(--muted);">Waiting for Google Calendar OAuth setup (${esc(calStatus)}). Kendrick was alerted to send your Meet link.</span>`
            }
          </div>
          ${
            calHtmlUrl
              ? `<div style="margin-top:6px;"><strong>Google Calendar Invite:</strong> <a href="${esc(calHtmlUrl)}" target="_blank" rel="noopener" style="color:var(--teal);font-weight:600;">Sent to ${esc(res.booking.student_email)} ↗</a></div>`
              : calError
                ? `<div style="margin-top:6px;font-size:12.5px;color:#9A5B00;">Note: ${esc(calError)}</div>`
                : ""
          }
          <div style="margin-top:8px;font-size:13px;color:var(--ink);">
            ${
              calStatus === "created"
                ? `A Google Calendar invite with your Meet link has been sent to <strong>${esc(res.booking.student_email)}</strong>.`
                : emailedStudent
                  ? `Booking details were emailed to <strong>${esc(res.booking.student_email)}</strong> and <strong>${esc(res.booking.teacher_name)}</strong>.`
                  : `Your booking is saved and <strong>${esc(res.booking.teacher_name)}</strong> has been notified. Your Meet link will appear under My Schedule.`
            }
          </div>
        </div>
        ${
          meetUrl
            ? `<a href="${esc(meetUrl)}" target="_blank" rel="noopener" class="btn btn-outline btn-lg" style="width:100%;margin-bottom:10px;">Open Google Meet Room ↗</a>`
            : ""
        }
        <button class="btn btn-primary btn-lg" style="width:100%;" onclick="closeModal();switchTab('schedule')">View My Schedule</button>
      </div>
    `);
    refreshState().then(() => renderCurrentPortal(false)).catch(() => {});
  } catch (err) {
    clearInterval(stepTimer);
    closeModal();
    showToast(err.message || "Could not complete booking.");
  } finally {
    STATE.bookingSubmitting = false;
  }
}

// ---------------- STUDENT: CLASS DETAILS & SLIDES ----------------
function renderStudentLessons(main) {
  const course = getCourse(STATE.curriculumCourse);
  const lessons = course?.lessons || [];

  main.innerHTML = `
    <div class="page-hero">
      <div class="mascot-hero-pair">
        ${mascotImg("writing", "", "Study Notes Mascot")}
        <div>
          <span class="pill-tag">8-Lesson Structured Curriculum</span>
          <h1 style="margin-top:8px;">Class Details &amp; Interactive Slides</h1>
          <p>${esc(course?.subtitle || "Click any lesson to inspect vocabulary, grammar, role-plays, and interactive slide decks.")}</p>
        </div>
      </div>
      <div class="segmented-nav">
        <button class="seg-btn ${STATE.curriculumCourse === "thai" ? "active" : ""}" onclick="STATE.curriculumCourse='thai';renderCurrentPortal(false)">🇹🇭 Basic Thai (8)</button>
        <button class="seg-btn ${STATE.curriculumCourse === "english" ? "active" : ""}" onclick="STATE.curriculumCourse='english';renderCurrentPortal(false)">🇬🇧 Basic English (8)</button>
        ${window.SPEAKO_FEATURES?.isOn("MINDMAP_5B") ? `<button class="seg-btn" onclick="SPEAKO_FEATURES.openCustomDecksModal()">🃏 Custom Decks</button>` : ""}
      </div>
    </div>

    <div class="grid-2 anim-up">
      ${lessons
        .map((l) => {
          const hasSlide = Boolean(l.slideDeckUrl);
          const practicePreview = asArray(l.speakingPractice)[0] || "";
          return `
          <div class="card card-interactive" onclick="openStudentLessonDetail('${esc(course.id)}', ${l.number})">
            <div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:10px;gap:8px;flex-wrap:wrap;">
              <span class="pill-tag">Lesson ${l.number} of 8</span>
              ${
                hasSlide
                  ? `<span class="pill-tag" style="background:#EEF2FF;color:#3730A3;">✦ Interactive Slide Deck + Audio</span>`
                  : `<span class="pill-tag gray">1-on-1 Lesson Plan</span>`
              }
            </div>
            <h3 style="font-size:20px;">${esc(l.title)}</h3>
            <p style="font-size:14px;color:var(--muted);margin-top:6px;">${esc(l.goal)}</p>

            <div style="margin-top:14px;display:flex;flex-wrap:wrap;gap:6px;">
              ${asArray(l.whatToTeach)
                .slice(0, 3)
                .map((item) => `<span style="font-size:12px;padding:4px 10px;border-radius:99px;background:var(--bg);color:var(--ink);">${esc(item)}</span>`)
                .join("")}
            </div>

            <div style="margin-top:16px;padding-top:14px;border-top:1px solid var(--line);display:flex;justify-content:space-between;align-items:center;gap:10px;">
              <span style="font-size:12.5px;color:var(--muted);">${esc(practicePreview)}</span>
              <span style="font-size:13px;font-weight:700;color:var(--teal-dark);white-space:nowrap;">View Details →</span>
            </div>
          </div>
        `;
        })
        .join("")}
    </div>
  `;
}

function openStudentLessonDetail(courseId, lessonNum) {
  const course = getCourse(courseId);
  const l = (course?.lessons || []).find((x) => x.number === Number(lessonNum));
  if (!l) return;

  const whatToTeach = asArray(l.whatToTeach);
  const grammarFocus = asArray(l.grammarFocus || l.patterns);
  const vocabulary = asArray(l.vocabulary);
  const speakingPractice = asArray(l.speakingPractice);
  const homework = asArray(l.homework);

  openModal(`
    <div>
      <div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:12px;">
        <span class="pill-tag">${courseId === "thai" ? "🇹🇭 Basic Thai" : "🇬🇧 Basic English"} · Lesson ${l.number} of 8</span>
        <button class="btn btn-ghost btn-sm" onclick="closeModal()">✕ Close</button>
      </div>
      <h2 style="font-size:26px;">Lesson ${l.number}: ${esc(l.title)}</h2>
      <p style="color:var(--muted);font-size:14.5px;margin-top:6px;"><strong>Lesson Goal:</strong> ${esc(l.goal)}</p>

      ${
        l.slideDeckUrl
          ? `
        <div style="margin-top:18px;padding:16px 18px;border-radius:16px;background:var(--teal-soft);display:flex;justify-content:space-between;align-items:center;gap:12px;flex-wrap:wrap;">
          <div style="display:flex;align-items:center;gap:12px;flex:1;min-width:200px;">
            ${mascotImg("proud", "mascot-inline-sm", "Proud Speako Mascot")}
            <div>
              <strong style="color:var(--navy);">✦ Interactive Classroom Slide Deck + Audio</strong>
              <div style="font-size:12.5px;color:var(--muted);">Practice pronunciation, tone marks, and dialogues with built-in audio.</div>
            </div>
          </div>
          <button class="btn btn-primary btn-sm" onclick="openSlideDeck('${esc(l.slideDeckUrl)}','Lesson ${l.number}: ${esc(l.title)}')">Launch Slide Deck ↗</button>
        </div>
      `
          : ""
      }

      <div style="margin-top:20px;display:flex;flex-direction:column;gap:14px;">
        <div style="padding:16px;border-radius:16px;background:var(--bg);">
          <div style="font-size:12px;font-weight:700;text-transform:uppercase;color:var(--muted);margin-bottom:8px;">What You Will Learn</div>
          <ul style="padding-left:18px;font-size:14px;display:flex;flex-direction:column;gap:5px;">
            ${whatToTeach
              .map((v) => {
                const canListen = courseId === "thai" ? /[\u0E00-\u0E7F]/.test(v) : true;
                return `<li style="display:flex;align-items:center;justify-content:space-between;gap:8px;">
                  <span>${esc(v)}</span>
                  ${
                    canListen && window.SPEAKO_FEATURES
                      ? `<button type="button" style="border:none;background:none;cursor:pointer;padding:2px 4px;font-size:13px;flex-shrink:0;" title="Listen to pronunciation" data-phrase="${esc(v)}" data-course="${esc(courseId)}" onclick="event.stopPropagation();SPEAKO_FEATURES.playPhraseAudio(this.dataset.phrase, this.dataset.course, this)">🔊</button>`
                      : ""
                  }
                </li>`;
              })
              .join("")}
          </ul>
        </div>

        <div class="grid-2" style="gap:12px;">
          <div style="padding:16px;border-radius:16px;background:var(--bg);min-width:0;">
            <div style="font-size:12px;font-weight:700;text-transform:uppercase;color:var(--muted);margin-bottom:8px;">Key Vocabulary</div>
            <div style="display:flex;flex-wrap:wrap;gap:6px;">
              ${vocabulary
                .map((v) => {
                  const isStarred =
                    window.SPEAKO_FEATURES?.isOn("MINDMAP_5A") &&
                    (STATE.gamification?.word_vault || []).some((w) => w.phrase === v && w.course_id === courseId);
                  return `<span class="pill-tag vocab-pill" style="display:inline-flex;align-items:center;gap:6px;">
                    <span>${esc(v)}</span>
                    ${
                      window.SPEAKO_FEATURES
                        ? `<button type="button" style="border:none;background:none;cursor:pointer;padding:0;font-size:13px;" title="Listen to native pronunciation" data-phrase="${esc(v)}" data-course="${esc(courseId)}" onclick="event.stopPropagation();SPEAKO_FEATURES.playPhraseAudio(this.dataset.phrase, this.dataset.course, this)">🔊</button>`
                        : ""
                    }
                    ${
                      window.SPEAKO_FEATURES?.isOn("MINDMAP_5A")
                        ? `<button type="button" style="border:none;background:none;cursor:pointer;padding:0;font-size:13px;${isStarred ? "color:#D97706;" : ""}" title="Bookmark tricky word" data-phrase="${esc(v)}" data-course="${esc(courseId)}" data-lesson="${l.number}" onclick="event.stopPropagation();SPEAKO_FEATURES.toggleVaultWord(this.dataset.course, Number(this.dataset.lesson), this.dataset.phrase, this)">${isStarred ? "★" : "☆"}</button>`
                        : ""
                    }
                    ${
                      window.SPEAKO_FEATURES?.isOn("MINDMAP_5B")
                        ? `<button type="button" style="border:none;background:none;cursor:pointer;padding:0;font-size:13px;" title="Record your voice" data-phrase="${esc(v)}" data-course="${esc(courseId)}" data-lesson="${l.number}" onclick="event.stopPropagation();SPEAKO_FEATURES.startOrStopRecording(this.dataset.course, Number(this.dataset.lesson), this.dataset.phrase, this)">🎙️</button>`
                        : ""
                    }
                  </span>`;
                })
                .join("")}
            </div>
          </div>
          <div style="padding:16px;border-radius:16px;background:var(--bg);min-width:0;">
            <div style="font-size:12px;font-weight:700;text-transform:uppercase;color:var(--muted);margin-bottom:8px;">Grammar &amp; Sentence Focus</div>
            <ul style="padding-left:18px;font-size:13.5px;display:flex;flex-direction:column;gap:4px;">
              ${grammarFocus.map((g) => `<li>${esc(g)}</li>`).join("")}
            </ul>
          </div>
        </div>

        <div style="padding:16px;border-radius:16px;background:var(--bg);font-size:14px;">
          <div style="font-size:12px;font-weight:700;text-transform:uppercase;color:var(--muted);margin-bottom:6px;">Live 1-on-1 Speaking Practice</div>
          <ul style="padding-left:18px;display:flex;flex-direction:column;gap:4px;">
            ${speakingPractice.map((s) => `<li>${esc(s)}</li>`).join("")}
          </ul>
          <div style="font-size:12px;font-weight:700;text-transform:uppercase;color:var(--muted);margin:12px 0 6px;">Homework &amp; Review</div>
          <ul style="padding-left:18px;display:flex;flex-direction:column;gap:4px;">
            ${homework.map((h) => `<li>${esc(h)}</li>`).join("")}
          </ul>
        </div>
      </div>

      <div style="margin-top:22px;display:flex;gap:10px;justify-content:flex-end;">
        ${
          STATE.portal === "student"
            ? `<button class="btn btn-primary" onclick="closeModal();STATE.bookCourseId='${esc(courseId)}';STATE.bookLessonNum=${l.number};switchTab('book')">Book This Lesson →</button>`
            : `<button class="btn btn-dark" onclick="closeModal()">Close</button>`
        }
      </div>
    </div>
  `);
}

function formatVaultCountdown(iso) {
  if (!iso) return "7d left";
  const ms = Math.max(0, new Date(iso).getTime() - Date.now());
  const d = Math.floor(ms / 86400000);
  const h = Math.floor((ms % 86400000) / 3600000);
  const m = Math.floor((ms % 3600000) / 60000);
  if (d > 0) return `${d}d ${h}h left`;
  return `${h}h ${m}m left`;
}

// ---------------- STUDENT: CREDITS, PACKAGES & RECEIPTS ----------------
function renderStudentCredits(main) {
  const u = STATE.user;
  const allPkgs = window.SPEAKO_DATA?.pricing?.[STATE.pricingCourse] || [];
  const dur = Number(STATE.pricingDuration || 60);
  const pkgs = allPkgs.filter((p) => String(p.id || "").endsWith("-trial") || Number(p.durationMin || 60) === dur);
  const aiPkgs = (window.SPEAKO_DATA?.pricing?.ai || []).filter((a) => a.id !== "ai-free-trial");
  const sp = STATE.scholar_pass;
  const spLocked = sp && sp.status === "locked";
  const spHeld = sp && sp.status === "held";
  const spActive = spLocked || spHeld;
  const scholarVaultHtml = spLocked
    ? `
    <div class="anim-up" style="padding:22px 24px;border-radius:22px;background:linear-gradient(135deg,#040e21 0%,#0b2a5b 62%,#096b68 100%);color:#fff;display:flex;justify-content:space-between;align-items:center;gap:18px;flex-wrap:wrap;margin-bottom:24px;box-shadow:0 18px 40px -16px rgba(7,25,54,0.45);">
      <div style="max-width:650px;">
        <span style="display:inline-block;padding:4px 11px;border-radius:999px;background:rgba(94,234,212,0.18);border:1px solid rgba(94,234,212,0.4);color:#5eead4;font-size:11.5px;font-weight:800;letter-spacing:0.04em;">
          LOCKED TO YOUR ACCOUNT · SCHOLAR VAULT
        </span>
        <h3 style="font-size:21px;font-weight:800;margin:10px 0 6px;color:#fff;">
          $27 Total Value Reserved: $7 Trial Credit + 1 Bonus 60-Min Lesson ($20 Value)
        </h3>
        <p style="font-size:13.5px;color:#dbeafe;margin:0;line-height:1.5;">
          Your $7 Trial booking secured 1 of this week's Scholar Passes! Complete your trial and enroll in any 8, 16, or 24-lesson package within <strong>7 days</strong> to unlock your extra class automatically.
        </p>
      </div>
      <div style="padding:12px 18px;border-radius:14px;background:rgba(255,255,255,0.1);border:1px solid rgba(255,255,255,0.2);text-align:right;">
        <div style="font-size:11px;text-transform:uppercase;letter-spacing:0.05em;color:#93c5fd;font-weight:700;">Vault Lock Window</div>
        <div style="font-size:22px;font-weight:800;color:#5eead4;margin-top:2px;">${esc(formatVaultCountdown(sp.vault_expires_at))}</div>
      </div>
    </div>`
    : spHeld
    ? `
    <div class="anim-up" style="padding:18px 22px;border-radius:20px;background:linear-gradient(135deg,#040e21 0%,#0b2a5b 58%,#096b68 100%);color:#fff;display:flex;justify-content:space-between;align-items:center;gap:16px;flex-wrap:wrap;margin-bottom:24px;">
      <div>
        <span style="padding:3px 10px;border-radius:999px;background:rgba(94,234,212,0.18);border:1px solid rgba(94,234,212,0.38);color:#5eead4;font-size:11px;font-weight:800;text-transform:uppercase;">Founding Learner Pass Active</span>
        <h3 style="color:#fff;font-size:18px;margin:8px 0 4px;">+1 Bonus 60-Min Live Lesson ($20 Value) Ready to Lock</h3>
        <p style="font-size:13px;color:#dbeafe;margin:0;">Book your $7 Live Trial or select any 8, 16, or 24-lesson package below to lock this bonus to your account.</p>
      </div>
    </div>`
    : "";

  main.innerHTML = `
    <div class="page-hero">
      <div>
        <span class="pill-tag">Accounting &amp; Global USD Packages</span>
        <h1 style="margin-top:8px;">Credits, Packages &amp; Receipts</h1>
        <p>Select a Thai or English package below (all prices in USD · Speako AI included FREE with every 8/16/24-lesson package).</p>
      </div>
      <div style="display:flex;gap:10px;flex-wrap:wrap;align-items:center;">
        <div class="segmented-nav">
          <button class="seg-btn ${STATE.pricingCourse === "thai" ? "active" : ""}" onclick="STATE.pricingCourse='thai';renderCurrentPortal(false)">Thai</button>
          <button class="seg-btn ${STATE.pricingCourse === "english" ? "active" : ""}" onclick="STATE.pricingCourse='english';renderCurrentPortal(false)">English</button>
        </div>
        <div class="segmented-nav">
          <button class="seg-btn ${dur === 60 ? "active" : ""}" onclick="STATE.pricingDuration='60';renderCurrentPortal(false)">60-Min</button>
          <button class="seg-btn ${dur === 30 ? "active" : ""}" onclick="STATE.pricingDuration='30';renderCurrentPortal(false)">30-Min</button>
        </div>
      </div>
    </div>

    <!-- Current Credit Balance Banner -->
    <div class="grid-2 anim-up" style="margin-bottom:28px;">
      <div class="card" style="display:flex;justify-content:space-between;align-items:center;">
        <div>
          <span class="pill-tag">Thai Balance</span>
          <h2 style="font-size:36px;margin-top:8px;">${u.thai_credits} <span style="font-size:16px;font-weight:500;color:var(--muted);">lessons remaining</span></h2>
        </div>
        <button class="btn btn-primary btn-sm" onclick="STATE.bookCourseId='thai';switchTab('book')">Book Thai</button>
      </div>
      <div class="card" style="display:flex;justify-content:space-between;align-items:center;">
        <div>
          <span class="pill-tag">English Balance</span>
          <h2 style="font-size:36px;margin-top:8px;">${u.english_credits} <span style="font-size:16px;font-weight:500;color:var(--muted);">lessons remaining</span></h2>
        </div>
        <button class="btn btn-primary btn-sm" onclick="STATE.bookCourseId='english';switchTab('book')">Book English</button>
      </div>
    </div>

    ${scholarVaultHtml}

    <!-- Entry Value Offer -->
    <div class="schedule-offer-banner anim-up">
      <div style="display:flex;align-items:center;gap:16px;">
        ${mascotImg("proud", "mascot-banner-side", "Proud Speako Mascot")}
        <div>
          <span class="pill-tag" style="background:rgba(244,124,107,.2);color:#ffb4a8;border:1px solid rgba(244,124,107,.42);">$7 1-on-1 Trial 100% Credited Back</span>
          <h3 style="color:#fff;font-size:20px;margin-top:8px;">Start with 3 Free AI Lessons ($0) + $7 Live Trial on Google Meet</h3>
          <p style="font-size:13.5px;color:#c9d6e8;margin-top:4px;">Zero sales pressure — your $7 trial fee credits back in full when you upgrade to any 8, 16, or 24-lesson package.</p>
        </div>
      </div>
      <div class="schedule-offer-grid" role="timer" aria-label="Weekly offer countdown">
        <div class="schedule-cd-box"><span class="schedule-cd-num" data-sched-cd="days">00</span><span class="schedule-cd-lbl">Days</span></div>
        <div class="schedule-cd-box"><span class="schedule-cd-num" data-sched-cd="hours">00</span><span class="schedule-cd-lbl">Hours</span></div>
        <div class="schedule-cd-box"><span class="schedule-cd-num" data-sched-cd="mins">00</span><span class="schedule-cd-lbl">Mins</span></div>
        <div class="schedule-cd-box hot"><span class="schedule-cd-num" data-sched-cd="secs">00</span><span class="schedule-cd-lbl">Secs</span></div>
      </div>
    </div>

    <!-- Official Unified USD Pricing Cards -->
    <div class="anim-up" style="display:grid;grid-template-columns:repeat(auto-fit,minmax(235px,1fr));gap:18px;margin-bottom:24px;">
      ${pkgs
        .map(
          (p) => `
        <div class="price-card ${p.darkCard ? "dark-trial" : ""}">
          ${p.featuredBadge ? `<div class="start-here-badge">${esc(p.featuredBadge)}</div>` : ""}
          <div>
            <span class="pill-tag ${p.darkCard ? "dark" : ""}">${esc(p.badge)}</span>
            <h3 style="font-size:20px;margin-top:12px;${p.darkCard ? "color:#fff;" : ""}">${esc(p.title)}</h3>
            ${
              spActive
                ? p.lessons >= 8
                  ? `<div style="display:inline-flex;align-items:center;gap:5px;margin-top:8px;padding:4px 10px;border-radius:999px;font-size:11.5px;font-weight:800;background:rgba(15,166,163,0.14);color:#096b68;border:1px solid rgba(15,166,163,0.28);">🎁 +1 Scholar Bonus (${p.lessons} → ${p.lessons + 1} Classes)</div>`
                  : `<div style="display:inline-flex;align-items:center;gap:5px;margin-top:8px;padding:4px 10px;border-radius:999px;font-size:11.5px;font-weight:800;background:rgba(94,234,212,0.16);color:#5eead4;border:1px solid rgba(94,234,212,0.36);">⚡ Locks +1 Bonus Class ($20 Value)</div>`
                : ""
            }
            <div style="margin-top:14px;display:flex;align-items:baseline;gap:8px;flex-wrap:wrap;">
              ${
                p.standardPrice && p.standardPrice > p.price
                  ? `<span style="font-size:15px;opacity:0.65;text-decoration:line-through;">$${p.standardPrice}</span>`
                  : ""
              }
              <span class="price-amount">${esc(p.currency || "$")}${p.price.toLocaleString()}</span>
              <span style="font-size:12.5px;opacity:0.8;">${esc(p.unit || "USD")}</span>
            </div>
          </div>
          <ul class="price-features">
            ${(p.features || []).map((f) => `<li><span class="check-dot">✓</span><span>${esc(f)}</span></li>`).join("")}
          </ul>
          <button class="btn ${p.darkCard ? "btn-primary" : "btn-dark"}" style="width:100%;" onclick="studentPurchasePackage('${esc(p.id)}')">
            ${esc(p.cta)} (+${p.lessons})
          </button>
        </div>
      `
        )
        .join("")}
    </div>

    <!-- Speako AI Standalone Strip -->
    <div class="card anim-up" style="margin-bottom:36px;display:flex;justify-content:space-between;align-items:center;gap:16px;flex-wrap:wrap;">
      <div>
        <span class="pill-tag">Self-Paced Practice</span>
        <h3 style="font-size:18px;margin-top:6px;">Speako AI App Only — Practice Between Classes</h3>
        <p style="font-size:13.5px;color:var(--muted);margin-top:2px;">Start with 3 free AI lessons ($0). Live 1-on-1 packages include 1–3 free months of unlimited AI — no auto-renewal afterward.</p>
      </div>
      <div style="display:flex;gap:10px;flex-wrap:wrap;">
        ${aiPkgs
          .map(
            (a) => `
          <button class="btn btn-outline btn-sm" onclick="studentPurchasePackage('${esc(a.id)}')">
            ${esc(a.title)}: $${a.price} ${esc(a.unit)}
          </button>
        `
          )
          .join("")}
      </div>
    </div>

    <!-- Invoices & Receipts -->
    <div class="anim-up">
      <h3 style="font-size:20px;margin-bottom:14px;">My Private Invoices &amp; Package Requests (${STATE.transactions.length})</h3>
      ${
        STATE.transactions.length === 0
          ? `<div class="card" style="text-align:center;color:var(--muted);padding:32px;">No package transactions yet.</div>`
          : `
        <div class="list-group">
          ${STATE.transactions
            .map(
              (tx) => `
            <div class="list-row">
              <div>
                <div style="display:flex;align-items:center;gap:8px;flex-wrap:wrap;">
                  <strong>${esc(tx.package_title)}</strong>
                  ${
                    tx.status === "pending_payment"
                      ? `<span class="pill-tag amber">⏳ Pending Payment · +${tx.lessons_added} credits on approval</span>`
                      : `<span class="pill-tag">✓ Paid · +${tx.lessons_added} credits</span>`
                  }
                  <span class="pill-tag gray">${esc(tx.invoice_no)}</span>
                </div>
                <div style="font-size:13px;color:var(--muted);margin-top:4px;">
                  ${esc(tx.created_at)} · ${esc(tx.payment_method)}
                </div>
              </div>
              <div style="display:flex;align-items:center;gap:12px;">
                <strong style="font-size:16px;">${esc(formatTxAmount(tx))}</strong>
                <button class="btn btn-ghost btn-sm" onclick="window.print()">Print Receipt</button>
              </div>
            </div>
          `
            )
            .join("")}
        </div>
      `
      }
    </div>
  `;
}

async function studentPurchasePackage(packageId) {
  try {
    const res = await api("/api/purchase", {
      package_id: packageId,
      payment_method: "Pending Admin Payment",
      scholar_session_key: localStorage.getItem("speako_scholar_session_key") || "",
    });
    dispatchEmailFallback(res);
    await refreshState();
    renderCurrentPortal(false);
    const tx = res.transaction || {};
    STATE.bookCourseId = tx.course_type || STATE.pricingCourse || "thai";
    STATE.bookSelectedPackageId = packageId;
    openModal(`
      <div style="text-align:center;padding:12px 6px;">
        <div class="apple-check-circle">✓</div>
        <span class="pill-tag">Booking Request Emailed to Kendrick</span>
        <h2 style="font-size:25px;margin-top:10px;">${esc(tx.package_title || "Package Requested")}</h2>
        <p style="color:var(--muted);font-size:14.5px;margin-top:8px;">
          We have sent an email notification regarding your request for
          <strong>${esc(tx.package_title)}</strong> (<strong>${esc(formatTxAmount(tx))}</strong>).
        </p>
        <div style="margin:18px 0;padding:16px;border-radius:16px;background:var(--bg);font-size:13.5px;color:var(--ink);text-align:left;">
          <div><strong>1. Fees &amp; Payment:</strong> Kendrick will contact you shortly to arrange payment.</div>
          <div style="margin-top:6px;"><strong>2. Credits Added by Admin:</strong> Once confirmed, <strong>+${tx.lessons_added || 0} lesson credit${Number(tx.lessons_added || 0) === 1 ? "" : "s"}</strong> will be unlocked on your account.</div>
          <div style="margin-top:6px;"><strong>3. Schedule Your Class:</strong> You can also pick your preferred class date &amp; time right now!</div>
        </div>
        <div style="display:flex;gap:10px;flex-wrap:wrap;">
          <button class="btn btn-ghost btn-lg" style="flex:1;" onclick="closeModal()">Done</button>
          <button class="btn btn-primary btn-lg" style="flex:2;" onclick="closeModal();switchTab('book')">Pick Class Date &amp; Time →</button>
        </div>
      </div>
    `);
  } catch (err) {
    showToast(err.message);
  }
}

// =========================================================
// 3. TEACHER WORKSPACE (/teacher.html)
//    Duties: Student Schedules, Fix/Reschedule/Cancel, Availability Hours, Slides
// =========================================================
function renderTeacherPortal(main) {
  if (STATE.tab === "schedule") renderTeacherSchedule(main);
  else if (STATE.tab === "availability") renderTeacherAvailability(main);
  else if (STATE.tab === "students") renderTeacherStudents(main);
  else if (STATE.tab === "slides") renderTeacherSlides(main);
}

function renderTeacherSchedule(main) {
  const upcoming = STATE.bookings.filter((b) => b.status === "confirmed");
  const past = STATE.bookings.filter((b) => b.status !== "confirmed");

  main.innerHTML = `
    <div class="page-hero">
      <div>
        <span class="pill-tag">Teacher · ${esc(STATE.user.name)}</span>
        <h1 style="margin-top:8px;">Schedules</h1>
        <p>Manage, reschedule, complete, or cancel student classes.</p>
      </div>
      <div style="display:flex;gap:10px;">
        <button class="btn btn-ghost" onclick="switchTab('availability')">Hours</button>
        <button class="btn btn-primary" onclick="openAssignClassModal()">+ Schedule</button>
      </div>
    </div>

    <!-- Upcoming Student Sessions -->
    <div style="margin-bottom:34px;" class="anim-up">
      <h3 style="font-size:20px;margin-bottom:14px;">Upcoming (${upcoming.length})</h3>
      ${
        upcoming.length === 0
          ? `<div class="card" style="text-align:center;color:var(--muted);padding:34px;">No upcoming classes.</div>`
          : `
        <div class="list-group">
          ${upcoming.map((b) => renderManagedBookingRow(b)).join("")}
        </div>
      `
      }
    </div>

    <!-- Completed & Cancelled Sessions -->
    ${
      past.length > 0
        ? `
      <div class="anim-up">
        <h3 style="font-size:20px;margin-bottom:14px;">History (${past.length})</h3>
        <div class="list-group">
          ${past.map((b) => renderManagedBookingRow(b)).join("")}
        </div>
      </div>
    `
        : ""
    }
  `;
}

function renderManagedBookingRow(b) {
  const db = parseDateBadge(b.date_str);
  const bkLesson = getLessonObj(b.course_id, b.lesson_number);
  return `
    <div class="list-row">
      <div style="display:flex;align-items:center;gap:16px;">
        <div class="date-badge">
          <span class="m">${esc(db.m)}</span>
          <span class="d">${esc(db.d)}</span>
        </div>
        <div>
          <div style="display:flex;align-items:center;gap:8px;flex-wrap:wrap;">
            <span class="pill-tag">${b.course_id === "thai" ? "🇹🇭 Thai" : "🇬🇧 English"}</span>
            <strong style="font-size:15.5px;">${esc(b.student_name)}</strong>
            <span style="font-size:13px;color:var(--muted);">${esc(b.student_email)}</span>
            <span class="pill-tag ${b.status === "confirmed" ? "" : b.status === "completed" ? "gray" : "red"}">${esc(b.status)}</span>
          </div>
          <div style="font-size:13.5px;margin-top:4px;">
            Lesson ${b.lesson_number}: <strong>${esc(b.lesson_title)}</strong> · ${esc(b.date_str)} · <strong>${esc(b.time_slot)}</strong>
          </div>
          ${b.student_notes ? `<div style="font-size:12.5px;color:var(--muted);margin-top:3px;">Note: "${esc(b.student_notes)}"</div>` : ""}
          ${b.teacher_feedback ? `<div style="font-size:12.5px;color:var(--teal-dark);margin-top:3px;">Feedback: "${esc(b.teacher_feedback)}"</div>` : ""}
        </div>
      </div>
      <div style="display:flex;align-items:center;gap:8px;flex-wrap:wrap;">
        ${
          bkLesson?.slideDeckUrl
            ? `<button class="btn btn-outline btn-sm" onclick="openSlideDeck('${esc(bkLesson.slideDeckUrl)}','Lesson ${b.lesson_number}: ${esc(b.lesson_title)}')">Slides ↗</button>`
            : ""
        }
        <button class="btn btn-ghost btn-sm" onclick="openEditScheduleModal('${esc(b.id)}')">Edit</button>
        ${
          b.status === "confirmed"
            ? `
          <button class="btn btn-primary btn-sm" onclick="markBookingComplete('${esc(b.id)}')">Complete</button>
          <button class="btn btn-ghost btn-sm" style="color:var(--red);" onclick="cancelStudentBooking('${esc(b.id)}')">Cancel</button>
        `
            : ""
        }
      </div>
    </div>
  `;
}

function openEditScheduleModal(bookingId) {
  const b = STATE.bookings.find((x) => x.id === bookingId);
  if (!b) return;
  const course = getCourse(b.course_id);

  openModal(`
    <div>
      <div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:14px;">
        <span class="pill-tag">Schedule Control</span>
        <button class="btn btn-ghost btn-sm" onclick="closeModal()">✕ Close</button>
      </div>
      <h2 style="font-size:24px;">Fix / Reschedule Class</h2>
      <p style="font-size:14px;color:var(--muted);margin-bottom:18px;">
        Student: <strong>${esc(b.student_name)}</strong> (${esc(b.student_email)})
      </p>

      <form onsubmit="submitEditSchedule(event, '${esc(b.id)}')" style="display:flex;flex-direction:column;gap:14px;">
        <div class="grid-2">
          <div>
            <label style="font-size:12px;font-weight:600;color:var(--muted);display:block;margin-bottom:5px;">Date (YYYY-MM-DD)</label>
            <input id="edit-bk-date" type="date" class="input-clean" value="${esc(b.date_str)}" required />
          </div>
          <div>
            <label style="font-size:12px;font-weight:600;color:var(--muted);display:block;margin-bottom:5px;">Time Slot (GMT+7)</label>
            <select id="edit-bk-time" class="input-clean">
              ${ALL_HOURS.map((h) => `<option value="${h}" ${h === b.time_slot ? "selected" : ""}>${h}</option>`).join("")}
            </select>
          </div>
        </div>

        <div class="grid-2">
          <div>
            <label style="font-size:12px;font-weight:600;color:var(--muted);display:block;margin-bottom:5px;">Course</label>
            <select id="edit-bk-course" class="input-clean" onchange="syncModalLessonSelect('edit-bk-course','edit-bk-lesson')">
              <option value="thai" ${b.course_id === "thai" ? "selected" : ""}>🇹🇭 Basic Thai</option>
              <option value="english" ${b.course_id === "english" ? "selected" : ""}>🇬🇧 Basic English</option>
            </select>
          </div>
          <div>
            <label style="font-size:12px;font-weight:600;color:var(--muted);display:block;margin-bottom:5px;">Lesson Number (1–8)</label>
            <select id="edit-bk-lesson" class="input-clean">
              ${(course?.lessons || [])
                .map(
                  (l) =>
                    `<option value="${l.number}" ${l.number === b.lesson_number ? "selected" : ""}>Lesson ${l.number}: ${esc(l.title)}</option>`
                )
                .join("")}
            </select>
          </div>
        </div>

        <div>
          <label style="font-size:12px;font-weight:600;color:var(--muted);display:block;margin-bottom:5px;">Class Status (Setting to Cancelled refunds 1 credit)</label>
          <select id="edit-bk-status" class="input-clean">
            <option value="confirmed" ${b.status === "confirmed" ? "selected" : ""}>Confirmed (Upcoming)</option>
            <option value="completed" ${b.status === "completed" ? "selected" : ""}>Completed</option>
            <option value="cancelled" ${b.status === "cancelled" ? "selected" : ""}>Cancelled (Refund 1 credit)</option>
          </select>
        </div>

        <div>
          <label style="font-size:12px;font-weight:600;color:var(--muted);display:block;margin-bottom:5px;">Teacher Feedback / Post-Class Notes</label>
          <textarea id="edit-bk-feedback" class="input-clean" rows="3" placeholder="Write pronunciation tips, homework, or progress notes for ${esc(b.student_name)}...">${esc(b.teacher_feedback)}</textarea>
        </div>

        <div style="display:flex;justify-content:flex-end;gap:10px;margin-top:8px;">
          <button type="button" class="btn btn-ghost" onclick="closeModal()">Cancel</button>
          <button type="submit" class="btn btn-primary">Save Schedule Changes</button>
        </div>
      </form>
    </div>
  `);
}

async function submitEditSchedule(e, bookingId) {
  e.preventDefault();
  const date_str = document.getElementById("edit-bk-date")?.value;
  const time_slot = document.getElementById("edit-bk-time")?.value;
  const course_id = document.getElementById("edit-bk-course")?.value;
  const lesson_number = Number(document.getElementById("edit-bk-lesson")?.value || 1);
  const status = document.getElementById("edit-bk-status")?.value;
  const teacher_feedback = document.getElementById("edit-bk-feedback")?.value;
  const course = getCourse(course_id);
  const lesson_title = (course?.lessons || []).find((l) => l.number === lesson_number)?.title || `Lesson ${lesson_number}`;

  try {
    await api("/api/booking/update", {
      booking_id: bookingId,
      action: "edit_schedule",
      date_str,
      time_slot,
      course_id,
      lesson_number,
      lesson_title,
      status,
      teacher_feedback,
    });
    closeModal();
    await refreshState();
    renderCurrentPortal(false);
    showToast("Student schedule updated.");
  } catch (err) {
    showToast(err.message);
  }
}

async function markBookingComplete(bookingId) {
  const note = prompt("Optional post-class feedback note for the student:", "Great speaking practice today! Keep reviewing today's vocabulary.");
  if (note === null) return;
  try {
    await api("/api/booking/update", { booking_id: bookingId, action: "complete", teacher_feedback: note });
    await refreshState();
    renderCurrentPortal(false);
    showToast("Class marked complete & feedback saved.");
  } catch (err) {
    showToast(err.message);
  }
}

async function cancelStudentBooking(bookingId) {
  if (!confirm("Cancel this student's class and refund 1 credit to their balance?")) return;
  try {
    await api("/api/booking/update", { booking_id: bookingId, action: "cancel" });
    await refreshState();
    renderCurrentPortal(false);
    showToast("Class cancelled and 1 credit refunded to student.");
  } catch (err) {
    showToast(err.message);
  }
}

function openAssignClassModal(preselectedStudentId = "") {
  const studentList =
    STATE.portal === "admin"
      ? STATE.users.filter((u) => u.role === "student" && !u.is_deleted)
      : STATE.students.filter((u) => !u.is_deleted);

  const today = getUpcomingDays(1, 1)[0].dateStr;

  openModal(`
    <div>
      <div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:14px;">
        <span class="pill-tag">Schedule Student Class</span>
        <button class="btn btn-ghost btn-sm" onclick="closeModal()">✕ Close</button>
      </div>
      <h2 style="font-size:24px;">Assign a 1-on-1 Class</h2>
      <p style="font-size:14px;color:var(--muted);margin-bottom:18px;">
        Schedule a class directly onto a student's private timetable.
      </p>

      <form onsubmit="submitAssignedBooking(event)" style="display:flex;flex-direction:column;gap:14px;">
        <div>
          <label style="font-size:12px;font-weight:600;color:var(--muted);display:block;margin-bottom:5px;">Select Student</label>
          <select id="assign-student" class="input-clean" required>
            ${studentList
              .map(
                (s) =>
                  `<option value="${esc(s.id)}" ${s.id === preselectedStudentId ? "selected" : ""}>${esc(s.name)} (${esc(s.email)}) — TH:${s.thai_credits} / EN:${s.english_credits}</option>`
              )
              .join("")}
          </select>
        </div>

        ${
          STATE.portal === "admin"
            ? `
          <div>
            <label style="font-size:12px;font-weight:600;color:var(--muted);display:block;margin-bottom:5px;">Select Teacher</label>
            <select id="assign-teacher" class="input-clean">
              ${STATE.teachers.map((t) => `<option value="${esc(t.id)}">${esc(t.name)}</option>`).join("")}
            </select>
          </div>
        `
            : ""
        }

        <div class="grid-2">
          <div>
            <label style="font-size:12px;font-weight:600;color:var(--muted);display:block;margin-bottom:5px;">Course</label>
            <select id="assign-course" class="input-clean" onchange="syncModalLessonSelect('assign-course','assign-lesson')">
              <option value="thai">🇹🇭 Basic Thai</option>
              <option value="english">🇬🇧 Basic English</option>
            </select>
          </div>
          <div>
            <label style="font-size:12px;font-weight:600;color:var(--muted);display:block;margin-bottom:5px;">Lesson Number (1–8)</label>
            <select id="assign-lesson" class="input-clean">
              ${(getCourse("thai")?.lessons || [])
                .map((l) => `<option value="${l.number}">Lesson ${l.number}: ${esc(l.title)}</option>`)
                .join("")}
            </select>
          </div>
        </div>

        <div class="grid-2">
          <div>
            <label style="font-size:12px;font-weight:600;color:var(--muted);display:block;margin-bottom:5px;">Date</label>
            <input id="assign-date" type="date" class="input-clean" value="${today}" required />
          </div>
          <div>
            <label style="font-size:12px;font-weight:600;color:var(--muted);display:block;margin-bottom:5px;">Time Slot</label>
            <select id="assign-time" class="input-clean">
              ${ALL_HOURS.map((h) => `<option value="${h}" ${h === "10:00" ? "selected" : ""}>${h}</option>`).join("")}
            </select>
          </div>
        </div>

        <div style="display:flex;justify-content:flex-end;gap:10px;margin-top:8px;">
          <button type="button" class="btn btn-ghost" onclick="closeModal()">Cancel</button>
          <button type="submit" class="btn btn-primary">Schedule Class</button>
        </div>
      </form>
    </div>
  `);
}

async function submitAssignedBooking(e) {
  e.preventDefault();
  const student_id = document.getElementById("assign-student")?.value;
  const teacher_id = document.getElementById("assign-teacher")?.value || STATE.my_teacher?.id || "teacher-piya";
  const course_id = document.getElementById("assign-course")?.value;
  const lesson_number = Number(document.getElementById("assign-lesson")?.value || 1);
  const date_str = document.getElementById("assign-date")?.value;
  const time_slot = document.getElementById("assign-time")?.value;
  const course = getCourse(course_id);
  const lesson_title = (course?.lessons || []).find((l) => l.number === lesson_number)?.title || `Lesson ${lesson_number}`;

  try {
    await api("/api/book", {
      student_id,
      teacher_id,
      course_id,
      lesson_number,
      lesson_title,
      date_str,
      time_slot,
    });
    closeModal();
    await refreshState();
    renderCurrentPortal(false);
    showToast("Class scheduled for student!");
  } catch (err) {
    showToast(err.message);
  }
}

// ---------------- TEACHER: AVAILABILITY HOURS (CHOOSE TIMES FIRST, THEN CLICK SAVE) ----------------
let _availDraft = null;          // working copy of availability until teacher clicks Save
let _availDraftTeacherId = "";
let _availDirty = false;
let _availSaving = false;
let _availDragState = null;      // { mode: 'weekly'|'date', teacherId, targetOn: boolean, dateStr?: string, dow?: string }

function getActiveAvailTeacher(teacherId = "") {
  const targetId =
    teacherId ||
    (STATE.portal === "admin" && STATE.adminEditingTeacherId ? STATE.adminEditingTeacherId : "") ||
    STATE.my_teacher?.id ||
    STATE.teachers[0]?.id ||
    "";
  return STATE.teachers.find((t) => t.id === targetId) || STATE.my_teacher || STATE.teachers[0] || null;
}

function getWorkingAvailability(teacher) {
  if (!teacher) return {};
  if (!_availDraft || _availDraftTeacherId !== teacher.id) {
    _availDraft = JSON.parse(JSON.stringify(teacher.availability || {}));
    _availDraftTeacherId = teacher.id;
    _availDirty = false;
  }
  return _availDraft;
}

function updateAvailSaveControls() {
  const badge = document.getElementById("avail-save-status");
  if (badge) {
    if (_availSaving) {
      badge.className = "pill-tag amber";
      badge.textContent = "Saving…";
    } else if (_availDirty) {
      badge.className = "pill-tag amber";
      badge.textContent = "Unsaved changes";
    } else {
      badge.className = "pill-tag";
      badge.textContent = "Saved & Live ✓";
    }
  }
  document.querySelectorAll(".avail-save-btn").forEach((btn) => {
    btn.disabled = _availSaving || !_availDirty;
    btn.textContent = _availSaving ? "Saving…" : _availDirty ? "Save Availability" : "Saved ✓";
  });
  document.querySelectorAll(".avail-discard-btn").forEach((btn) => {
    btn.style.display = _availDirty && !_availSaving ? "inline-flex" : "none";
  });
}

function renderAvailStudentPreviewHtml(teacher, availOverride = null) {
  const previewTeacher = availOverride ? { ...teacher, availability: availOverride } : teacher;
  const previewDays = getUpcomingDays(7, 0);
  const previewNowKey = getBangkokNowKey();
  const previewHourSet = new Set();
  for (const d of previewDays) {
    for (const hr of getTeacherSlotsForDate(previewTeacher, d.dateStr, d.dow)) previewHourSet.add(hr);
    for (const b of STATE.busy) {
      if (b.teacher_id === teacher.id && b.date_str === d.dateStr && b.time_slot) previewHourSet.add(b.time_slot);
    }
  }
  const previewHours = previewHourSet.size ? Array.from(previewHourSet).sort() : ["09:00", "10:00", "14:00", "15:00", "19:00"];
  return `
    <div class="timetable-wrap">
      <div class="tt-grid">
        <div class="tt-cell tt-head">UTC+7</div>
        ${previewDays
          .map((d) => `<div class="tt-cell tt-head"><span>${esc(d.dow)}</span><strong>${esc(d.monthShort)} ${d.dom}</strong></div>`)
          .join("")}
        ${previewHours
          .map(
            (hr) => `
            <div class="tt-cell" style="font-weight:600;color:var(--muted);background:#FAFAFC;">${hr}</div>
            ${previewDays
              .map((d) => {
                const isBooked = STATE.busy.some(
                  (b) => b.teacher_id === teacher.id && b.date_str === d.dateStr && b.time_slot === hr
                );
                const isEnabled = getTeacherSlotsForDate(previewTeacher, d.dateStr, d.dow).includes(hr);
                const isFuture = `${d.dateStr}T${hr}` > previewNowKey;
                if (isBooked) {
                  return `<div class="tt-cell"><span class="tt-chip-booked" style="cursor:default;">Booked</span></div>`;
                }
                if (isEnabled && isFuture) {
                  return `<div class="tt-cell"><span class="tt-chip-open" style="cursor:default;display:inline-flex;align-items:center;justify-content:center;">Open</span></div>`;
                }
                return `<div class="tt-cell"><span style="color:var(--line-strong);">—</span></div>`;
              })
              .join("")}
          `
          )
          .join("")}
      </div>
    </div>
  `;
}

function syncAvailabilityDomInPlace(teacher) {
  const avail = getWorkingAvailability(teacher);
  const draftTeacher = { ...teacher, availability: avail };
  const totalWeeklyHours = DAYS_SHORT.reduce((sum, d) => sum + (avail[d] || []).length, 0);
  const totalEl = document.getElementById("avail-total-hours");
  if (totalEl) totalEl.textContent = `${totalWeeklyHours} weekly hrs open · Bangkok GMT+7`;

  for (const day of DAYS_SHORT) {
    const daySlots = avail[day] || [];
    const cntEl = document.getElementById(`avail-day-count-${day}`);
    if (cntEl) cntEl.textContent = `${daySlots.length} hrs open`;
    document.querySelectorAll(`.avail-hour-chip[data-mode="weekly"][data-day="${day}"]`).forEach((btn) => {
      btn.classList.toggle("on", daySlots.includes(btn.dataset.hour));
    });
  }

  const dateOverrides = avail._dates && typeof avail._dates === "object" ? avail._dates : {};
  const upcoming14 = getUpcomingDays(14, 0);
  const selDateObj = upcoming14.find((d) => d.dateStr === STATE.teacherAvailSelectedDate) || upcoming14[0];
  upcoming14.forEach((d) => {
    const pill = document.querySelector(`.day-pill[data-avail-date="${d.dateStr}"]`);
    if (!pill) return;
    const isCustom = Object.prototype.hasOwnProperty.call(dateOverrides, d.dateStr);
    const openCount = getOpenSlotsForDate(draftTeacher, d.dateStr, d.dow).length;
    pill.classList.toggle("no-slots", openCount === 0);
    const dowEl = pill.querySelector(".dow");
    if (dowEl) dowEl.textContent = `${d.dow}${isCustom ? " ★" : ""}`;
    const cntEl = pill.querySelector(".day-slot-count");
    if (cntEl) cntEl.textContent = openCount > 0 ? `${openCount} open` : "Off";
  });

  if (selDateObj) {
    const selSlots = getTeacherSlotsForDate(draftTeacher, selDateObj.dateStr, selDateObj.dow);
    const hasCustom = Object.prototype.hasOwnProperty.call(dateOverrides, selDateObj.dateStr);
    const badgeEl = document.getElementById("avail-date-override-badge");
    if (badgeEl) {
      badgeEl.className = `pill-tag ${hasCustom ? "amber" : "gray"}`;
      badgeEl.textContent = hasCustom ? "Custom Date Override" : `Using ${selDateObj.dow} Weekly Default`;
    }
    const selCntEl = document.getElementById("avail-date-count");
    if (selCntEl) selCntEl.textContent = `${selSlots.length} hrs enabled for this date`;
    document.querySelectorAll(`.avail-hour-chip[data-mode="date"]`).forEach((btn) => {
      btn.classList.toggle("on", selSlots.includes(btn.dataset.hour));
    });
  }

  const previewHost = document.getElementById("avail-student-preview");
  if (previewHost) previewHost.innerHTML = renderAvailStudentPreviewHtml(teacher, avail);
  updateAvailSaveControls();
}

function markAvailDraftDirty(teacher) {
  _availDirty = true;
  syncAvailabilityDomInPlace(teacher);
}

async function saveTeacherAvailabilityDraft(teacherId = "") {
  const teacher = getActiveAvailTeacher(teacherId);
  if (!teacher || !_availDraft || _availSaving) return;
  _availSaving = true;
  updateAvailSaveControls();
  try {
    const payloadAvail = JSON.parse(JSON.stringify(_availDraft));
    const res = await api("/api/teacher/availability", { teacher_id: teacher.id, availability: payloadAvail });
    const savedAvail = res?.availability || payloadAvail;
    teacher.availability = savedAvail;
    if (STATE.my_teacher && STATE.my_teacher.id === teacher.id) {
      STATE.my_teacher.availability = savedAvail;
    }
    _availDraft = JSON.parse(JSON.stringify(savedAvail));
    _availDraftTeacherId = teacher.id;
    _availDirty = false;
    showToast("Availability saved! Students can now book these times.");
  } catch (err) {
    showToast(err.message || "Could not save availability.");
  } finally {
    _availSaving = false;
    syncAvailabilityDomInPlace(teacher);
  }
}

function discardTeacherAvailabilityDraft(teacherId = "") {
  const teacher = getActiveAvailTeacher(teacherId);
  if (!teacher) return;
  _availDraft = JSON.parse(JSON.stringify(teacher.availability || {}));
  _availDraftTeacherId = teacher.id;
  _availDirty = false;
  syncAvailabilityDomInPlace(teacher);
  showToast("Unsaved changes discarded.");
}

function applyWeeklyChipToggle(teacherId, day, hour, forceOn = null) {
  const teacher = getActiveAvailTeacher(teacherId);
  if (!teacher) return false;
  const avail = getWorkingAvailability(teacher);
  const list = new Set(avail[day] || []);
  const nextOn = forceOn === null ? !list.has(hour) : Boolean(forceOn);
  if (nextOn === list.has(hour)) return nextOn;
  if (nextOn) list.add(hour);
  else list.delete(hour);
  avail[day] = Array.from(list).sort();
  markAvailDraftDirty(teacher);
  return nextOn;
}

function applyDateChipToggle(teacherId, dateStr, dow, hour, forceOn = null) {
  const teacher = getActiveAvailTeacher(teacherId);
  if (!teacher) return false;
  const avail = getWorkingAvailability(teacher);
  if (!avail._dates || typeof avail._dates !== "object") avail._dates = {};
  const baseList = Object.prototype.hasOwnProperty.call(avail._dates, dateStr)
    ? avail._dates[dateStr]
    : avail[dow] || [];
  const set = new Set(baseList);
  const nextOn = forceOn === null ? !set.has(hour) : Boolean(forceOn);
  if (nextOn === set.has(hour) && Object.prototype.hasOwnProperty.call(avail._dates, dateStr)) return nextOn;
  if (nextOn) set.add(hour);
  else set.delete(hour);
  avail._dates[dateStr] = Array.from(set).sort();
  markAvailDraftDirty(teacher);
  return nextOn;
}

function onAvailChipPointerDown(e, btn) {
  if (e.button !== undefined && e.button !== 0) return;
  e.preventDefault();
  const mode = btn.dataset.mode;
  const teacherId = btn.dataset.teacher;
  const hour = btn.dataset.hour;
  if (mode === "weekly") {
    const day = btn.dataset.day;
    const nextOn = applyWeeklyChipToggle(teacherId, day, hour, null);
    _availDragState = { mode: "weekly", teacherId, targetOn: nextOn };
  } else if (mode === "date") {
    const dateStr = btn.dataset.date;
    const dow = btn.dataset.dow;
    const nextOn = applyDateChipToggle(teacherId, dateStr, dow, hour, null);
    _availDragState = { mode: "date", teacherId, dateStr, dow, targetOn: nextOn };
  }
}

function onAvailChipPointerEnter(btn) {
  if (!_availDragState) return;
  const mode = btn.dataset.mode;
  if (mode !== _availDragState.mode) return;
  const hour = btn.dataset.hour;
  if (mode === "weekly") {
    applyWeeklyChipToggle(_availDragState.teacherId, btn.dataset.day, hour, _availDragState.targetOn);
  } else if (mode === "date" && btn.dataset.date === _availDragState.dateStr) {
    applyDateChipToggle(_availDragState.teacherId, _availDragState.dateStr, _availDragState.dow, hour, _availDragState.targetOn);
  }
}

if (!window._speakoAvailPointerUpBound) {
  window._speakoAvailPointerUpBound = true;
  window.addEventListener("pointerup", () => {
    _availDragState = null;
  });
  window.addEventListener("pointercancel", () => {
    _availDragState = null;
  });
}

function renderTeacherAvailability(main) {
  const teacher = getActiveAvailTeacher();
  if (!teacher) return;
  const avail = getWorkingAvailability(teacher);
  const draftTeacher = { ...teacher, availability: avail };
  const dateOverrides = avail._dates && typeof avail._dates === "object" ? avail._dates : {};
  const upcoming14 = getUpcomingDays(14, 0);
  if (!STATE.teacherAvailSelectedDate || !upcoming14.some((d) => d.dateStr === STATE.teacherAvailSelectedDate)) {
    STATE.teacherAvailSelectedDate = upcoming14[0].dateStr;
  }
  const selDateObj = upcoming14.find((d) => d.dateStr === STATE.teacherAvailSelectedDate) || upcoming14[0];
  const hasDateOverride = Object.prototype.hasOwnProperty.call(dateOverrides, selDateObj.dateStr);
  const selDateSlots = getTeacherSlotsForDate(draftTeacher, selDateObj.dateStr, selDateObj.dow);
  const totalWeeklyHours = DAYS_SHORT.reduce((sum, d) => sum + (avail[d] || []).length, 0);

  main.innerHTML = `
    <div class="page-hero">
      <div>
        <div style="display:flex;align-items:center;gap:8px;flex-wrap:wrap;">
          ${
            STATE.portal === "admin"
              ? `<button class="btn btn-ghost btn-sm" onclick="_availDraft=null;_availDirty=false;STATE.adminEditingTeacherId='';renderCurrentPortal(false)">← Back to Teachers</button>`
              : ""
          }
          <span class="pill-tag">Teaching Availability · ${esc(teacher.name)}</span>
          <span id="avail-total-hours" class="pill-tag gray">${totalWeeklyHours} weekly hrs open · Bangkok GMT+7</span>
          <span id="avail-save-status" class="pill-tag ${_availDirty ? "amber" : ""}">${_availDirty ? "Unsaved changes" : "Saved & Live ✓"}</span>
        </div>
        <h1 style="margin-top:8px;">My Availability Schedule</h1>
        <p>Select your available times first, then click <strong>Save Availability</strong> to publish them for students to book.</p>
      </div>
      <div style="display:flex;gap:8px;flex-wrap:wrap;align-items:center;">
        <button type="button" class="btn btn-ghost btn-sm avail-discard-btn" style="display:${_availDirty ? "inline-flex" : "none"};" onclick="discardTeacherAvailabilityDraft('${esc(teacher.id)}')">Discard</button>
        <button type="button" class="btn btn-primary avail-save-btn" ${_availDirty ? "" : "disabled"} onclick="saveTeacherAvailabilityDraft('${esc(teacher.id)}')">${_availDirty ? "Save Availability" : "Saved ✓"}</button>
      </div>
    </div>

    <!-- 0. AI Schedule Manager (Google Calendar Auto-Sync) -->
    <div id="ai-schedule-manager-card" class="card ai-mgr-shell anim-up" style="margin-bottom:24px;">
      <div class="ai-mgr-header">
        <div class="ai-mgr-brand">
          <div class="ai-mgr-orb">✨</div>
          <div>
            <div style="font-weight:800;font-size:16px;color:var(--navy);">Speako AI Schedule Manager</div>
            <div style="font-size:12.5px;color:var(--muted);">Loading your live Google Calendar &amp; AI chat...</div>
          </div>
        </div>
      </div>
    </div>

    <!-- 1. Weekly Recurring Schedule -->
    <div class="card anim-up" style="margin-bottom:24px;">
      <div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:16px;flex-wrap:wrap;gap:10px;">
        <div>
          <h3 style="font-size:18px;">Weekly Teaching Hours (GMT+7)</h3>
          <p style="font-size:13px;color:var(--muted);margin-top:2px;">Click or drag across hours to select instantly.</p>
        </div>
        <div style="display:flex;gap:6px;flex-wrap:wrap;">
          <button type="button" class="btn btn-ghost btn-sm" onclick="applyTeacherWeeklyPreset('${esc(teacher.id)}','weekdays_9_17')">Weekdays 09–17</button>
          <button type="button" class="btn btn-ghost btn-sm" onclick="applyTeacherWeeklyPreset('${esc(teacher.id)}','copy_mon')">Copy Mon → Tue–Fri</button>
          <button type="button" class="btn btn-ghost btn-sm" style="color:var(--red);" onclick="applyTeacherWeeklyPreset('${esc(teacher.id)}','clear_all')">Clear All</button>
        </div>
      </div>

      <div style="display:flex;flex-direction:column;gap:16px;">
        ${DAYS_SHORT.map((day) => {
          const daySlots = avail[day] || [];
          return `
            <div class="avail-day-row">
              <div class="avail-day-meta">
                <div>
                  <strong style="font-size:15px;">${day}</strong>
                  <div id="avail-day-count-${day}" style="font-size:12px;color:var(--muted);">${daySlots.length} hrs open</div>
                </div>
                <div class="avail-day-presets">
                  <button type="button" class="avail-mini-btn" onclick="setTeacherDayPreset('${esc(teacher.id)}','${day}','morning')">AM</button>
                  <button type="button" class="avail-mini-btn" onclick="setTeacherDayPreset('${esc(teacher.id)}','${day}','afternoon')">PM</button>
                  <button type="button" class="avail-mini-btn" onclick="setTeacherDayPreset('${esc(teacher.id)}','${day}','evening')">Eve</button>
                  <button type="button" class="avail-mini-btn" onclick="setTeacherDayPreset('${esc(teacher.id)}','${day}','all')">All</button>
                  <button type="button" class="avail-mini-btn danger" onclick="setTeacherDayPreset('${esc(teacher.id)}','${day}','clear')">Off</button>
                </div>
              </div>
              <div class="avail-hours-wrap">
                ${ALL_HOURS.map((hr) => {
                  const isOn = daySlots.includes(hr);
                  return `<button type="button" class="avail-hour-chip ${isOn ? "on" : ""}" data-mode="weekly" data-teacher="${esc(teacher.id)}" data-day="${day}" data-hour="${hr}" onpointerdown="onAvailChipPointerDown(event, this)" onpointerenter="onAvailChipPointerEnter(this)" onclick="if(event.detail===0)toggleTeacherHour('${esc(teacher.id)}','${day}','${hr}')">${hr}</button>`;
                }).join("")}
              </div>
            </div>
          `;
        }).join("")}
      </div>

      <div style="display:flex;justify-content:flex-end;gap:10px;margin-top:20px;padding-top:16px;border-top:1px solid var(--line);flex-wrap:wrap;">
        <button type="button" class="btn btn-ghost avail-discard-btn" style="display:${_availDirty ? "inline-flex" : "none"};" onclick="discardTeacherAvailabilityDraft('${esc(teacher.id)}')">Discard Changes</button>
        <button type="button" class="btn btn-primary avail-save-btn" ${_availDirty ? "" : "disabled"} onclick="saveTeacherAvailabilityDraft('${esc(teacher.id)}')">${_availDirty ? "Save Availability" : "Saved ✓"}</button>
      </div>
    </div>

    <!-- 2. Specific Date Overrides (Next 14 Days) -->
    <div class="card anim-up" style="margin-bottom:24px;">
      <div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:14px;flex-wrap:wrap;gap:10px;">
        <div>
          <h3 style="font-size:18px;">Specific Date Exceptions (Next 14 Days)</h3>
          <p style="font-size:13px;color:var(--muted);margin-top:2px;">Optional: pick any date to open extra hours or block off a single day, then click <strong>Save Availability</strong>.</p>
        </div>
        <div style="display:flex;gap:8px;flex-wrap:wrap;">
          <button type="button" class="btn btn-ghost btn-sm" onclick="setTeacherDateOverridePreset('${esc(teacher.id)}','${esc(selDateObj.dateStr)}','day_off')">Mark ${esc(selDateObj.monthShort)} ${selDateObj.dom} Off</button>
          ${
            hasDateOverride
              ? `<button type="button" class="btn btn-ghost btn-sm" onclick="setTeacherDateOverridePreset('${esc(teacher.id)}','${esc(selDateObj.dateStr)}','reset')">Reset to Weekly Default</button>`
              : ""
          }
        </div>
      </div>

      <div class="date-strip" style="margin-bottom:16px;grid-template-columns:repeat(7,1fr);">
        ${upcoming14
          .map((d) => {
            const isCustom = Object.prototype.hasOwnProperty.call(dateOverrides, d.dateStr);
            const openCount = getOpenSlotsForDate(draftTeacher, d.dateStr, d.dow).length;
            return `
              <button type="button" class="day-pill ${d.dateStr === selDateObj.dateStr ? "selected" : ""} ${openCount === 0 ? "no-slots" : ""}" data-avail-date="${d.dateStr}" onclick="STATE.teacherAvailSelectedDate='${d.dateStr}';renderTeacherAvailability(document.getElementById('app-main'))">
                <div class="dow">${esc(d.dow)}${isCustom ? " ★" : ""}</div>
                <div class="dom">${d.dom}</div>
                <div class="dow" style="font-size:10px;">${esc(d.monthShort)}</div>
                <div class="day-slot-count">${openCount > 0 ? `${openCount} open` : "Off"}</div>
              </button>
            `;
          })
          .join("")}
      </div>

      <div style="padding:16px;border-radius:16px;background:var(--bg);">
        <div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:12px;flex-wrap:wrap;gap:8px;">
          <div>
            <strong>${esc(selDateObj.fullLabel)}</strong>
            <span id="avail-date-override-badge" class="pill-tag ${hasDateOverride ? "amber" : "gray"}" style="margin-left:8px;">
              ${hasDateOverride ? "Custom Date Override" : `Using ${esc(selDateObj.dow)} Weekly Default`}
            </span>
          </div>
          <span id="avail-date-count" style="font-size:12.5px;color:var(--muted);">${selDateSlots.length} hrs enabled for this date</span>
        </div>
        <div class="avail-hours-wrap">
          ${ALL_HOURS.map((hr) => {
            const isOn = selDateSlots.includes(hr);
            const isBooked = STATE.busy.some(
              (b) => b.teacher_id === teacher.id && b.date_str === selDateObj.dateStr && b.time_slot === hr
            );
            return `<button type="button" class="avail-hour-chip ${isOn ? "on" : ""} ${isBooked ? "booked" : ""}" data-mode="date" data-teacher="${esc(teacher.id)}" data-date="${esc(selDateObj.dateStr)}" data-dow="${esc(selDateObj.dow)}" data-hour="${hr}" onpointerdown="onAvailChipPointerDown(event, this)" onpointerenter="onAvailChipPointerEnter(this)" onclick="if(event.detail===0)toggleTeacherDateHour('${esc(teacher.id)}','${esc(selDateObj.dateStr)}','${esc(selDateObj.dow)}','${hr}')" title="${isBooked ? "Already booked by a student" : "Toggle this hour for " + selDateObj.fullLabel}">${hr}${isBooked ? " · Booked" : ""}</button>`;
          }).join("")}
        </div>
      </div>
    </div>

    <!-- 3. Live Student Preview (Next 7 Days) -->
    <div class="anim-up">
      <div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:14px;flex-wrap:wrap;gap:10px;">
        <div>
          <h3 style="font-size:18px;">Student Booking Preview (Next 7 Days)</h3>
          <p style="font-size:13px;color:var(--muted);">Once you click <strong>Save Availability</strong>, students will see these exact open slots with ${esc(teacher.name)}.</p>
        </div>
        <div style="display:flex;gap:12px;font-size:12.5px;align-items:center;flex-wrap:wrap;">
          <span><span style="display:inline-block;width:10px;height:10px;border-radius:3px;background:var(--teal);margin-right:5px;"></span>Bookable by Students</span>
          <span><span style="display:inline-block;width:10px;height:10px;border-radius:3px;background:var(--navy);margin-right:5px;"></span>Booked</span>
        </div>
      </div>
      <div id="avail-student-preview">
        ${renderAvailStudentPreviewHtml(teacher, avail)}
      </div>
    </div>
  `;
  loadAiScheduleManager(teacher.id);
}

let _aiSchedState = null;
let _aiSchedLoading = false;
let _aiSchedSettingsOpen = false;
let _aiChatMessages = [];
let _aiChatThinking = false;

async function loadAiScheduleManager(teacherId) {
  const container = document.getElementById("ai-schedule-manager-card");
  if (!container || _aiSchedLoading) return;
  _aiSchedLoading = true;
  try {
    const res = await api(`/api/teacher/ai-schedule?teacher_id=${encodeURIComponent(teacherId)}`);
    _aiSchedState = res;
    if (_aiChatMessages.length === 0) {
      const cfg = res?.config || {};
      const evCount = (res?.upcoming_events || []).length;
      const intro = cfg.last_sync_summary
        ? `Hi! I'm synced with your Google Calendar (${evCount} upcoming events). ${cfg.last_sync_summary}`
        : `Hi! I'm your Speako AI Schedule Manager. I read your Google Calendar (${evCount} upcoming events), keep your hours between ${String(cfg.earliest_hour ?? 11).padStart(2, "0")}:00–${String(cfg.latest_hour ?? 19).padStart(2, "0")}:00 with a ${Number(cfg.buffer_minutes ?? 60)}-min buffer, and always ask before touching personal events. What would you like to adjust?`;
      _aiChatMessages.push({
        role: "assistant",
        text: intro,
        badges: res?.calendar_connected ? ["Calendar Connected"] : ["OAuth Needed"],
      });
    }
    renderAiScheduleManagerCard(teacherId);
  } catch (err) {
    if (container) {
      container.innerHTML = `<div style="padding:18px 22px;font-size:13px;color:var(--red);">Could not load AI Schedule Manager: ${esc(err.message || err)}</div>`;
    }
  } finally {
    _aiSchedLoading = false;
  }
}

function toggleAiScheduleSettings(teacherId) {
  _aiSchedSettingsOpen = !_aiSchedSettingsOpen;
  renderAiScheduleManagerCard(teacherId);
}

function useAiQuickPrompt(teacherId, text) {
  const input = document.getElementById("ai-cmd-input");
  if (input) input.value = text;
  sendAiScheduleCommand(teacherId);
}

function renderAiScheduleManagerCard(teacherId) {
  const container = document.getElementById("ai-schedule-manager-card");
  if (!container || !_aiSchedState) return;
  const cfg = _aiSchedState.config || {};
  const pending = _aiSchedState.pending_actions || [];
  const logs = _aiSchedState.logs || [];
  const events = _aiSchedState.upcoming_events || [];
  const calOk = Boolean(_aiSchedState.calendar_connected);
  const hourOpts = (sel) =>
    Array.from({ length: 18 }, (_, i) => i + 6)
      .map((h) => `<option value="${h}" ${Number(sel) === h ? "selected" : ""}>${String(h).padStart(2, "0")}:00</option>`)
      .join("");

  const messagesHtml = _aiChatMessages
    .map((m) => {
      const badgesHtml = (m.badges || [])
        .map((b) => `<span class="ai-msg-badge ${b.includes("Permission") || b.includes("OAuth") ? "warn" : ""}">${esc(b)}</span>`)
        .join("");
      return `
        <div class="ai-msg-row ${m.role === "user" ? "user" : "assistant"}">
          ${m.role === "assistant" ? `<div class="ai-msg-avatar">✨</div>` : ""}
          <div class="ai-msg-bubble">
            <div>${esc(m.text)}</div>
            ${badgesHtml ? `<div class="ai-msg-meta">${badgesHtml}</div>` : ""}
          </div>
        </div>`;
    })
    .join("");

  const typingHtml = _aiChatThinking
    ? `
      <div class="ai-msg-row assistant">
        <div class="ai-msg-avatar">✨</div>
        <div class="ai-msg-bubble">
          <div class="ai-typing-dots"><span></span><span></span><span></span></div>
        </div>
      </div>`
    : "";

  container.innerHTML = `
    <div class="ai-mgr-header">
      <div class="ai-mgr-brand">
        <div class="ai-mgr-orb">✨</div>
        <div>
          <div style="display:flex;align-items:center;gap:8px;flex-wrap:wrap;">
            <strong style="font-size:17px;color:var(--navy);">Speako AI Schedule Manager</strong>
            <span class="pill-tag ${calOk ? "" : "amber"}" style="font-size:11px;padding:3px 9px;">
              ${calOk ? `<span class="ai-mgr-live-dot"></span>Live Sync` : "Calendar OAuth Needed"}
            </span>
          </div>
          <div style="font-size:12.5px;color:var(--muted);margin-top:2px;">
            Powered by Cloudflare Workers AI · ${events.length} upcoming calendar events
          </div>
        </div>
      </div>
      <div style="display:flex;gap:8px;flex-wrap:wrap;align-items:center;">
        <button type="button" class="btn btn-ghost btn-sm" onclick="toggleAiScheduleSettings('${esc(teacherId)}')">⚙️ ${_aiSchedSettingsOpen ? "Hide Rules" : "Rules"}</button>
        <button type="button" class="btn btn-primary btn-sm" id="ai-sched-sync-btn" onclick="triggerAiScheduleSync('${esc(teacherId)}')">🔄 Sync Now</button>
      </div>
    </div>

    <div class="ai-mgr-rule-strip">
      <span class="ai-mgr-chip-meta">🕚 ${String(cfg.earliest_hour ?? 11).padStart(2, "0")}:00–${String(cfg.latest_hour ?? 19).padStart(2, "0")}:00</span>
      <span class="ai-mgr-chip-meta">🛡️ ${Number(cfg.buffer_minutes ?? 60)}m personal buffer</span>
      <span class="ai-mgr-chip-meta">⚡ ${cfg.auto_sync ? "Auto-sync 15m" : "Manual sync"}</span>
      <span class="ai-mgr-chip-meta">✉️ ${cfg.email_on_add ? "Email alerts ON" : "Email alerts OFF"}</span>
      <span class="ai-mgr-chip-meta">🔒 Personal events protected</span>
    </div>

    ${
      _aiSchedSettingsOpen
        ? `
      <div class="ai-mgr-settings-drawer">
        <div style="display:grid;grid-template-columns:repeat(auto-fit,minmax(160px,1fr));gap:10px;margin-bottom:12px;">
          <label style="font-size:12px;font-weight:600;color:var(--navy);">
            Earliest Teaching Slot
            <select id="ai-cfg-earliest" class="input" style="margin-top:4px;">${hourOpts(cfg.earliest_hour ?? 11)}</select>
          </label>
          <label style="font-size:12px;font-weight:600;color:var(--navy);">
            Latest Teaching Slot
            <select id="ai-cfg-latest" class="input" style="margin-top:4px;">${hourOpts(cfg.latest_hour ?? 19)}</select>
          </label>
          <label style="font-size:12px;font-weight:600;color:var(--navy);">
            Personal Event Buffer
            <select id="ai-cfg-buffer" class="input" style="margin-top:4px;">
              <option value="0" ${Number(cfg.buffer_minutes) === 0 ? "selected" : ""}>0 min</option>
              <option value="30" ${Number(cfg.buffer_minutes) === 30 ? "selected" : ""}>30 min before &amp; after</option>
              <option value="60" ${Number(cfg.buffer_minutes ?? 60) === 60 ? "selected" : ""}>60 min before &amp; after</option>
              <option value="90" ${Number(cfg.buffer_minutes) === 90 ? "selected" : ""}>90 min before &amp; after</option>
              <option value="120" ${Number(cfg.buffer_minutes) === 120 ? "selected" : ""}>120 min before &amp; after</option>
            </select>
          </label>
          <div style="display:flex;flex-direction:column;justify-content:center;gap:6px;padding-top:14px;font-size:12.5px;">
            <label style="display:flex;align-items:center;gap:6px;cursor:pointer;">
              <input type="checkbox" id="ai-cfg-autosync" ${cfg.auto_sync ? "checked" : ""} /> Auto-sync every 15 min
            </label>
            <label style="display:flex;align-items:center;gap:6px;cursor:pointer;">
              <input type="checkbox" id="ai-cfg-email" ${cfg.email_on_add ? "checked" : ""} /> Email me when AI adds event
            </label>
          </div>
        </div>
        <div style="display:flex;gap:8px;align-items:flex-end;flex-wrap:wrap;">
          <label style="flex:1;min-width:220px;font-size:12px;font-weight:600;color:var(--navy);">
            Extra AI Rules (optional)
            <input id="ai-cfg-rules" class="input" style="margin-top:4px;" placeholder="e.g. Max 3 classes per day, close Sunday mornings..." value="${esc(cfg.custom_rules || "")}" />
          </label>
          <button type="button" class="btn btn-primary btn-sm" onclick="saveAiScheduleSettings('${esc(teacherId)}')">Save Rules &amp; Sync</button>
        </div>
      </div>`
        : ""
    }

    ${
      pending.length > 0
        ? `
      <div style="margin:14px 20px 0;padding:14px;border-radius:16px;background:#fff7ed;border:1.5px solid #fdba74;">
        <div style="font-weight:700;color:#9a3412;font-size:13.5px;margin-bottom:8px;">⚠️ Permission Required — Personal Calendar Events (${pending.length})</div>
        <div style="display:flex;flex-direction:column;gap:8px;">
          ${pending
            .map(
              (a) => `
            <div style="display:flex;justify-content:space-between;align-items:center;gap:10px;flex-wrap:wrap;background:#fff;padding:10px 12px;border-radius:12px;border:1px solid #fed7aa;">
              <div>
                <div style="font-weight:600;font-size:13.5px;">${esc(a.event_summary || "Personal Event")}</div>
                <div style="font-size:12px;color:var(--muted);">${esc(a.event_start || "")} · ${esc(a.reason || "")}</div>
              </div>
              <div style="display:flex;gap:6px;">
                <button type="button" class="btn btn-sm" style="background:#dc2626;color:#fff;" onclick="resolveAiPermission('${esc(teacherId)}','${esc(a.id)}','approve')">Approve Erase</button>
                <button type="button" class="btn btn-ghost btn-sm" onclick="resolveAiPermission('${esc(teacherId)}','${esc(a.id)}','reject')">Keep Event</button>
              </div>
            </div>`
            )
            .join("")}
        </div>
      </div>`
        : ""
    }

    <div id="ai-chat-body" class="ai-chat-body">
      ${messagesHtml}
      ${typingHtml}
    </div>

    <div class="ai-quick-prompts">
      <button type="button" class="ai-prompt-chip" onclick="useAiQuickPrompt('${esc(teacherId)}','Sync my Google Calendar now')">🔄 Sync calendar</button>
      <button type="button" class="ai-prompt-chip" onclick="useAiQuickPrompt('${esc(teacherId)}','What is on my schedule this week?')">📅 This week</button>
      <button type="button" class="ai-prompt-chip" onclick="useAiQuickPrompt('${esc(teacherId)}','Add a Speako AI prep block tomorrow at 14:00')">➕ Add prep block</button>
    </div>

    <div class="ai-chat-composer-wrap">
      <div class="ai-chat-composer">
        <input id="ai-cmd-input" type="text" placeholder="Message Speako AI... (e.g. 'Add a class block tomorrow at 15:00')" onkeydown="if(event.key==='Enter')sendAiScheduleCommand('${esc(teacherId)}')" ${_aiChatThinking ? "disabled" : ""} />
        <button type="button" class="ai-chat-send-btn" id="ai-cmd-btn" title="Send" onclick="sendAiScheduleCommand('${esc(teacherId)}')" ${_aiChatThinking ? "disabled" : ""}>↑</button>
      </div>
    </div>

    ${
      logs.length > 0
        ? `
      <div class="ai-mgr-footer">
        <details style="font-size:12.5px;">
          <summary style="cursor:pointer;font-weight:600;color:var(--muted);">Recent Auto-Sync History (${logs.length})</summary>
          <div style="margin-top:8px;display:flex;flex-direction:column;gap:6px;">
            ${logs
              .slice(0, 6)
              .map(
                (l) => `
              <div style="padding:7px 10px;border-radius:10px;background:rgba(255,255,255,0.86);border:1px solid #e2e8f0;">
                <strong>[${esc(l.trigger_source)}]</strong> ${esc(l.summary)}
                <span style="color:var(--muted);font-size:11px;margin-left:6px;">${esc((l.created_at || "").slice(0, 16).replace("T", " "))} UTC</span>
              </div>`
              )
              .join("")}
          </div>
        </details>
      </div>`
        : ""
    }
  `;

  const chatBody = document.getElementById("ai-chat-body");
  if (chatBody) chatBody.scrollTop = chatBody.scrollHeight;
}

async function saveAiScheduleSettings(teacherId) {
  try {
    const payload = {
      teacher_id: teacherId,
      earliest_hour: parseInt(document.getElementById("ai-cfg-earliest")?.value || "11", 10),
      latest_hour: parseInt(document.getElementById("ai-cfg-latest")?.value || "19", 10),
      buffer_minutes: parseInt(document.getElementById("ai-cfg-buffer")?.value || "60", 10),
      auto_sync: Boolean(document.getElementById("ai-cfg-autosync")?.checked),
      email_on_add: Boolean(document.getElementById("ai-cfg-email")?.checked),
      custom_rules: document.getElementById("ai-cfg-rules")?.value || "",
      sync_now: true,
    };
    const res = await api("/api/teacher/ai-schedule/config", payload);
    if (res?.sync?.availability) {
      const teacher = getActiveAvailTeacher(teacherId);
      if (teacher) {
        teacher.availability = res.sync.availability;
        _availDraft = JSON.parse(JSON.stringify(res.sync.availability));
        _availDirty = false;
      }
    }
    _aiSchedSettingsOpen = false;
    _aiChatMessages.push({
      role: "assistant",
      text: res?.sync?.summary || "Saved your new rules and synced your schedule!",
      badges: ["Rules Saved", "Calendar Synced"],
    });
    showToast("AI Schedule rules saved & synced!", "success");
    await loadAiScheduleManager(teacherId);
    renderTeacherAvailability(document.getElementById("app-main"));
  } catch (err) {
    showToast(err.message || "Failed to save AI settings", "error");
  }
}

async function triggerAiScheduleSync(teacherId) {
  const btn = document.getElementById("ai-sched-sync-btn");
  if (btn) {
    btn.disabled = true;
    btn.textContent = "Syncing...";
  }
  try {
    const res = await api("/api/teacher/ai-schedule/sync", { teacher_id: teacherId });
    if (res?.sync?.availability) {
      const teacher = getActiveAvailTeacher(teacherId);
      if (teacher) {
        teacher.availability = res.sync.availability;
        _availDraft = JSON.parse(JSON.stringify(res.sync.availability));
        _availDirty = false;
      }
    }
    _aiChatMessages.push({
      role: "assistant",
      text: res?.sync?.summary || "Synced your Google Calendar with speakolanguages.com.",
      badges: res?.ok ? ["Calendar Synced"] : ["Sync Issue"],
    });
    showToast(res?.sync?.summary || "Calendar synced!", res?.ok ? "success" : "error");
    renderTeacherAvailability(document.getElementById("app-main"));
  } catch (err) {
    showToast(err.message || "Sync failed", "error");
  } finally {
    if (btn) {
      btn.disabled = false;
      btn.textContent = "🔄 Sync Now";
    }
  }
}

async function resolveAiPermission(teacherId, actionId, decision) {
  try {
    await api("/api/teacher/ai-schedule/action", { teacher_id: teacherId, action_id: actionId, decision });
    _aiChatMessages.push({
      role: "assistant",
      text: decision === "approve" ? "Done — removed the personal event as approved and re-synced your slots." : "Got it — I kept your personal event untouched.",
      badges: [decision === "approve" ? "Approved & Synced" : "Event Kept"],
    });
    showToast(decision === "approve" ? "Event removed & schedule re-synced." : "Personal event kept.", "success");
    renderTeacherAvailability(document.getElementById("app-main"));
  } catch (err) {
    showToast(err.message || "Failed to process decision", "error");
  }
}

async function sendAiScheduleCommand(teacherId) {
  const input = document.getElementById("ai-cmd-input");
  const msg = (input?.value || "").trim();
  if (!msg || _aiChatThinking) return;
  _aiChatMessages.push({ role: "user", text: msg });
  _aiChatThinking = true;
  if (input) input.value = "";
  renderAiScheduleManagerCard(teacherId);

  try {
    const res = await api("/api/teacher/ai-schedule/command", { teacher_id: teacherId, message: msg });
    const badges = [];
    if (res?.created?.email_sent) badges.push("✉️ Email Sent");
    if (res?.requires_permission) badges.push("⚠️ Permission Requested");
    if (res?.auto_deleted) badges.push("✓ AI Event Removed");
    if (res?.sync?.ok) badges.push("✓ Slots Synced");
    _aiChatMessages.push({
      role: "assistant",
      text: res?.reply || "Done!",
      badges,
    });
    if (res?.sync?.availability) {
      const teacher = getActiveAvailTeacher(teacherId);
      if (teacher) {
        teacher.availability = res.sync.availability;
        _availDraft = JSON.parse(JSON.stringify(res.sync.availability));
        _availDirty = false;
      }
    }
    _aiChatThinking = false;
    await loadAiScheduleManager(teacherId);
    renderAiScheduleManagerCard(teacherId);
  } catch (err) {
    _aiChatThinking = false;
    _aiChatMessages.push({
      role: "assistant",
      text: `Sorry, something went wrong: ${err.message || "AI command failed"}`,
      badges: ["Error"],
    });
    renderAiScheduleManagerCard(teacherId);
  }
}

function toggleTeacherHour(teacherId, day, hour) {
  applyWeeklyChipToggle(teacherId, day, hour, null);
}

function setTeacherDayPreset(teacherId, day, preset) {
  const teacher = getActiveAvailTeacher(teacherId);
  if (!teacher) return;
  const avail = getWorkingAvailability(teacher);
  const cur = new Set(avail[day] || []);
  const presets = {
    morning: ["09:00", "10:00", "11:00"],
    afternoon: ["13:00", "14:00", "15:00", "16:00", "17:00"],
    evening: ["18:00", "19:00", "20:00", "21:00"],
  };
  if (preset === "clear") {
    avail[day] = [];
  } else if (preset === "all") {
    avail[day] = [...ALL_HOURS];
  } else if (presets[preset]) {
    const allPresent = presets[preset].every((h) => cur.has(h));
    for (const h of presets[preset]) {
      if (allPresent) cur.delete(h);
      else cur.add(h);
    }
    avail[day] = Array.from(cur).sort();
  }
  markAvailDraftDirty(teacher);
}

function applyTeacherWeeklyPreset(teacherId, preset) {
  const teacher = getActiveAvailTeacher(teacherId);
  if (!teacher) return;
  const avail = getWorkingAvailability(teacher);
  if (preset === "weekdays_9_17") {
    const std = ["09:00", "10:00", "11:00", "13:00", "14:00", "15:00", "16:00", "17:00"];
    for (const d of ["Mon", "Tue", "Wed", "Thu", "Fri"]) avail[d] = [...std];
    markAvailDraftDirty(teacher);
  } else if (preset === "copy_mon") {
    const mon = [...(avail.Mon || [])];
    for (const d of ["Tue", "Wed", "Thu", "Fri"]) avail[d] = [...mon];
    markAvailDraftDirty(teacher);
  } else if (preset === "clear_all") {
    for (const d of DAYS_SHORT) avail[d] = [];
    markAvailDraftDirty(teacher);
  }
}

function toggleTeacherDateHour(teacherId, dateStr, dow, hour) {
  applyDateChipToggle(teacherId, dateStr, dow, hour, null);
}

function setTeacherDateOverridePreset(teacherId, dateStr, mode) {
  const teacher = getActiveAvailTeacher(teacherId);
  if (!teacher) return;
  const avail = getWorkingAvailability(teacher);
  if (!avail._dates || typeof avail._dates !== "object") avail._dates = {};
  if (mode === "day_off") {
    avail._dates[dateStr] = [];
    markAvailDraftDirty(teacher);
  } else if (mode === "reset") {
    delete avail._dates[dateStr];
    _availDirty = true;
    renderTeacherAvailability(document.getElementById("app-main"));
  }
}

// ---------------- TEACHER: MY STUDENTS ----------------
function renderTeacherStudents(main) {
  main.innerHTML = `
    <div class="page-hero">
      <div>
        <span class="pill-tag">Assigned Roster</span>
        <h1 style="margin-top:8px;">My Students (${STATE.students.length})</h1>
        <p>Students who have booked 1-on-1 lessons with you.</p>
      </div>
      <button class="btn btn-primary" onclick="openAssignClassModal()">+ Schedule Class</button>
    </div>

    ${
      STATE.students.length === 0
        ? `<div class="card" style="text-align:center;color:var(--muted);padding:34px;">No students assigned yet.</div>`
        : `
      <div class="list-group anim-up">
        ${STATE.students
          .map(
            (s) => `
          <div class="list-row">
            <div style="display:flex;align-items:center;gap:14px;">
              <div class="avatar-circle">${esc(s.avatar || "ST")}</div>
              <div>
                <strong style="font-size:15.5px;">${esc(s.name)}</strong>
                <div style="font-size:13px;color:var(--muted);">${esc(s.email)} ${s.phone ? `· ${esc(s.phone)}` : ""}</div>
              </div>
            </div>
            <div style="display:flex;align-items:center;gap:10px;">
              <span class="pill-tag">🇹🇭 ${s.thai_credits} credits</span>
              <span class="pill-tag">🇬🇧 ${s.english_credits} credits</span>
              <button class="btn btn-ghost btn-sm" onclick="openAssignClassModal('${esc(s.id)}')">+ Book Class</button>
            </div>
          </div>
        `
          )
          .join("")}
      </div>
    `
    }
  `;
}

// ---------------- TEACHER: SLIDE DECKS ----------------
function renderTeacherSlides(main) {
  renderStudentLessons(main);
}

// =========================================================
// 4. MAIN ADMIN CONTROL CENTER (/admin.html)
//    Duties: Full Control Over All Accounts (Credits, Packages, Roles, Delete & Recover),
//            All Student Schedules, Teachers (+ Add Teacher), Invoices, Email Alerts
// =========================================================
function renderAdminPortal(main) {
  if (STATE.tab === "accounts") renderAdminAccounts(main);
  else if (STATE.tab === "schedules") renderAdminSchedules(main);
  else if (STATE.tab === "teachers") renderAdminTeachers(main);
  else if (STATE.tab === "invoices") renderAdminInvoices(main);
  else if (STATE.tab === "journal") renderAdminJournal(main);
  else if (STATE.tab === "alerts") renderAdminAlerts(main);
  else if (STATE.tab === "campaigns") window.SPEAKO_FEATURES?.renderAdminCampaigns?.(main);
}

async function downloadAdminClientBackup() {
  try {
    const data = await api("/api/admin/backup");
    const blob = new Blob([JSON.stringify(data, null, 2)], { type: "application/json" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    const day = new Date().toISOString().slice(0, 10);
    a.href = url;
    a.download = `speako-client-backup-${day}.json`;
    document.body.appendChild(a);
    a.click();
    a.remove();
    URL.revokeObjectURL(url);
    showToast(`Exported backup (${data.counts?.users || 0} accounts, ${data.counts?.bookings || 0} bookings).`);
  } catch (err) {
    showToast(err.message || "Could not export backup.");
  }
}

function renderAdminAccounts(main) {
  const activeUsers = STATE.users.filter((u) => !u.is_deleted);
  const trashedUsers = STATE.users.filter((u) => u.is_deleted);
  const ownerAcct = STATE.users.find((u) => String(u.email || "").toLowerCase() === "lastpiyah@gmail.com");
  const urlParams = new URLSearchParams(window.location.search);
  const gcalParam = urlParams.get("gcal");
  const gcalReason = urlParams.get("reason") || "";

  const filtered = activeUsers.filter((u) => {
    if (STATE.adminRoleFilter !== "all" && u.role !== STATE.adminRoleFilter) return false;
    if (STATE.adminSearch) {
      const q = STATE.adminSearch.toLowerCase();
      return u.name.toLowerCase().includes(q) || u.email.toLowerCase().includes(q);
    }
    return true;
  });

  main.innerHTML = `
    <div class="page-hero">
      <div>
        <span class="pill-tag">Main Admin</span>
        <h1 style="margin-top:8px;">Accounts</h1>
        <p>Manage credits, packages, roles, audit logs, and account recovery.</p>
      </div>
      <div style="display:flex;gap:10px;flex-wrap:wrap;">
        <button class="btn btn-ghost" onclick="downloadAdminClientBackup()">⬇ Export Backup (.json)</button>
        <button class="btn btn-ghost" onclick="STATE.adminShowTrash=!STATE.adminShowTrash;renderCurrentPortal(false)">
          Trash (${trashedUsers.length})
        </button>
        <button class="btn btn-outline" onclick="openAdminInviteModal('teacher')">✉️ Invite Teacher / Admin</button>
        <button class="btn btn-primary" onclick="openAdminCreateUserModal()">+ Account</button>
      </div>
    </div>

    ${
      gcalParam === "connected"
        ? `<div class="card anim-up" style="margin-bottom:20px;border:1px solid rgba(10,126,94,0.35);background:#ECFFF8;"><strong>✓ Google Calendar Connected:</strong> OAuth 2.0 refresh token for <code>lastpiyah@gmail.com</code> saved securely on the server.</div>`
        : gcalParam === "error"
          ? `<div class="card anim-up" style="margin-bottom:20px;border:1px solid rgba(185,28,28,0.35);background:#FEF2F2;"><strong>⚠ Google Calendar OAuth Error:</strong> ${esc(gcalReason || "Authorization failed.")}</div>`
          : ""
    }

    <!-- Owner Admin Role Toggle (Explicit Confirmation Required) -->
    <div class="card anim-up" style="margin-bottom:20px;display:flex;justify-content:space-between;align-items:center;gap:16px;flex-wrap:wrap;">
      <div>
        <div style="display:flex;align-items:center;gap:8px;flex-wrap:wrap;">
          <span class="pill-tag">🔐 Owner Role Control</span>
          <span class="role-portal-badge ${esc(ownerAcct?.role || "student")}">${esc(ownerAcct?.role || "not found")}</span>
        </div>
        <h3 style="font-size:18px;margin-top:8px;">Owner Account: <code>lastpiyah@gmail.com</code></h3>
        <p style="font-size:13px;color:var(--muted);margin-top:2px;">
          Role changes require explicit confirmation and write an entry to the D1 audit trail. CLI script: <code>scripts/toggle_admin_role.py</code> (dry-run by default).
        </p>
      </div>
      <div>
        ${
          ownerAcct
            ? `<button class="btn ${ownerAcct.role === "admin" ? "btn-ghost" : "btn-dark"} btn-sm" onclick="adminToggleOwnerRole('${esc(ownerAcct.id)}','${esc(ownerAcct.role)}')">${ownerAcct.role === "admin" ? "Revert to Student (Confirm)" : "Promote to Admin (Confirm)"}</button>`
            : `<span class="pill-tag gray">Account not registered yet</span>`
        }
      </div>
    </div>

    <!-- Filters Bar -->
    <div class="card anim-up" style="padding:18px 22px;margin-bottom:24px;display:flex;justify-content:space-between;align-items:center;gap:14px;flex-wrap:wrap;">
      <div class="segmented-nav">
        <button class="seg-btn ${STATE.adminRoleFilter === "all" ? "active" : ""}" onclick="STATE.adminRoleFilter='all';renderCurrentPortal(false)">All (${activeUsers.length})</button>
        <button class="seg-btn ${STATE.adminRoleFilter === "student" ? "active" : ""}" onclick="STATE.adminRoleFilter='student';renderCurrentPortal(false)">Students (${activeUsers.filter((u) => u.role === "student").length})</button>
        <button class="seg-btn ${STATE.adminRoleFilter === "teacher" ? "active" : ""}" onclick="STATE.adminRoleFilter='teacher';renderCurrentPortal(false)">Teachers (${activeUsers.filter((u) => u.role === "teacher").length})</button>
        <button class="seg-btn ${STATE.adminRoleFilter === "admin" ? "active" : ""}" onclick="STATE.adminRoleFilter='admin';renderCurrentPortal(false)">Admins (${activeUsers.filter((u) => u.role === "admin").length})</button>
      </div>
      <input type="search" class="input-clean" style="max-width:260px;" placeholder="Search..." value="${esc(STATE.adminSearch)}" oninput="STATE.adminSearch=this.value;renderCurrentPortal(false)" />
    </div>

    <!-- Active Accounts List -->
    <div class="list-group anim-up" style="margin-bottom:36px;">
      ${filtered
        .map((u) => {
          const isMain = u.id === STATE.main_admin_id;
          const isKendrickUser = (u.name || "").toLowerCase().includes("kendrick");
          const avatarHtml = u.avatar_url
            ? `<div class="avatar-circle has-photo" style="width:36px;height:36px;"><img src="${esc(u.avatar_url)}" alt="${esc(u.name)}" /></div>`
            : isKendrickUser
              ? `<div class="avatar-circle has-photo" style="width:36px;height:36px;"><img src="portrait.png" alt="${esc(u.name)}" /></div>`
              : `<div class="avatar-circle" style="width:36px;height:36px;background:${u.role === "admin" ? "#B91C1C" : u.role === "teacher" ? "#3730A3" : "var(--navy)"};">${esc(u.avatar || "SP")}</div>`;
          return `
          <div class="list-row" style="flex-wrap:wrap;">
            <div style="display:flex;align-items:center;gap:14px;min-width:240px;">
              ${avatarHtml}
              <div>
                <div style="display:flex;align-items:center;gap:8px;flex-wrap:wrap;">
                  <strong style="font-size:15.5px;">${esc(u.name)}</strong>
                  <span class="role-portal-badge ${esc(u.role)}">${esc(u.role)}</span>
                  ${renderPostPermPill(u)}
                </div>
                <div style="font-size:13px;color:var(--muted);margin-top:2px;">
                  ${esc(u.email)} ${u.phone ? `· ${esc(u.phone)}` : ""}
                </div>
              </div>
            </div>

            <!-- Quick Credit Stepper & Controls -->
            <div style="display:flex;align-items:center;gap:8px;flex-wrap:wrap;">
              <div style="display:flex;align-items:center;gap:6px;background:rgba(255,255,255,0.72);padding:5px 12px;border-radius:99px;font-size:12.5px;border:1px solid rgba(11,42,91,0.08);">
                <span>🇹🇭 <strong>${u.thai_credits}</strong></span>
                <span style="opacity:.35;">|</span>
                <span>🇬🇧 <strong>${u.english_credits}</strong></span>
              </div>

              <button class="btn btn-primary btn-sm" onclick="openAdminGrantCreditsModal('${esc(u.id)}')">+ Grant Credits</button>
              <button class="btn btn-ghost btn-sm" onclick="openAdminManageAccountModal('${esc(u.id)}')">Manage</button>
              ${
                !isMain
                  ? `<button class="btn btn-ghost btn-sm" style="color:var(--red);" onclick="adminDeleteUser('${esc(u.id)}', '${esc(u.name)}')">Delete</button>`
                  : ""
              }
            </div>
          </div>
        `;
        })
        .join("")}
    </div>

    <!-- Pending & Recent Team Invitations -->
    <div class="anim-up" style="margin-bottom:36px;">
      <div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:14px;flex-wrap:wrap;gap:10px;">
        <h3 style="font-size:20px;">Team Invitations (${(STATE.invitations || []).filter((i) => i.status === "pending").length} pending)</h3>
        <button class="btn btn-primary btn-sm" onclick="openAdminInviteModal('teacher')">+ Send Invite</button>
      </div>
      ${
        (STATE.invitations || []).length === 0
          ? `<div class="card" style="padding:24px;color:var(--muted);font-size:14px;">No invitations sent yet. Click <strong>Send Invite</strong> to invite someone as a Teacher or Admin.</div>`
          : `
        <div class="list-group">
          ${(STATE.invitations || [])
            .slice(0, 25)
            .map((inv) => {
              const inviteUrl = `${window.location.origin}/schedule/?invite=${inv.token}`;
              const statusClass = inv.status === "pending" ? "amber" : inv.status === "accepted" ? "" : "gray";
              return `
              <div class="list-row" style="flex-wrap:wrap;">
                <div>
                  <div style="display:flex;align-items:center;gap:8px;flex-wrap:wrap;">
                    <strong>${esc(inv.name || inv.email)}</strong>
                    <span class="role-portal-badge ${esc(inv.role)}">${esc(inv.role)}</span>
                    <span class="pill-tag ${statusClass}">${esc(inv.status)}</span>
                  </div>
                  <div style="font-size:13px;color:var(--muted);margin-top:3px;">
                    ${esc(inv.email)} ${inv.title ? `· ${esc(inv.title)}` : ""} · Invited by ${esc(inv.invited_by_email || "admin")}
                  </div>
                </div>
                <div style="display:flex;gap:8px;flex-wrap:wrap;">
                  ${
                    inv.status === "pending"
                      ? `
                    <button class="btn btn-outline btn-sm" onclick="copyInviteLink('${esc(inviteUrl)}')">Copy Invite Link</button>
                    <button class="btn btn-ghost btn-sm" style="color:var(--red);" onclick="adminRevokeInvite('${esc(inv.id)}')">Revoke</button>
                  `
                      : ""
                  }
                </div>
              </div>
            `;
            })
            .join("")}
        </div>
      `
      }
    </div>

    <!-- Deleted Accounts Trash & Recovery -->
    <div class="anim-up">
      <h3 style="font-size:20px;margin-bottom:14px;">Trash (${trashedUsers.length})</h3>
      ${
        trashedUsers.length === 0
          ? `<div class="card" style="padding:24px;color:var(--muted);font-size:14px;">Trash is empty.</div>`
          : `
        <div class="list-group">
          ${trashedUsers
            .map(
              (u) => `
            <div class="list-row">
              <div>
                <div style="display:flex;align-items:center;gap:8px;">
                  <strong>${esc(u.name)}</strong>
                  <span class="role-portal-badge ${esc(u.role)}">${esc(u.role)}</span>
                  <span class="pill-tag red">Deleted</span>
                </div>
                <div style="font-size:13px;color:var(--muted);">${esc(u.email)} · TH ${u.thai_credits} / EN ${u.english_credits}</div>
              </div>
              <div style="display:flex;gap:8px;">
                <button class="btn btn-primary btn-sm" onclick="adminRecoverUser('${esc(u.id)}')">Recover</button>
                <button class="btn btn-ghost btn-sm" style="color:var(--red);" onclick="adminPermanentDeleteUser('${esc(u.id)}')">Remove</button>
              </div>
            </div>
          `
            )
            .join("")}
        </div>
      `
      }
    </div>

    <!-- Security & Google Calendar Audit Trail -->
    <div class="anim-up" style="margin-top:32px;">
      <h3 style="font-size:20px;margin-bottom:14px;">Security &amp; Calendar Audit Trail (${(STATE.audit_logs || []).length})</h3>
      ${
        (STATE.audit_logs || []).length === 0
          ? `<div class="card" style="padding:24px;color:var(--muted);font-size:14px;">No role or Google Calendar audit events recorded yet.</div>`
          : `
        <div class="list-group">
          ${(STATE.audit_logs || [])
            .slice(0, 30)
            .map(
              (log) => `
            <div class="list-row" style="flex-wrap:wrap;">
              <div>
                <div style="display:flex;align-items:center;gap:8px;flex-wrap:wrap;">
                  <span class="pill-tag">${esc(log.action)}</span>
                  <strong>${esc(log.target_email || log.target_id || "—")}</strong>
                  ${log.previous_value || log.new_value ? `<span style="font-size:12.5px;color:var(--muted);">${esc(log.previous_value || "∅")} → <strong>${esc(log.new_value || "∅")}</strong></span>` : ""}
                </div>
                <div style="font-size:12.5px;color:var(--muted);margin-top:3px;">
                  Actor: ${esc(log.actor_email || log.actor_id)} · ${esc(log.created_at)}
                </div>
              </div>
            </div>
          `
            )
            .join("")}
        </div>
      `
      }
    </div>
  `;
}

async function adminToggleOwnerRole(userId, currentRole) {
  const nextRole = currentRole === "admin" ? "student" : "admin";
  if (
    !window.confirm(
      `Confirm changing lastpiyah@gmail.com role from "${currentRole}" to "${nextRole}"? This updates live production access and logs to the D1 audit trail.`
    )
  ) {
    return;
  }
  try {
    await api("/api/admin/user/update", { user_id: userId, action: "set_role", role: nextRole });
    await refreshState();
    renderCurrentPortal(false);
    showToast(`lastpiyah@gmail.com updated to ${nextRole} and logged to audit trail.`);
  } catch (err) {
    showToast(err.message);
  }
}

function openAdminGrantCreditsModal(userId) {
  const u = STATE.users.find((x) => x.id === userId);
  if (!u) return;
  window._grantTarget = {
    id: u.id,
    name: u.name,
    email: u.email,
    thai: Number(u.thai_credits) || 0,
    english: Number(u.english_credits) || 0,
    course: "english",
  };
  openModal(`
    <div>
      <div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:12px;">
        <span class="pill-tag">💳 Grant Class Credits</span>
        <button class="btn btn-ghost btn-sm" onclick="closeModal()">✕ Close</button>
      </div>
      <h2 style="font-size:23px;color:var(--navy);">Grant Credits to ${esc(u.name)}</h2>
      <p style="font-size:13.5px;color:var(--muted);margin-top:4px;margin-bottom:16px;">${esc(u.email)} · Current: <strong>🇹🇭 ${u.thai_credits}</strong> · <strong>🇬🇧 ${u.english_credits}</strong></p>

      <div style="margin-bottom:14px;">
        <label style="font-size:12px;font-weight:700;text-transform:uppercase;color:var(--muted);display:block;margin-bottom:8px;">1. Choose Course</label>
        <div class="grid-2" style="gap:10px;">
          <button type="button" id="gc-course-en" class="btn btn-primary btn-sm" style="padding:11px;" onclick="selectGrantCourse('english')">🇬🇧 English Credits</button>
          <button type="button" id="gc-course-th" class="btn btn-ghost btn-sm" style="padding:11px;" onclick="selectGrantCourse('thai')">🇹🇭 Thai Credits</button>
        </div>
      </div>

      <div style="margin-bottom:14px;">
        <label style="font-size:12px;font-weight:700;text-transform:uppercase;color:var(--muted);display:block;margin-bottom:8px;">2. Credits to Add</label>
        <div style="display:flex;gap:8px;flex-wrap:wrap;margin-bottom:10px;">
          ${[1, 4, 8, 16, 24].map((n) => `<button type="button" class="btn btn-ghost btn-sm" onclick="setGrantAmount(${n})">+${n}</button>`).join("")}
        </div>
        <input id="gc-amount" type="number" min="1" max="500" value="8" class="input-clean" style="font-size:18px;font-weight:700;" oninput="updateGrantPreview()" />
      </div>

      <div id="gc-preview" style="padding:14px 16px;border-radius:14px;background:var(--bg);font-size:14px;margin-bottom:18px;display:flex;justify-content:space-between;align-items:center;">
        <span>New English Balance:</span>
        <strong style="font-size:17px;color:var(--teal-dark, #0f766e);">${(Number(u.english_credits) || 0)} → ${(Number(u.english_credits) || 0) + 8} credits</strong>
      </div>

      <button class="btn btn-primary btn-lg" style="width:100%;" onclick="submitAdminGrantCredits()">Confirm &amp; Grant Credits ✓</button>
    </div>
  `);
}

function selectGrantCourse(course) {
  if (!window._grantTarget) return;
  window._grantTarget.course = course;
  const enBtn = document.getElementById("gc-course-en");
  const thBtn = document.getElementById("gc-course-th");
  if (enBtn) enBtn.className = course === "english" ? "btn btn-primary btn-sm" : "btn btn-ghost btn-sm";
  if (thBtn) thBtn.className = course === "thai" ? "btn btn-primary btn-sm" : "btn btn-ghost btn-sm";
  updateGrantPreview();
}

function setGrantAmount(n) {
  const inp = document.getElementById("gc-amount");
  if (inp) inp.value = n;
  updateGrantPreview();
}

function updateGrantPreview() {
  const t = window._grantTarget;
  const prev = document.getElementById("gc-preview");
  if (!t || !prev) return;
  const amt = Math.max(0, parseInt(document.getElementById("gc-amount")?.value || "0", 10) || 0);
  const cur = t.course === "thai" ? t.thai : t.english;
  const label = t.course === "thai" ? "🇹🇭 Thai" : "🇬🇧 English";
  prev.innerHTML = `<span>New ${label} Balance:</span><strong style="font-size:17px;color:var(--teal-dark, #0f766e);">${cur} → ${cur + amt} credits</strong>`;
}

async function submitAdminGrantCredits() {
  const t = window._grantTarget;
  if (!t) return;
  const amt = parseInt(document.getElementById("gc-amount")?.value || "0", 10);
  if (!amt || amt < 1) return showToast("Please enter at least 1 credit to grant.");
  const newThai = t.course === "thai" ? t.thai + amt : t.thai;
  const newEng = t.course === "english" ? t.english + amt : t.english;
  const courseLabel = t.course === "thai" ? "🇹🇭 Thai" : "🇬🇧 English";

  showWalkingLoader({
    badge: "Granting Credits",
    title: "Updating student balance...",
    subtitle: `Adding <strong>+${amt} ${courseLabel} credit${amt > 1 ? "s" : ""}</strong> to <strong>${esc(t.name)}</strong>`,
    steps: [
      "Updating student credit balance...",
      "Saving account record...",
      "Almost done..."
    ]
  });

  try {
    await api("/api/admin/user/update", {
      user_id: t.id,
      action: "set_credits",
      thai_credits: newThai,
      english_credits: newEng,
    });
    stopWalkingLoader();
    openModal(`
      <div style="text-align:center;padding:12px 6px;">
        ${mascotImg("excited", "mascot-modal-hero", "Credits Granted")}
        <span class="pill-tag">Credits Granted ✓</span>
        <h2 style="font-size:25px;margin-top:10px;color:var(--navy);">+${amt} ${courseLabel} Credit${amt > 1 ? "s" : ""} Added!</h2>
        <p style="color:var(--muted);font-size:14.5px;margin-top:6px;">
          <strong>${esc(t.name)}</strong> now has <strong>🇹🇭 ${newThai} Thai</strong> &amp; <strong>🇬🇧 ${newEng} English</strong> credits ready to book.
        </p>
        <button class="btn btn-primary btn-lg" style="width:100%;margin-top:20px;" onclick="closeModal()">Done</button>
      </div>
    `);
    refreshState().then(() => renderCurrentPortal(false)).catch(() => {});
  } catch (err) {
    stopWalkingLoader();
    closeModal();
    showToast(err.message || "Could not grant credits.");
  }
}

async function adminQuickCredit(userId, thai_credits, english_credits) {
  try {
    await api("/api/admin/user/update", {
      user_id: userId,
      action: "set_credits",
      thai_credits,
      english_credits,
    });
    await refreshState();
    renderCurrentPortal(false);
    showToast("Credits updated.");
  } catch (err) {
    showToast(err.message);
  }
}

function openAdminManageAccountModal(userId) {
  const u = STATE.users.find((x) => x.id === userId);
  if (!u) return;

  openModal(`
    <div>
      <div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:14px;">
        <span class="pill-tag">Main Admin Account Control</span>
        <button class="btn btn-ghost btn-sm" onclick="closeModal()">✕ Close</button>
      </div>
      <h2 style="font-size:24px;">Manage ${esc(u.name)}</h2>
      <p style="font-size:13.5px;color:var(--muted);margin-bottom:18px;">${esc(u.email)}</p>

      <!-- 1. Set Exact Credits -->
      <div style="padding:16px;border-radius:16px;background:var(--bg);margin-bottom:14px;">
        <div style="font-size:12px;font-weight:700;text-transform:uppercase;color:var(--muted);margin-bottom:10px;">Set Exact Class Credits</div>
        <div class="grid-2" style="margin-bottom:10px;">
          <div>
            <label style="font-size:12px;color:var(--muted);">🇹🇭 Thai Credits</label>
            <input id="adm-th-cr" type="number" min="0" class="input-clean" value="${u.thai_credits}" />
          </div>
          <div>
            <label style="font-size:12px;color:var(--muted);">🇬🇧 English Credits</label>
            <input id="adm-en-cr" type="number" min="0" class="input-clean" value="${u.english_credits}" />
          </div>
        </div>
        <button class="btn btn-dark btn-sm" onclick="adminSaveExactCredits('${esc(u.id)}')">Save Credits</button>
      </div>

      <!-- 2. Grant Official Package & Invoice -->
      <div style="padding:16px;border-radius:16px;background:var(--bg);margin-bottom:14px;">
        <div style="font-size:12px;font-weight:700;text-transform:uppercase;color:var(--muted);margin-bottom:10px;">Grant Package (+ Credits &amp; Receipt)</div>
        <div style="display:flex;gap:8px;flex-wrap:wrap;">
          <select id="adm-pkg-select" class="input-clean" style="flex:1;">
            <option value="thai-trial">Thai Trial 30m (+1 TH · $7 USD · Credited Back)</option>
            <option value="thai-starter-60">Starter Thai 60m (+8 TH · $149 USD)</option>
            <option value="thai-standard-60">Standard Thai 60m (+16 TH · $279 USD)</option>
            <option value="thai-pro-60">Pro Thai 60m (+24 TH · $389 USD)</option>
            <option value="thai-starter-30">Starter Thai 30m (+8 TH · $84 USD)</option>
            <option value="thai-standard-30">Standard Thai 30m (+16 TH · $155 USD)</option>
            <option value="thai-pro-30">Pro Thai 30m (+24 TH · $219 USD)</option>
            <option value="english-trial">English Trial 30m (+1 EN · $7 USD · Credited Back)</option>
            <option value="english-starter-60">Starter English 60m (+8 EN · $149 USD)</option>
            <option value="english-standard-60">Standard English 60m (+16 EN · $279 USD)</option>
            <option value="english-pro-60">Pro English 60m (+24 EN · $389 USD)</option>
            <option value="english-starter-30">Starter English 30m (+8 EN · $84 USD)</option>
            <option value="english-standard-30">Standard English 30m (+16 EN · $155 USD)</option>
            <option value="english-pro-30">Pro English 30m (+24 EN · $219 USD)</option>
            <option value="ai-monthly">Speako AI Monthly ($7.99 USD/mo)</option>
            <option value="ai-yearly">Speako AI Yearly ($55 USD/yr)</option>
          </select>
          <button class="btn btn-primary btn-sm" onclick="adminGrantPackage('${esc(u.id)}')">Grant Package</button>
        </div>
      </div>

      <!-- 3. Change Role & Reset Password -->
      <div class="grid-2" style="gap:12px;">
        <div style="padding:16px;border-radius:16px;background:var(--bg);">
          <div style="font-size:12px;font-weight:700;text-transform:uppercase;color:var(--muted);margin-bottom:8px;">Account Role</div>
          <select id="adm-role-select" class="input-clean" style="margin-bottom:8px;">
            <option value="student" ${u.role === "student" ? "selected" : ""}>Student</option>
            <option value="teacher" ${u.role === "teacher" ? "selected" : ""}>Teacher</option>
            <option value="admin" ${u.role === "admin" ? "selected" : ""}>Admin</option>
          </select>
          <button class="btn btn-ghost btn-sm" style="width:100%;" onclick="adminChangeRole('${esc(u.id)}')">Update Role</button>
        </div>

        <div style="padding:16px;border-radius:16px;background:var(--bg);">
          <div style="font-size:12px;font-weight:700;text-transform:uppercase;color:var(--muted);margin-bottom:8px;">Reset Password</div>
          <input id="adm-new-pw" type="text" class="input-clean" placeholder="New password (min 6)" style="margin-bottom:8px;" />
          <button class="btn btn-ghost btn-sm" style="width:100%;" onclick="adminResetPassword('${esc(u.id)}')">Set Password</button>
        </div>
      </div>

      <!-- 4. Journal Posting Permission & AI Guard -->
      <div style="padding:16px;border-radius:16px;background:var(--bg);margin-top:12px;">
        <div style="font-size:12px;font-weight:700;text-transform:uppercase;color:var(--muted);margin-bottom:8px;">Journal Posting Permission &amp; AI Guard</div>
        ${
          u.role === "admin"
            ? `<p style="font-size:13px;color:var(--muted);">Admin accounts can publish directly and moderate all Journal posts.</p>`
            : `<div style="display:flex;gap:8px;flex-wrap:wrap;align-items:center;">
                <select id="adm-post-perm-select" class="input-clean" style="flex:1;min-width:220px;">
                  <option value="approval" ${effectivePostPerm(u) === "approval" ? "selected" : ""}>⏳ Require Admin Approval (AI Guard + Admin)</option>
                  <option value="ai_auto" ${effectivePostPerm(u) === "ai_auto" ? "selected" : ""}>🤖 Auto-Publish if AI Guard Passes</option>
                  <option value="disabled" ${effectivePostPerm(u) === "disabled" ? "selected" : ""}>🚫 Disabled (Cannot Submit Posts)</option>
                </select>
                <button class="btn btn-primary btn-sm" onclick="adminChangePostPermission('${esc(u.id)}')">Save Permission</button>
              </div>`
        }
      </div>
    </div>
  `);
}

async function adminSaveExactCredits(userId) {
  const th = Number(document.getElementById("adm-th-cr")?.value || 0);
  const en = Number(document.getElementById("adm-en-cr")?.value || 0);
  await adminQuickCredit(userId, th, en);
  closeModal();
}

async function adminGrantPackage(userId) {
  const package_id = document.getElementById("adm-pkg-select")?.value;
  try {
    await api("/api/admin/user/update", { user_id: userId, action: "grant_package", package_id });
    closeModal();
    await refreshState();
    renderCurrentPortal(false);
    showToast("Package granted to account!");
  } catch (err) {
    showToast(err.message);
  }
}

async function adminChangeRole(userId) {
  const role = document.getElementById("adm-role-select")?.value;
  try {
    await api("/api/admin/user/update", { user_id: userId, action: "set_role", role });
    closeModal();
    await refreshState();
    renderCurrentPortal(false);
    showToast(`Account role updated to ${role}.`);
  } catch (err) {
    showToast(err.message);
  }
}

async function adminResetPassword(userId) {
  const password = document.getElementById("adm-new-pw")?.value;
  try {
    await api("/api/admin/user/update", { user_id: userId, action: "reset_password", password });
    closeModal();
    showToast("Password updated.");
  } catch (err) {
    showToast(err.message);
  }
}

async function adminDeleteUser(userId, name) {
  if (!confirm(`Move "${name}" to Trash? You can recover this account anytime from the Trash section.`)) return;
  try {
    await api("/api/admin/user/update", { user_id: userId, action: "delete" });
    await refreshState();
    renderCurrentPortal(false);
    showToast("Account moved to Trash (recoverable).");
  } catch (err) {
    showToast(err.message);
  }
}

async function adminRecoverUser(userId) {
  try {
    await api("/api/admin/user/update", { user_id: userId, action: "recover" });
    await refreshState();
    renderCurrentPortal(false);
    showToast("Account recovered and active again!");
  } catch (err) {
    showToast(err.message);
  }
}

async function adminPermanentDeleteUser(userId) {
  if (!confirm("Permanently delete this account? This cannot be undone.")) return;
  try {
    await api("/api/admin/user/update", { user_id: userId, action: "permanent_delete" });
    await refreshState();
    renderCurrentPortal(false);
    showToast("Account permanently deleted.");
  } catch (err) {
    showToast(err.message);
  }
}

function openAdminCreateUserModal() {
  openModal(`
    <div>
      <div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:14px;">
        <span class="pill-tag">Create Account</span>
        <button class="btn btn-ghost btn-sm" onclick="closeModal()">✕ Close</button>
      </div>
      <h2 style="font-size:24px;">Create New Account</h2>
      <form onsubmit="submitAdminCreateUser(event)" style="display:flex;flex-direction:column;gap:13px;margin-top:14px;">
        <div>
          <label style="font-size:12px;font-weight:600;color:var(--muted);">Full Name</label>
          <input id="new-u-name" type="text" class="input-clean" required placeholder="e.g. Nida Srisuk" />
        </div>
        <div>
          <label style="font-size:12px;font-weight:600;color:var(--muted);">Email Address</label>
          <input id="new-u-email" type="email" class="input-clean" required placeholder="nida@example.com" />
        </div>
        <div class="grid-2">
          <div>
            <label style="font-size:12px;font-weight:600;color:var(--muted);">Account Role</label>
            <select id="new-u-role" class="input-clean">
              <option value="student">Student</option>
              <option value="teacher">Teacher</option>
              <option value="admin">Admin</option>
            </select>
          </div>
          <div>
            <label style="font-size:12px;font-weight:600;color:var(--muted);">Password (min 6)</label>
            <input id="new-u-pw" type="text" class="input-clean" value="speako123" required minlength="6" />
          </div>
        </div>
        <div style="display:flex;justify-content:flex-end;gap:10px;margin-top:8px;">
          <button type="button" class="btn btn-ghost" onclick="closeModal()">Cancel</button>
          <button type="submit" class="btn btn-primary">Create Account</button>
        </div>
      </form>
    </div>
  `);
}

async function submitAdminCreateUser(e) {
  e.preventDefault();
  try {
    await api("/api/admin/user/create", {
      name: document.getElementById("new-u-name")?.value,
      email: document.getElementById("new-u-email")?.value,
      role: document.getElementById("new-u-role")?.value,
      password: document.getElementById("new-u-pw")?.value,
    });
    closeModal();
    await refreshState();
    renderCurrentPortal(false);
    showToast("New account created!");
  } catch (err) {
    showToast(err.message);
  }
}

function openAdminInviteModal(defaultRole = "teacher") {
  openModal(`
    <div>
      <div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:14px;">
        <span class="pill-tag">Team Invitation</span>
        <button class="btn btn-ghost btn-sm" onclick="closeModal()">✕ Close</button>
      </div>
      <h2 style="font-size:24px;">Invite Teacher or Admin</h2>
      <p style="font-size:13.5px;color:var(--muted);margin-top:4px;margin-bottom:16px;">
        Generate a secure 7-day invitation link and email it to invite someone to join as a Teacher or Admin.
      </p>
      <form onsubmit="submitAdminInvite(event)" style="display:flex;flex-direction:column;gap:13px;">
        <div>
          <label style="font-size:12px;font-weight:600;color:var(--muted);display:block;margin-bottom:5px;">Invitee Email Address</label>
          <input id="inv-email" type="email" class="input-clean" required placeholder="teacher@example.com" />
        </div>
        <div class="grid-2">
          <div>
            <label style="font-size:12px;font-weight:600;color:var(--muted);display:block;margin-bottom:5px;">Role to Grant</label>
            <select id="inv-role" class="input-clean" onchange="document.getElementById('inv-title-wrap').style.display=this.value==='teacher'?'block':'none'">
              <option value="teacher" ${defaultRole === "teacher" ? "selected" : ""}>Teacher</option>
              <option value="admin" ${defaultRole === "admin" ? "selected" : ""}>Admin</option>
            </select>
          </div>
          <div>
            <label style="font-size:12px;font-weight:600;color:var(--muted);display:block;margin-bottom:5px;">Name (Optional)</label>
            <input id="inv-name" type="text" class="input-clean" placeholder="e.g. Kru Fai" />
          </div>
        </div>
        <div id="inv-title-wrap" style="display:${defaultRole === "admin" ? "none" : "block"};">
          <label style="font-size:12px;font-weight:600;color:var(--muted);display:block;margin-bottom:5px;">Teacher Title / Specialty</label>
          <input id="inv-title" type="text" class="input-clean" value="Thai & English Tutor" />
        </div>
        <div style="display:flex;justify-content:flex-end;gap:10px;margin-top:8px;">
          <button type="button" class="btn btn-ghost" onclick="closeModal()">Cancel</button>
          <button type="submit" class="btn btn-primary">Send &amp; Generate Invite Link</button>
        </div>
      </form>
    </div>
  `);
}

async function submitAdminInvite(e) {
  e.preventDefault();
  const email = document.getElementById("inv-email")?.value.trim();
  const role = document.getElementById("inv-role")?.value || "teacher";
  const name = document.getElementById("inv-name")?.value.trim() || "";
  const title = role === "teacher" ? document.getElementById("inv-title")?.value.trim() || "Thai & English Tutor" : "";
  try {
    const res = await api("/api/admin/invite/create", { email, role, name, title });
    dispatchEmailFallback(res);
    await refreshState();
    renderCurrentPortal(false);
    const inviteUrl = res.invite_url || `${window.location.origin}/schedule/?invite=${res.invitation?.token || ""}`;
    const roleLabel = role === "admin" ? "Admin" : "Teacher";
    openModal(`
      <div>
        <div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:14px;">
          <span class="pill-tag">Invitation Ready</span>
          <button class="btn btn-ghost btn-sm" onclick="closeModal()">✕ Close</button>
        </div>
        <h2 style="font-size:22px;">${esc(roleLabel)} Invite Created</h2>
        <p style="font-size:13.5px;color:var(--muted);margin-top:6px;">
          ${res.email_sent ? `We sent an email invite to <strong>${esc(email)}</strong>.` : `Share this private invite link with <strong>${esc(email)}</strong> directly (valid for 7 days):`}
        </p>
        <div style="margin:16px 0;padding:12px 14px;border-radius:14px;background:var(--bg);word-break:break-all;font-family:monospace;font-size:12.5px;">
          ${esc(inviteUrl)}
        </div>
        <div style="display:flex;gap:10px;justify-content:flex-end;flex-wrap:wrap;">
          <button type="button" class="btn btn-ghost" onclick="closeModal()">Done</button>
          <button type="button" class="btn btn-primary" onclick="copyInviteLink('${esc(inviteUrl)}')">Copy Invite Link</button>
        </div>
      </div>
    `);
  } catch (err) {
    showToast(err.message || "Could not create invitation.");
  }
}

async function copyInviteLink(url) {
  try {
    if (navigator.clipboard?.writeText) {
      await navigator.clipboard.writeText(url);
    } else {
      const ta = document.createElement("textarea");
      ta.value = url;
      document.body.appendChild(ta);
      ta.select();
      document.execCommand("copy");
      ta.remove();
    }
    showToast("Invite link copied to clipboard!");
  } catch (_) {
    showToast("Copy failed — select the link manually.");
  }
}

async function adminRevokeInvite(invitationId) {
  if (!confirm("Revoke this pending invitation link?")) return;
  try {
    await api("/api/admin/invite/revoke", { invitation_id: invitationId });
    await refreshState();
    renderCurrentPortal(false);
    showToast("Invitation revoked.");
  } catch (err) {
    showToast(err.message || "Could not revoke invitation.");
  }
}

// ---------------- ADMIN: ALL STUDENT SCHEDULES ----------------
function renderAdminSchedules(main) {
  const gs = STATE.gcal_status || {};
  const connected = Boolean(gs.connected);
  const pendingCount = Number(gs.pending_sync_count || 0);
  const redirectUri = gs.redirect_uri || `${window.location.origin}/api/admin/google-calendar/callback`;
  const gcalCardHtml = `
    <div class="card anim-up" style="margin-bottom:24px;display:flex;justify-content:space-between;align-items:center;gap:16px;flex-wrap:wrap;">
      <div style="max-width:720px;">
        <div style="display:flex;align-items:center;gap:8px;flex-wrap:wrap;">
          <span class="pill-tag ${connected ? "" : "amber"}">${connected ? "Google Calendar &amp; Meet Connected" : "Google Calendar OAuth Needed"}</span>
          <span style="font-size:12px;color:var(--muted);">Scope: <code>calendar.events</code></span>
        </div>
        <h3 style="font-size:18px;margin-top:8px;">Google Meet Auto-Generation (${esc(gs.account_email || "lastpiyah@gmail.com")})</h3>
        <p style="font-size:13px;color:var(--muted);margin-top:2px;">
          ${
            connected
              ? `Bookings automatically create Google Calendar events with live Google Meet links and student invites.`
              : `Missing ${!gs.has_client_secret ? "<code>GOOGLE_CLIENT_SECRET</code> Worker secret" : ""}${!gs.has_client_secret && !gs.has_refresh_token ? " &amp; " : ""}${!gs.has_refresh_token ? "OAuth refresh token" : ""}. Authorize Google Calendar below to enable automatic Meet links.`
          }
        </p>
        <div style="font-size:12px;color:var(--muted);margin-top:6px;">Redirect URI: <code>${esc(redirectUri)}</code></div>
      </div>
      <div style="display:flex;gap:10px;flex-wrap:wrap;align-items:center;">
        ${
          connected && pendingCount > 0
            ? `<button class="btn btn-outline btn-sm" onclick="syncPendingGoogleCalendar()">Sync ${pendingCount} Pending Meet Link${pendingCount > 1 ? "s" : ""}</button>`
            : ""
        }
        <button class="btn btn-primary btn-sm" onclick="connectAdminGoogleCalendar()">${connected ? "Reconnect Google Calendar" : "Connect Google Calendar"}</button>
      </div>
    </div>
  `;
  main.innerHTML = `<div id="admin-gcal-banner"></div><div id="admin-sched-host"></div>`;
  const banner = document.getElementById("admin-gcal-banner");
  const host = document.getElementById("admin-sched-host");
  if (banner) banner.innerHTML = gcalCardHtml;
  if (host) renderTeacherSchedule(host);
}

async function connectAdminGoogleCalendar() {
  try {
    const res = await api("/api/admin/google-calendar/connect", {});
    if (!res.has_client_secret) {
      openModal(`
        <div>
          <div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:14px;">
            <span class="pill-tag amber">Setup Needed First</span>
            <button class="btn btn-ghost btn-sm" onclick="closeModal()">✕ Close</button>
          </div>
          <h2 style="font-size:22px;">Set GOOGLE_CLIENT_SECRET Before OAuth</h2>
          <p style="font-size:13.5px;color:var(--muted);margin-top:8px;">
            Google requires the Client Secret on the Cloudflare Worker before exchanging the OAuth code for a Meet refresh token.
          </p>
          <ol style="font-size:13.5px;line-height:1.6;margin:14px 0 18px 18px;display:flex;flex-direction:column;gap:8px;">
            <li>In Google Cloud Console for OAuth Client <code>${esc(res.client_id || "")}</code>, ensure Authorized Redirect URI includes:<br><code>${esc(res.redirect_uri)}</code></li>
            <li>In Cloudflare Dashboard → Workers &amp; Pages → <strong>speako</strong> → Settings → Variables and Secrets (or via <code>wrangler secret put GOOGLE_CLIENT_SECRET</code>), add secret <code>GOOGLE_CLIENT_SECRET</code>.</li>
            <li>Return here and click <strong>Connect Google Calendar</strong> again as <code>lastpiyah@gmail.com</code>.</li>
          </ol>
          <div style="display:flex;gap:10px;justify-content:flex-end;flex-wrap:wrap;">
            <button type="button" class="btn btn-ghost btn-sm" onclick="closeModal();refreshState().then(()=>renderCurrentPortal(false))">I've Added the Secret — Refresh</button>
            ${res.auth_url ? `<a href="${esc(res.auth_url)}" class="btn btn-primary btn-sm">Open Google Consent Anyway</a>` : ""}
          </div>
        </div>
      `);
      return;
    }
    if (res.auth_url) {
      window.location.href = res.auth_url;
    }
  } catch (err) {
    showToast(err.message);
  }
}

async function syncPendingGoogleCalendar() {
  try {
    showToast("Creating Google Calendar events & Meet links for pending bookings...");
    const res = await api("/api/admin/google-calendar/sync-pending", {});
    await refreshState();
    renderCurrentPortal(false);
    showToast(`Synced ${res.synced || 0} of ${res.processed || 0} pending bookings.`);
  } catch (err) {
    showToast(err.message);
  }
}

// ---------------- ADMIN: TEACHERS MANAGEMENT ----------------
function renderAdminTeachers(main) {
  main.innerHTML = `
    <div class="page-hero">
      <div>
        <span class="pill-tag">Teachers Roster</span>
        <h1 style="margin-top:8px;">Teachers &amp; Availability (${STATE.teachers.length})</h1>
        <p>Kendrick is your active lead teacher. You can add additional teachers anytime.</p>
      </div>
      <div style="display:flex;gap:10px;flex-wrap:wrap;">
        <button class="btn btn-outline" onclick="openAdminInviteModal('teacher')">✉️ Invite Teacher</button>
        <button class="btn btn-primary" onclick="openAddTeacherModal()">+ Add New Teacher</button>
      </div>
    </div>

    <div class="grid-2 anim-up">
      ${STATE.teachers
        .map(
          (t) => `
        <div class="card" style="display:flex;flex-direction:column;justify-content:space-between;gap:16px;">
          <div style="display:flex;align-items:center;gap:16px;">
            <div class="teacher-photo-frame" style="width:72px;height:72px;border-radius:20px;">
              <img src="${esc(t.avatar || "portrait.png")}" alt="${esc(t.name)}" />
            </div>
            <div>
              <span class="pill-tag">${t.id === "teacher-piya" ? "Lead Teacher" : "Speako Tutor"}</span>
              <h3 style="font-size:21px;margin-top:4px;">${esc(t.name)}</h3>
              <div style="font-size:13px;color:var(--muted);">${esc(t.title)}</div>
            </div>
          </div>
          <p style="font-size:13.5px;color:var(--muted);">${esc(t.bio)}</p>
          <div style="display:flex;justify-content:space-between;align-items:center;padding-top:12px;border-top:1px solid var(--line);">
            <button class="btn btn-ghost btn-sm" onclick="STATE.my_teacher=STATE.teachers.find(x=>x.id==='${esc(t.id)}');openAdminTeacherAvailModal('${esc(t.id)}')">Edit Weekly Hours</button>
            ${
              t.id !== "teacher-piya"
                ? `<button class="btn btn-ghost btn-sm" style="color:var(--red);" onclick="adminRemoveTeacher('${esc(t.id)}')">Remove</button>`
                : `<span style="font-size:12px;color:var(--muted);">Primary Tutor</span>`
            }
          </div>
        </div>
      `
        )
        .join("")}
    </div>
  `;
}

function openAddTeacherModal() {
  openModal(`
    <div>
      <div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:14px;">
        <span class="pill-tag">Add Teacher</span>
        <button class="btn btn-ghost btn-sm" onclick="closeModal()">✕ Close</button>
      </div>
      <h2 style="font-size:24px;">Add New Teacher</h2>
      <form onsubmit="submitAddTeacher(event)" style="display:flex;flex-direction:column;gap:13px;margin-top:14px;">
        <div>
          <label style="font-size:12px;font-weight:600;color:var(--muted);">Teacher Name</label>
          <input id="t-add-name" type="text" class="input-clean" required placeholder="e.g. Kru Fai" />
        </div>
        <div>
          <label style="font-size:12px;font-weight:600;color:var(--muted);">Title / Specialty</label>
          <input id="t-add-title" type="text" class="input-clean" value="Thai & English Tutor" />
        </div>
        <div>
          <label style="font-size:12px;font-weight:600;color:var(--muted);">Short Bio</label>
          <textarea id="t-add-bio" class="input-clean" rows="2" placeholder="Supportive 1-on-1 language tutor..."></textarea>
        </div>
        <div class="grid-2">
          <div>
            <label style="font-size:12px;font-weight:600;color:var(--muted);">Teacher Login Email (Optional)</label>
            <input id="t-add-email" type="email" class="input-clean" placeholder="fai@speakolanguages.com" />
          </div>
          <div>
            <label style="font-size:12px;font-weight:600;color:var(--muted);">Login Password</label>
            <input id="t-add-pw" type="text" class="input-clean" value="teacher123" />
          </div>
        </div>
        <div style="display:flex;justify-content:flex-end;gap:10px;margin-top:8px;">
          <button type="button" class="btn btn-ghost" onclick="closeModal()">Cancel</button>
          <button type="submit" class="btn btn-primary">Add Teacher</button>
        </div>
      </form>
    </div>
  `);
}

async function submitAddTeacher(e) {
  e.preventDefault();
  try {
    await api("/api/admin/teacher/add", {
      name: document.getElementById("t-add-name")?.value,
      title: document.getElementById("t-add-title")?.value,
      bio: document.getElementById("t-add-bio")?.value,
      email: document.getElementById("t-add-email")?.value,
      password: document.getElementById("t-add-pw")?.value,
    });
    closeModal();
    await refreshState();
    renderCurrentPortal(false);
    showToast("New teacher added!");
  } catch (err) {
    showToast(err.message);
  }
}

function openAdminTeacherAvailModal(teacherId) {
  const t = STATE.teachers.find((x) => x.id === teacherId);
  if (!t) return;
  closeModal();
  const main = document.getElementById("app-main");
  STATE.my_teacher = t;
  STATE.adminEditingTeacherId = t.id;
  renderTeacherAvailability(main);
}

async function adminRemoveTeacher(teacherId) {
  if (!confirm("Remove this teacher profile?")) return;
  try {
    await api("/api/admin/teacher/delete", { teacher_id: teacherId });
    await refreshState();
    renderCurrentPortal(false);
    showToast("Teacher removed.");
  } catch (err) {
    showToast(err.message);
  }
}

// ---------------- ADMIN: INVOICES & REVENUE ----------------
function renderAdminInvoices(main) {
  const paidTxs = STATE.transactions.filter((tx) => tx.status !== "pending_payment");
  const paidUsd = paidTxs.reduce(
    (sum, tx) => sum + (tx.amount_usd != null && (Number(tx.amount_usd) > 0 || tx.currency === "USD") ? Number(tx.amount_usd || 0) : 0),
    0
  );
  const legacyThb = paidTxs.reduce(
    (sum, tx) => sum + (!(tx.amount_usd != null && (Number(tx.amount_usd) > 0 || tx.currency === "USD")) ? Number(tx.amount_thb || 0) : 0),
    0
  );
  const pendingCount = STATE.transactions.filter((tx) => tx.status === "pending_payment").length;
  main.innerHTML = `
    <div class="page-hero">
      <div>
        <span class="pill-tag">Accounting Ledger</span>
        <h1 style="margin-top:8px;">Revenue &amp; Student Package Requests</h1>
        <p>
          Confirmed revenue: <strong>$${paidUsd.toLocaleString("en-US", { maximumFractionDigits: 2 })} USD</strong>${legacyThb > 0 ? ` + <strong>฿${legacyThb.toLocaleString("en-US")} THB (legacy)</strong>` : ""} ·
          Pending payment requests: <strong>${pendingCount}</strong>
        </p>
      </div>
    </div>

    <div class="list-group anim-up">
      ${
        STATE.transactions.length === 0
          ? `<div style="padding:32px;text-align:center;color:var(--muted);">No transactions recorded yet.</div>`
          : STATE.transactions
              .map(
                (tx) => `
          <div class="list-row" style="flex-wrap:wrap;">
            <div>
              <div style="display:flex;align-items:center;gap:8px;flex-wrap:wrap;">
                <strong>${esc(tx.student_name)}</strong>
                <span class="pill-tag">${esc(tx.package_title)}</span>
                ${
                  tx.status === "pending_payment"
                    ? `<span class="pill-tag amber">⏳ Pending Payment (+${tx.lessons_added} credits)</span>`
                    : `<span class="pill-tag">✓ Paid (+${tx.lessons_added} credits)</span>`
                }
                <span class="pill-tag gray">${esc(tx.invoice_no)}</span>
              </div>
              <div style="font-size:13px;color:var(--muted);margin-top:3px;">
                ${esc(tx.student_email)} · ${esc(tx.created_at)} · ${esc(tx.payment_method)}
              </div>
            </div>
            <div style="display:flex;align-items:center;gap:10px;">
              <strong style="font-size:16px;">${esc(formatTxAmount(tx))}</strong>
              ${
                tx.status === "pending_payment"
                  ? `<button class="btn btn-primary btn-sm" onclick="adminApproveTransaction('${esc(tx.id)}')">Approve &amp; Grant +${tx.lessons_added} Credits</button>`
                  : ""
              }
            </div>
          </div>
        `
              )
              .join("")
      }
    </div>
  `;
}

async function adminApproveTransaction(txId) {
  try {
    await api("/api/admin/user/update", { action: "approve_transaction", transaction_id: txId });
    await refreshState();
    renderCurrentPortal(false);
    showToast("Payment approved and credits added to student account!");
  } catch (err) {
    showToast(err.message);
  }
}

// ---------------- ADMIN: EMAIL & BOOKING ALERTS INBOX ----------------
function renderAdminAlerts(main) {
  main.innerHTML = `
    <div class="page-hero">
      <div>
        <span class="pill-tag">Real-Time Notification Feed</span>
        <h1 style="margin-top:8px;">Booking &amp; Email Alerts Inbox</h1>
        <p>Every student booking automatically emails <strong>${STATE.notify_emails.join("</strong> &amp; <strong>")}</strong> and logs here.</p>
      </div>
      <button class="btn btn-ghost" onclick="markAllAlertsRead()">Mark All Read</button>
    </div>

    <div class="list-group anim-up">
      ${
        STATE.notifications.length === 0
          ? `<div style="padding:32px;text-align:center;color:var(--muted);">No booking alerts yet.</div>`
          : STATE.notifications
              .map(
                (n) => `
          <div class="list-row" style="${n.is_read ? "" : "background:#F4FBF9;"}">
            <div>
              <div style="display:flex;align-items:center;gap:8px;flex-wrap:wrap;">
                ${!n.is_read ? `<span class="live-dot"></span>` : ""}
                <strong>${esc(n.title)}</strong>
                <span class="pill-tag gray">${esc(n.created_at)}</span>
              </div>
              <div style="font-size:13.5px;color:var(--ink);margin-top:4px;">${esc(n.message)}</div>
              ${
                n.emailed_to
                  ? `<div style="font-size:12px;color:var(--muted);margin-top:4px;">✉ Dispatched to: ${esc(n.emailed_to)}</div>`
                  : ""
              }
            </div>
          </div>
        `
              )
              .join("")
      }
    </div>
  `;
}

async function markAllAlertsRead() {
  try {
    await api("/api/notifications/read", {});
    await refreshState();
    renderCurrentPortal(false);
    showToast("All notifications marked as read.");
  } catch (err) {
    showToast(err.message);
  }
}

// =========================================================
// JOURNAL MODERATION & PERMISSIONS (ADMIN) + UNIFIED ACCOUNT SETTINGS (ALL ROLES)
// =========================================================
function effectivePostPerm(u) {
  if (!u) return "approval";
  if (u.role === "admin") return "auto";
  if (u.post_permission === "ai_auto" || u.post_permission === "disabled" || u.post_permission === "approval") {
    return u.post_permission;
  }
  return u.role === "teacher" ? "ai_auto" : "approval";
}

function renderPostPermPill(u) {
  const perm = effectivePostPerm(u);
  if (perm === "auto") return `<span class="pill-tag dark" style="font-size:11px;padding:3px 9px;">🛡️ Admin Direct</span>`;
  if (perm === "ai_auto") return `<span class="pill-tag" style="font-size:11px;padding:3px 9px;background:rgba(15,166,163,.12);color:#0B7F7C;">🤖 AI Verified Auto</span>`;
  if (perm === "disabled") return `<span class="pill-tag red" style="font-size:11px;padding:3px 9px;">🚫 Posting Off</span>`;
  return `<span class="pill-tag amber" style="font-size:11px;padding:3px 9px;">⏳ Admin Approval</span>`;
}

async function adminChangePostPermission(userId, overrideVal = "") {
  const post_permission = overrideVal || document.getElementById("adm-post-perm-select")?.value;
  if (!post_permission) return;
  try {
    await api("/api/admin/user/update", {
      user_id: userId,
      action: "set_post_permission",
      post_permission,
    });
    if (!overrideVal) closeModal();
    await refreshState();
    renderCurrentPortal(false);
    const label =
      post_permission === "ai_auto"
        ? "Auto-Publish with AI Guard"
        : post_permission === "disabled"
          ? "Posting Disabled"
          : "Require Admin Approval";
    showToast(`Journal permission updated: ${label}.`);
  } catch (err) {
    showToast(err.message || "Could not update permission.");
  }
}

function renderAdminJournal(main) {
  const allPosts = STATE.posts || [];
  const pending = allPosts.filter((p) => p.status === "pending");
  const rejected = allPosts.filter((p) => p.status === "rejected");
  const approved = allPosts.filter((p) => !p.status || p.status === "approved");

  const filterKey = STATE.adminJournalFilter || "pending";
  const shown =
    filterKey === "pending"
      ? pending
      : filterKey === "rejected"
        ? rejected
        : filterKey === "approved"
          ? approved
          : allPosts;

  main.innerHTML = `
    <div class="page-hero">
      <div>
        <span class="pill-tag">AI Guard + Admin Approval</span>
        <h1 style="margin-top:8px;">Speako Journal Moderation</h1>
        <p>Cloudflare AI reputation guard screens every submission automatically. Approve, reject, feature, or set who can post.</p>
      </div>
      <div style="display:flex;gap:10px;flex-wrap:wrap;">
        <a href="/post/#/moderation" class="btn btn-ghost">Open Full Journal Queue ↗</a>
        <a href="/post/#/compose" class="btn btn-primary">+ Write a Post</a>
      </div>
    </div>

    <div class="card anim-up" style="padding:18px 22px;margin-bottom:24px;display:flex;justify-content:space-between;align-items:center;gap:12px;flex-wrap:wrap;">
      <div class="segmented-nav">
        <button class="seg-btn ${filterKey === "pending" ? "active" : ""}" onclick="STATE.adminJournalFilter='pending';renderCurrentPortal(false)">Pending Review (${pending.length})</button>
        <button class="seg-btn ${filterKey === "rejected" ? "active" : ""}" onclick="STATE.adminJournalFilter='rejected';renderCurrentPortal(false)">AI Rejected (${rejected.length})</button>
        <button class="seg-btn ${filterKey === "approved" ? "active" : ""}" onclick="STATE.adminJournalFilter='approved';renderCurrentPortal(false)">Published Live (${approved.length})</button>
        <button class="seg-btn ${filterKey === "all" ? "active" : ""}" onclick="STATE.adminJournalFilter='all';renderCurrentPortal(false)">All (${allPosts.length})</button>
      </div>
      <button class="btn btn-ghost btn-sm" onclick="switchTab('accounts')">Manage Account Permissions →</button>
    </div>

    ${
      shown.length === 0
        ? `<div class="card anim-up" style="text-align:center;color:var(--muted);padding:38px;">No posts in this view right now.</div>`
        : `<div class="list-group anim-up">
            ${shown
              .map((p) => {
                const status = p.status || "approved";
                const aiStatus = p.aiStatus || p.ai_status || "";
                const aiReason = p.aiReason || p.ai_reason || "";
                const authorName = p.authorName || p.author_name || "Speako Member";
                const authorAvatar = p.authorAvatar || p.author_avatar || "";
                const authorUser = STATE.users.find((u) => u.id === p.authorId || u.id === p.author_id);
                const statusPill =
                  status === "pending"
                    ? `<span class="pill-tag amber">⏳ Pending Admin Approval</span>`
                    : status === "rejected"
                      ? `<span class="pill-tag red">🛑 Rejected / Flagged</span>`
                      : `<span class="pill-tag" style="background:rgba(15,166,163,.12);color:#0B7F7C;">✅ Published Live</span>`;
                const aiBadge =
                  aiStatus === "passed"
                    ? `<span class="pill-tag" style="background:rgba(15,166,163,.1);color:#0B7F7C;">🤖 AI Reputation Check: Passed</span>`
                    : aiStatus
                      ? `<span class="pill-tag red">🤖 AI Guard (${esc(aiStatus)})</span>`
                      : "";
                const cover = p.coverImage || p.cover_image || "";

                return `
                  <div class="list-row" style="flex-direction:column;align-items:stretch;gap:12px;">
                    <div style="display:flex;justify-content:space-between;align-items:flex-start;gap:14px;flex-wrap:wrap;">
                      <div style="display:flex;align-items:center;gap:12px;">
                        ${
                          authorAvatar
                            ? `<div class="avatar-circle has-photo" style="width:40px;height:40px;"><img src="${esc(authorAvatar)}" alt="${esc(authorName)}" /></div>`
                            : `<div class="avatar-circle" style="width:40px;height:40px;">${esc((authorName || "SP").slice(0, 2).toUpperCase())}</div>`
                        }
                        <div>
                          <div style="display:flex;align-items:center;gap:8px;flex-wrap:wrap;">
                            <strong>${esc(authorName)}</strong>
                            ${authorUser ? `<span class="role-portal-badge ${esc(authorUser.role)}">${esc(authorUser.role)}</span>` : ""}
                            ${statusPill}
                            ${p.featured ? `<span class="pill-tag dark">⭐ Featured</span>` : ""}
                            ${aiBadge}
                          </div>
                          <div style="font-size:12.5px;color:var(--muted);margin-top:2px;">
                            ${esc(p.category || "Article")} · ${esc((p.createdAt || p.created_at || "").slice(0, 10))}
                          </div>
                        </div>
                      </div>

                      ${
                        authorUser && authorUser.role !== "admin"
                          ? `<div style="display:flex;align-items:center;gap:6px;">
                              <span style="font-size:11.5px;color:var(--muted);font-weight:600;">Author Mode:</span>
                              <select class="input-clean" style="padding:6px 10px;font-size:12.5px;min-width:170px;" onchange="adminChangePostPermission('${esc(authorUser.id)}', this.value)">
                                <option value="approval" ${effectivePostPerm(authorUser) === "approval" ? "selected" : ""}>⏳ Admin Approval</option>
                                <option value="ai_auto" ${effectivePostPerm(authorUser) === "ai_auto" ? "selected" : ""}>🤖 AI Auto-Publish</option>
                                <option value="disabled" ${effectivePostPerm(authorUser) === "disabled" ? "selected" : ""}>🚫 Disabled</option>
                              </select>
                            </div>`
                          : ""
                      }
                    </div>

                    <div style="display:flex;gap:14px;align-items:flex-start;flex-wrap:wrap;">
                      ${cover ? `<img src="${esc(cover)}" alt="" style="width:110px;height:76px;object-fit:cover;border-radius:12px;border:1px solid var(--line);flex-shrink:0;" />` : ""}
                      <div style="flex:1;min-width:220px;">
                        <h3 style="font-size:17px;margin-bottom:4px;">${esc(p.title || "(Untitled)")}</h3>
                        <p style="font-size:13.5px;color:var(--muted);line-height:1.5;">${esc((p.excerpt || p.body || "").slice(0, 220))}${(p.body || "").length > 220 ? "…" : ""}</p>
                        ${aiReason ? `<div style="margin-top:6px;font-size:12.5px;padding:6px 10px;border-radius:10px;background:rgba(11,42,91,.05);color:var(--navy);"><strong>AI Guard note:</strong> ${esc(aiReason)}</div>` : ""}
                      </div>
                    </div>

                    <div style="display:flex;gap:8px;flex-wrap:wrap;justify-content:flex-end;">
                      <button class="btn btn-ghost btn-sm" onclick="previewAdminPost('${esc(p.slug)}')">Preview Full</button>
                      ${status !== "approved" ? `<button class="btn btn-primary btn-sm" onclick="moderateAdminPost('${esc(p.slug)}', 'approve')">✅ Approve &amp; Publish</button>` : ""}
                      ${status !== "rejected" ? `<button class="btn btn-ghost btn-sm" style="color:var(--red);" onclick="promptRejectAdminPost('${esc(p.slug)}')">✕ Reject</button>` : ""}
                      ${status === "approved" ? `<button class="btn btn-ghost btn-sm" onclick="moderateAdminPost('${esc(p.slug)}', '${p.featured ? "unfeature" : "feature"}')">${p.featured ? "Unfeature" : "⭐ Feature"}</button>` : ""}
                      <button class="btn btn-ghost btn-sm" style="color:var(--red);" onclick="moderateAdminPost('${esc(p.slug)}', 'delete')">Delete</button>
                    </div>
                  </div>
                `;
              })
              .join("")}
          </div>`
    }
  `;
}

function previewAdminPost(slug) {
  const p = (STATE.posts || []).find((x) => x.slug === slug);
  if (!p) return;
  const cover = p.coverImage || p.cover_image || "";
  const aiReason = p.aiReason || p.ai_reason || "";
  const aiStatus = p.aiStatus || p.ai_status || "";
  openModal(`
    <div>
      <div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:14px;">
        <span class="pill-tag">${esc(p.category || "Journal")} · ${esc(p.status || "approved")}</span>
        <button class="btn btn-ghost btn-sm" onclick="closeModal()">✕ Close</button>
      </div>
      <h2 style="font-size:22px;margin-bottom:6px;">${esc(p.title || "(Untitled)")}</h2>
      <div style="font-size:13px;color:var(--muted);margin-bottom:14px;">By ${esc(p.authorName || p.author_name || "Member")}</div>
      ${aiReason ? `<div style="margin-bottom:14px;padding:10px 14px;border-radius:12px;background:var(--bg);font-size:13px;"><strong>AI Guard (${esc(aiStatus || "checked")}):</strong> ${esc(aiReason)}</div>` : ""}
      ${cover ? `<img src="${esc(cover)}" alt="" style="width:100%;max-height:280px;object-fit:cover;border-radius:14px;margin-bottom:14px;" />` : ""}
      <div style="white-space:pre-wrap;font-size:14.5px;line-height:1.65;color:var(--ink);max-height:42vh;overflow-y:auto;padding-right:4px;">${esc(p.body || p.excerpt || "")}</div>
      <div style="display:flex;gap:8px;justify-content:flex-end;margin-top:18px;flex-wrap:wrap;">
        ${p.status !== "approved" ? `<button class="btn btn-primary btn-sm" onclick="closeModal();moderateAdminPost('${esc(p.slug)}', 'approve')">✅ Approve &amp; Publish</button>` : `<a href="/post/#/post/${encodeURIComponent(p.slug)}" class="btn btn-ghost btn-sm">Open on Journal ↗</a>`}
        ${p.status !== "rejected" ? `<button class="btn btn-ghost btn-sm" style="color:var(--red);" onclick="closeModal();promptRejectAdminPost('${esc(p.slug)}')">✕ Reject</button>` : ""}
      </div>
    </div>
  `);
}

function promptRejectAdminPost(slug) {
  const note = prompt("Optional reason for rejecting this post (shown to admin audit & author alert):", "Does not meet Speako community guidelines.");
  if (note === null) return;
  moderateAdminPost(slug, "reject", note);
}

async function moderateAdminPost(slug, action, note = "") {
  if (action === "delete" && !confirm("Permanently delete this Journal post?")) return;
  try {
    await api("/api/admin/posts/moderate", { slug, action, note });
    await refreshState();
    renderCurrentPortal(false);
    const msgs = {
      approve: "Post approved and published to Speako Journal.",
      reject: "Post rejected and hidden from public feed.",
      pending: "Post moved back to pending review.",
      feature: "Post pinned as Featured.",
      unfeature: "Removed Featured pin.",
      delete: "Post deleted.",
    };
    showToast(msgs[action] || "Post updated.");
  } catch (err) {
    showToast(err.message || "Could not moderate post.");
  }
}

function openAccountSettingsModal() {
  const u = STATE.user;
  if (!u) return;
  STATE.stagedAvatarUrl = undefined;
  const currentAvatar = u.avatar_url || "";
  const isKendrick =
    STATE.portal === "teacher" ||
    STATE.portal === "admin" ||
    (u.name || "").toLowerCase().includes("kendrick");
  const displayAvatar = currentAvatar || (isKendrick ? "portrait.png" : "");
  const perm = effectivePostPerm(u);
  const permLabel =
    perm === "auto"
      ? "🛡️ Admin Direct Publish"
      : perm === "ai_auto"
        ? "🤖 AI-Verified Auto-Publish"
        : perm === "disabled"
          ? "🚫 Journal Posting Disabled"
          : "⏳ Journal Posts Reviewed by Admin";

  openModal(`
    <div>
      <div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:14px;">
        <span class="pill-tag">Account Settings &amp; Profile Photo</span>
        <button class="btn btn-ghost btn-sm" onclick="closeModal()">✕ Close</button>
      </div>

      <div style="display:flex;align-items:center;gap:16px;padding:16px;border-radius:16px;background:var(--bg);margin-bottom:16px;flex-wrap:wrap;">
        <div id="portal-set-avatar-preview" class="avatar-circle ${displayAvatar ? "has-photo" : ""}" style="width:68px;height:68px;font-size:22px;flex-shrink:0;">
          ${displayAvatar ? `<img src="${esc(displayAvatar)}" alt="${esc(u.name)}" />` : esc(u.avatar || "SP")}
        </div>
        <div style="flex:1;min-width:190px;">
          <strong style="font-size:16px;display:block;">${esc(u.name)}</strong>
          <div style="font-size:13px;color:var(--muted);margin-bottom:8px;">${esc(u.email)} · <span class="role-portal-badge ${esc(u.role)}">${esc(u.role)}</span></div>
          <div style="display:flex;gap:8px;flex-wrap:wrap;">
            <input id="portal-avatar-file" type="file" accept="image/png,image/jpeg,image/webp" hidden onchange="handlePortalAvatarSelected(this)" />
            <button type="button" class="btn btn-primary btn-sm" onclick="document.getElementById('portal-avatar-file').click()">📷 Upload Photo</button>
            <button type="button" class="btn btn-ghost btn-sm" onclick="clearStagedPortalAvatar()">Remove Photo</button>
          </div>
          <div style="font-size:11.5px;color:var(--muted);margin-top:6px;">Syncs immediately across Portal, Main Site &amp; Speako Journal.</div>
        </div>
      </div>

      <div style="display:flex;align-items:center;justify-content:space-between;gap:10px;flex-wrap:wrap;padding:10px 14px;border-radius:12px;background:rgba(15,166,163,.08);margin-bottom:16px;">
        <span style="font-size:12.5px;font-weight:600;color:var(--navy);">${permLabel}</span>
        <a href="/post/#/author/${encodeURIComponent(u.id)}" class="btn btn-ghost btn-sm" style="padding:4px 10px;">My Journal Profile →</a>
      </div>

      <div class="grid-2" style="gap:12px;margin-bottom:12px;">
        <div>
          <label style="font-size:12px;font-weight:600;color:var(--muted);display:block;margin-bottom:4px;">Display Name</label>
          <input id="set-acc-name" type="text" class="input-clean" value="${esc(u.name || "")}" />
        </div>
        <div>
          <label style="font-size:12px;font-weight:600;color:var(--muted);display:block;margin-bottom:4px;">Phone / LINE / WhatsApp</label>
          <input id="set-acc-phone" type="text" class="input-clean" value="${esc(u.phone || "")}" placeholder="+66 ..." />
        </div>
      </div>

      <div class="grid-2" style="gap:12px;margin-bottom:12px;">
        <div>
          <label style="font-size:12px;font-weight:600;color:var(--muted);display:block;margin-bottom:4px;">Timezone</label>
          <input id="set-acc-timezone" type="text" class="input-clean" value="${esc(u.timezone || "Asia/Bangkok")}" />
        </div>
        <div>
          <label style="font-size:12px;font-weight:600;color:var(--muted);display:block;margin-bottom:4px;">Learning Goal</label>
          <input id="set-acc-goal" type="text" class="input-clean" value="${esc(u.learning_goal || "")}" placeholder="Everyday Thai, Business English..." />
        </div>
      </div>

      <div style="margin-bottom:14px;">
        <label style="font-size:12px;font-weight:600;color:var(--muted);display:block;margin-bottom:4px;">Short Bio (shown on Speako Journal)</label>
        <textarea id="set-acc-bio" rows="2" class="input-clean" style="resize:vertical;" placeholder="Introduce yourself to fellow Speako learners & teachers...">${esc(u.bio || "")}</textarea>
      </div>

      <div style="display:flex;justify-content:space-between;align-items:center;gap:10px;flex-wrap:wrap;margin-bottom:18px;">
        ${STATE.portal === "student" ? `<button type="button" class="btn btn-ghost btn-sm" onclick="closeModal();switchTab('credits')">Credits &amp; Receipts</button>` : `<span></span>`}
        <button type="button" class="btn btn-primary" onclick="savePortalAccountSettings()">Save Profile Changes</button>
      </div>

      <details style="padding:14px;border-radius:14px;background:var(--bg);">
        <summary style="cursor:pointer;font-size:13px;font-weight:700;color:var(--navy);">Security · Change Password</summary>
        <p style="font-size:12px;color:var(--muted);margin:8px 0 10px;">If you signed up with Google and have not set a portal password yet, you can leave Current Password blank.</p>
        <div class="grid-2" style="gap:10px;margin-bottom:10px;">
          <input id="set-pw-current" type="password" class="input-clean" placeholder="Current password (if set)" />
          <input id="set-pw-new" type="password" class="input-clean" placeholder="New password (min 6 chars)" />
        </div>
        <button type="button" class="btn btn-dark btn-sm" onclick="changePortalPassword()">Update Password</button>
      </details>
    </div>
  `);
}

function cropImageFileToDataUrl(file, maxSize = 256, quality = 0.84) {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onerror = () => reject(new Error("Could not read image file."));
    reader.onload = () => {
      const img = new Image();
      img.onerror = () => reject(new Error("Invalid image format."));
      img.onload = () => {
        const side = Math.min(img.width, img.height);
        const sx = Math.max(0, (img.width - side) / 2);
        const sy = Math.max(0, (img.height - side) / 2);
        const out = Math.min(maxSize, side);
        const canvas = document.createElement("canvas");
        canvas.width = out;
        canvas.height = out;
        const ctx = canvas.getContext("2d");
        ctx.drawImage(img, sx, sy, side, side, 0, 0, out, out);
        resolve(canvas.toDataURL("image/jpeg", quality));
      };
      img.src = reader.result;
    };
    reader.readAsDataURL(file);
  });
}

async function handlePortalAvatarSelected(input) {
  const file = input?.files?.[0];
  if (!file) return;
  try {
    const dataUrl = await cropImageFileToDataUrl(file, 256, 0.84);
    STATE.stagedAvatarUrl = dataUrl;
    const prev = document.getElementById("portal-set-avatar-preview");
    if (prev) {
      prev.classList.add("has-photo");
      prev.innerHTML = `<img src="${esc(dataUrl)}" alt="Preview" />`;
    }
    showToast("Photo cropped & ready — click Save Profile Changes.");
  } catch (err) {
    showToast(err.message || "Could not process photo.");
  }
}

function clearStagedPortalAvatar() {
  STATE.stagedAvatarUrl = "";
  const prev = document.getElementById("portal-set-avatar-preview");
  if (prev) {
    prev.classList.remove("has-photo");
    prev.textContent = STATE.user?.avatar || "SP";
  }
  const fi = document.getElementById("portal-avatar-file");
  if (fi) fi.value = "";
}

async function savePortalAccountSettings() {
  const name = (document.getElementById("set-acc-name")?.value || "").trim();
  const phone = (document.getElementById("set-acc-phone")?.value || "").trim();
  const timezone = (document.getElementById("set-acc-timezone")?.value || "").trim();
  const learning_goal = (document.getElementById("set-acc-goal")?.value || "").trim();
  const bio = (document.getElementById("set-acc-bio")?.value || "").trim();
  if (!name) {
    showToast("Please enter a display name.");
    return;
  }
  const payload = { name, phone, timezone, learning_goal, bio };
  if (STATE.stagedAvatarUrl !== undefined) {
    payload.avatar_url = STATE.stagedAvatarUrl;
  }
  try {
    const res = await api("/api/profile/update", payload);
    if (res?.user) {
      STATE.user = res.user;
      try { localStorage.setItem("speako_user_cache", JSON.stringify(res.user)); } catch (_) {}
    }
    STATE.stagedAvatarUrl = undefined;
    closeModal();
    await refreshState();
    renderCurrentPortal(false);
    showToast("Account settings saved across Portal, Journal & Website.");
  } catch (err) {
    showToast(err.message || "Could not save settings.");
  }
}

async function changePortalPassword() {
  const current_password = document.getElementById("set-pw-current")?.value || "";
  const new_password = document.getElementById("set-pw-new")?.value || "";
  if (new_password.length < 6) {
    showToast("New password must be at least 6 characters.");
    return;
  }
  try {
    await api("/api/profile/password", { current_password, new_password });
    if (document.getElementById("set-pw-current")) document.getElementById("set-pw-current").value = "";
    if (document.getElementById("set-pw-new")) document.getElementById("set-pw-new").value = "";
    showToast("Password updated successfully.");
  } catch (err) {
    showToast(err.message || "Could not update password.");
  }
}

// =========================================================
// STATIC BACKGROUND GRID, MASCOT & COUNTDOWN TICKERS
// =========================================================
const MASCOT_QUOTES = [
  { pose: "happy", th: "สวัสดีครับ! (sà-wàt-dii khráp)", en: "Tap me for a quick Thai tip!" },
  { pose: "winking", th: "ไม่เป็นไร (mâi bpen rai)", en: "No worries — practice step by step!" },
  { pose: "laughing", th: "สนุกมาก! (sà-nùk mâak!)", en: "Learning Thai should feel fun!" },
  { pose: "proud", th: "เก่งมาก! (gèng mâak!)", en: "You're doing great — keep it up!" },
  { pose: "writing", th: "จดไว้เลย! (jòt wái loei!)", en: "Review your lesson notes before class!" },
  { pose: "curious", th: "พร้อมไหม? (phróm mǎi?)", en: "Ready for your next 1-on-1 lesson?" },
  { pose: "determined", th: "สู้ๆ นะครับ! (sûu-sûu ná khráp!)", en: "You've got this — let's practice!" },
];

const MASCOT_BUDDY_POSES = [
  "happy", "winking", "laughing", "proud", "writing",
  "curious", "determined", "excited", "relaxed", "sleepy",
  "embarrassed", "angry", "surprised", "shy", "confused",
  "scared", "bored", "sad", "crying", "thinking", "picked_up"
];

const MASCOT_SECRET_PHRASES = [
  { pose: "surprised", th: "อ๊ะ! เจอผมแล้ว! (á! joe phǒm láew!)", en: "Whoa, you found the hidden Speako mascot!" },
  { pose: "shy", th: "แอบดูอยู่นะ (àep duu yùu ná)", en: "Shh… secret study buddy cheering you on!" },
  { pose: "confused", th: "งงมั้ย? (ngong mái?)", en: "Confused by Thai tones? Ask Kendrick in class!" },
  { pose: "scared", th: "แฮ่! ตกใจไหม? (hâe! tòk-jai mǎi?)", en: "Boo! Surprise Thai vocab check!" },
  { pose: "bored", th: "เบื่อไหม? (bùea mǎi?)", en: "Bored? Say 'สบายดีไหม' out loud right now!" },
  { pose: "laughing", th: "555 (hâa hâa hâa!)", en: "Fun fact: '5' is 'hâa' in Thai, so 555 = LOL!" },
];

function updateScheduleWeeklyCountdowns() {
  const days = document.querySelectorAll('[data-sched-cd="days"]');
  if (!days.length) return;
  const now = new Date();
  const end = new Date(now);
  const day = now.getDay();
  end.setDate(now.getDate() + (day === 0 ? 0 : 7 - day));
  end.setHours(23, 59, 59, 999);
  const diff = Math.max(0, end - now);
  const pad = (n) => String(n).padStart(2, "0");
  const d = pad(Math.floor(diff / 86400000));
  const h = pad(Math.floor((diff % 86400000) / 3600000));
  const m = pad(Math.floor((diff % 3600000) / 60000));
  const s = pad(Math.floor((diff % 60000) / 1000));
  days.forEach((el) => { el.textContent = d; });
  document.querySelectorAll('[data-sched-cd="hours"]').forEach((el) => { el.textContent = h; });
  document.querySelectorAll('[data-sched-cd="mins"]').forEach((el) => { el.textContent = m; });
  document.querySelectorAll('[data-sched-cd="secs"]').forEach((el) => { el.textContent = s; });
}

function initBackgroundAndMascot() {
  let bg = document.querySelector(".bg-motion");
  if (!bg) {
    bg = document.createElement("div");
    bg.className = "bg-motion";
    bg.setAttribute("aria-hidden", "true");
    bg.innerHTML = `<div class="bg-grid"></div>`;
    document.body.prepend(bg);
  }

  updateScheduleWeeklyCountdowns();
  setInterval(() => {
    if (!document.hidden) updateScheduleWeeklyCountdowns();
  }, 1000);

  if (!document.querySelector(".mascot-buddy")) {
    const buddy = document.createElement("div");
    buddy.className = "mascot-buddy";
    const hr = new Date().getHours();
    const initialPose = hr >= 22 || hr < 6 ? "sleepy" : "happy";
    buddy.innerHTML = `
      <button type="button" class="mascot-face" aria-label="Kendrick Mascot — tap for a tip, or hold and drag anywhere">
        ${MASCOT_BUDDY_POSES.map(
          (p) => `<img src="${mascotSrc(p)}" data-pose="${p}" class="${p === initialPose ? "on" : ""}" alt="Kendrick ${p}" draggable="false" />`
        ).join("")}
      </button>
      <div id="mascot-bubble" class="mascot-bubble">
        <span>สวัสดีครับ!</span>
        <small>Tap for a tip · Hold to drag</small>
      </div>
    `;
    document.body.appendChild(buddy);
    initMascotDrag(buddy);
    setTimeout(() => cycleMascotTip(false), 2600);
    setInterval(() => {
      if (!document.hidden && !mascotPickedUp) cycleMascotTip(false);
    }, 14000);
  }

  initMascotEasterEggs();

  // Update Next Class countdown every 60 seconds
  setInterval(() => {
    if (STATE.portal === "student" && STATE.tab === "schedule") {
      const el = document.getElementById("next-class-countdown");
      const upcoming = STATE.bookings.filter((b) => b.status === "confirmed");
      const nextClass = upcoming[0];
      if (el && nextClass) {
        const cd = getLessonCountdown(nextClass.date_str, nextClass.time_slot);
        el.textContent = cd.label;
        el.className = `np-countdown ${cd.state === "soon" ? "soon" : cd.state === "live" ? "live" : ""}`;
      }
    }
  }, 60000);
}

let mascotIdx = 0;
let mascotBubbleTimer = null;
let mascotTapCount = 0;
let mascotTapResetTimer = null;
let mascotPickedUp = false;

function initMascotDrag(buddy) {
  const faceBtn = buddy.querySelector(".mascot-face");
  if (!faceBtn || faceBtn.dataset.dragBound) return;
  faceBtn.dataset.dragBound = "1";

  const SCRUFF_X = 0.68;
  const SCRUFF_Y = 0.16;
  const reduceMotion = window.matchMedia && window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  let activePid = null;
  let startX = 0;
  let startY = 0;
  let lastX = 0;
  let holdTimer = null;
  let snapTimer = null;
  let swingTimer = null;
  let landTimer = null;
  let hasMoved = false;
  let suppressClick = false;
  let totalShake = 0;

  const clampPos = (left, top, w, h) => ({
    left: Math.max(6, Math.min(window.innerWidth - w - 6, left)),
    top: Math.max(6, Math.min(window.innerHeight - h - 6, top)),
  });

  const syncBubbleSide = (left, top, w) => {
    buddy.classList.toggle("bubble-left", left + w / 2 > window.innerWidth * 0.54);
    buddy.classList.toggle("bubble-below", top < 88);
  };

  const enterPickedUp = (cx, cy) => {
    if (mascotPickedUp) return;
    mascotPickedUp = true;
    hasMoved = true;
    suppressClick = true;
    totalShake = 0;
    clearTimeout(landTimer);
    faceBtn.classList.remove("landing");

    const rect = buddy.getBoundingClientRect();
    buddy.style.bottom = "auto";
    buddy.style.right = "auto";
    buddy.style.left = `${rect.left}px`;
    buddy.style.top = `${rect.top}px`;

    buddy.classList.add("snapping", "dragging");
    faceBtn.classList.add("picked-up");
    faceBtn.style.setProperty("--dangle-deg", "0deg");
    document.body.classList.add("mascot-dragging");
    setMascotMood("picked_up", "อ๊ะ! จับผมขึ้นแล้ว!", "Hanging like a kitten — drop me anywhere!");

    const pos = clampPos(cx - rect.width * SCRUFF_X, cy - rect.height * SCRUFF_Y, rect.width, rect.height);
    lastX = cx;
    requestAnimationFrame(() => {
      if (!mascotPickedUp) return;
      buddy.style.left = `${pos.left}px`;
      buddy.style.top = `${pos.top}px`;
      syncBubbleSide(pos.left, pos.top, rect.width);
    });
    clearTimeout(snapTimer);
    snapTimer = setTimeout(() => buddy.classList.remove("snapping"), 170);
  };

  faceBtn.addEventListener("dragstart", (e) => e.preventDefault());

  faceBtn.addEventListener("pointerdown", (e) => {
    if (e.pointerType === "mouse" && e.button !== 0) return;
    e.preventDefault();
    activePid = e.pointerId;
    startX = e.clientX;
    startY = e.clientY;
    lastX = e.clientX;
    hasMoved = false;
    suppressClick = false;
    try { faceBtn.setPointerCapture(e.pointerId); } catch (_) {}
    clearTimeout(holdTimer);
    holdTimer = setTimeout(() => enterPickedUp(startX, startY), 150);
  });

  window.addEventListener("pointermove", (e) => {
    if (e.pointerId !== activePid) return;
    if (!mascotPickedUp) {
      if (Math.hypot(e.clientX - startX, e.clientY - startY) > 5) {
        clearTimeout(holdTimer);
        enterPickedUp(e.clientX, e.clientY);
      }
      return;
    }
    buddy.classList.remove("snapping");
    const rect = buddy.getBoundingClientRect();
    const pos = clampPos(e.clientX - rect.width * SCRUFF_X, e.clientY - rect.height * SCRUFF_Y, rect.width, rect.height);
    const vx = e.clientX - lastX;
    lastX = e.clientX;
    totalShake += Math.abs(vx);

    buddy.style.left = `${pos.left}px`;
    buddy.style.top = `${pos.top}px`;
    syncBubbleSide(pos.left, pos.top, rect.width);

    const deg = reduceMotion ? 0 : Math.max(-20, Math.min(20, vx * 1.15));
    faceBtn.style.setProperty("--dangle-deg", `${deg.toFixed(1)}deg`);
    clearTimeout(swingTimer);
    swingTimer = setTimeout(() => {
      if (mascotPickedUp) faceBtn.style.setProperty("--dangle-deg", "0deg");
    }, 95);
  });

  const releasePickup = (e) => {
    if (e.pointerId !== activePid) return;
    clearTimeout(holdTimer);
    clearTimeout(snapTimer);
    clearTimeout(swingTimer);
    const wasPicked = mascotPickedUp;
    mascotPickedUp = false;
    activePid = null;
    try { faceBtn.releasePointerCapture(e.pointerId); } catch (_) {}
    document.body.classList.remove("mascot-dragging");
    buddy.classList.remove("dragging", "snapping");
    faceBtn.classList.remove("picked-up");
    faceBtn.style.removeProperty("--dangle-deg");

    if (wasPicked) {
      const rect = buddy.getBoundingClientRect();
      const pos = clampPos(rect.left, rect.top, rect.width, rect.height);
      buddy.style.left = `${pos.left}px`;
      buddy.style.top = `${pos.top}px`;
      syncBubbleSide(pos.left, pos.top, rect.width);

      faceBtn.classList.remove("landing");
      void faceBtn.offsetWidth;
      faceBtn.classList.add("landing");
      clearTimeout(landTimer);
      landTimer = setTimeout(() => faceBtn.classList.remove("landing"), 450);

      if (totalShake > 280) {
        spawnMascotSparks(pos.left + rect.width / 2, pos.top + rect.height / 2, 12);
        setMascotMood("surprised", "มึนตึ้บเลย! (muen tûep loei!)", "Whoa, gentle! That was a wild ride!");
      } else {
        setMascotMood("happy", "วางตรงนี้เลย! (waang trong níi loei!)", "Cozy spot! Hold & drag me anywhere!");
      }
      setTimeout(() => { suppressClick = false; }, 160);
    } else if (!hasMoved) {
      suppressClick = true;
      cycleMascotTip(true);
      setTimeout(() => { suppressClick = false; }, 160);
    }
  };

  window.addEventListener("pointerup", releasePickup);
  window.addEventListener("pointercancel", releasePickup);
  window.addEventListener("resize", () => {
    if (!buddy.style.left) return;
    const rect = buddy.getBoundingClientRect();
    const pos = clampPos(rect.left, rect.top, rect.width, rect.height);
    buddy.style.left = `${pos.left}px`;
    buddy.style.top = `${pos.top}px`;
    syncBubbleSide(pos.left, pos.top, rect.width);
  });

  faceBtn.addEventListener("click", (e) => {
    if (suppressClick || mascotPickedUp || e.detail !== 0) return;
    cycleMascotTip(true);
  });
}

function spawnMascotSparks(x, y, count = 12) {
  if (window.matchMedia && window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
  const colors = ["#3F8A91", "#F48C3E", "#F7C948", "#0B2A5B"];
  for (let i = 0; i < count; i++) {
    const el = document.createElement("span");
    el.className = "mascot-spark";
    const angle = (Math.PI * 2 * i) / count + (Math.random() - 0.5) * 0.4;
    const dist = 36 + Math.random() * 44;
    el.style.left = `${x}px`;
    el.style.top = `${y}px`;
    el.style.background = colors[i % colors.length];
    el.style.setProperty("--dx", `${Math.round(Math.cos(angle) * dist)}px`);
    el.style.setProperty("--dy", `${Math.round(Math.sin(angle) * dist - 18)}px`);
    document.body.appendChild(el);
    setTimeout(() => el.remove(), 900);
  }
}

function setMascotMood(pose = "happy", th = "", en = "") {
  if (mascotPickedUp && pose !== "picked_up") return;
  const imgs = document.querySelectorAll(".mascot-face img");
  if (imgs.length) {
    let matched = false;
    imgs.forEach((im) => {
      const hit = im.dataset.pose === pose;
      if (hit) matched = true;
      im.classList.toggle("on", hit);
    });
    if (!matched && imgs[0]) imgs[0].classList.add("on");
  }
  const bubble = document.getElementById("mascot-bubble");
  if (bubble && (th || en)) {
    bubble.innerHTML = `<span>${esc(th)}</span><small>${esc(en)}</small>`;
    bubble.classList.add("show");
    clearTimeout(mascotBubbleTimer);
    mascotBubbleTimer = setTimeout(() => bubble.classList.remove("show"), 4800);
  }
}

function cycleMascotTip(showBubble = true) {
  if (mascotPickedUp) return;
  if (showBubble) {
    mascotTapCount += 1;
    clearTimeout(mascotTapResetTimer);
    mascotTapResetTimer = setTimeout(() => { mascotTapCount = 0; }, 3500);

    const faceBtn = document.querySelector(".mascot-face");
    const rect = faceBtn ? faceBtn.getBoundingClientRect() : null;
    const cx = rect ? rect.left + rect.width / 2 : 60;
    const cy = rect ? rect.top + rect.height / 2 : window.innerHeight - 60;

    // Multi-tap "poke" Easter egg
    if (mascotTapCount === 5) {
      setMascotMood("embarrassed", "เขินนะครับ! (khǒen ná khráp)", "Hehe, stop poking me — you found my shy side!");
      return;
    }
    if (mascotTapCount === 8) {
      setMascotMood("angry", "พอแล้วน้า! (phɔɔ láew náa!)", "Puffed cheeks! Okay, back to Thai practice!");
      return;
    }
    if (mascotTapCount >= 10) {
      mascotTapCount = 0;
      spawnMascotSparks(cx, cy, 14);
      setMascotMood("laughing", "555 ยอมแล้วครับ! (yɔɔm láew!)", "Okay you win! Bonus Thai word: 555 = LOL!");
      return;
    }
  }

  const hr = new Date().getHours();
  const isLate = hr >= 22 || hr < 6;
  const pool = isLate
    ? [
        ...MASCOT_QUOTES,
        { pose: "sleepy", th: "ดึกแล้วนะครับ (dùek láew ná khráp)", en: "Late-night study? Rest up before class!" },
      ]
    : MASCOT_QUOTES;
  mascotIdx = (mascotIdx + 1) % pool.length;
  const q = pool[mascotIdx];
  if (showBubble) {
    setMascotMood(q.pose, q.th, q.en);
  } else {
    setMascotMood(q.pose);
  }
}

function initMascotEasterEggs() {
  // 1. Right-edge Peek-a-Boo corner peeker
  if (!document.querySelector(".mascot-peeker")) {
    const peeker = document.createElement("button");
    peeker.type = "button";
    peeker.className = "mascot-peeker";
    peeker.setAttribute("aria-label", "Hidden Speako Mascot Easter Egg");
    peeker.innerHTML = `
      <span class="mascot-peeker-tip">
        <span>อ๊ะ! เจอผมแล้ว!</span>
        <small>You found the hidden mascot!</small>
      </span>
      <img src="${mascotSrc("shy")}" alt="Peeking Speako Mascot" />
    `;
    document.body.appendChild(peeker);

    let peekIdx = 0;
    let hideTimer = null;

    const triggerPeek = () => {
      if (peeker.classList.contains("found")) return;
      peeker.classList.add("peek");
      const img = peeker.querySelector("img");
      if (img) img.src = mascotSrc(peekIdx % 2 === 0 ? "shy" : "curious");
    };

    // Peek gently after scrolling down a bit or after 18s idle
    let scrolledPeeked = false;
    window.addEventListener(
      "scroll",
      () => {
        if (!scrolledPeeked && window.scrollY > 140) {
          scrolledPeeked = true;
          triggerPeek();
        }
      },
      { passive: true }
    );
    setTimeout(triggerPeek, 18000);

    peeker.addEventListener("click", () => {
      const secret = MASCOT_SECRET_PHRASES[peekIdx % MASCOT_SECRET_PHRASES.length];
      peekIdx += 1;
      const img = peeker.querySelector("img");
      const tip = peeker.querySelector(".mascot-peeker-tip");
      if (img) img.src = mascotSrc(secret.pose);
      if (tip) tip.innerHTML = `<span>${esc(secret.th)}</span><small>${esc(secret.en)}</small>`;
      peeker.classList.add("found");
      const r = peeker.getBoundingClientRect();
      spawnMascotSparks(r.left + r.width - 36, r.top + r.height / 2, 12);
      clearTimeout(hideTimer);
      hideTimer = setTimeout(() => {
        peeker.classList.remove("found");
        if (img) img.src = mascotSrc("shy");
      }, 4600);
    });
  }

  // 2. Brand logo 5-click secret mood Easter egg
  const brandLogo = document.querySelector(".brand-logo");
  if (brandLogo && !brandLogo.dataset.eggBound) {
    brandLogo.dataset.eggBound = "1";
    let logoClicks = 0;
    let logoTimer = null;
    brandLogo.addEventListener("click", (e) => {
      logoClicks += 1;
      clearTimeout(logoTimer);
      logoTimer = setTimeout(() => { logoClicks = 0; }, 2200);
      if (logoClicks >= 5) {
        logoClicks = 0;
        const secret = MASCOT_SECRET_PHRASES[Math.floor(Math.random() * MASCOT_SECRET_PHRASES.length)];
        setMascotMood(secret.pose, secret.th, secret.en);
        spawnMascotSparks(e.clientX || 120, e.clientY || 44, 14);
      }
    });
  }

  // 3. Secret keyboard Easter egg: type "speako" or "sawasdee" outside inputs
  if (!window.__speakoKeyEggBound) {
    window.__speakoKeyEggBound = true;
    let buffer = "";
    document.addEventListener("keydown", (e) => {
      const tag = (e.target && e.target.tagName) || "";
      if (tag === "INPUT" || tag === "TEXTAREA" || tag === "SELECT" || e.target?.isContentEditable) return;
      if (e.key.length !== 1) return;
      buffer = (buffer + e.key.toLowerCase()).slice(-12);
      if (buffer.endsWith("speako") || buffer.endsWith("sawasdee")) {
        buffer = "";
        const faceBtn = document.querySelector(".mascot-face");
        const rect = faceBtn ? faceBtn.getBoundingClientRect() : null;
        spawnMascotSparks(rect ? rect.left + 42 : 60, rect ? rect.top + 42 : window.innerHeight - 60, 18);
        setMascotMood("excited", "สวัสดีครับ! Secret Speako Club!", "You unlocked the secret Thai greeting Easter egg!");
      }
    });
  }
}

document.addEventListener("DOMContentLoaded", () => {
  initBackgroundAndMascot();
  initPortal();
});
