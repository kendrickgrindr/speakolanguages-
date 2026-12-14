/**
 * Speako Languages — Unified Cloudflare Worker (Static Assets + D1 Portal API)
 *
 * - Serves the main website (/) and /schedule/ static portal via env.ASSETS
 * - Serves /schedule/api/* (and /api/*) backed by Cloudflare D1 (env.DB)
 */
import { EmailMessage } from "cloudflare:email";

const DEFAULT_WEB3FORMS_KEY = "80eb59e8-9b95-46ba-9c0d-8c84d49e4889";
const GOOGLE_CLIENT_ID = "79359271791-9vlm6a8gmtbbv5vpa17frd568le3srfl.apps.googleusercontent.com";
const PRIMARY_CALENDAR_EMAIL = "lastpiyah@gmail.com";
const CALENDAR_SCOPE = "https://www.googleapis.com/auth/calendar.events";
const NOTIFY_EMAILS = ["lastpiyah@icloud.com", "lastpiyah@gmail.com"];
const MAIN_ADMIN_ID = "admin-main";
const LEAD_TEACHER_ID = "teacher-piya";
const ROLES = new Set(["student", "teacher", "admin"]);
const POST_PERMISSIONS = new Set(["ai_auto", "approval", "disabled", "auto"]);
const DAYS = ["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"];
const WEEKDAYS_BY_UTCDAY = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"];

const DEFAULT_AVAILABILITY = {
  Mon: ["09:00", "10:00", "11:00", "14:00", "15:00", "16:00", "19:00", "20:00"],
  Tue: ["09:00", "10:00", "11:00", "14:00", "15:00", "16:00", "19:00", "20:00"],
  Wed: ["09:00", "10:00", "11:00", "14:00", "15:00", "16:00", "19:00", "20:00"],
  Thu: ["09:00", "10:00", "11:00", "14:00", "15:00", "16:00", "19:00", "20:00"],
  Fri: ["09:00", "10:00", "11:00", "14:00", "15:00", "16:00", "18:00"],
  Sat: ["10:00", "11:00", "13:00", "14:00", "15:00", "16:00"],
  Sun: ["10:00", "11:00", "14:00", "15:00"],
};

const PACKAGES = {
  "thai-ai-trial": { title: "Speako AI Free Trial (3 Thai Lessons)", course: "thai", lessons: 0, price_usd: 0, standard_usd: 0, duration_min: 30, validity_days: 30, is_trial: true },
  "thai-trial": { title: "First 1-on-1 Thai Trial (30 min · Credited Back)", course: "thai", lessons: 1, price_usd: 7, standard_usd: 10, duration_min: 30, validity_days: 30, is_trial: true },
  "thai-single-30": { title: "30-Min Single Thai Lesson", course: "thai", lessons: 1, price_usd: 12, standard_usd: 14, duration_min: 30, validity_days: 30, is_trial: false },
  "thai-single-60": { title: "60-Min Single Thai Lesson", course: "thai", lessons: 1, price_usd: 20, standard_usd: 24, duration_min: 60, validity_days: 30, is_trial: false },
  "thai-starter-30": { title: "Starter Thai Package · 8×30m (1 Month)", course: "thai", lessons: 8, price_usd: 84, standard_usd: 99, duration_min: 30, validity_days: 60, is_trial: false },
  "thai-standard-30": { title: "Standard Thai Package · 16×30m (2 Months)", course: "thai", lessons: 16, price_usd: 155, standard_usd: 185, duration_min: 30, validity_days: 90, is_trial: false },
  "thai-pro-30": { title: "Pro Thai Fluency · 24×30m (3 Months)", course: "thai", lessons: 24, price_usd: 219, standard_usd: 259, duration_min: 30, validity_days: 120, is_trial: false },
  "thai-starter-60": { title: "Starter Thai Package · 8×60m (Hero Offer)", course: "thai", lessons: 8, price_usd: 149, standard_usd: 179, duration_min: 60, validity_days: 60, is_trial: false },
  "thai-standard-60": { title: "Standard Thai Package · 16×60m (Most Popular)", course: "thai", lessons: 16, price_usd: 279, standard_usd: 329, duration_min: 60, validity_days: 90, is_trial: false },
  "thai-pro-60": { title: "Pro Thai Fluency · 24×60m (3 Months)", course: "thai", lessons: 24, price_usd: 389, standard_usd: 459, duration_min: 60, validity_days: 120, is_trial: false },
  "thai-8": { title: "Starter Thai Package · 8×60m (Hero Offer)", course: "thai", lessons: 8, price_usd: 149, standard_usd: 179, duration_min: 60, validity_days: 60, is_trial: false },
  "thai-16": { title: "Standard Thai Package · 16×60m (Most Popular)", course: "thai", lessons: 16, price_usd: 279, standard_usd: 329, duration_min: 60, validity_days: 90, is_trial: false },

  "english-ai-trial": { title: "Speako AI Free Trial (3 English Lessons)", course: "english", lessons: 0, price_usd: 0, standard_usd: 0, duration_min: 30, validity_days: 30, is_trial: true },
  "english-trial": { title: "First 1-on-1 English Trial (30 min · Credited Back)", course: "english", lessons: 1, price_usd: 7, standard_usd: 10, duration_min: 30, validity_days: 30, is_trial: true },
  "english-single-30": { title: "30-Min Single English Lesson", course: "english", lessons: 1, price_usd: 12, standard_usd: 14, duration_min: 30, validity_days: 30, is_trial: false },
  "english-single-60": { title: "60-Min Single English Lesson", course: "english", lessons: 1, price_usd: 20, standard_usd: 24, duration_min: 60, validity_days: 30, is_trial: false },
  "english-starter-30": { title: "Starter English Package · 8×30m (1 Month)", course: "english", lessons: 8, price_usd: 84, standard_usd: 99, duration_min: 30, validity_days: 60, is_trial: false },
  "english-standard-30": { title: "Standard English Package · 16×30m (2 Months)", course: "english", lessons: 16, price_usd: 155, standard_usd: 185, duration_min: 30, validity_days: 90, is_trial: false },
  "english-pro-30": { title: "Pro English Fluency · 24×30m (3 Months)", course: "english", lessons: 24, price_usd: 219, standard_usd: 259, duration_min: 30, validity_days: 120, is_trial: false },
  "english-starter-60": { title: "Starter English Package · 8×60m (Hero Offer)", course: "english", lessons: 8, price_usd: 149, standard_usd: 179, duration_min: 60, validity_days: 60, is_trial: false },
  "english-standard-60": { title: "Standard English Package · 16×60m (Most Popular)", course: "english", lessons: 16, price_usd: 279, standard_usd: 329, duration_min: 60, validity_days: 90, is_trial: false },
  "english-pro-60": { title: "Pro English Fluency · 24×60m (3 Months)", course: "english", lessons: 24, price_usd: 389, standard_usd: 459, duration_min: 60, validity_days: 120, is_trial: false },
  "english-8": { title: "Starter English Package · 8×60m (Hero Offer)", course: "english", lessons: 8, price_usd: 149, standard_usd: 179, duration_min: 60, validity_days: 60, is_trial: false },
  "english-16": { title: "Standard English Package · 16×60m (Most Popular)", course: "english", lessons: 16, price_usd: 279, standard_usd: 329, duration_min: 60, validity_days: 90, is_trial: false },

  "ai-monthly": { title: "Speako AI Monthly Subscription", course: "thai", lessons: 0, price_usd: 7.99, standard_usd: 9.99, duration_min: 30, validity_days: 30, is_trial: false },
  "ai-yearly": { title: "Speako AI Yearly Subscription", course: "thai", lessons: 0, price_usd: 55, standard_usd: 69, duration_min: 30, validity_days: 365, is_trial: false },
};

const COURSE_TITLES = {
  thai: "Basic Thai for Daily Communication and Survival Thai",
  english: "Basic English for Daily Communication and Self-Introduction",
};

class ApiError extends Error {
  constructor(status, message) {
    super(message);
    this.status = status;
  }
}

function nowIso() {
  return new Date().toISOString();
}

function bangkokDate(ms = Date.now()) {
  return new Date(ms + 7 * 3600 * 1000);
}

function nowStr() {
  const d = bangkokDate();
  const pad = (n) => String(n).padStart(2, "0");
  return `${d.getUTCFullYear()}-${pad(d.getUTCMonth() + 1)}-${pad(d.getUTCDate())} ${pad(d.getUTCHours())}:${pad(d.getUTCMinutes())}`;
}

function bangkokNowKey() {
  return nowStr().replace(" ", "T"); // YYYY-MM-DDTHH:MM
}

function randomHex(byteLen) {
  const bytes = new Uint8Array(byteLen);
  crypto.getRandomValues(bytes);
  return Array.from(bytes, (b) => b.toString(16).padStart(2, "0")).join("");
}

function initials(name) {
  const parts = String(name || "").trim().split(/\s+/).filter(Boolean).slice(0, 2);
  return parts.map((p) => p[0].toUpperCase()).join("") || "ST";
}

function hexToBytes(hex) {
  const bytes = new Uint8Array(hex.length / 2);
  for (let i = 0; i < bytes.length; i++) {
    bytes[i] = parseInt(hex.slice(i * 2, i * 2 + 2), 16);
  }
  return bytes;
}

function bytesToHex(buf) {
  return Array.from(new Uint8Array(buf), (b) => b.toString(16).padStart(2, "0")).join("");
}

function constantTimeEqualHex(a, b) {
  if (typeof a !== "string" || typeof b !== "string" || a.length !== b.length) return false;
  let diff = 0;
  for (let i = 0; i < a.length; i++) {
    diff |= a.charCodeAt(i) ^ b.charCodeAt(i);
  }
  return diff === 0;
}

async function pbkdf2Hex(password, saltStr) {
  const enc = new TextEncoder();
  const key = await crypto.subtle.importKey("raw", enc.encode(password), "PBKDF2", false, ["deriveBits"]);
  const bits = await crypto.subtle.deriveBits(
    { name: "PBKDF2", salt: enc.encode(saltStr), iterations: 100000, hash: "SHA-256" },
    key,
    256
  );
  return bytesToHex(bits);
}

async function hashPw(pw) {
  const salt = randomHex(8);
  const digest = await pbkdf2Hex(pw, salt);
  return `pbkdf2$${salt}$${digest}`;
}

async function checkPw(pw, stored) {
  if (!stored || !pw) return false;
  if (stored.startsWith("pbkdf2$")) {
    const parts = stored.split("$");
    if (parts.length !== 3) return false;
    const test = await pbkdf2Hex(pw, parts[1]);
    return constantTimeEqualHex(test, parts[2]);
  }
  const digest = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(pw));
  return constantTimeEqualHex(bytesToHex(digest), stored);
}

function effectivePostPermission(u) {
  if (!u) return "disabled";
  if (u.role === "admin") return "auto";
  if (POST_PERMISSIONS.has(u.post_permission)) return u.post_permission;
  return u.role === "teacher" ? "ai_auto" : "approval";
}

function userHandle(u) {
  const base = String(u?.email || u?.name || u?.id || "member")
    .split("@")[0]
    .toLowerCase()
    .replace(/[^a-z0-9_]/g, "");
  return `@${base || "member"}`;
}

function userDefaultAvatar(u) {
  if (!u) return "/schedule/portrait.png";
  if (u.avatar_url) return u.avatar_url;
  if (u.id === "admin-main" || u.id === "user-teacher-kendrick") return "/schedule/portrait.png";
  return u.avatar || initials(u.name);
}

function validateAvatarUrl(raw) {
  const val = String(raw ?? "").trim();
  if (!val) return "";
  if (val.startsWith("/schedule/") && val.length <= 240 && !val.includes("..")) return val;
  if (val.startsWith("https://") && val.length <= 600) return val;
  if (/^data:image\/(jpeg|jpg|png|webp);base64,[A-Za-z0-9+/=]+$/.test(val) && val.length <= 160000) {
    return val;
  }
  throw new ApiError(400, "Invalid profile image format or image too large (max ~110KB compressed).");
}

function pubUser(u) {
  if (!u) return null;
  const copy = { ...u };
  delete copy.password_hash;
  copy.avatar_url = copy.avatar_url || "";
  copy.bio = copy.bio || "";
  copy.post_permission = effectivePostPermission(u);
  return copy;
}

function pubTeacher(t) {
  if (!t) return null;
  const d = { ...t };
  d.languages = JSON.parse(d.languages || "[]");
  d.specialties = JSON.parse(d.specialties || "[]");
  d.availability = JSON.parse(d.availability_json || "{}");
  delete d.availability_json;
  return d;
}

function pubPost(p, userMap = null) {
  if (!p) return null;
  let cover = {};
  let photos = [];
  let phrases = [];
  try { cover = JSON.parse(p.cover_json || "{}"); } catch {}
  try { photos = JSON.parse(p.photos_json || "[]"); } catch {}
  try { phrases = JSON.parse(p.phrases_json || "[]"); } catch {}
  const u = userMap && p.author_id ? userMap.get(p.author_id) : null;
  const badge = u
    ? u.role === "admin"
      ? "Admin"
      : u.role === "teacher"
        ? u.teacher_id === LEAD_TEACHER_ID
          ? "Lead Teacher"
          : "Teacher"
        : "Student"
    : p.author_badge || "Lead Teacher";
  return {
    slug: p.slug,
    title: p.title,
    category: p.category,
    format: p.format || "update",
    excerpt: p.excerpt || "",
    authorId: p.author_id || "kendrick",
    authorName: u ? u.name : p.author_name || "Kendrick",
    authorHandle: u ? userHandle(u) : p.author_handle || "@kendrick",
    authorRole: u ? u.role : p.author_role || "teacher",
    authorBadge: badge,
    authorAvatar: u ? userDefaultAvatar(u) : p.author_avatar || "/schedule/portrait.png",
    authorBio: u ? u.bio || "" : "",
    authorPostPermission: u ? effectivePostPermission(u) : "approval",
    date: p.date_str || "",
    readTime: p.read_time || "2 min read",
    featured: Boolean(p.featured),
    coverMode: p.cover_mode || "gradient",
    coverPhotoIdx: Number(cover?.coverPhotoIdx || 0),
    cover,
    photos,
    phrases,
    bodyText: p.body_text || "",
    body: p.body_html || "",
    pullQuote: p.pull_quote || "",
    status: p.status || "approved",
    aiStatus: p.ai_status || "",
    aiReason: p.ai_reason || "",
    reviewedBy: p.reviewed_by || "",
    reviewedAt: p.reviewed_at || "",
    is_deleted: Number(p.is_deleted || 0),
    created_at: p.created_at || "",
    updated_at: p.updated_at || "",
  };
}

async function moderatePostWithAI(env, postData) {
  const phraseText = Array.isArray(postData.phrases)
    ? postData.phrases.map((ph) => `${ph?.thai || ""} ${ph?.roman || ""} ${ph?.eng || ""}`).join(" ")
    : "";
  const captionText = Array.isArray(postData.photos)
    ? postData.photos.map((ph) => ph?.caption || "").filter(Boolean).join(" | ")
    : "";
  const combined = [
    `Category: ${postData.category || ""}`,
    `Title: ${postData.title || ""}`,
    `Excerpt: ${postData.excerpt || ""}`,
    `Body: ${postData.bodyText || ""}`,
    `Quote: ${postData.pullQuote || ""}`,
    captionText ? `Captions: ${captionText}` : "",
    phraseText ? `Phrases: ${phraseText}` : "",
  ]
    .filter(Boolean)
    .join("\n")
    .slice(0, 3500);

  const lower = combined.toLowerCase();
  const hardBlockPatterns = [
    /\b(nigg(?:er|a)|faggot|kike|chink|retard)\b/i,
    /\b(fuck you|go kill yourself|kys|kill yourself)\b/i,
    /\b(casino|slot\s*online|baccarat|crypto\s*giveaway|free\s*bitcoin|telegram\.me\/|wa\.me\/\d+.*earn)\b/i,
    /(สล็อต|บาคาร่า|พนันออนไลน์|เว็บพนัน|แทงบอล|แจกเครดิตฟรี|เหี้ย|ควย|เย็ด|หี|มึงโง่|ควายเอ๊ย)/i,
    /\b(speako\s+is\s+(a\s+)?scam|speako\s+sucks|don'?t\s+trust\s+speako)\b/i,
  ];
  for (const re of hardBlockPatterns) {
    if (re.test(lower)) {
      return {
        verdict: "reject",
        ai_status: "rejected",
        ai_reason: "Contains prohibited spam, abusive profanity, or harmful content that violates Speako community standards.",
      };
    }
  }

  if (!env || !env.AI || typeof env.AI.run !== "function") {
    return {
      verdict: "review",
      ai_status: "fallback",
      ai_reason: "AI moderation unavailable; queued for Admin review.",
    };
  }

  try {
    const sysPrompt =
      "You are the Trust & Reputation Moderator for Speako Languages (an online Thai & English 1-on-1 language school in Thailand). Evaluate this community journal submission (which may be in English or Thai). Check for: 1) Hate speech, harassment, slurs, or severe profanity; 2) Sexual/NSFW or illegal/dangerous content; 3) Spam, gambling/crypto promos, phishing links, or commercial solicitation; 4) Defamation, attacks, or content that harms Speako Languages' reputation or safety of students/teachers. Normal language learning tips, cultural guides, travel/food stories, classroom updates, and polite student or teacher reflections MUST receive \"approve\". Respond ONLY with compact JSON: {\"verdict\":\"approve\"|\"review\"|\"reject\",\"reason\":\"one short sentence\"}";

    const res = await env.AI.run("@cf/meta/llama-3.3-70b-instruct-fp8-fast", {
      messages: [
        { role: "system", content: sysPrompt },
        { role: "user", content: combined },
      ],
      max_tokens: 180,
      temperature: 0.1,
    });

    let parsed = null;
    if (res && typeof res.response === "object" && res.response !== null) {
      parsed = res.response;
    } else if (res && typeof res.verdict === "string") {
      parsed = res;
    } else {
      const candidate =
        typeof res?.response === "string"
          ? res.response
          : typeof res?.result?.response === "string"
            ? res.result.response
            : typeof res?.choices?.[0]?.message?.content === "string"
              ? res.choices[0].message.content
              : typeof res === "string"
                ? res
                : "";
      const cleaned = candidate.trim().replace(/^```(?:json)?/i, "").replace(/```$/i, "").trim();
      const jsonMatch = cleaned.match(/\{[\s\S]*\}/);
      if (jsonMatch) {
        parsed = JSON.parse(jsonMatch[0]);
      }
    }

    if (!parsed || typeof parsed !== "object") {
      return { verdict: "review", ai_status: "fallback", ai_reason: "AI output unclear; queued for Admin review." };
    }
    const rawVerdict = String(parsed?.verdict || "").trim().toLowerCase();
    const verdict =
      rawVerdict === "approve" || rawVerdict === "approved"
        ? "approve"
        : rawVerdict === "reject" || rawVerdict === "rejected"
          ? "reject"
          : "review";
    const reason =
      String(parsed?.reason || "").trim().slice(0, 240) ||
      (verdict === "approve"
        ? "Passed Speako AI safety & reputation check."
        : verdict === "reject"
          ? "Flagged for violating Speako community or reputation guidelines."
          : "Needs Admin review before publishing.");
    return {
      verdict,
      ai_status: verdict === "approve" ? "passed" : verdict === "reject" ? "rejected" : "flagged",
      ai_reason: reason,
    };
  } catch (err) {
    console.error("AI moderation error:", String(err?.message || err));
    return {
      verdict: "review",
      ai_status: "fallback",
      ai_reason: "Queued for Admin review.",
    };
  }
}

function escEmailHtml(str) {
  return String(str ?? "")
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;");
}

function formatNotificationEmail(subject, payload) {
  const rows = Object.entries(payload || {})
    .map(
      ([k, v]) =>
        `<tr><td style="padding:8px 12px;border-bottom:1px solid #e2e8f0;color:#475569;font-weight:600;white-space:nowrap;">${escEmailHtml(k)}</td><td style="padding:8px 12px;border-bottom:1px solid #e2e8f0;color:#0f172a;">${escEmailHtml(v)}</td></tr>`
    )
    .join("");
  const html = `
    <div style="font-family:Inter,Arial,sans-serif;max-width:600px;margin:0 auto;padding:20px;background:#f8fafc;">
      <div style="background:#0b2a5b;color:#fff;padding:18px 22px;border-radius:14px 14px 0 0;">
        <div style="font-size:12px;letter-spacing:.08em;text-transform:uppercase;color:#5eead4;font-weight:700;">Speako Languages Portal</div>
        <h2 style="margin:6px 0 0;font-size:18px;color:#fff;">${escEmailHtml(subject)}</h2>
      </div>
      <div style="background:#fff;padding:18px 22px;border:1px solid #e2e8f0;border-top:0;border-radius:0 0 14px 14px;">
        <table style="width:100%;border-collapse:collapse;font-size:14px;">${rows}</table>
        <p style="margin:18px 0 0;font-size:12.5px;color:#64748b;">
          Manage this schedule in <a href="https://speakolanguages.com/schedule/" style="color:#0b7f7c;font-weight:700;">speakolanguages.com/schedule/</a>
        </p>
      </div>
    </div>`.trim();
  const text = `${subject}\n\n${Object.entries(payload || {})
    .map(([k, v]) => `${k}: ${v}`)
    .join("\n")}\n\nPortal: https://speakolanguages.com/schedule/`;
  return { html, text };
}

function utf8ToBase64(str) {
  const bytes = new TextEncoder().encode(String(str ?? ""));
  let bin = "";
  for (let i = 0; i < bytes.length; i++) bin += String.fromCharCode(bytes[i]);
  return btoa(bin);
}

function buildRawMime({ from, to, subject, html, text }) {
  const bnd = `bnd_${randomHex(8)}`;
  const subEncoded = `=?UTF-8?B?${utf8ToBase64(subject)}?=`;
  const msgId = `<${randomHex(8)}@speakolanguages.com>`;
  const dateHdr = new Date().toUTCString();
  return [
    `From: Speako Languages Portal <${from}>`,
    `To: ${to}`,
    `Subject: ${subEncoded}`,
    `Date: ${dateHdr}`,
    `Message-ID: ${msgId}`,
    `MIME-Version: 1.0`,
    `Content-Type: multipart/alternative; boundary="${bnd}"`,
    ``,
    `--${bnd}`,
    `Content-Type: text/plain; charset="UTF-8"`,
    `Content-Transfer-Encoding: base64`,
    ``,
    utf8ToBase64(text),
    ``,
    `--${bnd}`,
    `Content-Type: text/html; charset="UTF-8"`,
    `Content-Transfer-Encoding: base64`,
    ``,
    utf8ToBase64(html),
    ``,
    `--${bnd}--`,
  ].join("\r\n");
}

const PLACEHOLDER_EMAIL_DOMAINS = new Set([
  "example.com",
  "example.org",
  "example.net",
  "test.com",
  "invalid",
  "localhost",
  "speako.local",
]);

function isPlaceholderEmail(email) {
  const s = String(email || "").trim().toLowerCase();
  const at = s.lastIndexOf("@");
  if (at < 1) return true;
  const domain = s.slice(at + 1);
  if (!domain || !domain.includes(".")) return true;
  if (PLACEHOLDER_EMAIL_DOMAINS.has(domain)) return true;
  if (domain.endsWith(".example") || domain.endsWith(".test") || domain.endsWith(".invalid") || domain.endsWith(".local")) return true;
  return false;
}

async function sendEmails(env, subject, payload, recipients = NOTIFY_EMAILS) {
  const deliveries = [];
  const errors = [];
  const targetList = [...new Set((Array.isArray(recipients) ? recipients : [recipients]).map((e) => String(e || "").trim()).filter((e) => e && e.includes("@") && !isPlaceholderEmail(e)))];
  const { html, text } = formatNotificationEmail(subject, payload);
  const fromAddr = "bookings@speakolanguages.com";

  if (env && env.EMAIL && typeof env.EMAIL.send === "function") {
    await Promise.all(
      targetList.map(async (target) => {
        try {
          const res = await env.EMAIL.send({ from: fromAddr, to: target, subject, html, text });
          deliveries.push({ to: target, provider: "cloudflare-email", id: res?.messageId || "sent" });
        } catch (err1) {
          try {
            const raw = buildRawMime({ from: fromAddr, to: target, subject, html, text });
            await env.EMAIL.send(new EmailMessage(fromAddr, target, raw));
            deliveries.push({ to: target, provider: "cloudflare-email-mime", id: "sent" });
          } catch (err2) {
            errors.push({ to: target, provider: "cloudflare-email", error: String(err2?.message || err1?.message || err2) });
          }
        }
      })
    );
  }

  if (env && env.RESEND_API_KEY) {
    const remaining = targetList.filter((t) => !deliveries.some((d) => d.to.toLowerCase() === t.toLowerCase()));
    if (remaining.length) {
      try {
        const res = await fetch("https://api.resend.com/emails", {
          method: "POST",
          headers: {
            Authorization: `Bearer ${env.RESEND_API_KEY}`,
            "Content-Type": "application/json",
          },
          body: JSON.stringify({
            from: "Speako Portal <bookings@speakolanguages.com>",
            to: remaining,
            subject,
            html,
            text,
          }),
          signal: AbortSignal.timeout(4500),
        });
        if (res.ok) {
          const data = await res.json().catch(() => ({}));
          for (const t of remaining) deliveries.push({ to: t, provider: "resend", id: data?.id || "sent" });
        } else {
          errors.push({ provider: "resend", error: `HTTP ${res.status}` });
        }
      } catch (err) {
        errors.push({ provider: "resend", error: String(err?.message || err) });
      }
    }
  }

  if (deliveries.length === 0) {
    const key = (env && env.WEB3FORMS_KEY) || DEFAULT_WEB3FORMS_KEY;
    try {
      const res = await fetch("https://api.web3forms.com/submit", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Accept: "application/json",
          Origin: "https://speakolanguages.com",
          Referer: "https://speakolanguages.com/schedule/",
        },
        body: JSON.stringify({
          access_key: key,
          subject,
          from_name: "Speako Languages Portal",
          botcheck: "",
          ...payload,
        }),
        signal: AbortSignal.timeout(3500),
      });
      const data = await res.json().catch(() => null);
      if (res.ok && data?.success) {
        deliveries.push({ to: "web3forms-inbox", provider: "web3forms" });
      } else {
        errors.push({ provider: "web3forms", error: data?.message || `HTTP ${res.status}` });
      }
    } catch (err) {
      errors.push({ provider: "web3forms", error: String(err?.message || err) });
    }
  }

  const deliveredLower = new Set(deliveries.map((d) => String(d.to || "").toLowerCase()));
  const undelivered = targetList.filter((t) => !deliveredLower.has(t.toLowerCase()));
  if (errors.length) console.error("Email send partial/errors:", JSON.stringify({ deliveries, undelivered, errors }));
  return {
    sent: deliveries.length > 0,
    deliveries,
    undelivered,
    errors,
    email_payload: deliveries.length > 0 ? null : { subject, ...payload },
  };
}

let _schemaEnsured = false;
async function ensureSchema(db) {
  if (_schemaEnsured) return;
  try {
    await db.prepare(`
      CREATE TABLE IF NOT EXISTS audit_logs (
        id TEXT PRIMARY KEY,
        action TEXT NOT NULL,
        actor_id TEXT NOT NULL,
        actor_email TEXT NOT NULL,
        target_id TEXT DEFAULT '',
        target_email TEXT DEFAULT '',
        previous_value TEXT DEFAULT '',
        new_value TEXT DEFAULT '',
        metadata_json TEXT DEFAULT '{}',
        created_at TEXT NOT NULL
      )`).run();
    await db.prepare(`
      CREATE TABLE IF NOT EXISTS oauth_tokens (
        provider TEXT PRIMARY KEY,
        account_email TEXT NOT NULL,
        refresh_token TEXT NOT NULL,
        access_token TEXT DEFAULT '',
        expires_at INTEGER DEFAULT 0,
        scope TEXT NOT NULL,
        updated_at TEXT NOT NULL
      )`).run();

    const bInfo = (await db.prepare("PRAGMA table_info(bookings)").all()).results || [];
    const bCols = new Set(bInfo.map((c) => c.name));
    const bAdditions = [
      ["duration_min", "INTEGER DEFAULT 60"],
      ["calendar_event_id", "TEXT DEFAULT ''"],
      ["calendar_status", "TEXT DEFAULT ''"],
      ["calendar_error", "TEXT DEFAULT ''"],
      ["calendar_html_link", "TEXT DEFAULT ''"],
      ["credit_used", "INTEGER DEFAULT -1"],
    ];
    for (const [col, ddl] of bAdditions) {
      if (!bCols.has(col)) await db.prepare(`ALTER TABLE bookings ADD COLUMN ${col} ${ddl}`).run();
    }

    const txInfo = (await db.prepare("PRAGMA table_info(transactions)").all()).results || [];
    const txCols = new Set(txInfo.map((c) => c.name));
    const txAdditions = [
      ["amount_usd", "REAL DEFAULT 0"],
      ["currency", "TEXT DEFAULT 'USD'"],
      ["duration_min", "INTEGER DEFAULT 60"],
      ["validity_days", "INTEGER DEFAULT 60"],
    ];
    for (const [col, ddl] of txAdditions) {
      if (!txCols.has(col)) await db.prepare(`ALTER TABLE transactions ADD COLUMN ${col} ${ddl}`).run();
    }

    await ensureMindmapSchema(db);
    await ensureScholarPassSchema(db);
    await ensureAiScheduleSchema(db);
    _schemaEnsured = true;
  } catch (err) {
    console.error("ensureSchema error:", err);
  }
}

const DEFAULT_FEATURE_FLAGS = {
  MINDMAP_5A: true,
  MINDMAP_5B: true,
  MINDMAP_5C: true,
  MINDMAP_5D_SOCIAL: true,
  CAMPAIGNS_SCHEDULER: false,
  CAMPAIGNS_DRY_RUN: true,
  CAMPAIGNS_KILL_SWITCH: true,
  MARKETING_EMAIL_SENDING: false,
};

const MILESTONE_BADGES = [
  { id: "first_lesson", title: "First Step", description: "Completed your first lesson or activity.", icon: "🌱", metric: "activities", threshold: 1 },
  { id: "streak_5", title: "5-Day Flame", description: "Practiced 5 days in a row!", icon: "🔥", metric: "longest_streak", threshold: 5 },
  { id: "stars_100", title: "100 Stars", description: "Collected 100 stars across lessons & practice.", icon: "⭐", metric: "total_stars", threshold: 100 },
  { id: "vocab_10", title: "Word Collector", description: "Saved 10 tricky words to your Word Vault.", icon: "📚", metric: "vault_count", threshold: 10 },
];

const AVAILABLE_TOPICS = [
  { id: "travel", label: "Travel & Directions" },
  { id: "food", label: "Food & Ordering" },
  { id: "work", label: "Work & Meetings" },
  { id: "daily_life", label: "Daily Life" },
  { id: "shopping", label: "Shopping & Bargaining" },
  { id: "emergencies", label: "Health & Emergencies" },
  { id: "culture", label: "Culture & Introductions" },
];

const MASCOT_ITEMS = {
  outfits: [
    { id: "default", label: "Classic Tee", icon: "👕" },
    { id: "thai_silk", label: "Thai Silk", icon: "👘" },
    { id: "graduate", label: "Scholar Robe", icon: "🎓" },
    { id: "explorer", label: "Explorer Vest", icon: "🧭" },
    { id: "chef", label: "Street Food Apron", icon: "🍜" },
  ],
  accessories: [
    { id: "none", label: "None", icon: "✨" },
    { id: "glasses", label: "Round Glasses", icon: "👓" },
    { id: "headphones", label: "Studio Headphones", icon: "🎧" },
    { id: "hat", label: "Sun Hat", icon: "👒" },
    { id: "scarf", label: "Cozy Scarf", icon: "🧣" },
  ],
};

async function ensureScholarPassSchema(db) {
  const statements = [
    `CREATE TABLE IF NOT EXISTS scholar_passes (
      id TEXT PRIMARY KEY,
      week_key TEXT NOT NULL,
      session_key TEXT NOT NULL,
      user_id TEXT DEFAULT '',
      status TEXT NOT NULL DEFAULT 'held',
      bonus_lessons INTEGER NOT NULL DEFAULT 1,
      hold_expires_at TEXT NOT NULL,
      vault_expires_at TEXT DEFAULT '',
      trial_booking_id TEXT DEFAULT '',
      redeemed_tx_id TEXT DEFAULT '',
      created_at TEXT NOT NULL,
      updated_at TEXT NOT NULL
    )`,
    `CREATE INDEX IF NOT EXISTS idx_scholar_passes_week ON scholar_passes(week_key, status)`,
    `CREATE INDEX IF NOT EXISTS idx_scholar_passes_session ON scholar_passes(session_key, week_key)`,
    `CREATE INDEX IF NOT EXISTS idx_scholar_passes_user ON scholar_passes(user_id, status)`,
    `CREATE TABLE IF NOT EXISTS scholar_pass_config (
      week_key TEXT PRIMARY KEY,
      quota_limit INTEGER NOT NULL DEFAULT 5,
      updated_at TEXT NOT NULL
    )`,
  ];
  for (const sql of statements) {
    await db.prepare(sql).run();
  }
}

function getIsoWeekKey(ms = Date.now()) {
  const d = bangkokDate(ms);
  const utc = new Date(Date.UTC(d.getUTCFullYear(), d.getUTCMonth(), d.getUTCDate()));
  const dayNum = utc.getUTCDay() || 7;
  utc.setUTCDate(utc.getUTCDate() + 4 - dayNum);
  const yearStart = new Date(Date.UTC(utc.getUTCFullYear(), 0, 1));
  const weekNo = Math.ceil(((utc - yearStart) / 86400000 + 1) / 7);
  return `${utc.getUTCFullYear()}-W${String(weekNo).padStart(2, "0")}`;
}

async function expireStaleScholarHolds(db) {
  const now = nowIso();
  await db
    .prepare("UPDATE scholar_passes SET status = 'expired', updated_at = ? WHERE status = 'held' AND hold_expires_at <= ?")
    .bind(now, now)
    .run();
  await db
    .prepare("UPDATE scholar_passes SET status = 'expired', updated_at = ? WHERE status = 'locked' AND vault_expires_at != '' AND vault_expires_at <= ?")
    .bind(now, now)
    .run();
}

async function getScholarPoolStats(db, weekKey = getIsoWeekKey()) {
  await expireStaleScholarHolds(db);
  const cfg = await db.prepare("SELECT quota_limit FROM scholar_pass_config WHERE week_key = ?").bind(weekKey).first();
  const quotaLimit = Math.max(1, Number(cfg?.quota_limit || 5));
  const rows = (await db.prepare("SELECT status, COUNT(*) AS cnt FROM scholar_passes WHERE week_key = ? GROUP BY status").bind(weekKey).all()).results || [];
  const counts = { held: 0, locked: 0, redeemed: 0, expired: 0, released: 0 };
  for (const r of rows) {
    if (r.status in counts) counts[r.status] = Number(r.cnt || 0);
  }
  const used = counts.held + counts.locked + counts.redeemed;
  const remaining = Math.max(0, quotaLimit - used);
  return {
    week_key: weekKey,
    quota_limit: quotaLimit,
    remaining,
    used,
    active_holds: counts.held,
    locked_trials: counts.locked,
    redeemed_packages: counts.redeemed,
    expired_recycled: counts.expired + counts.released,
  };
}

async function getViewerScholarPass(db, weekKey, sessionKey, userId = "") {
  await expireStaleScholarHolds(db);
  if (userId) {
    const byUser = await db
      .prepare("SELECT * FROM scholar_passes WHERE user_id = ? AND status IN ('locked', 'held') ORDER BY created_at DESC LIMIT 1")
      .bind(userId)
      .first();
    if (byUser) return byUser;
  }
  if (sessionKey) {
    const bySession = await db
      .prepare("SELECT * FROM scholar_passes WHERE week_key = ? AND session_key = ? ORDER BY created_at DESC LIMIT 1")
      .bind(weekKey, sessionKey)
      .first();
    if (bySession) return bySession;
  }
  return null;
}

async function lockScholarPassForTrial(db, userId, sessionKey, bookingId) {
  const weekKey = getIsoWeekKey();
  await expireStaleScholarHolds(db);
  const ts = nowIso();
  const vaultExpires = new Date(Date.now() + 7 * 86400 * 1000).toISOString();
  let pass = null;
  if (userId) {
    pass = await db
      .prepare("SELECT * FROM scholar_passes WHERE user_id = ? AND status = 'held' ORDER BY created_at DESC LIMIT 1")
      .bind(userId)
      .first();
  }
  if (!pass && sessionKey) {
    pass = await db
      .prepare("SELECT * FROM scholar_passes WHERE week_key = ? AND session_key = ? AND status = 'held' ORDER BY created_at DESC LIMIT 1")
      .bind(weekKey, sessionKey)
      .first();
  }
  if (!pass) return null;
  await db
    .prepare(
      "UPDATE scholar_passes SET status = 'locked', user_id = ?, vault_expires_at = ?, trial_booking_id = ?, updated_at = ? WHERE id = ?"
    )
    .bind(userId, vaultExpires, bookingId || "", ts, pass.id)
    .run();
  return db.prepare("SELECT * FROM scholar_passes WHERE id = ?").bind(pass.id).first();
}

async function redeemScholarPassForPackage(db, userId, txId) {
  await expireStaleScholarHolds(db);
  const pass = await db
    .prepare("SELECT * FROM scholar_passes WHERE user_id = ? AND status IN ('locked', 'held') ORDER BY CASE status WHEN 'locked' THEN 0 ELSE 1 END, created_at DESC LIMIT 1")
    .bind(userId)
    .first();
  if (!pass) return null;
  const ts = nowIso();
  await db
    .prepare("UPDATE scholar_passes SET status = 'redeemed', redeemed_tx_id = ?, updated_at = ? WHERE id = ?")
    .bind(txId || "", ts, pass.id)
    .run();
  return pass;
}

async function ensureMindmapSchema(db) {
  const statements = [
    `CREATE TABLE IF NOT EXISTS feature_flags (key TEXT PRIMARY KEY, enabled INTEGER NOT NULL DEFAULT 0, updated_at TEXT NOT NULL)`,
    `CREATE TABLE IF NOT EXISTS word_vault (id TEXT PRIMARY KEY, user_id TEXT NOT NULL, course_id TEXT NOT NULL, lesson_number INTEGER NOT NULL DEFAULT 1, phrase TEXT NOT NULL, notes TEXT DEFAULT '', created_at TEXT NOT NULL, UNIQUE(user_id, course_id, phrase))`,
    `CREATE TABLE IF NOT EXISTS user_activity_days (id TEXT PRIMARY KEY, user_id TEXT NOT NULL, activity_date TEXT NOT NULL, activity_type TEXT NOT NULL, ref_id TEXT DEFAULT '', created_at TEXT NOT NULL, UNIQUE(user_id, activity_date, activity_type, ref_id))`,
    `CREATE TABLE IF NOT EXISTS user_streaks (user_id TEXT PRIMARY KEY, current_streak INTEGER NOT NULL DEFAULT 0, longest_streak INTEGER NOT NULL DEFAULT 0, last_active_date TEXT DEFAULT '', timezone TEXT DEFAULT 'Asia/Bangkok', updated_at TEXT NOT NULL)`,
    `CREATE TABLE IF NOT EXISTS user_xp_events (id TEXT PRIMARY KEY, user_id TEXT NOT NULL, event_key TEXT NOT NULL, event_type TEXT NOT NULL, stars INTEGER NOT NULL DEFAULT 0, xp INTEGER NOT NULL DEFAULT 0, description TEXT DEFAULT '', created_at TEXT NOT NULL, UNIQUE(user_id, event_key))`,
    `CREATE TABLE IF NOT EXISTS user_badges (id TEXT PRIMARY KEY, user_id TEXT NOT NULL, badge_id TEXT NOT NULL, title TEXT NOT NULL, description TEXT NOT NULL, icon TEXT DEFAULT '🏅', earned_at TEXT NOT NULL, UNIQUE(user_id, badge_id))`,
    `CREATE TABLE IF NOT EXISTS voice_recordings (id TEXT PRIMARY KEY, user_id TEXT NOT NULL, course_id TEXT NOT NULL DEFAULT 'thai', lesson_number INTEGER NOT NULL DEFAULT 1, phrase TEXT NOT NULL, mime_type TEXT NOT NULL DEFAULT 'audio/webm', audio_b64 TEXT NOT NULL, byte_size INTEGER NOT NULL DEFAULT 0, duration_ms INTEGER NOT NULL DEFAULT 0, created_at TEXT NOT NULL)`,
    `CREATE TABLE IF NOT EXISTS phrase_scores (id TEXT PRIMARY KEY, user_id TEXT NOT NULL, course_id TEXT NOT NULL, phrase TEXT NOT NULL, best_score REAL NOT NULL DEFAULT 0, last_score REAL NOT NULL DEFAULT 0, attempts INTEGER NOT NULL DEFAULT 0, improved INTEGER NOT NULL DEFAULT 0, updated_at TEXT NOT NULL, UNIQUE(user_id, course_id, phrase))`,
    `CREATE TABLE IF NOT EXISTS custom_decks (id TEXT PRIMARY KEY, user_id TEXT NOT NULL, title TEXT NOT NULL, course_id TEXT NOT NULL DEFAULT 'thai', items_json TEXT NOT NULL DEFAULT '[]', created_at TEXT NOT NULL, updated_at TEXT NOT NULL)`,
    `CREATE TABLE IF NOT EXISTS user_preferences (user_id TEXT PRIMARY KEY, mascot_outfit TEXT NOT NULL DEFAULT 'default', mascot_accessory TEXT NOT NULL DEFAULT 'none', mascot_mood TEXT NOT NULL DEFAULT 'happy', favorite_topics_json TEXT NOT NULL DEFAULT '[]', updated_at TEXT NOT NULL)`,
    `CREATE TABLE IF NOT EXISTS social_profiles (user_id TEXT PRIMARY KEY, leaderboard_opt_out INTEGER NOT NULL DEFAULT 0, group_id TEXT NOT NULL DEFAULT 'global', updated_at TEXT NOT NULL)`,
    `CREATE TABLE IF NOT EXISTS study_notes (id TEXT PRIMARY KEY, user_id TEXT NOT NULL, author_name TEXT NOT NULL, group_id TEXT NOT NULL DEFAULT 'global', content TEXT NOT NULL, cheers_count INTEGER NOT NULL DEFAULT 0, is_hidden INTEGER NOT NULL DEFAULT 0, removed_by_teacher INTEGER NOT NULL DEFAULT 0, created_at TEXT NOT NULL)`,
    `CREATE TABLE IF NOT EXISTS note_cheers (id TEXT PRIMARY KEY, note_id TEXT NOT NULL, user_id TEXT NOT NULL, reaction TEXT NOT NULL DEFAULT '👏', created_at TEXT NOT NULL, UNIQUE(note_id, user_id))`,
    `CREATE TABLE IF NOT EXISTS note_reports (id TEXT PRIMARY KEY, note_id TEXT NOT NULL, reporter_id TEXT NOT NULL, reason TEXT NOT NULL DEFAULT '', created_at TEXT NOT NULL, UNIQUE(note_id, reporter_id))`,
    `CREATE TABLE IF NOT EXISTS peer_practice_sessions (id TEXT PRIMARY KEY, group_id TEXT NOT NULL DEFAULT 'global', creator_id TEXT NOT NULL, creator_name TEXT NOT NULL, partner_id TEXT DEFAULT '', partner_name TEXT DEFAULT '', topic TEXT NOT NULL DEFAULT 'Daily Conversation', mode TEXT NOT NULL DEFAULT 'text', messages_json TEXT NOT NULL DEFAULT '[]', status TEXT NOT NULL DEFAULT 'open', created_at TEXT NOT NULL, updated_at TEXT NOT NULL)`,
  ];
  for (const sql of statements) {
    await db.prepare(sql).run();
  }
  const ts = nowIso();
  for (const [k, v] of Object.entries(DEFAULT_FEATURE_FLAGS)) {
    await db.prepare("INSERT OR IGNORE INTO feature_flags (key, enabled, updated_at) VALUES (?, ?, ?)").bind(k, v ? 1 : 0, ts).run();
  }
}

async function getFeatureFlags(db) {
  const out = { ...DEFAULT_FEATURE_FLAGS };
  try {
    const rows = (await db.prepare("SELECT key, enabled FROM feature_flags").all()).results || [];
    for (const r of rows) out[r.key] = Boolean(r.enabled);
  } catch (_) {}
  return out;
}

function localDateForTz(tzName = "Asia/Bangkok", dateMs = Date.now()) {
  const aliases = {
    "Thailand (GMT+7)": "Asia/Bangkok",
    "Bangkok (GMT+7)": "Asia/Bangkok",
    ICT: "Asia/Bangkok",
    GMT: "UTC",
    UTC: "UTC",
  };
  const mapped = aliases[String(tzName || "").trim()] || String(tzName || "Asia/Bangkok").trim();
  const offsetMatch = mapped.match(/^(?:GMT|UTC)([+-]\d{1,2})(?::?(\d{2}))?$/i);
  if (offsetMatch) {
    const hrs = parseInt(offsetMatch[1], 10);
    const mins = parseInt(offsetMatch[2] || "0", 10) * (hrs < 0 ? -1 : 1);
    const shifted = new Date(dateMs + (hrs * 60 + mins) * 60000);
    return shifted.toISOString().slice(0, 10);
  }
  try {
    const fmt = new Intl.DateTimeFormat("en-CA", {
      timeZone: mapped || "Asia/Bangkok",
      year: "numeric",
      month: "2-digit",
      day: "2-digit",
    });
    return fmt.format(new Date(dateMs));
  } catch (_) {
    return bangkokDate(dateMs).toISOString().slice(0, 10);
  }
}

function prevDateStr(yyyyMmDd) {
  const [y, m, d] = yyyyMmDd.split("-").map(Number);
  const dt = new Date(Date.UTC(y, m - 1, d) - 86400000);
  return dt.toISOString().slice(0, 10);
}

async function checkAndAwardBadgesD1(db, userId) {
  const totals = await db
    .prepare("SELECT COALESCE(SUM(stars), 0) AS s, COALESCE(SUM(xp), 0) AS x, COUNT(*) AS c FROM user_xp_events WHERE user_id = ?")
    .bind(userId)
    .first();
  const streak = await db.prepare("SELECT longest_streak FROM user_streaks WHERE user_id = ?").bind(userId).first();
  const vault = await db.prepare("SELECT COUNT(*) AS c FROM word_vault WHERE user_id = ?").bind(userId).first();
  const bks = await db.prepare("SELECT COUNT(*) AS c FROM bookings WHERE student_id = ? AND status = 'completed'").bind(userId).first().catch(() => ({ c: 0 }));
  const metrics = {
    activities: Number(totals?.c || 0) + Number(bks?.c || 0),
    total_stars: Number(totals?.s || 0),
    total_xp: Number(totals?.x || 0),
    longest_streak: Number(streak?.longest_streak || 0),
    vault_count: Number(vault?.c || 0),
  };
  const ts = nowIso();
  for (const b of MILESTONE_BADGES) {
    if ((metrics[b.metric] || 0) >= b.threshold) {
      await db
        .prepare("INSERT OR IGNORE INTO user_badges (id, user_id, badge_id, title, description, icon, earned_at) VALUES (?, ?, ?, ?, ?, ?, ?)")
        .bind(`bdg-${randomHex(6)}`, userId, b.id, b.title, b.description, b.icon, ts)
        .run();
    }
  }
}

async function getWordVaultD1(db, userId, query = "") {
  const q = String(query || "").trim();
  if (q) {
    const pat = `%${q}%`;
    return (
      (
        await db
          .prepare("SELECT * FROM word_vault WHERE user_id = ? AND (phrase LIKE ? OR notes LIKE ?) ORDER BY created_at DESC")
          .bind(userId, pat, pat)
          .all()
      ).results || []
    );
  }
  return ((await db.prepare("SELECT * FROM word_vault WHERE user_id = ? ORDER BY created_at DESC").bind(userId).all()).results || []);
}

async function getGamificationSummaryD1(db, userId, tzName = "Asia/Bangkok") {
  await checkAndAwardBadgesD1(db, userId);
  const streakRow = await db.prepare("SELECT * FROM user_streaks WHERE user_id = ?").bind(userId).first();
  const today = localDateForTz(tzName);
  const yesterday = prevDateStr(today);
  let curS = Number(streakRow?.current_streak || 0);
  const longS = Number(streakRow?.longest_streak || 0);
  const last = streakRow?.last_active_date || "";
  if (!streakRow || (last !== today && last !== yesterday)) curS = 0;

  const totals = await db
    .prepare("SELECT COALESCE(SUM(stars), 0) AS stars, COALESCE(SUM(xp), 0) AS xp FROM user_xp_events WHERE user_id = ?")
    .bind(userId)
    .first();
  const badges = (await db.prepare("SELECT * FROM user_badges WHERE user_id = ? ORDER BY earned_at DESC").bind(userId).all()).results || [];
  const wordVault = await getWordVaultD1(db, userId);
  return {
    streak: { current_streak: curS, longest_streak: longS, last_active_date: last, timezone: streakRow?.timezone || tzName || "Asia/Bangkok" },
    stars: Number(totals?.stars || 0),
    xp: Number(totals?.xp || 0),
    badges,
    available_badges: MILESTONE_BADGES.map(({ id, title, description, icon }) => ({ id, title, description, icon })),
    word_vault: wordVault,
  };
}

async function recordDailyActivityD1(db, userId, activityType, refId = "", tzName = "Asia/Bangkok") {
  if (!["lesson", "practice", "audio"].includes(activityType)) {
    throw new ApiError(400, "Invalid activity_type.");
  }
  const today = localDateForTz(tzName);
  const yesterday = prevDateStr(today);
  const ts = nowIso();

  await db
    .prepare("INSERT OR IGNORE INTO user_activity_days (id, user_id, activity_date, activity_type, ref_id, created_at) VALUES (?, ?, ?, ?, ?, ?)")
    .bind(`act-${randomHex(6)}`, userId, today, activityType, String(refId || ""), ts)
    .run();

  const row = await db.prepare("SELECT * FROM user_streaks WHERE user_id = ?").bind(userId).first();
  let curS = 1;
  let longS = 1;
  if (row) {
    const last = row.last_active_date || "";
    const prevCur = Number(row.current_streak || 0);
    const prevLong = Number(row.longest_streak || 0);
    if (last === today) curS = Math.max(1, prevCur);
    else if (last === yesterday) curS = prevCur + 1;
    else curS = 1;
    longS = Math.max(prevLong, curS);
  }
  await db
    .prepare("INSERT OR REPLACE INTO user_streaks (user_id, current_streak, longest_streak, last_active_date, timezone, updated_at) VALUES (?, ?, ?, ?, ?, ?)")
    .bind(userId, curS, longS, today, tzName || "Asia/Bangkok", ts)
    .run();

  const eventKey = `${activityType}:${today}:${refId || "daily"}`;
  const stars = activityType === "lesson" ? 10 : 5;
  const xp = activityType === "lesson" ? 25 : 10;
  await db
    .prepare("INSERT OR IGNORE INTO user_xp_events (id, user_id, event_key, event_type, stars, xp, description, created_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?)")
    .bind(`xp-${randomHex(6)}`, userId, eventKey, activityType, stars, xp, `Completed ${activityType} (${today})`, ts)
    .run();

  return await getGamificationSummaryD1(db, userId, tzName);
}

async function getUserPreferencesD1(db, userId) {
  const row = await db.prepare("SELECT * FROM user_preferences WHERE user_id = ?").bind(userId).first();
  if (!row) {
    return {
      user_id: userId,
      mascot_outfit: "default",
      mascot_accessory: "none",
      mascot_mood: "happy",
      favorite_topics: [],
      catalog: MASCOT_ITEMS,
      available_topics: AVAILABLE_TOPICS,
    };
  }
  let topics = [];
  try {
    topics = JSON.parse(row.favorite_topics_json || "[]");
  } catch (_) {}
  return {
    user_id: userId,
    mascot_outfit: row.mascot_outfit || "default",
    mascot_accessory: row.mascot_accessory || "none",
    mascot_mood: row.mascot_mood || "happy",
    favorite_topics: topics,
    catalog: MASCOT_ITEMS,
    available_topics: AVAILABLE_TOPICS,
  };
}

async function getSocialProfileD1(db, userId) {
  const row = await db.prepare("SELECT * FROM social_profiles WHERE user_id = ?").bind(userId).first();
  if (!row) return { user_id: userId, leaderboard_opt_out: false, group_id: "global" };
  return { user_id: userId, leaderboard_opt_out: Boolean(row.leaderboard_opt_out), group_id: row.group_id || "global" };
}

async function getLeaderboardD1(db, groupId = "global", period = "all") {
  const gid = groupId || "global";
  if (period === "weekly") {
    const weekAgo = new Date(Date.now() - 7 * 86400000).toISOString();
    return (
      (
        await db
          .prepare(
            `SELECT u.name AS name, COALESCE(SUM(x.xp), 0) AS xp
             FROM users u
             LEFT JOIN social_profiles sp ON sp.user_id = u.id
             LEFT JOIN user_xp_events x ON x.user_id = u.id AND x.created_at >= ?
             WHERE u.role = 'student' AND u.is_deleted = 0
               AND COALESCE(sp.leaderboard_opt_out, 0) = 0
               AND COALESCE(sp.group_id, 'global') = ?
             GROUP BY u.id, u.name
             ORDER BY xp DESC, u.name ASC
             LIMIT 25`
          )
          .bind(weekAgo, gid)
          .all()
      ).results || []
    );
  }
  return (
    (
      await db
        .prepare(
          `SELECT u.name AS name, COALESCE(SUM(x.xp), 0) AS xp
           FROM users u
           LEFT JOIN social_profiles sp ON sp.user_id = u.id
           LEFT JOIN user_xp_events x ON x.user_id = u.id
           WHERE u.role = 'student' AND u.is_deleted = 0
             AND COALESCE(sp.leaderboard_opt_out, 0) = 0
             AND COALESCE(sp.group_id, 'global') = ?
           GROUP BY u.id, u.name
           ORDER BY xp DESC, u.name ASC
           LIMIT 25`
        )
        .bind(gid)
        .all()
    ).results || []
  );
}

async function addAuditLog(db, { action, actorId = "", actorEmail = "", targetId = "", targetEmail = "", previousValue = "", newValue = "", metadata = {} }) {
  try {
    await db
      .prepare(
        `INSERT INTO audit_logs (id, action, actor_id, actor_email, target_id, target_email, previous_value, new_value, metadata_json, created_at)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`
      )
      .bind(
        `aud-${randomHex(5)}`,
        String(action || ""),
        String(actorId || ""),
        String(actorEmail || ""),
        String(targetId || ""),
        String(targetEmail || ""),
        String(previousValue || ""),
        String(newValue || ""),
        JSON.stringify(metadata || {}),
        nowIso()
      )
      .run();
  } catch (err) {
    console.error("Audit log insert failed:", err);
  }
}

function normalizeIanaTimezone(rawTz) {
  const raw = String(rawTz || "").trim();
  if (!raw || /thailand|bangkok|gmt\+7|utc\+7|ict/i.test(raw)) return "Asia/Bangkok";
  if (/^utc$/i.test(raw)) return "UTC";
  try {
    new Intl.DateTimeFormat("en-US", { timeZone: raw }).format(new Date());
    return raw;
  } catch {
    return "Asia/Bangkok";
  }
}

function buildCalendarSlotTimes(dateStr, timeSlot, durationMin = 60, studentTimezone = "Thailand (GMT+7)") {
  const [y, m, d] = String(dateStr).split("-").map(Number);
  const [hh, mm] = String(timeSlot).split(":").map(Number);
  const dur = Number(durationMin) === 30 ? 30 : 60;
  const startUtcMs = Date.UTC(y, m - 1, d, hh - 7, mm, 0);
  const endUtcMs = startUtcMs + dur * 60 * 1000;
  const startBkk = new Date(startUtcMs + 7 * 3600 * 1000);
  const endBkk = new Date(endUtcMs + 7 * 3600 * 1000);
  const pad = (n) => String(n).padStart(2, "0");
  const fmtBkk = (dt) =>
    `${dt.getUTCFullYear()}-${pad(dt.getUTCMonth() + 1)}-${pad(dt.getUTCDate())}T${pad(dt.getUTCHours())}:${pad(dt.getUTCMinutes())}:00+07:00`;

  const ianaTz = normalizeIanaTimezone(studentTimezone);
  let studentLocalLabel = `${dateStr} ${timeSlot} (Asia/Bangkok UTC+7)`;
  try {
    studentLocalLabel =
      new Intl.DateTimeFormat("en-GB", {
        timeZone: ianaTz,
        weekday: "short",
        day: "2-digit",
        month: "short",
        year: "numeric",
        hour: "2-digit",
        minute: "2-digit",
        hour12: false,
      }).format(new Date(startUtcMs)) + ` (${ianaTz})`;
  } catch {}

  return {
    durationMin: dur,
    startIso: fmtBkk(startBkk),
    endIso: fmtBkk(endBkk),
    bangkokTimeLabel: `${dateStr} ${timeSlot} (Asia/Bangkok UTC+7)`,
    studentTimezone: ianaTz,
    studentLocalLabel,
  };
}

async function fetchWithRetry(url, options, maxAttempts = 3) {
  let lastErr = null;
  for (let attempt = 1; attempt <= maxAttempts; attempt++) {
    try {
      const res = await fetch(url, { ...options, signal: AbortSignal.timeout(7000) });
      if (res.ok || (res.status >= 400 && res.status < 500 && res.status !== 429)) {
        return res;
      }
      lastErr = new Error(`HTTP ${res.status} from Google Calendar API`);
    } catch (err) {
      lastErr = err;
    }
    if (attempt < maxAttempts) {
      await new Promise((r) => setTimeout(r, attempt * 350));
    }
  }
  throw lastErr || new Error("Google Calendar request failed after retries");
}

async function getGoogleCalendarAccessToken(env, db, forceRefresh = false) {
  if (env?.GOOGLE_CALENDAR_ACCESS_TOKEN) {
    return { token: env.GOOGLE_CALENDAR_ACCESS_TOKEN, source: "env_access_token", canRefresh: false };
  }
  const row = await db.prepare("SELECT * FROM oauth_tokens WHERE provider = 'google_calendar'").first().catch(() => null);
  if (!forceRefresh && row?.access_token && Number(row.expires_at || 0) > Date.now() + 60_000) {
    return { token: row.access_token, source: "db_cached_token", canRefresh: Boolean(env?.GOOGLE_REFRESH_TOKEN || row?.refresh_token) };
  }
  const refreshToken = env?.GOOGLE_REFRESH_TOKEN || row?.refresh_token || "";
  const clientId = env?.GOOGLE_CLIENT_ID || GOOGLE_CLIENT_ID;
  const clientSecret = env?.GOOGLE_CLIENT_SECRET || "";
  if (!refreshToken || !clientSecret) {
    const missing = [];
    if (!clientSecret) missing.push("GOOGLE_CLIENT_SECRET Worker secret");
    if (!refreshToken) missing.push("OAuth refresh token");
    return { token: "", source: "unconfigured", reason: `Missing ${missing.join(" and ")}` };
  }
  const body = new URLSearchParams({
    client_id: clientId,
    client_secret: clientSecret,
    refresh_token: refreshToken,
    grant_type: "refresh_token",
  });
  const res = await fetchWithRetry("https://oauth2.googleapis.com/token", {
    method: "POST",
    headers: { "Content-Type": "application/x-www-form-urlencoded" },
    body: body.toString(),
  });
  const data = await res.json().catch(() => ({}));
  if (!res.ok || !data.access_token) {
    if (res.status === 400 || res.status === 401) {
      await db.prepare("UPDATE oauth_tokens SET access_token = '', expires_at = 0 WHERE provider = 'google_calendar'").run().catch(() => {});
    }
    throw new Error(data.error_description || data.error || `OAuth refresh failed (HTTP ${res.status})`);
  }
  const nextRefresh = data.refresh_token || refreshToken;
  const expiresAt = Date.now() + Number(data.expires_in || 3600) * 1000;
  await db
    .prepare(
      `INSERT INTO oauth_tokens (provider, account_email, refresh_token, access_token, expires_at, scope, updated_at)
       VALUES ('google_calendar', ?, ?, ?, ?, ?, ?)
       ON CONFLICT(provider) DO UPDATE SET
         refresh_token = COALESCE(NULLIF(excluded.refresh_token, ''), oauth_tokens.refresh_token),
         access_token = excluded.access_token,
         expires_at = excluded.expires_at,
         updated_at = excluded.updated_at`
    )
    .bind(PRIMARY_CALENDAR_EMAIL, nextRefresh, data.access_token, expiresAt, CALENDAR_SCOPE, nowIso())
    .run();
  return { token: data.access_token, source: "refreshed_oauth2", canRefresh: true };
}

function buildCalendarAttendees(student, teacher) {
  const byEmail = new Map();
  byEmail.set(PRIMARY_CALENDAR_EMAIL.toLowerCase(), {
    email: PRIMARY_CALENDAR_EMAIL,
    displayName: teacher?.name || "Kendrick",
    responseStatus: "accepted",
  });
  const sEmail = String(student?.email || "").trim();
  if (sEmail && sEmail.includes("@") && !isPlaceholderEmail(sEmail) && !byEmail.has(sEmail.toLowerCase())) {
    byEmail.set(sEmail.toLowerCase(), {
      email: sEmail,
      displayName: student?.name || sEmail,
    });
  }
  return [...byEmail.values()];
}

function extractMeetUri(calData, fallback = "") {
  if (!calData) return fallback || "";
  const direct = calData.hangoutLink || "";
  if (direct) return direct;
  const videoEntry = (calData.conferenceData?.entryPoints || []).find((e) => e.entryPointType === "video" && e.uri);
  return videoEntry?.uri || fallback || "";
}

async function callCalendarWithAutoRefresh(env, db, makeRequest) {
  let auth = await getGoogleCalendarAccessToken(env, db, false);
  if (!auth.token) return { auth, res: null };
  let res = await makeRequest(auth.token);
  if (res.status === 401 && auth.canRefresh) {
    auth = await getGoogleCalendarAccessToken(env, db, true);
    if (auth.token) {
      res = await makeRequest(auth.token);
    }
  }
  return { auth, res };
}

async function syncGoogleCalendarBooking(env, db, booking, student, teacher) {
  const times = buildCalendarSlotTimes(booking.date_str, booking.time_slot, booking.duration_min, student.timezone || booking.timezone);
  const summary = `Speako 1-on-1: Lesson ${booking.lesson_number} — ${booking.lesson_title} (${student.name})`;
  const description = [
    `Speako Languages Live 1-on-1 Lesson`,
    `Course: ${booking.course_title}`,
    `Lesson: Lesson ${booking.lesson_number}: ${booking.lesson_title}`,
    `Duration: ${times.durationMin} minutes`,
    `Teacher: ${teacher.name} (${PRIMARY_CALENDAR_EMAIL})`,
    `Student: ${student.name} (${student.email})`,
    `Time (Bangkok UTC+7): ${times.bangkokTimeLabel}`,
    `Student Local Time: ${times.studentLocalLabel}`,
    `Student Notes: ${booking.student_notes || "None"}`,
    `Portal: https://speakolanguages.com/schedule/student.html`,
  ].join("\n");

  try {
    const calUrl = `https://www.googleapis.com/calendar/v3/calendars/${encodeURIComponent(PRIMARY_CALENDAR_EMAIL)}/events?conferenceDataVersion=1&sendUpdates=all`;
    const eventBody = {
      summary,
      description,
      start: { dateTime: times.startIso, timeZone: "Asia/Bangkok" },
      end: { dateTime: times.endIso, timeZone: "Asia/Bangkok" },
      attendees: buildCalendarAttendees(student, teacher),
      conferenceData: {
        createRequest: {
          requestId: `${booking.id}-${randomHex(4)}`,
          conferenceSolutionKey: { type: "hangoutsMeet" },
        },
      },
      reminders: {
        useDefault: false,
        overrides: [
          { method: "email", minutes: 60 },
          { method: "popup", minutes: 15 },
        ],
      },
      extendedProperties: {
        private: {
          speako_managed: "true",
          speako_source: "booking",
          booking_id: String(booking.id || ""),
        },
      },
    };

    const { auth, res } = await callCalendarWithAutoRefresh(env, db, (token) =>
      fetchWithRetry(calUrl, {
        method: "POST",
        headers: {
          Authorization: `Bearer ${token}`,
          "Content-Type": "application/json",
        },
        body: JSON.stringify(eventBody),
      })
    );
    if (!auth.token || !res) {
      const reason = `Google Calendar OAuth not connected (${auth.reason || "missing credentials"}).`;
      await db
        .prepare("UPDATE bookings SET calendar_status = 'pending_oauth', calendar_error = ? WHERE id = ?")
        .bind(reason, booking.id)
        .run();
      await addAuditLog(db, {
        action: "calendar_event_failed",
        actorId: student.id,
        actorEmail: student.email,
        targetId: booking.id,
        targetEmail: PRIMARY_CALENDAR_EMAIL,
        newValue: "pending_oauth",
        metadata: { reason },
      });
      await addNotification(
        db,
        "calendar_error",
        `Google Meet setup needed: ${student.name} (${booking.date_str} ${booking.time_slot})`,
        `Google Calendar event could not be created automatically (${reason}). Connect Google Calendar OAuth in Admin or issue a Meet link manually.`,
        student,
        booking.id
      );
      return { ok: false, status: "pending_oauth", error: reason, times };
    }

    let resData = await res.json().catch(() => ({}));
    if (!res.ok || !resData.id) {
      throw new Error(resData?.error?.message || `Google Calendar API HTTP ${res.status}`);
    }

    let meetUri = extractMeetUri(resData, "");
    const confPending = resData.conferenceData?.createRequest?.status?.statusCode === "pending";
    if (!meetUri && confPending) {
      const eventGetUrl = `https://www.googleapis.com/calendar/v3/calendars/${encodeURIComponent(PRIMARY_CALENDAR_EMAIL)}/events/${encodeURIComponent(resData.id)}?conferenceDataVersion=1`;
      for (let poll = 0; poll < 2 && !meetUri; poll += 1) {
        await new Promise((r) => setTimeout(r, 700));
        const pollRes = await fetchWithRetry(eventGetUrl, {
          method: "GET",
          headers: { Authorization: `Bearer ${auth.token}` },
        }).catch(() => null);
        if (pollRes && pollRes.ok) {
          const polled = await pollRes.json().catch(() => null);
          if (polled) {
            resData = polled;
            meetUri = extractMeetUri(polled, "");
          }
        }
      }
    }
    if (!meetUri) {
      throw new Error("Google Calendar created the event without a Google Meet link. Verify Google Calendar API Meet permissions.");
    }

    await db
      .prepare(
        `UPDATE bookings SET meeting_link = ?, calendar_event_id = ?, calendar_status = 'created',
                             calendar_html_link = ?, calendar_error = '', updated_at = ? WHERE id = ?`
      )
      .bind(meetUri, resData.id, resData.htmlLink || "", nowIso(), booking.id)
      .run();

    await addAuditLog(db, {
      action: "calendar_event_created",
      actorId: student.id,
      actorEmail: student.email,
      targetId: resData.id,
      targetEmail: PRIMARY_CALENDAR_EMAIL,
      newValue: meetUri,
      metadata: { booking_id: booking.id, start: times.startIso, end: times.endIso },
    });

    return { ok: true, status: "created", meetLink: meetUri, eventId: resData.id, htmlLink: resData.htmlLink || "", times };
  } catch (err) {
    const errMsg = String(err?.message || err).slice(0, 300);
    console.error("Google Calendar create failed:", errMsg);
    await db
      .prepare("UPDATE bookings SET calendar_status = 'failed', calendar_error = ? WHERE id = ?")
      .bind(errMsg, booking.id)
      .run();
    await addAuditLog(db, {
      action: "calendar_event_failed",
      actorId: student.id,
      actorEmail: student.email,
      targetId: booking.id,
      targetEmail: PRIMARY_CALENDAR_EMAIL,
      newValue: "failed",
      metadata: { error: errMsg },
    });
    await addNotification(
      db,
      "calendar_error",
      `Google Meet creation failed: ${student.name}`,
      `Google Calendar API failed for booking ${booking.id} (${booking.date_str} ${booking.time_slot}): ${errMsg}`,
      student,
      booking.id
    );
    await sendEmails(
      env,
      `[Speako URGENT] Google Meet Creation Failed (${booking.student_name})`,
      {
        Booking: booking.id,
        Student: `${student.name} (${student.email})`,
        Slot: `${booking.date_str} ${booking.time_slot} (Bangkok UTC+7)`,
        Error: errMsg,
      },
      NOTIFY_EMAILS
    );
    return { ok: false, status: "failed", error: errMsg, times };
  }
}

async function updateGoogleCalendarBooking(env, db, booking, student, teacher) {
  const times = buildCalendarSlotTimes(booking.date_str, booking.time_slot, booking.duration_min, student?.timezone || booking.timezone);
  if (!booking.calendar_event_id) {
    return { ok: false, skipped: true, times };
  }
  try {
    const calUrl = `https://www.googleapis.com/calendar/v3/calendars/${encodeURIComponent(PRIMARY_CALENDAR_EMAIL)}/events/${encodeURIComponent(booking.calendar_event_id)}?conferenceDataVersion=1&sendUpdates=all`;
    const patchBody = {
      summary: `Speako 1-on-1: Lesson ${booking.lesson_number} — ${booking.lesson_title} (${booking.student_name})`,
      description: [
        `Speako Languages Live 1-on-1 Lesson (Updated)`,
        `Course: ${booking.course_title}`,
        `Lesson: Lesson ${booking.lesson_number}: ${booking.lesson_title}`,
        `Duration: ${times.durationMin} minutes`,
        `Time (Bangkok UTC+7): ${times.bangkokTimeLabel}`,
        `Student Local Time: ${times.studentLocalLabel}`,
        `Google Meet: ${booking.meeting_link}`,
      ].join("\n"),
      start: { dateTime: times.startIso, timeZone: "Asia/Bangkok" },
      end: { dateTime: times.endIso, timeZone: "Asia/Bangkok" },
    };
    const { auth, res } = await callCalendarWithAutoRefresh(env, db, (token) =>
      fetchWithRetry(calUrl, {
        method: "PATCH",
        headers: {
          Authorization: `Bearer ${token}`,
          "Content-Type": "application/json",
        },
        body: JSON.stringify(patchBody),
      })
    );
    if (!auth.token || !res) return { ok: false, error: auth.reason || "OAuth token unavailable", times };
    const resData = await res.json().catch(() => ({}));
    if (!res.ok) throw new Error(resData?.error?.message || `Google Calendar PATCH HTTP ${res.status}`);

    await db
      .prepare("UPDATE bookings SET calendar_status = 'updated', calendar_error = '', updated_at = ? WHERE id = ?")
      .bind(nowIso(), booking.id)
      .run();
    await addAuditLog(db, {
      action: "calendar_event_updated",
      actorId: student?.id || booking.student_id,
      actorEmail: student?.email || booking.student_email,
      targetId: booking.calendar_event_id,
      targetEmail: PRIMARY_CALENDAR_EMAIL,
      newValue: times.startIso,
      metadata: { booking_id: booking.id },
    });
    return { ok: true, times };
  } catch (err) {
    const errMsg = String(err?.message || err).slice(0, 300);
    await db.prepare("UPDATE bookings SET calendar_error = ? WHERE id = ?").bind(errMsg, booking.id).run();
    await addAuditLog(db, {
      action: "calendar_event_update_failed",
      actorId: student?.id || booking.student_id,
      actorEmail: student?.email || booking.student_email,
      targetId: booking.calendar_event_id,
      targetEmail: PRIMARY_CALENDAR_EMAIL,
      newValue: "failed",
      metadata: { error: errMsg, booking_id: booking.id },
    });
    return { ok: false, error: errMsg, times };
  }
}

async function deleteGoogleCalendarBooking(env, db, booking, actor) {
  if (!booking.calendar_event_id) return { ok: false, skipped: true };
  try {
    const calUrl = `https://www.googleapis.com/calendar/v3/calendars/${encodeURIComponent(PRIMARY_CALENDAR_EMAIL)}/events/${encodeURIComponent(booking.calendar_event_id)}?sendUpdates=all`;
    const { auth, res } = await callCalendarWithAutoRefresh(env, db, (token) =>
      fetchWithRetry(calUrl, {
        method: "DELETE",
        headers: { Authorization: `Bearer ${token}` },
      })
    );
    if (!auth.token || !res) return { ok: false, error: auth.reason || "OAuth token unavailable" };
    if (!res.ok && res.status !== 404 && res.status !== 410) {
      throw new Error(`Google Calendar DELETE HTTP ${res.status}`);
    }
    await db
      .prepare("UPDATE bookings SET calendar_status = 'cancelled', calendar_error = '', updated_at = ? WHERE id = ?")
      .bind(nowIso(), booking.id)
      .run();
    await addAuditLog(db, {
      action: "calendar_event_deleted",
      actorId: actor?.id || "",
      actorEmail: actor?.email || "",
      targetId: booking.calendar_event_id,
      targetEmail: PRIMARY_CALENDAR_EMAIL,
      newValue: "cancelled",
      metadata: { booking_id: booking.id },
    });
    return { ok: true };
  } catch (err) {
    const errMsg = String(err?.message || err).slice(0, 300);
    await db.prepare("UPDATE bookings SET calendar_error = ? WHERE id = ?").bind(errMsg, booking.id).run();
    await addAuditLog(db, {
      action: "calendar_event_delete_failed",
      actorId: actor?.id || "",
      actorEmail: actor?.email || "",
      targetId: booking.calendar_event_id,
      targetEmail: PRIMARY_CALENDAR_EMAIL,
      newValue: "failed",
      metadata: { error: errMsg, booking_id: booking.id },
    });
    return { ok: false, error: errMsg };
  }
}

// ============================================================================
// AI SCHEDULE MANAGER (Google Calendar 2-Way Auto-Sync + Workers AI)
// ============================================================================

const DEFAULT_AI_SCHEDULE_CONFIG = {
  enabled: 1,
  earliest_hour: 11,
  latest_hour: 19,
  buffer_minutes: 60,
  sync_days: 14,
  auto_sync: 1,
  email_on_add: 1,
  custom_rules: "",
};

async function ensureAiScheduleSchema(db) {
  await db.prepare(`
    CREATE TABLE IF NOT EXISTS ai_schedule_config (
      teacher_id TEXT PRIMARY KEY,
      enabled INTEGER DEFAULT 1,
      earliest_hour INTEGER DEFAULT 11,
      latest_hour INTEGER DEFAULT 19,
      buffer_minutes INTEGER DEFAULT 60,
      sync_days INTEGER DEFAULT 14,
      auto_sync INTEGER DEFAULT 1,
      email_on_add INTEGER DEFAULT 1,
      custom_rules TEXT DEFAULT '',
      last_sync_at TEXT DEFAULT '',
      last_sync_summary TEXT DEFAULT '',
      last_sync_status TEXT DEFAULT '',
      updated_at TEXT NOT NULL
    )`).run();

  await db.prepare(`
    CREATE TABLE IF NOT EXISTS ai_schedule_logs (
      id TEXT PRIMARY KEY,
      teacher_id TEXT NOT NULL,
      trigger_source TEXT NOT NULL,
      status TEXT NOT NULL,
      summary TEXT NOT NULL,
      changes_json TEXT DEFAULT '{}',
      created_at TEXT NOT NULL
    )`).run();

  await db.prepare(`
    CREATE TABLE IF NOT EXISTS ai_schedule_actions (
      id TEXT PRIMARY KEY,
      teacher_id TEXT NOT NULL,
      action_type TEXT NOT NULL,
      status TEXT NOT NULL,
      calendar_event_id TEXT DEFAULT '',
      event_summary TEXT DEFAULT '',
      event_start TEXT DEFAULT '',
      event_end TEXT DEFAULT '',
      reason TEXT DEFAULT '',
      payload_json TEXT DEFAULT '{}',
      created_at TEXT NOT NULL,
      resolved_at TEXT DEFAULT ''
    )`).run();
}

async function getAiScheduleConfig(db, teacherId = LEAD_TEACHER_ID) {
  await ensureAiScheduleSchema(db);
  const tid = String(teacherId || LEAD_TEACHER_ID);
  let row = await db.prepare("SELECT * FROM ai_schedule_config WHERE teacher_id = ?").bind(tid).first().catch(() => null);
  if (!row) {
    const ts = nowIso();
    await db
      .prepare(
        `INSERT OR IGNORE INTO ai_schedule_config
         (teacher_id, enabled, earliest_hour, latest_hour, buffer_minutes, sync_days, auto_sync, email_on_add, custom_rules, updated_at)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`
      )
      .bind(
        tid,
        DEFAULT_AI_SCHEDULE_CONFIG.enabled,
        DEFAULT_AI_SCHEDULE_CONFIG.earliest_hour,
        DEFAULT_AI_SCHEDULE_CONFIG.latest_hour,
        DEFAULT_AI_SCHEDULE_CONFIG.buffer_minutes,
        DEFAULT_AI_SCHEDULE_CONFIG.sync_days,
        DEFAULT_AI_SCHEDULE_CONFIG.auto_sync,
        DEFAULT_AI_SCHEDULE_CONFIG.email_on_add,
        DEFAULT_AI_SCHEDULE_CONFIG.custom_rules,
        ts
      )
      .run();
    row = await db.prepare("SELECT * FROM ai_schedule_config WHERE teacher_id = ?").bind(tid).first().catch(() => null);
  }
  return {
    teacher_id: tid,
    enabled: Number(row?.enabled ?? DEFAULT_AI_SCHEDULE_CONFIG.enabled) ? 1 : 0,
    earliest_hour: Math.max(0, Math.min(23, Number(row?.earliest_hour ?? DEFAULT_AI_SCHEDULE_CONFIG.earliest_hour))),
    latest_hour: Math.max(1, Math.min(23, Number(row?.latest_hour ?? DEFAULT_AI_SCHEDULE_CONFIG.latest_hour))),
    buffer_minutes: Math.max(0, Math.min(240, Number(row?.buffer_minutes ?? DEFAULT_AI_SCHEDULE_CONFIG.buffer_minutes))),
    sync_days: Math.max(1, Math.min(30, Number(row?.sync_days ?? DEFAULT_AI_SCHEDULE_CONFIG.sync_days))),
    auto_sync: Number(row?.auto_sync ?? DEFAULT_AI_SCHEDULE_CONFIG.auto_sync) ? 1 : 0,
    email_on_add: Number(row?.email_on_add ?? DEFAULT_AI_SCHEDULE_CONFIG.email_on_add) ? 1 : 0,
    custom_rules: String(row?.custom_rules || ""),
    last_sync_at: String(row?.last_sync_at || ""),
    last_sync_summary: String(row?.last_sync_summary || ""),
    last_sync_status: String(row?.last_sync_status || ""),
    updated_at: String(row?.updated_at || nowIso()),
  };
}

async function saveAiScheduleConfig(db, teacherId, patch = {}) {
  const cur = await getAiScheduleConfig(db, teacherId);
  const earliest = patch.earliest_hour !== undefined ? Math.max(0, Math.min(22, parseInt(patch.earliest_hour, 10) || 11)) : cur.earliest_hour;
  const latestRaw = patch.latest_hour !== undefined ? Math.max(1, Math.min(23, parseInt(patch.latest_hour, 10) || 19)) : cur.latest_hour;
  const latest = Math.max(earliest, latestRaw);
  const next = {
    enabled: patch.enabled !== undefined ? (patch.enabled ? 1 : 0) : cur.enabled,
    earliest_hour: earliest,
    latest_hour: latest,
    buffer_minutes: patch.buffer_minutes !== undefined ? Math.max(0, Math.min(240, parseInt(patch.buffer_minutes, 10) || 0)) : cur.buffer_minutes,
    sync_days: patch.sync_days !== undefined ? Math.max(1, Math.min(30, parseInt(patch.sync_days, 10) || 14)) : cur.sync_days,
    auto_sync: patch.auto_sync !== undefined ? (patch.auto_sync ? 1 : 0) : cur.auto_sync,
    email_on_add: patch.email_on_add !== undefined ? (patch.email_on_add ? 1 : 0) : cur.email_on_add,
    custom_rules: patch.custom_rules !== undefined ? String(patch.custom_rules || "").slice(0, 1200) : cur.custom_rules,
    updated_at: nowIso(),
  };
  await db
    .prepare(
      `UPDATE ai_schedule_config
       SET enabled = ?, earliest_hour = ?, latest_hour = ?, buffer_minutes = ?,
           sync_days = ?, auto_sync = ?, email_on_add = ?, custom_rules = ?, updated_at = ?
       WHERE teacher_id = ?`
    )
    .bind(
      next.enabled,
      next.earliest_hour,
      next.latest_hour,
      next.buffer_minutes,
      next.sync_days,
      next.auto_sync,
      next.email_on_add,
      next.custom_rules,
      next.updated_at,
      cur.teacher_id
    )
    .run();
  return getAiScheduleConfig(db, cur.teacher_id);
}

function isSpeakoManagedCalendarEvent(ev) {
  if (!ev || typeof ev !== "object") return false;
  if (ev.extendedProperties?.private?.speako_managed === "true") return true;
  const summary = String(ev.summary || "").trim();
  if (/^Speako (1-on-1|AI|Lesson|Class):/i.test(summary)) return true;
  const desc = String(ev.description || "");
  if (desc.includes("Speako Languages Live 1-on-1 Lesson") || desc.includes("Managed by Speako AI Schedule Manager")) return true;
  return false;
}

function getBangkokDateStrings(daysAhead = 14) {
  const out = [];
  const bkkNowMs = Date.now() + 7 * 3600 * 1000;
  const base = new Date(bkkNowMs);
  base.setUTCHours(0, 0, 0, 0);
  for (let i = 0; i < daysAhead; i += 1) {
    const d = new Date(base.getTime() + i * 86400 * 1000);
    out.push(d.toISOString().slice(0, 10));
  }
  return out;
}

function parseCalendarEventWindow(ev) {
  const isAllDay = Boolean(ev.start?.date && !ev.start?.dateTime);
  let startMs = 0;
  let endMs = 0;
  if (isAllDay) {
    startMs = Date.parse(`${ev.start.date}T00:00:00+07:00`);
    endMs = Date.parse(`${ev.end?.date || ev.start.date}T00:00:00+07:00`);
    if (!Number.isFinite(endMs) || endMs <= startMs) endMs = startMs + 86400 * 1000;
  } else {
    startMs = Date.parse(ev.start?.dateTime || "");
    endMs = Date.parse(ev.end?.dateTime || "");
    if (!Number.isFinite(endMs) || endMs <= startMs) endMs = startMs + 3600 * 1000;
  }
  const toBkkIso = (ms) => {
    const shifted = new Date(ms + 7 * 3600 * 1000);
    return shifted.toISOString().slice(0, 16).replace("T", " ");
  };
  return {
    id: String(ev.id || ""),
    summary: String(ev.summary || "(No title)").trim(),
    description: String(ev.description || "").slice(0, 400),
    is_all_day: isAllDay,
    is_free: ev.transparency === "transparent",
    is_speako_managed: isSpeakoManagedCalendarEvent(ev),
    start_ms: startMs,
    end_ms: endMs,
    start_bkk: Number.isFinite(startMs) ? toBkkIso(startMs) : "",
    end_bkk: Number.isFinite(endMs) ? toBkkIso(endMs) : "",
    date_bkk: Number.isFinite(startMs) ? new Date(startMs + 7 * 3600 * 1000).toISOString().slice(0, 10) : "",
    html_link: String(ev.htmlLink || ""),
  };
}

async function fetchGoogleCalendarEvents(env, db, daysAhead = 14) {
  const dates = getBangkokDateStrings(daysAhead);
  const timeMin = `${dates[0]}T00:00:00+07:00`;
  const lastDate = dates[dates.length - 1];
  const timeMax = `${lastDate}T23:59:59+07:00`;
  const params = new URLSearchParams({
    singleEvents: "true",
    orderBy: "startTime",
    timeMin,
    timeMax,
    maxResults: "250",
  });
  const calUrl = `https://www.googleapis.com/calendar/v3/calendars/${encodeURIComponent(PRIMARY_CALENDAR_EMAIL)}/events?${params.toString()}`;
  const { auth, res } = await callCalendarWithAutoRefresh(env, db, (token) =>
    fetchWithRetry(calUrl, {
      method: "GET",
      headers: { Authorization: `Bearer ${token}` },
    })
  );
  if (!auth.token || !res) {
    return { ok: false, error: auth.reason || "Google Calendar OAuth not connected", events: [], dates };
  }
  const data = await res.json().catch(() => ({}));
  if (!res.ok) {
    return { ok: false, error: data?.error?.message || `Google Calendar GET HTTP ${res.status}`, events: [], dates };
  }
  const items = Array.isArray(data.items) ? data.items : [];
  const events = items
    .filter((ev) => ev && ev.status !== "cancelled")
    .map(parseCalendarEventWindow)
    .filter((ev) => Number.isFinite(ev.start_ms) && ev.start_ms > 0);
  return { ok: true, events, dates };
}

async function createAiCalendarEvent(env, db, teacherId, { summary, dateStr, startTime, durationMin = 60, description = "", reason = "" }) {
  const cfg = await getAiScheduleConfig(db, teacherId);
  const cleanSummary = String(summary || "Speako AI: Scheduled Class Block").trim();
  const taggedSummary = /^Speako /i.test(cleanSummary) ? cleanSummary : `Speako AI: ${cleanSummary}`;
  const times = buildCalendarSlotTimes(dateStr, startTime, durationMin, "Thailand (GMT+7)");
  const calUrl = `https://www.googleapis.com/calendar/v3/calendars/${encodeURIComponent(PRIMARY_CALENDAR_EMAIL)}/events`;
  const eventBody = {
    summary: taggedSummary,
    description: [
      description || "Created automatically by Speako AI Schedule Manager.",
      reason ? `Reason: ${reason}` : "",
      "Managed by Speako AI Schedule Manager",
    ].filter(Boolean).join("\n"),
    start: { dateTime: times.startIso, timeZone: "Asia/Bangkok" },
    end: { dateTime: times.endIso, timeZone: "Asia/Bangkok" },
    extendedProperties: {
      private: {
        speako_managed: "true",
        speako_source: "ai_schedule_manager",
      },
    },
  };
  const { auth, res } = await callCalendarWithAutoRefresh(env, db, (token) =>
    fetchWithRetry(calUrl, {
      method: "POST",
      headers: {
        Authorization: `Bearer ${token}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify(eventBody),
    })
  );
  if (!auth.token || !res) {
    throw new Error(auth.reason || "Google Calendar OAuth not connected");
  }
  const resData = await res.json().catch(() => ({}));
  if (!res.ok || !resData.id) {
    throw new Error(resData?.error?.message || `Google Calendar POST HTTP ${res.status}`);
  }

  const actionId = `aisact-${randomHex(6)}`;
  await db
    .prepare(
      `INSERT INTO ai_schedule_actions
       (id, teacher_id, action_type, status, calendar_event_id, event_summary, event_start, event_end, reason, payload_json, created_at, resolved_at)
       VALUES (?, ?, 'create_event', 'executed', ?, ?, ?, ?, ?, ?, ?, ?)`
    )
    .bind(
      actionId,
      teacherId,
      resData.id,
      taggedSummary,
      times.startIso,
      times.endIso,
      reason || "Added by Speako AI Schedule Manager",
      JSON.stringify({ htmlLink: resData.htmlLink || "", dateStr, startTime, durationMin }),
      nowIso(),
      nowIso()
    )
    .run();

  let emailSent = false;
  if (cfg.email_on_add) {
    const mailRes = await sendEmails(
      env,
      `[Speako AI] New Event Added to Your Google Calendar: ${taggedSummary}`,
      {
        Event: taggedSummary,
        Date: dateStr,
        Time: `${startTime} (${durationMin} min · Bangkok UTC+7)`,
        Reason: reason || "Scheduled by Speako AI Schedule Manager",
        "Google Calendar Link": resData.htmlLink || "https://calendar.google.com",
        Note: "Because this event was added by Speako AI, it is tagged as AI-managed and can be updated or removed automatically if needed.",
      },
      NOTIFY_EMAILS
    ).catch(() => ({ sent: false }));
    emailSent = Boolean(mailRes?.sent);
  }

  return {
    ok: true,
    action_id: actionId,
    event_id: resData.id,
    summary: taggedSummary,
    html_link: resData.htmlLink || "",
    email_sent: emailSent,
  };
}

async function requestOrDeleteCalendarEvent(env, db, teacherId, ev, reason = "") {
  if (!ev || !ev.id) throw new Error("Calendar event not found");

  // STRICT RULE: AI can ONLY auto-delete Speako/AI-created class events.
  // Personal events ALWAYS require explicit teacher permission first.
  if (ev.is_speako_managed) {
    const calUrl = `https://www.googleapis.com/calendar/v3/calendars/${encodeURIComponent(PRIMARY_CALENDAR_EMAIL)}/events/${encodeURIComponent(ev.id)}`;
    const { auth, res } = await callCalendarWithAutoRefresh(env, db, (token) =>
      fetchWithRetry(calUrl, {
        method: "DELETE",
        headers: { Authorization: `Bearer ${token}` },
      })
    );
    if (!auth.token || !res) throw new Error(auth.reason || "Google Calendar OAuth not connected");
    if (!res.ok && res.status !== 404 && res.status !== 410) {
      throw new Error(`Google Calendar DELETE HTTP ${res.status}`);
    }
    const actionId = `aisact-${randomHex(6)}`;
    await db
      .prepare(
        `INSERT INTO ai_schedule_actions
         (id, teacher_id, action_type, status, calendar_event_id, event_summary, event_start, event_end, reason, payload_json, created_at, resolved_at)
         VALUES (?, ?, 'delete_ai_event', 'executed', ?, ?, ?, ?, ?, '{}', ?, ?)`
      )
      .bind(actionId, teacherId, ev.id, ev.summary, ev.start_bkk, ev.end_bkk, reason || "Auto-removed Speako AI class event", nowIso(), nowIso())
      .run();
    return { ok: true, auto_deleted: true, requires_permission: false, action_id: actionId };
  }

  // Personal event -> create pending permission request!
  const actionId = `aisact-${randomHex(6)}`;
  await db
    .prepare(
      `INSERT INTO ai_schedule_actions
       (id, teacher_id, action_type, status, calendar_event_id, event_summary, event_start, event_end, reason, payload_json, created_at, resolved_at)
       VALUES (?, ?, 'delete_personal_event', 'pending_approval', ?, ?, ?, ?, ?, ?, ?, '')`
    )
    .bind(
      actionId,
      teacherId,
      ev.id,
      ev.summary,
      ev.start_bkk,
      ev.end_bkk,
      reason || "Requested removal of personal calendar event",
      JSON.stringify({ html_link: ev.html_link || "" }),
      nowIso()
    )
    .run();

  return {
    ok: true,
    auto_deleted: false,
    requires_permission: true,
    action_id: actionId,
    message: `"${ev.summary}" is a personal event you created, so I did not delete it. Please approve or reject the request in your AI Schedule Manager panel.`,
  };
}

async function resolveAiScheduleAction(env, db, teacherId, actionId, decision, actor) {
  await ensureAiScheduleSchema(db);
  const row = await db
    .prepare("SELECT * FROM ai_schedule_actions WHERE id = ? AND teacher_id = ?")
    .bind(actionId, teacherId)
    .first();
  if (!row) throw new ApiError(404, "Permission request not found.");
  if (row.status !== "pending_approval") throw new ApiError(400, `Request is already ${row.status}.`);

  if (decision === "reject") {
    await db
      .prepare("UPDATE ai_schedule_actions SET status = 'rejected', resolved_at = ? WHERE id = ?")
      .bind(nowIso(), actionId)
      .run();
    return { ok: true, status: "rejected", action_id: actionId };
  }

  if (row.action_type === "delete_personal_event" && row.calendar_event_id) {
    const calUrl = `https://www.googleapis.com/calendar/v3/calendars/${encodeURIComponent(PRIMARY_CALENDAR_EMAIL)}/events/${encodeURIComponent(row.calendar_event_id)}`;
    const { auth, res } = await callCalendarWithAutoRefresh(env, db, (token) =>
      fetchWithRetry(calUrl, {
        method: "DELETE",
        headers: { Authorization: `Bearer ${token}` },
      })
    );
    if (!auth.token || !res) {
      throw new ApiError(500, auth.reason || "Google Calendar OAuth not connected.");
    }
    if (!res.ok && res.status !== 404 && res.status !== 410) {
      throw new ApiError(500, `Google Calendar DELETE HTTP ${res.status}`);
    }
  }

  await db
    .prepare("UPDATE ai_schedule_actions SET status = 'approved', resolved_at = ? WHERE id = ?")
    .bind(nowIso(), actionId)
    .run();

  await addAuditLog(db, {
    action: "ai_schedule_personal_event_approved",
    actorId: actor?.id || "",
    actorEmail: actor?.email || "",
    targetId: row.calendar_event_id || actionId,
    targetEmail: PRIMARY_CALENDAR_EMAIL,
    newValue: row.action_type,
    metadata: { event_summary: row.event_summary },
  });

  const syncRes = await runAiScheduleSync(env, db, teacherId, "approval").catch(() => null);
  return { ok: true, status: "approved", action_id: actionId, sync: syncRes };
}

function computeSlotsFromCalendar(events, activeBookings, config, dates) {
  const earliest = Number(config.earliest_hour ?? 11);
  const latest = Number(config.latest_hour ?? 19);
  const bufferMs = Math.max(0, Number(config.buffer_minutes ?? 60)) * 60 * 1000;
  const bookedSet = new Set(activeBookings.map((b) => `${b.date_str}T${b.time_slot}`));
  const byDate = {};
  const blockedDetails = {};

  for (const dateStr of dates) {
    const open = [];
    const blocked = [];
    for (let h = earliest; h <= latest; h += 1) {
      const slotStr = `${String(h).padStart(2, "0")}:00`;
      const slotStartMs = Date.parse(`${dateStr}T${slotStr}:00+07:00`);
      const slotEndMs = slotStartMs + 60 * 60 * 1000;

      if (bookedSet.has(`${dateStr}T${slotStr}`)) {
        blocked.push({ slot: slotStr, reason: "Booked Speako class" });
        continue;
      }

      let conflict = null;
      for (const ev of events) {
        if (ev.is_free) continue;
        // Personal events get the full buffer before AND after; Speako classes block exact duration
        const pad = ev.is_speako_managed ? 0 : bufferMs;
        const busyStart = ev.start_ms - pad;
        const busyEnd = ev.end_ms + pad;
        if (slotStartMs < busyEnd && slotEndMs > busyStart) {
          conflict = ev;
          break;
        }
      }

      if (conflict) {
        blocked.push({
          slot: slotStr,
          reason: conflict.is_speako_managed
            ? `Speako event: ${conflict.summary}`
            : `Personal event + ${config.buffer_minutes}m buffer: ${conflict.summary}`,
        });
      } else {
        open.push(slotStr);
      }
    }
    byDate[dateStr] = open;
    if (blocked.length) blockedDetails[dateStr] = blocked;
  }

  return { byDate, blockedDetails };
}

async function runAiScheduleSync(env, db, teacherId = LEAD_TEACHER_ID, triggerSource = "manual") {
  await ensureAiScheduleSchema(db);
  const cfg = await getAiScheduleConfig(db, teacherId);
  if (triggerSource === "cron" && (!cfg.enabled || !cfg.auto_sync)) {
    return { ok: true, skipped: true, reason: "auto_sync_disabled" };
  }

  const calRes = await fetchGoogleCalendarEvents(env, db, cfg.sync_days);
  if (!calRes.ok) {
    const errMsg = calRes.error || "Unable to read Google Calendar";
    await db
      .prepare("UPDATE ai_schedule_config SET last_sync_at = ?, last_sync_status = 'error', last_sync_summary = ?, updated_at = ? WHERE teacher_id = ?")
      .bind(nowIso(), errMsg.slice(0, 300), nowIso(), teacherId)
      .run();
    await db
      .prepare("INSERT INTO ai_schedule_logs (id, teacher_id, trigger_source, status, summary, changes_json, created_at) VALUES (?, ?, ?, 'error', ?, '{}', ?)")
      .bind(`aislog-${randomHex(6)}`, teacherId, triggerSource, errMsg.slice(0, 300), nowIso())
      .run();
    return { ok: false, error: errMsg };
  }

  const teacher = await db.prepare("SELECT * FROM teachers WHERE id = ?").bind(teacherId).first();
  if (!teacher) return { ok: false, error: "Teacher not found" };

  const activeBookings = (
    await db
      .prepare("SELECT date_str, time_slot, student_name FROM bookings WHERE teacher_id = ? AND status = 'confirmed' AND date_str >= ?")
      .bind(teacherId, calRes.dates[0])
      .all()
  ).results || [];

  const { byDate, blockedDetails } = computeSlotsFromCalendar(calRes.events, activeBookings, cfg, calRes.dates);

  // Use Cloudflare Workers AI to apply custom rules & write a smart summary
  let aiSummary = "";
  let aiAdjustmentsApplied = 0;
  if (env && env.AI && typeof env.AI.run === "function") {
    try {
      const compactEvents = calRes.events.slice(0, 40).map((e) => ({
        date: e.date_bkk,
        start: e.start_bkk,
        end: e.end_bkk,
        title: e.summary.slice(0, 60),
        managed: e.is_speako_managed,
        free: e.is_free,
      }));
      const sysPrompt =
        "You are the Speako AI Schedule Manager for a teacher in Bangkok (UTC+7). " +
        `Base rules: open hours ${cfg.earliest_hour}:00-${cfg.latest_hour}:00, ${cfg.buffer_minutes}-minute buffer before & after personal events. ` +
        (cfg.custom_rules ? `Extra teacher rules: ${cfg.custom_rules}. ` : "") +
        "Review the calendar events and the pre-computed open slots per date. " +
        "Only suggest closing specific slots (close_slots) if an extra teacher rule requires it. Never open slots that conflict with personal events or buffers. " +
        "Respond ONLY with compact JSON: {\"summary\":\"1 short friendly sentence summarizing open vs blocked time\",\"close_slots\":{\"YYYY-MM-DD\":[\"HH:00\"]}}";

      const aiResp = await env.AI.run("@cf/meta/llama-3.3-70b-instruct-fp8-fast", {
        messages: [
          { role: "system", content: sysPrompt },
          {
            role: "user",
            content: JSON.stringify({
              events: compactEvents,
              open_slots: byDate,
            }).slice(0, 6000),
          },
        ],
        max_tokens: 350,
        temperature: 0.1,
      });
      const raw = String(aiResp?.response || aiResp?.result?.response || "").trim();
      const match = raw.match(/\{[\s\S]*\}/);
      if (match) {
        const parsed = JSON.parse(match[0]);
        if (parsed.summary) aiSummary = String(parsed.summary).slice(0, 260);
        if (parsed.close_slots && typeof parsed.close_slots === "object") {
          for (const [dKey, closeList] of Object.entries(parsed.close_slots)) {
            if (byDate[dKey] && Array.isArray(closeList)) {
              const closeSet = new Set(closeList.map(String));
              const before = byDate[dKey].length;
              byDate[dKey] = byDate[dKey].filter((s) => !closeSet.has(s));
              aiAdjustmentsApplied += before - byDate[dKey].length;
            }
          }
        }
      }
    } catch (err) {
      console.error("Workers AI schedule reasoning fallback:", err);
    }
  }

  // Merge computed _dates into teacher's availability_json
  const currentAvail = JSON.parse(teacher.availability_json || "{}");
  const nextAvail = { ...currentAvail };
  const cutoffDate = new Date(Date.now() + 7 * 3600 * 1000 - 3 * 86400 * 1000).toISOString().slice(0, 10);
  const nextDates = {};
  if (currentAvail._dates && typeof currentAvail._dates === "object") {
    for (const [k, v] of Object.entries(currentAvail._dates)) {
      if (k >= cutoffDate && Array.isArray(v)) nextDates[k] = v;
    }
  }
  let totalOpenSlots = 0;
  let totalBlockedSlots = 0;
  for (const dStr of calRes.dates) {
    nextDates[dStr] = byDate[dStr];
    totalOpenSlots += byDate[dStr].length;
    totalBlockedSlots += (blockedDetails[dStr] || []).length;
  }
  nextAvail._dates = nextDates;

  await db
    .prepare("UPDATE teachers SET availability_json = ?, updated_at = ? WHERE id = ?")
    .bind(JSON.stringify(nextAvail), nowIso(), teacherId)
    .run();

  const summary =
    aiSummary ||
    `Synced ${calRes.events.length} calendar events across ${cfg.sync_days} days: ${totalOpenSlots} open slots, ${totalBlockedSlots} blocked (${cfg.buffer_minutes}m buffer).`;

  const ts = nowIso();
  await db
    .prepare("UPDATE ai_schedule_config SET last_sync_at = ?, last_sync_status = 'ok', last_sync_summary = ?, updated_at = ? WHERE teacher_id = ?")
    .bind(ts, summary, ts, teacherId)
    .run();

  await db
    .prepare("INSERT INTO ai_schedule_logs (id, teacher_id, trigger_source, status, summary, changes_json, created_at) VALUES (?, ?, ?, 'ok', ?, ?, ?)")
    .bind(
      `aislog-${randomHex(6)}`,
      teacherId,
      triggerSource,
      summary,
      JSON.stringify({
        events_count: calRes.events.length,
        open_slots: totalOpenSlots,
        blocked_slots: totalBlockedSlots,
        ai_adjustments: aiAdjustmentsApplied,
      }),
      ts
    )
    .run();

  return {
    ok: true,
    summary,
    events_count: calRes.events.length,
    open_slots: totalOpenSlots,
    blocked_slots: totalBlockedSlots,
    availability: nextAvail,
    synced_at: ts,
  };
}

async function handleAiScheduleCommand(env, db, teacherId, message, actor) {
  const promptText = String(message || "").trim();
  if (!promptText) throw new ApiError(400, "Please enter an instruction for the AI Schedule Manager.");
  const cfg = await getAiScheduleConfig(db, teacherId);
  const calRes = await fetchGoogleCalendarEvents(env, db, cfg.sync_days);
  const events = calRes.ok ? calRes.events : [];
  const todayBkk = getBangkokDateStrings(1)[0];

  if (!env || !env.AI || typeof env.AI.run !== "function") {
    throw new ApiError(500, "Cloudflare Workers AI binding is unavailable.");
  }

  const sysPrompt =
    `You are Speako AI Schedule Manager for a teacher in Bangkok (UTC+7). Today is ${todayBkk}. ` +
    "Parse the teacher's request into ONE JSON action:\n" +
    "1) {\"action\":\"create_event\",\"summary\":\"...\",\"date\":\"YYYY-MM-DD\",\"start_time\":\"HH:MM\",\"duration_min\":60,\"reason\":\"...\"}\n" +
    "2) {\"action\":\"delete_event\",\"event_id\":\"<exact id from upcoming events>\",\"reason\":\"...\"}\n" +
    "3) {\"action\":\"update_config\",\"earliest_hour\":11,\"latest_hour\":19,\"buffer_minutes\":60,\"custom_rules\":\"...\",\"reply\":\"...\"}\n" +
    "4) {\"action\":\"sync_now\",\"reply\":\"...\"}\n" +
    "5) {\"action\":\"answer\",\"reply\":\"...\"}\n" +
    "Return ONLY valid JSON.";

  const aiResp = await env.AI.run("@cf/meta/llama-3.3-70b-instruct-fp8-fast", {
    messages: [
      { role: "system", content: sysPrompt },
      {
        role: "user",
        content: JSON.stringify({
          instruction: promptText,
          current_config: {
            earliest_hour: cfg.earliest_hour,
            latest_hour: cfg.latest_hour,
            buffer_minutes: cfg.buffer_minutes,
            custom_rules: cfg.custom_rules,
          },
          upcoming_events: events.slice(0, 30).map((e) => ({
            id: e.id,
            summary: e.summary,
            start: e.start_bkk,
            end: e.end_bkk,
            managed_by_ai: e.is_speako_managed,
          })),
        }),
      },
    ],
    max_tokens: 350,
    temperature: 0.1,
  });

  const raw = String(aiResp?.response || aiResp?.result?.response || "").trim();
  const match = raw.match(/\{[\s\S]*\}/);
  if (!match) {
    return { ok: true, action: "answer", reply: raw || "I couldn't parse that request. Try asking me to sync, add a class block, or remove an event." };
  }
  const cmd = JSON.parse(match[0]);

  if (cmd.action === "create_event" && cmd.date && cmd.start_time) {
    const created = await createAiCalendarEvent(env, db, teacherId, {
      summary: cmd.summary || "Speako AI: Scheduled Class Block",
      dateStr: String(cmd.date),
      startTime: String(cmd.start_time),
      durationMin: Number(cmd.duration_min || 60),
      reason: String(cmd.reason || promptText),
    });
    const syncRes = await runAiScheduleSync(env, db, teacherId, "ai_chat").catch(() => null);
    return {
      ok: true,
      action: "create_event",
      created,
      sync: syncRes,
      reply: `Added "${created.summary}" on ${cmd.date} at ${cmd.start_time} to your Google Calendar${created.email_sent ? " and emailed you a notification" : ""}. Slots synced!`,
    };
  }

  if (cmd.action === "delete_event" && cmd.event_id) {
    const target = events.find((e) => e.id === String(cmd.event_id));
    if (!target) {
      return { ok: false, action: "delete_event", reply: "I couldn't find that event on your upcoming Google Calendar." };
    }
    const delRes = await requestOrDeleteCalendarEvent(env, db, teacherId, target, String(cmd.reason || promptText));
    if (delRes.auto_deleted) {
      const syncRes = await runAiScheduleSync(env, db, teacherId, "ai_chat").catch(() => null);
      return {
        ok: true,
        action: "delete_event",
        auto_deleted: true,
        sync: syncRes,
        reply: `Removed AI-managed class event "${target.summary}" (${target.start_bkk}) automatically and re-synced your slots.`,
      };
    }
    return {
      ok: true,
      action: "delete_event",
      requires_permission: true,
      action_id: delRes.action_id,
      reply: delRes.message,
    };
  }

  if (cmd.action === "update_config") {
    const updated = await saveAiScheduleConfig(db, teacherId, {
      earliest_hour: cmd.earliest_hour,
      latest_hour: cmd.latest_hour,
      buffer_minutes: cmd.buffer_minutes,
      custom_rules: cmd.custom_rules,
    });
    const syncRes = await runAiScheduleSync(env, db, teacherId, "ai_chat").catch(() => null);
    return {
      ok: true,
      action: "update_config",
      config: updated,
      sync: syncRes,
      reply: cmd.reply || "Updated your AI Schedule Manager rules and re-synced your slots.",
    };
  }

  if (cmd.action === "sync_now") {
    const syncRes = await runAiScheduleSync(env, db, teacherId, "ai_chat");
    return {
      ok: true,
      action: "sync_now",
      sync: syncRes,
      reply: syncRes.summary || cmd.reply || "Synced your Google Calendar with speakolanguages.com.",
    };
  }

  return { ok: true, action: "answer", reply: cmd.reply || "Got it! Let me know if you'd like me to sync or adjust your calendar." };
}

function jsonResponse(data, status = 200) {
  return new Response(JSON.stringify(data), {
    status,
    headers: {
      "Content-Type": "application/json; charset=utf-8",
      "Cache-Control": "no-store",
    },
  });
}

function requireAuth(me, ...roles) {
  if (!me) throw new ApiError(401, "Please sign in.");
  if (roles.length && !roles.includes(me.role)) {
    throw new ApiError(403, "You don't have access to this action.");
  }
}

async function getSessionUser(db, req) {
  const auth = req.headers.get("Authorization") || "";
  const tok = auth.startsWith("Bearer ") ? auth.slice(7).trim() : "";
  if (!tok) return null;
  const u = await db
    .prepare("SELECT u.* FROM sessions s JOIN users u ON u.id = s.user_id WHERE s.token = ?")
    .bind(tok)
    .first();
  if (!u || u.is_deleted) return null;
  return u;
}

async function createSession(db, userId) {
  const tok = `sp4.${randomHex(24)}`;
  await db
    .prepare("INSERT INTO sessions (token, user_id, created_at) VALUES (?, ?, ?)")
    .bind(tok, userId, nowStr())
    .run();
  return tok;
}

function deliveredLabel(emailRes) {
  if (!emailRes || !emailRes.deliveries?.length) return "Client Web3Forms fallback";
  return emailRes.deliveries.map((d) => `${d.to} (${d.provider})`).join(", ");
}

async function addNotification(db, type, title, message, student = null, bookingId = "", emailedTo = null) {
  await db
    .prepare(
      `INSERT INTO notifications (id, type, title, message, student_name, student_email, student_phone,
                                  booking_id, emailed_to, is_read, created_at)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, 0, ?)`
    )
    .bind(
      `notif-${randomHex(4)}`,
      type,
      title,
      message,
      student ? student.name : "",
      student ? student.email : "",
      student ? student.phone || "" : "",
      bookingId,
      emailedTo || NOTIFY_EMAILS.join(", "),
      nowStr()
    )
    .run();
}

async function addTransaction(db, student, packageId, method) {
  const pkg = PACKAGES[packageId];
  const cntRow = await db.prepare("SELECT COUNT(*) AS c FROM transactions").first();
  const count = Number(cntRow?.c || 0) + 1;
  const txId = `tx-${randomHex(4)}`;
  const ts = nowIso();
  const priceUsd = Number(pkg.price_usd ?? pkg.price ?? 0);
  const payLabel = priceUsd === 0 && method !== "Admin Assigned" ? "Free Trial" : method;
  await db
    .prepare(
      `INSERT INTO transactions (id, invoice_no, student_id, student_name, student_email, package_id, package_title,
                                 course_type, lessons_added, amount_thb, amount_usd, currency, duration_min, validity_days,
                                 payment_method, status, created_at, updated_at)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 'USD', ?, ?, ?, 'paid', ?, ?)`
    )
    .bind(
      txId,
      `INV-2026-${String(count).padStart(3, "0")}`,
      student.id,
      student.name,
      student.email,
      packageId,
      pkg.title,
      pkg.course,
      pkg.lessons,
      Math.round(priceUsd * 34),
      priceUsd,
      Number(pkg.duration_min || 60),
      Number(pkg.validity_days || 60),
      payLabel,
      nowStr(),
      ts
    )
    .run();

  if (pkg.lessons > 0) {
    const creditSql =
      pkg.course === "thai"
        ? "UPDATE users SET thai_credits = thai_credits + ?, updated_at = ? WHERE id = ?"
        : "UPDATE users SET english_credits = english_credits + ?, updated_at = ? WHERE id = ?";
    await db.prepare(creditSql).bind(pkg.lessons, ts, student.id).run();
  }
  if (pkg.is_trial) {
    await db.prepare("UPDATE users SET trial_used = 1, updated_at = ? WHERE id = ?").bind(ts, student.id).run();
  }
  return txId;
}

async function addPackageRequest(db, student, packageId, method = "Pending Admin Payment") {
  const pkg = PACKAGES[packageId];
  const cntRow = await db.prepare("SELECT COUNT(*) AS c FROM transactions").first();
  const count = Number(cntRow?.c || 0) + 1;
  const txId = `tx-${randomHex(4)}`;
  const ts = nowIso();
  const priceUsd = Number(pkg.price_usd ?? pkg.price ?? 0);
  await db
    .prepare(
      `INSERT INTO transactions (id, invoice_no, student_id, student_name, student_email, package_id, package_title,
                                 course_type, lessons_added, amount_thb, amount_usd, currency, duration_min, validity_days,
                                 payment_method, status, created_at, updated_at)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 'USD', ?, ?, ?, 'pending_payment', ?, ?)`
    )
    .bind(
      txId,
      `INV-2026-${String(count).padStart(3, "0")}`,
      student.id,
      student.name,
      student.email,
      packageId,
      pkg.title,
      pkg.course,
      pkg.lessons,
      Math.round(priceUsd * 34),
      priceUsd,
      Number(pkg.duration_min || 60),
      Number(pkg.validity_days || 60),
      method,
      nowStr(),
      ts
    )
    .run();
  return txId;
}

async function trialAlreadyUsed(db, studentId, packageId) {
  const row = await db
    .prepare("SELECT 1 AS found FROM transactions WHERE student_id = ? AND package_id = ? AND status = 'paid' LIMIT 1")
    .bind(studentId, packageId)
    .first();
  return Boolean(row);
}

async function createTeacherProfile(db, name, title = "Thai & English Tutor", bio = "", hours = null, days = null) {
  const tid = `teacher-${randomHex(3)}`;
  let avail = DEFAULT_AVAILABILITY;
  if (Array.isArray(hours) && hours.length) {
    const useDays = Array.isArray(days) && days.length ? days : ["Mon", "Tue", "Wed", "Thu", "Fri", "Sat"];
    avail = {};
    for (const d of DAYS) avail[d] = useDays.includes(d) ? [...hours] : [];
  }
  await db
    .prepare(
      `INSERT INTO teachers (id, name, title, bio, languages, specialties, rating, reviews_count, location,
                             avatar, whatsapp, availability_json, updated_at)
       VALUES (?, ?, ?, ?, ?, ?, 5.0, 0, 'Bangkok, Thailand', 'Speako logo.png', '+66 80 848 0032', ?, ?)`
    )
    .bind(
      tid,
      name,
      title || "Thai & English Tutor",
      bio || `${name} is a live 1-on-1 Speako language tutor.`,
      JSON.stringify(["Thai", "English"]),
      JSON.stringify(["Beginner Speaking", "Daily Conversation"]),
      JSON.stringify(avail),
      nowIso()
    )
    .run();
  return tid;
}

function parseSlotInfo(dateStr, timeSlot) {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(String(dateStr || "")) || !/^\d{2}:\d{2}$/.test(String(timeSlot || ""))) {
    return null;
  }
  const [y, m, d] = dateStr.split("-").map(Number);
  const [hh, mm] = timeSlot.split(":").map(Number);
  if (m < 1 || m > 12 || d < 1 || d > 31 || hh > 23 || mm > 59) return null;
  const check = new Date(Date.UTC(y, m - 1, d, hh, mm));
  if (check.getUTCFullYear() !== y || check.getUTCMonth() !== m - 1 || check.getUTCDate() !== d) {
    return null;
  }
  return {
    key: `${dateStr}T${timeSlot}`,
    weekday: WEEKDAYS_BY_UTCDAY[check.getUTCDay()],
  };
}

function getTeacherSlotsForDate(availObj, dateStr, weekday) {
  const avail = availObj && typeof availObj === "object" ? availObj : {};
  const overrides = avail._dates && typeof avail._dates === "object" && !Array.isArray(avail._dates) ? avail._dates : null;
  if (overrides && Object.prototype.hasOwnProperty.call(overrides, dateStr) && Array.isArray(overrides[dateStr])) {
    return overrides[dateStr];
  }
  return Array.isArray(avail[weekday]) ? avail[weekday] : [];
}

async function ensureInvitationsTable(db) {
  await db
    .prepare(
      `CREATE TABLE IF NOT EXISTS invitations (
        id TEXT PRIMARY KEY,
        token TEXT UNIQUE NOT NULL,
        email TEXT NOT NULL,
        name TEXT DEFAULT '',
        role TEXT NOT NULL,
        title TEXT DEFAULT '',
        invited_by_id TEXT NOT NULL,
        invited_by_email TEXT NOT NULL,
        status TEXT NOT NULL DEFAULT 'pending',
        expires_at TEXT NOT NULL,
        accepted_at TEXT DEFAULT '',
        created_at TEXT NOT NULL
      )`
    )
    .run();
}

async function acceptInvitationForUser(db, invite, userName, passwordHash = "", picture = "") {
  const ts = nowIso();
  const email = String(invite.email || "").trim().toLowerCase();
  const role = invite.role === "admin" ? "admin" : "teacher";
  const defaultPerm = role === "admin" ? "auto" : "ai_auto";
  const finalName = String(userName || invite.name || email.split("@")[0]).trim() || "Speako Member";
  const existing = await db.prepare("SELECT * FROM users WHERE lower(email) = ?").bind(email).first();

  let uid = "";
  let teacherId = "";
  if (existing) {
    uid = existing.id;
    teacherId = existing.teacher_id || "";
    if (role === "teacher" && !teacherId) {
      teacherId = await createTeacherProfile(db, finalName, invite.title || "Thai & English Tutor");
    }
    const nextPw = passwordHash || existing.password_hash;
    const nextPic = picture && !existing.avatar_url ? picture : existing.avatar_url || "";
    await db
      .prepare(
        `UPDATE users
         SET name = ?, role = ?, teacher_id = ?, post_permission = ?, password_hash = ?, avatar_url = ?, is_deleted = 0, deleted_at = '', updated_at = ?
         WHERE id = ?`
      )
      .bind(finalName, role, teacherId, defaultPerm, nextPw, nextPic, ts, uid)
      .run();
  } else {
    uid = `${role}-${randomHex(4)}`;
    if (role === "teacher") {
      teacherId = await createTeacherProfile(db, finalName, invite.title || "Thai & English Tutor");
    }
    const pwHash = passwordHash || (await hashPw(randomHex(24)));
    await db
      .prepare(
        `INSERT INTO users (id, name, email, password_hash, phone, role, timezone, learning_goal, avatar, avatar_url, teacher_id, post_permission, created_at, updated_at)
         VALUES (?, ?, ?, ?, '', ?, 'Thailand (GMT+7)', '', ?, ?, ?, ?, ?, ?)`
      )
      .bind(uid, finalName, email, pwHash, role, initials(finalName), picture || "", teacherId, defaultPerm, nowStr(), ts)
      .run();
  }

  await db
    .prepare("UPDATE invitations SET status = 'accepted', accepted_at = ? WHERE id = ?")
    .bind(ts, invite.id)
    .run();

  const u = await db.prepare("SELECT * FROM users WHERE id = ?").bind(uid).first();
  await addAuditLog(db, {
    action: "invite_accepted",
    actorId: uid,
    actorEmail: email,
    targetId: invite.id,
    targetEmail: email,
    previousValue: existing ? existing.role : "invited",
    newValue: role,
    metadata: { invited_by: invite.invited_by_email, teacher_id: teacherId },
  });
  await addNotification(
    db,
    "signup",
    `Invitation accepted: ${finalName} (${role})`,
    `${finalName} (${email}) accepted their ${role} invitation from ${invite.invited_by_email}.`,
    u
  );
  return u;
}

function toBase64Url(bytes) {
  let bin = "";
  const arr = bytes instanceof Uint8Array ? bytes : new Uint8Array(bytes);
  for (let i = 0; i < arr.length; i += 1) bin += String.fromCharCode(arr[i]);
  return btoa(bin).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/g, "");
}

function fromBase64Url(str) {
  const b64 = String(str || "").replace(/-/g, "+").replace(/_/g, "/");
  const pad = b64.length % 4 ? "=".repeat(4 - (b64.length % 4)) : "";
  const bin = atob(b64 + pad);
  const out = new Uint8Array(bin.length);
  for (let i = 0; i < bin.length; i += 1) out[i] = bin.charCodeAt(i);
  return out;
}

async function getOAuthStateKey(env) {
  const secret = `${env?.GOOGLE_CLIENT_SECRET || ""}:${env?.WEB3FORMS_KEY || DEFAULT_WEB3FORMS_KEY}:speako-gcal-state`;
  return crypto.subtle.importKey(
    "raw",
    new TextEncoder().encode(secret),
    { name: "HMAC", hash: "SHA-256" },
    false,
    ["sign", "verify"]
  );
}

async function signOAuthState(env, payloadObj) {
  const payloadBytes = new TextEncoder().encode(JSON.stringify(payloadObj));
  const key = await getOAuthStateKey(env);
  const sig = await crypto.subtle.sign("HMAC", key, payloadBytes);
  return `${toBase64Url(payloadBytes)}.${toBase64Url(sig)}`;
}

async function verifyOAuthState(env, stateStr) {
  const [payloadB64, sigB64] = String(stateStr || "").split(".");
  if (!payloadB64 || !sigB64) return null;
  try {
    const payloadBytes = fromBase64Url(payloadB64);
    const sigBytes = fromBase64Url(sigB64);
    const key = await getOAuthStateKey(env);
    const ok = await crypto.subtle.verify("HMAC", key, sigBytes, payloadBytes);
    if (!ok) return null;
    const parsed = JSON.parse(new TextDecoder().decode(payloadBytes));
    if (!parsed?.exp || Date.now() > Number(parsed.exp)) return null;
    return parsed;
  } catch {
    return null;
  }
}

async function handleApi(apiPath, method, request, env, ctx) {
  const db = env.DB;
  await ensureSchema(db);
  let data = {};
  if (method === "POST") {
    const raw = await request.text();
    if (raw) {
      try {
        data = JSON.parse(raw);
      } catch {
        throw new ApiError(400, "Invalid request body.");
      }
    }
  }

  if (method === "GET" && apiPath === "/api/admin/google-calendar/callback") {
    const reqUrl = new URL(request.url);
    const code = reqUrl.searchParams.get("code") || "";
    const stateStr = reqUrl.searchParams.get("state") || "";
    const oauthErr = reqUrl.searchParams.get("error") || "";
    const redirectBase = `${reqUrl.origin}/schedule/admin.html`;
    if (oauthErr) {
      return Response.redirect(`${redirectBase}?gcal=error&reason=${encodeURIComponent(oauthErr)}`, 302);
    }
    const statePayload = await verifyOAuthState(env, stateStr);
    if (!statePayload || !code) {
      return Response.redirect(`${redirectBase}?gcal=error&reason=${encodeURIComponent("Invalid or expired OAuth state")}`, 302);
    }
    const clientId = env?.GOOGLE_CLIENT_ID || GOOGLE_CLIENT_ID;
    const clientSecret = env?.GOOGLE_CLIENT_SECRET || "";
    if (!clientSecret) {
      return Response.redirect(`${redirectBase}?gcal=error&reason=${encodeURIComponent("Server missing GOOGLE_CLIENT_SECRET")}`, 302);
    }
    const redirectUri = `${reqUrl.origin}/api/admin/google-calendar/callback`;
    const body = new URLSearchParams({
      code,
      client_id: clientId,
      client_secret: clientSecret,
      redirect_uri: redirectUri,
      grant_type: "authorization_code",
    });
    const tokenRes = await fetchWithRetry("https://oauth2.googleapis.com/token", {
      method: "POST",
      headers: { "Content-Type": "application/x-www-form-urlencoded" },
      body: body.toString(),
    });
    const tokenData = await tokenRes.json().catch(() => ({}));
    if (!tokenRes.ok || !tokenData.access_token) {
      const reason = tokenData.error_description || tokenData.error || `HTTP ${tokenRes.status}`;
      return Response.redirect(`${redirectBase}?gcal=error&reason=${encodeURIComponent(reason)}`, 302);
    }
    const existing = await db.prepare("SELECT refresh_token FROM oauth_tokens WHERE provider = 'google_calendar'").first().catch(() => null);
    const refreshToken = tokenData.refresh_token || existing?.refresh_token || "";
    if (!refreshToken) {
      return Response.redirect(`${redirectBase}?gcal=error&reason=${encodeURIComponent("Google did not return a refresh_token; revoke app access and retry")}`, 302);
    }
    const expiresAt = Date.now() + Number(tokenData.expires_in || 3600) * 1000;
    await db
      .prepare(
        `INSERT INTO oauth_tokens (provider, account_email, refresh_token, access_token, expires_at, scope, updated_at)
         VALUES ('google_calendar', ?, ?, ?, ?, ?, ?)
         ON CONFLICT(provider) DO UPDATE SET
           account_email = excluded.account_email,
           refresh_token = excluded.refresh_token,
           access_token = excluded.access_token,
           expires_at = excluded.expires_at,
           scope = excluded.scope,
           updated_at = excluded.updated_at`
      )
      .bind(PRIMARY_CALENDAR_EMAIL, refreshToken, tokenData.access_token, expiresAt, tokenData.scope || CALENDAR_SCOPE, nowIso())
      .run();
    await addAuditLog(db, {
      action: "calendar_oauth_connected",
      actorId: statePayload.admin_id || MAIN_ADMIN_ID,
      actorEmail: statePayload.admin_email || "admin@speakolanguages.com",
      targetEmail: PRIMARY_CALENDAR_EMAIL,
      newValue: "connected",
      metadata: { scope: tokenData.scope || CALENDAR_SCOPE },
    });
    return Response.redirect(`${redirectBase}?gcal=connected`, 302);
  }

  const me = await getSessionUser(db, request);

  if (method === "GET" && apiPath === "/api/admin/google-calendar/status") {
    requireAuth(me, "admin");
    const reqUrl = new URL(request.url);
    const row = await db
      .prepare("SELECT provider, account_email, scope, expires_at, updated_at, refresh_token FROM oauth_tokens WHERE provider = 'google_calendar'")
      .first()
      .catch(() => null);
    const pendingRow = await db
      .prepare("SELECT COUNT(*) AS c FROM bookings WHERE status = 'confirmed' AND COALESCE(calendar_event_id, '') = ''")
      .first()
      .catch(() => ({ c: 0 }));
    const hasRefresh = Boolean(env?.GOOGLE_REFRESH_TOKEN || row?.refresh_token);
    const hasSecret = Boolean(env?.GOOGLE_CLIENT_SECRET);
    const hasStaticToken = Boolean(env?.GOOGLE_CALENDAR_ACCESS_TOKEN);
    return {
      connected: Boolean(hasStaticToken || (hasRefresh && hasSecret)),
      account_email: PRIMARY_CALENDAR_EMAIL,
      scope: row?.scope || CALENDAR_SCOPE,
      has_refresh_token: hasRefresh,
      has_client_secret: hasSecret,
      pending_sync_count: Number(pendingRow?.c || 0),
      updated_at: row?.updated_at || "",
      redirect_uri: `${reqUrl.origin}/api/admin/google-calendar/callback`,
    };
  }

  if ((method === "POST" || method === "GET") && apiPath === "/api/admin/google-calendar/connect") {
    requireAuth(me, "admin");
    const reqUrl = new URL(request.url);
    const clientId = env?.GOOGLE_CLIENT_ID || GOOGLE_CLIENT_ID;
    const redirectUri = `${reqUrl.origin}/api/admin/google-calendar/callback`;
    const state = await signOAuthState(env, {
      admin_id: me.id,
      admin_email: me.email,
      exp: Date.now() + 10 * 60 * 1000,
      nonce: randomHex(8),
    });
    const authParams = new URLSearchParams({
      client_id: clientId,
      redirect_uri: redirectUri,
      response_type: "code",
      scope: CALENDAR_SCOPE,
      access_type: "offline",
      include_granted_scopes: "true",
      prompt: "consent",
      login_hint: PRIMARY_CALENDAR_EMAIL,
      state,
    });
    return {
      ok: true,
      auth_url: `https://accounts.google.com/o/oauth2/v2/auth?${authParams.toString()}`,
      redirect_uri: redirectUri,
      client_id: clientId,
      scope: CALENDAR_SCOPE,
      calendar_email: PRIMARY_CALENDAR_EMAIL,
      has_client_secret: Boolean(env?.GOOGLE_CLIENT_SECRET),
    };
  }

  if (method === "POST" && apiPath === "/api/admin/google-calendar/sync-pending") {
    requireAuth(me, "admin");
    const rows = (
      await db
        .prepare("SELECT * FROM bookings WHERE status = 'confirmed' AND COALESCE(calendar_event_id, '') = '' ORDER BY date_str, time_slot LIMIT 20")
        .all()
        .catch(() => ({ results: [] }))
    ).results || [];
    const results = [];
    for (const bk of rows) {
      const student = (await db.prepare("SELECT * FROM users WHERE id = ?").bind(bk.student_id).first()) || {
        id: bk.student_id,
        name: bk.student_name,
        email: bk.student_email,
        timezone: bk.timezone,
      };
      const teacher = (await db.prepare("SELECT * FROM teachers WHERE id = ?").bind(bk.teacher_id).first()) || {
        id: bk.teacher_id,
        name: bk.teacher_name,
      };
      const calRes = await syncGoogleCalendarBooking(env, db, bk, student, teacher);
      if (calRes.ok && calRes.meetLink) {
        await sendEmails(
          env,
          `[Speako Meet Link Ready] ${student.name} – ${bk.lesson_title} (${bk.date_str} ${bk.time_slot})`,
          {
            "Student Name": student.name,
            "Student Email": student.email,
            Lesson: `Lesson ${bk.lesson_number}: ${bk.lesson_title}`,
            Duration: `${bk.duration_min || 60} minutes`,
            Date: bk.date_str,
            "Time (Bangkok UTC+7)": calRes.times.bangkokTimeLabel,
            "Student Local Time": calRes.times.studentLocalLabel,
            "Google Meet Link": calRes.meetLink,
            "Google Calendar Event": calRes.htmlLink || "Attached via Calendar Invite",
          },
          [...NOTIFY_EMAILS, student.email]
        );
      }
      results.push({ booking_id: bk.id, ok: calRes.ok, status: calRes.status, meet_link: calRes.meetLink || "", error: calRes.error || "" });
    }
    return {
      ok: true,
      processed: results.length,
      synced: results.filter((r) => r.ok).length,
      failed: results.filter((r) => !r.ok).length,
      results,
    };
  }

  if (method === "GET" && apiPath === "/api/me") {
    requireAuth(me);
    return { user: pubUser(me) };
  }

  if (method === "POST" && apiPath === "/api/profile/update") {
    requireAuth(me);
    const name = data.name !== undefined ? String(data.name || "").trim().slice(0, 80) : me.name;
    if (!name) throw new ApiError(400, "Display name cannot be empty.");
    const phone = data.phone !== undefined ? String(data.phone || "").trim().slice(0, 40) : me.phone || "";
    const timezone =
      data.timezone !== undefined ? String(data.timezone || "").trim().slice(0, 80) || "Thailand (GMT+7)" : me.timezone || "Thailand (GMT+7)";
    const learningGoal =
      data.learning_goal !== undefined ? String(data.learning_goal || "").trim().slice(0, 300) : me.learning_goal || "";
    const bio = data.bio !== undefined ? String(data.bio || "").trim().slice(0, 400) : me.bio || "";
    const avatarUrl = data.avatar_url !== undefined ? validateAvatarUrl(data.avatar_url) : me.avatar_url || "";
    const avInitials = initials(name);
    const ts = nowIso();

    await db
      .prepare(
        `UPDATE users
         SET name = ?, phone = ?, timezone = ?, learning_goal = ?, bio = ?, avatar = ?, avatar_url = ?, updated_at = ?
         WHERE id = ?`
      )
      .bind(name, phone, timezone, learningGoal, bio, avInitials, avatarUrl, ts, me.id)
      .run();

    const updated = await db.prepare("SELECT * FROM users WHERE id = ?").bind(me.id).first();
    const postAvatar = userDefaultAvatar(updated);
    await db
      .prepare("UPDATE posts SET author_name = ?, author_avatar = ? WHERE author_id = ?")
      .bind(updated.name, postAvatar, me.id)
      .run();

    return { ok: true, user: pubUser(updated) };
  }

  if (method === "POST" && apiPath === "/api/profile/password") {
    requireAuth(me);
    const newPw = String(data.new_password || "");
    if (newPw.length < 6) throw new ApiError(400, "New password must be at least 6 characters.");
    const curPw = String(data.current_password || "");
    const allowNoCurrent = me.learning_goal === "Signed up with Google" && !curPw;
    if (!allowNoCurrent) {
      if (!curPw || !(await checkPw(curPw, me.password_hash))) {
        throw new ApiError(401, "Current password is incorrect.");
      }
    }
    const nextGoal = me.learning_goal === "Signed up with Google" ? "" : me.learning_goal || "";
    await db
      .prepare("UPDATE users SET password_hash = ?, learning_goal = ?, updated_at = ? WHERE id = ?")
      .bind(await hashPw(newPw), nextGoal, nowIso(), me.id)
      .run();
    return { ok: true };
  }

  if (method === "POST" && apiPath === "/api/login") {
    const email = String(data.email || "").trim().toLowerCase();
    const password = String(data.password || "");
    if (!email || !password) throw new ApiError(400, "Please enter your email and password.");
    const u = await db.prepare("SELECT * FROM users WHERE lower(email) = ?").bind(email).first();
    if (!u || !(await checkPw(password, u.password_hash))) {
      throw new ApiError(401, "Incorrect email or password.");
    }
    if (u.is_deleted) {
      throw new ApiError(403, "This account has been deactivated. Please contact Speako to recover it.");
    }
    return { token: await createSession(db, u.id), user: pubUser(u) };
  }

  if (method === "POST" && apiPath === "/api/signup") {
    const name = String(data.name || "").trim();
    const email = String(data.email || "").trim().toLowerCase();
    const password = String(data.password || "");
    if (!name || !email || !email.includes("@")) {
      throw new ApiError(400, "Please enter your name and a valid email.");
    }
    if (password.length < 6) throw new ApiError(400, "Password must be at least 6 characters.");
    const existing = await db.prepare("SELECT * FROM users WHERE lower(email) = ?").bind(email).first();
    if (existing) {
      if (!existing.is_deleted && (await checkPw(password, existing.password_hash))) {
        return { token: await createSession(db, existing.id), user: pubUser(existing) };
      }
      throw new ApiError(409, "An account with this email already exists. Please sign in.");
    }
    const uid = `student-${randomHex(4)}`;
    const ts = nowIso();
    const goal = String(data.learning_goal || "").trim().slice(0, 300);
    await db
      .prepare(
        `INSERT INTO users (id, name, email, password_hash, phone, role, timezone, learning_goal, avatar, post_permission, created_at, updated_at)
         VALUES (?, ?, ?, ?, ?, 'student', ?, ?, ?, 'approval', ?, ?)`
      )
      .bind(
        uid,
        name,
        email,
        await hashPw(password),
        String(data.phone || "").trim(),
        String(data.timezone || "Thailand (GMT+7)"),
        goal,
        initials(name),
        nowStr(),
        ts
      )
      .run();
    const u = await db.prepare("SELECT * FROM users WHERE id = ?").bind(uid).first();
    await addNotification(db, "signup", `New student account: ${name}`, `${name} (${email}) created a student account.`, u);
    return { token: await createSession(db, uid), user: pubUser(u) };
  }

  if (method === "POST" && apiPath === "/api/auth/google") {
    const credential = typeof data.credential === "string" ? data.credential.trim() : "";
    if (!credential) {
      throw new ApiError(400, "Missing Google credential token.");
    }

    const expectedAud = (env && env.GOOGLE_CLIENT_ID) || GOOGLE_CLIENT_ID;
    const verifyRes = await fetch(
      `https://oauth2.googleapis.com/tokeninfo?id_token=${encodeURIComponent(credential)}`,
      { signal: AbortSignal.timeout(5000) }
    );
    if (!verifyRes.ok) {
      throw new ApiError(401, "Google sign-in verification failed. Please try again.");
    }

    const payload = await verifyRes.json().catch(() => null);
    if (!payload || payload.aud !== expectedAud) {
      throw new ApiError(401, "Google token audience mismatch.");
    }
    if (payload.iss && payload.iss !== "accounts.google.com" && payload.iss !== "https://accounts.google.com") {
      throw new ApiError(401, "Invalid Google token issuer.");
    }
    if (payload.exp && Number(payload.exp) * 1000 <= Date.now()) {
      throw new ApiError(401, "Google sign-in token expired. Please try again.");
    }
    const emailVerified = payload.email_verified === true || payload.email_verified === "true";
    const email = String(payload.email || "").trim().toLowerCase();
    if (!emailVerified || !email || !email.includes("@")) {
      throw new ApiError(401, "Your Google account email is not verified.");
    }

    let name = String(
      payload.name || [payload.given_name, payload.family_name].filter(Boolean).join(" ") || ""
    ).trim();
    if (!name) {
      name = email
        .split("@")[0]
        .replace(/[._-]+/g, " ")
        .replace(/\b\w/g, (c) => c.toUpperCase());
    }

    const picture =
      typeof payload.picture === "string" && payload.picture.startsWith("https://")
        ? payload.picture.slice(0, 500)
        : "";

    const inviteToken = typeof data.invite_token === "string" ? data.invite_token.trim() : "";
    if (inviteToken) {
      await ensureInvitationsTable(db);
      const inv = await db.prepare("SELECT * FROM invitations WHERE token = ?").bind(inviteToken).first();
      if (!inv) throw new ApiError(404, "Invitation link not found.");
      if (inv.status !== "pending") throw new ApiError(400, `This invitation is already ${inv.status}.`);
      if (inv.expires_at && new Date(inv.expires_at).getTime() < Date.now()) {
        await db.prepare("UPDATE invitations SET status = 'expired' WHERE id = ?").bind(inv.id).run();
        throw new ApiError(400, "This invitation link has expired. Ask an admin for a new invite.");
      }
      if (String(inv.email || "").trim().toLowerCase() !== email) {
        throw new ApiError(403, `This invite was sent to ${inv.email}. Please sign in with that Google account or use email & password.`);
      }
      const u = await acceptInvitationForUser(db, inv, name, "", picture);
      return { token: await createSession(db, u.id), user: pubUser(u), is_new: false, invite_accepted: true };
    }

    const existing = await db.prepare("SELECT * FROM users WHERE lower(email) = ?").bind(email).first();
    if (existing) {
      if (existing.is_deleted) {
        throw new ApiError(403, "This account has been deactivated. Please contact Speako to recover it.");
      }
      if (picture && !existing.avatar_url) {
        await db.prepare("UPDATE users SET avatar_url = ?, updated_at = ? WHERE id = ?").bind(picture, nowIso(), existing.id).run();
        existing.avatar_url = picture;
      }
      return { token: await createSession(db, existing.id), user: pubUser(existing), is_new: false };
    }

    const uid = `student-${randomHex(4)}`;
    const ts = nowIso();
    await db
      .prepare(
        `INSERT INTO users (id, name, email, password_hash, phone, role, timezone, learning_goal, avatar, avatar_url, post_permission, created_at, updated_at)
         VALUES (?, ?, ?, ?, '', 'student', 'Thailand (GMT+7)', 'Signed up with Google', ?, ?, 'approval', ?, ?)`
      )
      .bind(uid, name, email, await hashPw(randomHex(24)), initials(name), picture, nowStr(), ts)
      .run();
    const u = await db.prepare("SELECT * FROM users WHERE id = ?").bind(uid).first();
    await addNotification(
      db,
      "signup",
      `New Google student account: ${name}`,
      `${name} (${email}) signed up with Google.`,
      u
    );
    return { token: await createSession(db, uid), user: pubUser(u), is_new: true };
  }

  if (method === "GET" && apiPath === "/api/admin/backup") {
    requireAuth(me, "admin");
    const uRows = (await db.prepare("SELECT * FROM users ORDER BY created_at").all()).results || [];
    const tRows = (await db.prepare("SELECT * FROM teachers ORDER BY name").all()).results || [];
    const bookings = (await db.prepare("SELECT * FROM bookings ORDER BY date_str, time_slot").all()).results || [];
    const transactions = (await db.prepare("SELECT * FROM transactions ORDER BY created_at DESC").all()).results || [];
    const notifications = (await db.prepare("SELECT * FROM notifications ORDER BY created_at DESC LIMIT 500").all()).results || [];
    return {
      exported_at: nowIso(),
      database: "speako-db",
      counts: {
        users: uRows.length,
        teachers: tRows.length,
        bookings: bookings.length,
        transactions: transactions.length,
      },
      users: uRows.map(pubUser),
      teachers: tRows.map(pubTeacher),
      bookings,
      transactions,
      notifications,
    };
  }

  if (method === "POST" && apiPath === "/api/logout") {
    const auth = request.headers.get("Authorization") || "";
    const tok = auth.startsWith("Bearer ") ? auth.slice(7).trim() : "";
    if (tok) await db.prepare("DELETE FROM sessions WHERE token = ?").bind(tok).run();
    return { ok: true };
  }

  if (method === "GET" && apiPath === "/api/state") {
    requireAuth(me);
    const tRows = (await db.prepare("SELECT * FROM teachers ORDER BY id = ? DESC, name").bind(LEAD_TEACHER_ID).all()).results || [];
    const teachers = tRows.map(pubTeacher);
    const busy = (await db.prepare("SELECT teacher_id, date_str, time_slot FROM bookings WHERE status != 'cancelled'").all()).results || [];
    const flags = await getFeatureFlags(db);
    const out = { user: pubUser(me), teachers, busy, flags };

    if (me.role === "student") {
      out.bookings = (await db.prepare("SELECT * FROM bookings WHERE student_id = ? ORDER BY date_str, time_slot").bind(me.id).all()).results || [];
      out.transactions = (await db.prepare("SELECT * FROM transactions WHERE student_id = ? ORDER BY created_at DESC").bind(me.id).all()).results || [];
      if (flags.MINDMAP_5A) {
        out.gamification = await getGamificationSummaryD1(db, me.id, me.timezone);
      }
      if (flags.MINDMAP_5B) {
        out.voice_recordings =
          (await db.prepare("SELECT * FROM voice_recordings WHERE user_id = ? ORDER BY created_at DESC").bind(me.id).all()).results || [];
        out.phrase_scores =
          (await db.prepare("SELECT * FROM phrase_scores WHERE user_id = ? ORDER BY updated_at DESC").bind(me.id).all()).results || [];
        const deckRows = (await db.prepare("SELECT * FROM custom_decks WHERE user_id = ? ORDER BY updated_at DESC").bind(me.id).all()).results || [];
        out.custom_decks = deckRows.map((d) => {
          let items = [];
          try {
            items = JSON.parse(d.items_json || "[]");
          } catch (_) {}
          return { ...d, items };
        });
      }
      if (flags.MINDMAP_5C) {
        out.preferences = await getUserPreferencesD1(db, me.id);
      }
      if (flags.MINDMAP_5D_SOCIAL) {
        const sp = await getSocialProfileD1(db, me.id);
        out.social_profile = sp;
        out.leaderboard_weekly = await getLeaderboardD1(db, sp.group_id, "weekly");
        out.leaderboard_all = await getLeaderboardD1(db, sp.group_id, "all");
        out.study_notes =
          (
            await db
              .prepare(
                "SELECT id, user_id, author_name, group_id, content, cheers_count, created_at FROM study_notes WHERE group_id = ? AND is_hidden = 0 AND removed_by_teacher = 0 ORDER BY created_at DESC LIMIT 50"
              )
              .bind(sp.group_id || "global")
              .all()
          ).results || [];
        const ppRows =
          (await db.prepare("SELECT * FROM peer_practice_sessions WHERE group_id = ? ORDER BY updated_at DESC LIMIT 30").bind(sp.group_id || "global").all())
            .results || [];
        out.peer_practice = ppRows.map((r) => {
          let messages = [];
          try {
            messages = JSON.parse(r.messages_json || "[]");
          } catch (_) {}
          return { ...r, messages };
        });
      }
      out.scholar_pass = await getViewerScholarPass(db, getIsoWeekKey(), "", me.id);
      out.scholar_pool = await getScholarPoolStats(db);
    } else if (me.role === "teacher") {
      const tid = me.teacher_id || LEAD_TEACHER_ID;
      const bks = (await db.prepare("SELECT * FROM bookings WHERE teacher_id = ? ORDER BY date_str, time_slot").bind(tid).all()).results || [];
      const sids = [...new Set(bks.map((b) => b.student_id).filter(Boolean))];
      let students = [];
      if (sids.length) {
        const placeholders = sids.map(() => "?").join(",");
        students =
          (
            await db
              .prepare(
                `SELECT id, name, email, phone, timezone, thai_credits, english_credits, avatar, is_deleted
                 FROM users WHERE id IN (${placeholders})`
              )
              .bind(...sids)
              .all()
          ).results || [];
      }
      let notifs = [];
      const bkIds = bks.map((b) => b.id).filter(Boolean);
      if (bkIds.length) {
        const placeholders = bkIds.map(() => "?").join(",");
        notifs =
          (
            await db
              .prepare(`SELECT * FROM notifications WHERE booking_id IN (${placeholders}) ORDER BY created_at DESC LIMIT 50`)
              .bind(...bkIds)
              .all()
          ).results || [];
      }
      const myT = await db.prepare("SELECT * FROM teachers WHERE id = ?").bind(tid).first();
      out.bookings = bks;
      out.students = students;
      out.notifications = notifs;
      out.my_teacher = myT ? pubTeacher(myT) : null;
    } else {
      const uRows = (await db.prepare("SELECT * FROM users ORDER BY is_deleted, role, created_at").all()).results || [];
      const userMap = new Map(uRows.map((u) => [u.id, u]));
      const pRows = (await db.prepare("SELECT * FROM posts WHERE is_deleted = 0 ORDER BY created_at DESC").all()).results || [];
      const auditRows = (await db.prepare("SELECT * FROM audit_logs ORDER BY created_at DESC LIMIT 100").all().catch(() => ({ results: [] }))).results || [];
      const gcalRow = await db
        .prepare("SELECT provider, account_email, scope, expires_at, updated_at, refresh_token FROM oauth_tokens WHERE provider = 'google_calendar'")
        .first()
        .catch(() => null);
      out.users = uRows.map(pubUser);
      out.bookings = (await db.prepare("SELECT * FROM bookings ORDER BY date_str, time_slot").all()).results || [];
      out.transactions = (await db.prepare("SELECT * FROM transactions ORDER BY created_at DESC").all()).results || [];
      out.notifications = (await db.prepare("SELECT * FROM notifications ORDER BY created_at DESC LIMIT 200").all()).results || [];
      out.audit_logs = auditRows;
      out.gcal_status = {
        connected: Boolean(env?.GOOGLE_CALENDAR_ACCESS_TOKEN || ((env?.GOOGLE_REFRESH_TOKEN || gcalRow?.refresh_token) && env?.GOOGLE_CLIENT_SECRET)),
        account_email: PRIMARY_CALENDAR_EMAIL,
        scope: gcalRow?.scope || CALENDAR_SCOPE,
        has_refresh_token: Boolean(env?.GOOGLE_REFRESH_TOKEN || gcalRow?.refresh_token),
        has_client_secret: Boolean(env?.GOOGLE_CLIENT_SECRET),
        pending_sync_count: out.bookings.filter((b) => b.status === "confirmed" && !b.calendar_event_id).length,
        redirect_uri: `${new URL(request.url).origin}/api/admin/google-calendar/callback`,
        updated_at: gcalRow?.updated_at || "",
      };
      out.posts = pRows.map((p) => pubPost(p, userMap));
      out.pending_posts_count = out.posts.filter((p) => p.status === "pending").length;
      out.notify_emails = NOTIFY_EMAILS;
      out.main_admin_id = MAIN_ADMIN_ID;
      out.scholar_pool = await getScholarPoolStats(db);
      await ensureInvitationsTable(db);
      out.invitations =
        (await db.prepare("SELECT id, token, email, name, role, title, invited_by_email, status, expires_at, accepted_at, created_at FROM invitations ORDER BY created_at DESC LIMIT 100").all()).results || [];
    }
    return out;
  }

  if (method === "GET" && apiPath === "/api/scholar-pass/status") {
    const reqUrl = new URL(request.url);
    const sessionKey = String(reqUrl.searchParams.get("session_key") || "").trim().slice(0, 80);
    const weekKey = getIsoWeekKey();
    const pool = await getScholarPoolStats(db, weekKey);
    const pass = await getViewerScholarPass(db, weekKey, sessionKey, me?.id || "");
    return { pool, pass, server_now: nowIso() };
  }

  if (method === "POST" && apiPath === "/api/scholar-pass/claim") {
    const sessionKey = String(data.session_key || "").trim().slice(0, 80);
    if (!sessionKey) throw new ApiError(400, "Missing session_key.");
    const weekKey = getIsoWeekKey();
    const existing = await getViewerScholarPass(db, weekKey, sessionKey, me?.id || "");
    if (existing && (existing.status === "held" || existing.status === "locked")) {
      const pool = await getScholarPoolStats(db, weekKey);
      return { pool, pass: existing, claimed: true, server_now: nowIso() };
    }
    const poolBefore = await getScholarPoolStats(db, weekKey);
    if (poolBefore.remaining <= 0) {
      return { pool: poolBefore, pass: null, claimed: false, sold_out: true, server_now: nowIso() };
    }
    const ts = nowIso();
    const holdExpires = new Date(Date.now() + 3600 * 1000).toISOString();
    const passId = `sp-${randomHex(6)}`;
    await db
      .prepare(
        `INSERT INTO scholar_passes (id, week_key, session_key, user_id, status, bonus_lessons, hold_expires_at, created_at, updated_at)
         VALUES (?, ?, ?, ?, 'held', 1, ?, ?, ?)`
      )
      .bind(passId, weekKey, sessionKey, me?.id || "", holdExpires, ts, ts)
      .run();
    const pass = await db.prepare("SELECT * FROM scholar_passes WHERE id = ?").bind(passId).first();
    const pool = await getScholarPoolStats(db, weekKey);
    return { pool, pass, claimed: true, server_now: ts };
  }

  if (method === "POST" && apiPath === "/api/scholar-pass/release") {
    const sessionKey = String(data.session_key || "").trim().slice(0, 80);
    const weekKey = getIsoWeekKey();
    const ts = nowIso();
    if (sessionKey) {
      await db
        .prepare("UPDATE scholar_passes SET status = 'released', updated_at = ? WHERE week_key = ? AND session_key = ? AND status = 'held'")
        .bind(ts, weekKey, sessionKey)
        .run();
    }
    const pool = await getScholarPoolStats(db, weekKey);
    const pass = await getViewerScholarPass(db, weekKey, sessionKey, me?.id || "");
    return { pool, pass, server_now: ts };
  }

  if (method === "POST" && apiPath === "/api/admin/scholar-pass/reset-holds") {
    requireAuth(me, "admin");
    const weekKey = getIsoWeekKey();
    const ts = nowIso();
    await db
      .prepare("UPDATE scholar_passes SET status = 'released', updated_at = ? WHERE week_key = ? AND status = 'held'")
      .bind(ts, weekKey)
      .run();
    return { ok: true, pool: await getScholarPoolStats(db, weekKey) };
  }

  if (method === "POST" && apiPath === "/api/admin/scholar-pass/set-quota") {
    requireAuth(me, "admin");
    const weekKey = getIsoWeekKey();
    const quotaLimit = Math.max(1, Math.min(25, parseInt(data.quota_limit, 10) || 5));
    const ts = nowIso();
    await db
      .prepare(
        `INSERT INTO scholar_pass_config (week_key, quota_limit, updated_at) VALUES (?, ?, ?)
         ON CONFLICT(week_key) DO UPDATE SET quota_limit = excluded.quota_limit, updated_at = excluded.updated_at`
      )
      .bind(weekKey, quotaLimit, ts)
      .run();
    return { ok: true, pool: await getScholarPoolStats(db, weekKey) };
  }

  if (method === "POST" && apiPath === "/api/purchase") {
    requireAuth(me);
    const packageId = data.package_id;
    const pkg = PACKAGES[packageId];
    if (!pkg) throw new ApiError(400, "Invalid package.");
    if (pkg.is_trial && (await trialAlreadyUsed(db, me.id, packageId))) {
      throw new ApiError(400, "You've already used this free trial.");
    }
    const priceUsd = Number(pkg.price_usd ?? 0);
    const feeLabel = priceUsd === 0 ? "$0 USD (Free Trial)" : `$${priceUsd} USD`;
    if (data.scholar_session_key) {
      await db
        .prepare("UPDATE scholar_passes SET user_id = ?, updated_at = ? WHERE week_key = ? AND session_key = ? AND user_id = '' AND status = 'held'")
        .bind(me.id, nowIso(), getIsoWeekKey(), String(data.scholar_session_key).trim().slice(0, 80))
        .run();
    }
    const txId = await addPackageRequest(db, me, packageId, "Pending Admin Payment");
    const emailRes = await sendEmails(
      env,
      `[Speako Package Booking] ${me.name} – ${pkg.title} (${feeLabel})`,
      {
        "Student Name": me.name,
        "Student Email": me.email,
        "Student Phone": me.phone || "Not provided",
        "Package Requested": pkg.title,
        Course: COURSE_TITLES[pkg.course],
        "Session Duration": `${pkg.duration_min || 60} minutes`,
        "Credits to Grant": `+${pkg.lessons} ${pkg.course[0].toUpperCase() + pkg.course.slice(1)} lessons`,
        "Package Fee": feeLabel,
        "Action Required": "Contact student to continue with fees & payment, then grant credits in Speako Admin Portal.",
        "Requested At": nowStr(),
      },
      [...NOTIFY_EMAILS, me.email]
    );
    await addNotification(
      db,
      "purchase",
      `Package booking request: ${me.name} · ${pkg.title}`,
      `${me.name} (${me.email}) requested ${pkg.title} (${feeLabel} · +${pkg.lessons} lessons). Please contact student for fees & payment, then grant credits in Admin.`,
      me,
      "",
      deliveredLabel(emailRes)
    );
    const u = await db.prepare("SELECT * FROM users WHERE id = ?").bind(me.id).first();
    const tx = await db.prepare("SELECT * FROM transactions WHERE id = ?").bind(txId).first();
    return {
      user: pubUser(u),
      transaction: tx,
      pending_payment: true,
      emailed_to: emailRes.deliveries.map((d) => d.to),
      email_undelivered: emailRes.undelivered || [],
      email_sent: emailRes.sent,
      email_payload: emailRes.email_payload,
    };
  }

  if (method === "POST" && apiPath === "/api/book") {
    requireAuth(me, "student", "teacher", "admin");
    const role = me.role;
    let teacherId = data.teacher_id || LEAD_TEACHER_ID;
    let student = me;
    if (role !== "student") {
      student = await db
        .prepare("SELECT * FROM users WHERE id = ? AND is_deleted = 0 AND role = 'student'")
        .bind(data.student_id || "")
        .first();
      if (!student) throw new ApiError(404, "Student not found.");
      if (role === "teacher") teacherId = me.teacher_id || LEAD_TEACHER_ID;
    }

    const teacher = await db.prepare("SELECT * FROM teachers WHERE id = ?").bind(teacherId).first();
    if (!teacher) throw new ApiError(400, "Teacher not found.");

    const courseId = COURSE_TITLES[data.course_id] ? data.course_id : null;
    if (!courseId) throw new ApiError(400, "Please choose a course.");
    const lessonNumber = Math.max(1, Math.min(8, parseInt(data.lesson_number || 1, 10) || 1));
    const lessonTitle = String(data.lesson_title || `Lesson ${lessonNumber}`);
    const dateStr = String(data.date_str || "");
    const timeSlot = String(data.time_slot || "");
    const slotInfo = parseSlotInfo(dateStr, timeSlot);
    if (!slotInfo) throw new ApiError(400, "Please choose a valid date and time.");

    if (role === "student") {
      if (slotInfo.key <= bangkokNowKey()) {
        throw new ApiError(400, "Please choose a time in the future.");
      }
      const avail = getTeacherSlotsForDate(JSON.parse(teacher.availability_json || "{}"), dateStr, slotInfo.weekday);
      if (!avail.includes(timeSlot)) {
        throw new ApiError(400, "Your teacher isn't available at that time. Please pick another slot.");
      }
    }

    const conflict = await db
      .prepare("SELECT 1 AS found FROM bookings WHERE teacher_id = ? AND date_str = ? AND time_slot = ? AND status != 'cancelled' LIMIT 1")
      .bind(teacherId, dateStr, timeSlot)
      .first();
    if (conflict) throw new ApiError(409, "This time slot was just booked. Please choose another time.");

    const packageId = data.package_id;
    let requestedPkg = null;
    if (packageId) {
      const pkg = PACKAGES[packageId];
      if (!pkg || pkg.course !== courseId) {
        throw new ApiError(400, "That package doesn't match the selected course.");
      }
      if (pkg.is_trial && (await trialAlreadyUsed(db, student.id, packageId))) {
        throw new ApiError(400, "This free trial has already been used. Please choose a lesson package.");
      }
      requestedPkg = pkg;
      if (role === "admin") {
        await addTransaction(db, student, packageId, "Admin Assigned");
        student = await db.prepare("SELECT * FROM users WHERE id = ?").bind(student.id).first();
      } else {
        const existingPending = await db
          .prepare("SELECT 1 AS found FROM transactions WHERE student_id = ? AND package_id = ? AND status = 'pending_payment' LIMIT 1")
          .bind(student.id, packageId)
          .first();
        if (!existingPending) {
          await addPackageRequest(db, student, packageId, "Booked Class · Pending Payment");
        }
      }
    }

    const primaryCredits = Number(courseId === "thai" ? student.thai_credits : student.english_credits) || 0;
    const otherCourseId = courseId === "thai" ? "english" : "thai";
    const otherCredits = Number(otherCourseId === "thai" ? student.thai_credits : student.english_credits) || 0;
    const totalCreditsBefore = primaryCredits + otherCredits;
    const durationMin = Number(data.duration_min) === 30 || requestedPkg?.duration_min === 30 ? 30 : 60;
    let pendingPayment = false;
    let paymentStatus = "";
    const ts = nowIso();
    const courseLabel = courseId[0].toUpperCase() + courseId.slice(1);
    let creditUsed = 0;
    if (primaryCredits > 0) {
      creditUsed = 1;
      const decSql =
        courseId === "thai"
          ? "UPDATE users SET thai_credits = MAX(0, thai_credits - 1), updated_at = ? WHERE id = ?"
          : "UPDATE users SET english_credits = MAX(0, english_credits - 1), updated_at = ? WHERE id = ?";
      await db.prepare(decSql).bind(ts, student.id).run();
      paymentStatus = `−1 ${courseLabel} credit used (${totalCreditsBefore - 1} credits remaining)`;
    } else if (otherCredits > 0) {
      creditUsed = 2;
      const decSql =
        otherCourseId === "thai"
          ? "UPDATE users SET thai_credits = MAX(0, thai_credits - 1), updated_at = ? WHERE id = ?"
          : "UPDATE users SET english_credits = MAX(0, english_credits - 1), updated_at = ? WHERE id = ?";
      await db.prepare(decSql).bind(ts, student.id).run();
      paymentStatus = `−1 class credit used (${totalCreditsBefore - 1} credits remaining)`;
    } else {
      pendingPayment = true;
      if (role === "admin") {
        paymentStatus = "Complimentary class scheduled by Admin";
      } else if (requestedPkg) {
        const reqUsd = Number(requestedPkg.price_usd ?? 0);
        paymentStatus = `Pending Fees & Payment — Requested ${requestedPkg.title} ($${reqUsd} USD · +${requestedPkg.lessons} lessons). Contact student for payment, then grant credits in Admin.`;
      } else {
        paymentStatus = "Pending Fees & Payment (0 credits) — Contact student for fees & payment, then grant credits in Admin.";
      }
    }

    const bkId = `bk-${randomHex(4)}`;
    await db
      .prepare(
        `INSERT INTO bookings (id, student_id, student_name, student_email, teacher_id, teacher_name, course_id,
                               course_title, lesson_number, lesson_title, date_str, time_slot, timezone, status,
                               meeting_link, student_notes, teacher_feedback, homework_status,
                               duration_min, calendar_status, credit_used, created_at, updated_at)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 'confirmed', '', ?, '', 'pending', ?, 'pending', ?, ?, ?)`
      )
      .bind(
        bkId,
        student.id,
        student.name,
        student.email,
        teacherId,
        teacher.name,
        courseId,
        COURSE_TITLES[courseId],
        lessonNumber,
        lessonTitle,
        dateStr,
        timeSlot,
        String(data.timezone || student.timezone || "Thailand (GMT+7)"),
        String(data.student_notes || ""),
        durationMin,
        creditUsed,
        nowStr(),
        ts
      )
      .run();

    const createdBk = await db.prepare("SELECT * FROM bookings WHERE id = ?").bind(bkId).first();
    if (requestedPkg?.is_trial || data.scholar_session_key) {
      await lockScholarPassForTrial(db, student.id, String(data.scholar_session_key || "").trim().slice(0, 80), bkId);
    }
    const calRes = await syncGoogleCalendarBooking(env, db, createdBk, student, teacher);
    const [bk, updated] = await Promise.all([
      db.prepare("SELECT * FROM bookings WHERE id = ?").bind(bkId).first(),
      db.prepare("SELECT * FROM users WHERE id = ?").bind(student.id).first(),
    ]);
    const meetLinkLabel = bk?.meeting_link || "Pending Google Calendar authorization (will be emailed shortly)";

    const who = role === "student" ? "booked" : `was scheduled by ${me.name} for`;
    const emailSubject = `[Speako Booking] ${student.name} – Lesson ${lessonNumber}: ${lessonTitle} (${dateStr} ${timeSlot})`;
    const emailPayloadObj = {
      "Student Name": student.name,
      "Student Email": student.email,
      "Student Phone": student.phone || "Not provided",
      Teacher: `${teacher.name} (${PRIMARY_CALENDAR_EMAIL})`,
      Course: COURSE_TITLES[courseId],
      Lesson: `Lesson ${lessonNumber}: ${lessonTitle}`,
      Duration: `${durationMin} minutes`,
      Date: dateStr,
      "Time (Bangkok UTC+7)": calRes.times.bangkokTimeLabel,
      "Student Local Time": calRes.times.studentLocalLabel,
      "Google Meet Link": meetLinkLabel,
      "Calendar Sync": bk?.calendar_status || calRes.status || "pending_oauth",
      ...(bk?.calendar_html_link ? { "Google Calendar Event": bk.calendar_html_link } : {}),
      "Payment & Credits": paymentStatus,
      "Student Notes": data.student_notes || "None",
      "Booked By": me.name,
    };
    const emailRecipients = [...NOTIFY_EMAILS, student.email];
    const notifyWork = async () => {
      const eRes = await sendEmails(env, emailSubject, emailPayloadObj, emailRecipients);
      await addNotification(
        db,
        "booking",
        `New class: ${student.name} · ${dateStr} ${timeSlot}`,
        `${student.name} (${student.email}) ${who} Lesson ${lessonNumber}: ${lessonTitle} (${courseLabel}, ${durationMin}m) with ${teacher.name} on ${dateStr} at ${timeSlot}. Meet: ${bk?.meeting_link || "pending OAuth"} [${paymentStatus}]`,
        student,
        bkId,
        deliveredLabel(eRes)
      );
      return eRes;
    };

    let emailRes;
    if (ctx && typeof ctx.waitUntil === "function") {
      ctx.waitUntil(notifyWork());
      emailRes = {
        sent: true,
        deliveries: emailRecipients.map((to) => ({ to, provider: "async-queued" })),
        undelivered: [],
        email_payload: null,
      };
    } else {
      emailRes = await notifyWork();
    }

    return {
      booking: bk,
      user: pubUser(updated),
      pending_payment: pendingPayment,
      payment_status: paymentStatus,
      calendar_sync: {
        ok: calRes.ok,
        status: bk?.calendar_status || calRes.status || "pending",
        error: calRes.error || "",
      },
      emailed_to: emailRes.deliveries.map((d) => d.to),
      email_undelivered: emailRes.undelivered || [],
      email_sent: emailRes.sent,
      email_payload: emailRes.email_payload,
    };
  }

  if (method === "POST" && apiPath === "/api/booking/update") {
    requireAuth(me);
    const bk = await db.prepare("SELECT * FROM bookings WHERE id = ?").bind(data.booking_id || "").first();
    if (!bk) throw new ApiError(404, "Class not found.");
    const action = data.action;

    if (me.role === "student") {
      if (bk.student_id !== me.id || !["cancel", "reschedule"].includes(action)) {
        throw new ApiError(403, "You can only cancel or reschedule your own upcoming classes.");
      }
    } else if (me.role === "teacher") {
      if (bk.teacher_id !== (me.teacher_id || LEAD_TEACHER_ID)) {
        throw new ApiError(403, "This class belongs to another teacher.");
      }
    }

    const student = await db.prepare("SELECT * FROM users WHERE id = ?").bind(bk.student_id).first();
    const teacher = await db.prepare("SELECT * FROM teachers WHERE id = ?").bind(bk.teacher_id).first();
    const ts = nowIso();
    let emailRes = null;
    let calRes = null;

    let creditRefunded = 0;
    if (action === "cancel") {
      if (bk.status !== "confirmed") throw new ApiError(400, "Only upcoming classes can be cancelled.");
      await db.prepare("UPDATE bookings SET status = 'cancelled', updated_at = ? WHERE id = ?").bind(ts, bk.id).run();
      if (student) {
        const cu = Number(bk.credit_used);
        const curCredits = Number(bk.course_id === "thai" ? student.thai_credits : student.english_credits) || 0;
        const refundAlt = cu === 2;
        const refundPrimary = cu === 1 || ((cu === -1 || bk.credit_used == null) && curCredits > 0);
        if (refundPrimary || refundAlt) {
          const refundCourse = refundAlt ? (bk.course_id === "thai" ? "english" : "thai") : bk.course_id;
          const refSql =
            refundCourse === "thai"
              ? "UPDATE users SET thai_credits = thai_credits + 1, updated_at = ? WHERE id = ?"
              : "UPDATE users SET english_credits = english_credits + 1, updated_at = ? WHERE id = ?";
          await db.prepare(refSql).bind(ts, bk.student_id).run();
          creditRefunded = 1;
        }
      }
      calRes = await deleteGoogleCalendarBooking(env, db, bk, me);
      const by = me.role === "student" ? "the student" : me.name;
      const recipients = [...NOTIFY_EMAILS, ...(bk.student_email ? [bk.student_email] : [])];
      const cancelNotify = async () => {
        const eRes = await sendEmails(
          env,
          `[Speako Cancellation] ${bk.student_name} – ${bk.lesson_title} (${bk.date_str} ${bk.time_slot})`,
          {
            "Student Name": bk.student_name,
            "Student Email": bk.student_email,
            Lesson: bk.lesson_title,
            Date: bk.date_str,
            Time: `${bk.time_slot} (Bangkok UTC+7)`,
            "Calendar Event": calRes.ok ? "Removed from Google Calendar" : calRes.skipped ? "No Calendar event attached" : `Delete note: ${calRes.error || "pending"}`,
            Note: `Cancelled by ${by}.`,
          },
          recipients
        );
        await addNotification(
          db,
          "cancel",
          `Class cancelled: ${bk.student_name}`,
          `${bk.lesson_title} on ${bk.date_str} at ${bk.time_slot} was cancelled by ${by}.`,
          student,
          bk.id,
          eRes ? deliveredLabel(eRes) : null
        );
        return eRes;
      };
      if (ctx && typeof ctx.waitUntil === "function") {
        ctx.waitUntil(cancelNotify());
        emailRes = { sent: true, deliveries: recipients.map((to) => ({ to, provider: "async-queued" })), undelivered: [], email_payload: null };
      } else {
        emailRes = await cancelNotify();
      }
    } else if (action === "reschedule") {
      if (bk.status !== "confirmed") throw new ApiError(400, "Only upcoming classes can be rescheduled.");
      const newDate = String(data.date_str || "").trim();
      const newTime = String(data.time_slot || "").trim();
      const newTimezone = String(data.timezone || bk.timezone || student?.timezone || "Thailand (GMT+7)");
      const slotInfo = parseSlotInfo(newDate, newTime);
      if (!slotInfo) throw new ApiError(400, "Please choose a valid date and time.");
      if (me.role === "student") {
        if (slotInfo.key <= bangkokNowKey()) {
          throw new ApiError(400, "Please choose a time in the future.");
        }
        const avail = getTeacherSlotsForDate(JSON.parse(teacher?.availability_json || "{}"), newDate, slotInfo.weekday);
        if (!avail.includes(newTime)) {
          throw new ApiError(400, "Your teacher isn't available at that time. Please pick another slot.");
        }
      }
      const overlap = await db
        .prepare(
          "SELECT 1 AS found FROM bookings WHERE teacher_id = ? AND date_str = ? AND time_slot = ? AND status != 'cancelled' AND id != ? LIMIT 1"
        )
        .bind(bk.teacher_id, newDate, newTime, bk.id)
        .first();
      if (overlap) throw new ApiError(409, "That time slot is already booked. Please choose another time.");

      await db
        .prepare("UPDATE bookings SET date_str = ?, time_slot = ?, timezone = ?, updated_at = ? WHERE id = ?")
        .bind(newDate, newTime, newTimezone, ts, bk.id)
        .run();
      const movedBk = await db.prepare("SELECT * FROM bookings WHERE id = ?").bind(bk.id).first();
      calRes = movedBk.calendar_event_id
        ? await updateGoogleCalendarBooking(env, db, movedBk, student, teacher)
        : await syncGoogleCalendarBooking(env, db, movedBk, student, teacher || { name: bk.teacher_name });
      const latestBk = await db.prepare("SELECT * FROM bookings WHERE id = ?").bind(bk.id).first();
      const recipients = [...NOTIFY_EMAILS, ...(bk.student_email ? [bk.student_email] : [])];
      const reschedNotify = async () => {
        const eRes = await sendEmails(
          env,
          `[Speako Rescheduled] ${bk.student_name} – ${bk.lesson_title} (${newDate} ${newTime})`,
          {
            "Student Name": bk.student_name,
            "Student Email": bk.student_email,
            Course: bk.course_title,
            Lesson: `Lesson ${bk.lesson_number}: ${bk.lesson_title}`,
            "Previous Time": `${bk.date_str} ${bk.time_slot} (Bangkok UTC+7)`,
            "New Time (Bangkok UTC+7)": calRes.times?.bangkokTimeLabel || `${newDate} ${newTime}`,
            "Student Local Time": calRes.times?.studentLocalLabel || `${newDate} ${newTime}`,
            "Google Meet Link": latestBk?.meeting_link || "Pending Google Calendar authorization",
            "Updated By": me.name,
          },
          recipients
        );
        await addNotification(
          db,
          "reschedule",
          `Class rescheduled: ${bk.student_name}`,
          `${bk.lesson_title} moved from ${bk.date_str} ${bk.time_slot} to ${newDate} at ${newTime} by ${me.name}.`,
          student,
          bk.id,
          deliveredLabel(eRes)
        );
        return eRes;
      };
      if (ctx && typeof ctx.waitUntil === "function") {
        ctx.waitUntil(reschedNotify());
        emailRes = { sent: true, deliveries: recipients.map((to) => ({ to, provider: "async-queued" })), undelivered: [], email_payload: null };
      } else {
        emailRes = await reschedNotify();
      }
    } else if (action === "complete") {
      if (bk.status !== "confirmed") throw new ApiError(400, "Only upcoming classes can be marked complete.");
      const fb = data.teacher_feedback !== undefined ? String(data.teacher_feedback || "") : bk.teacher_feedback || "";
      await db
        .prepare("UPDATE bookings SET status = 'completed', teacher_feedback = ?, updated_at = ? WHERE id = ?")
        .bind(fb, ts, bk.id)
        .run();
      if (student && (await getFeatureFlags(db)).MINDMAP_5A) {
        await recordDailyActivityD1(db, bk.student_id, "lesson", `booking:${bk.id}`, student.timezone || "Asia/Bangkok");
      }
    } else if (action === "feedback") {
      await db
        .prepare("UPDATE bookings SET teacher_feedback = ?, updated_at = ? WHERE id = ?")
        .bind(String(data.teacher_feedback || ""), ts, bk.id)
        .run();
    } else if (action === "edit_schedule") {
      const newDate = String(data.date_str || bk.date_str);
      const newTime = String(data.time_slot || bk.time_slot);
      const newCourse = COURSE_TITLES[data.course_id] ? data.course_id : bk.course_id;
      const newLesson = Math.max(1, Math.min(8, parseInt(data.lesson_number || bk.lesson_number, 10) || bk.lesson_number));
      const newTitle = String(data.lesson_title || bk.lesson_title);
      const newStatus = ["confirmed", "completed", "cancelled"].includes(data.status) ? data.status : bk.status;
      const newFeedback = data.teacher_feedback !== undefined ? String(data.teacher_feedback || "") : bk.teacher_feedback || "";
      if (!parseSlotInfo(newDate, newTime)) throw new ApiError(400, "Invalid date or time.");

      if (newStatus !== "cancelled") {
        const overlap = await db
          .prepare(
            "SELECT 1 AS found FROM bookings WHERE teacher_id = ? AND date_str = ? AND time_slot = ? AND status != 'cancelled' AND id != ? LIMIT 1"
          )
          .bind(bk.teacher_id, newDate, newTime, bk.id)
          .first();
        if (overlap) throw new ApiError(409, "The teacher already has a class at that time.");
      }

      const wasActive = bk.status !== "cancelled";
      const nowActive = newStatus !== "cancelled";
      const incOld =
        bk.course_id === "thai"
          ? "UPDATE users SET thai_credits = thai_credits + 1, updated_at = ? WHERE id = ?"
          : "UPDATE users SET english_credits = english_credits + 1, updated_at = ? WHERE id = ?";
      const decNew =
        newCourse === "thai"
          ? "UPDATE users SET thai_credits = MAX(0, thai_credits - 1), updated_at = ? WHERE id = ?"
          : "UPDATE users SET english_credits = MAX(0, english_credits - 1), updated_at = ? WHERE id = ?";
      if (wasActive && !nowActive) {
        const curOld = Number(bk.course_id === "thai" ? student?.thai_credits : student?.english_credits) || 0;
        if (Number(bk.credit_used) === 1 || ((bk.credit_used === -1 || bk.credit_used == null) && curOld > 0)) {
          await db.prepare(incOld).bind(ts, bk.student_id).run();
        }
      } else if (!wasActive && nowActive) {
        await db.prepare(decNew).bind(ts, bk.student_id).run();
      } else if (wasActive && nowActive && newCourse !== bk.course_id) {
        await db.prepare(incOld).bind(ts, bk.student_id).run();
        await db.prepare(decNew).bind(ts, bk.student_id).run();
      }

      await db
        .prepare(
          `UPDATE bookings SET date_str = ?, time_slot = ?, course_id = ?, course_title = ?, lesson_number = ?,
                              lesson_title = ?, status = ?, teacher_feedback = ?, updated_at = ? WHERE id = ?`
        )
        .bind(newDate, newTime, newCourse, COURSE_TITLES[newCourse], newLesson, newTitle, newStatus, newFeedback, ts, bk.id)
        .run();
      if (newStatus === "completed" && bk.status !== "completed" && student && (await getFeatureFlags(db)).MINDMAP_5A) {
        await recordDailyActivityD1(db, bk.student_id, "lesson", `booking:${bk.id}`, student.timezone || "Asia/Bangkok");
      }

      const editedBk = await db.prepare("SELECT * FROM bookings WHERE id = ?").bind(bk.id).first();
      const scheduleChanged =
        newDate !== bk.date_str ||
        newTime !== bk.time_slot ||
        newCourse !== bk.course_id ||
        newTitle !== bk.lesson_title ||
        newLesson !== bk.lesson_number;
      if (wasActive && !nowActive) {
        calRes = await deleteGoogleCalendarBooking(env, db, editedBk || bk, me);
      } else if (nowActive && scheduleChanged && editedBk?.calendar_event_id) {
        calRes = await updateGoogleCalendarBooking(env, db, editedBk, student, teacher);
      }

      if (newDate !== bk.date_str || newTime !== bk.time_slot) {
        const recipients = [...NOTIFY_EMAILS, ...(bk.student_email ? [bk.student_email] : [])];
        emailRes = await sendEmails(
          env,
          `[Speako Rescheduled] ${bk.student_name} – ${newTitle} (${newDate} ${newTime})`,
          {
            "Student Name": bk.student_name,
            "Student Email": bk.student_email,
            Lesson: `Lesson ${newLesson}: ${newTitle}`,
            "New Date": newDate,
            "New Time (Bangkok UTC+7)": calRes?.times?.bangkokTimeLabel || newTime,
            "Student Local Time": calRes?.times?.studentLocalLabel || newTime,
            "Google Meet Link": editedBk?.meeting_link || "Pending Google Calendar authorization",
            "Updated By": me.name,
          },
          recipients
        );
        await addNotification(
          db,
          "reschedule",
          `Class rescheduled: ${bk.student_name}`,
          `${newTitle} moved to ${newDate} at ${newTime} by ${me.name}.`,
          student,
          bk.id,
          deliveredLabel(emailRes)
        );
      }
    } else {
      throw new ApiError(400, "Unknown action.");
    }

    const [updated, updatedStudent] = await Promise.all([
      db.prepare("SELECT * FROM bookings WHERE id = ?").bind(bk.id).first(),
      student ? db.prepare("SELECT * FROM users WHERE id = ?").bind(student.id).first() : Promise.resolve(null),
    ]);
    return {
      booking: updated,
      user: updatedStudent ? pubUser(updatedStudent) : null,
      credit_refunded: creditRefunded,
      calendar_sync: calRes || null,
      email_sent: emailRes ? emailRes.sent : false,
      email_payload: emailRes ? emailRes.email_payload : null,
    };
  }

  if (method === "POST" && apiPath === "/api/teacher/availability") {
    requireAuth(me, "teacher", "admin");
    const tid = me.role === "teacher" ? me.teacher_id || LEAD_TEACHER_ID : data.teacher_id || LEAD_TEACHER_ID;
    const avail = data.availability;
    if (!avail || typeof avail !== "object" || Array.isArray(avail)) {
      throw new ApiError(400, "Invalid availability.");
    }
    const clean = {};
    for (const d of DAYS) {
      const list = Array.isArray(avail[d]) ? avail[d] : [];
      clean[d] = [...new Set(list.map(String).filter((h) => /^\d{2}:\d{2}$/.test(h)))].sort();
    }
    if (avail._dates && typeof avail._dates === "object" && !Array.isArray(avail._dates)) {
      const cutoffDate = new Date(Date.now() + 7 * 3600 * 1000 - 7 * 86400 * 1000).toISOString().slice(0, 10);
      const cleanDates = {};
      for (const [dateKey, slotList] of Object.entries(avail._dates)) {
        if (/^\d{4}-\d{2}-\d{2}$/.test(dateKey) && dateKey >= cutoffDate && Array.isArray(slotList)) {
          cleanDates[dateKey] = [...new Set(slotList.map(String).filter((h) => /^\d{2}:\d{2}$/.test(h)))].sort();
        }
      }
      if (Object.keys(cleanDates).length > 0) {
        clean._dates = cleanDates;
      }
    }
    await db
      .prepare("UPDATE teachers SET availability_json = ?, updated_at = ? WHERE id = ?")
      .bind(JSON.stringify(clean), nowIso(), tid)
      .run();
    return { ok: true, availability: clean };
  }

  if (method === "GET" && apiPath === "/api/teacher/ai-schedule") {
    requireAuth(me, "teacher", "admin");
    const reqUrl = new URL(request.url);
    const tid = me.role === "teacher" ? me.teacher_id || LEAD_TEACHER_ID : reqUrl.searchParams.get("teacher_id") || LEAD_TEACHER_ID;
    const config = await getAiScheduleConfig(db, tid);
    const pendingActions = (
      await db
        .prepare("SELECT * FROM ai_schedule_actions WHERE teacher_id = ? AND status = 'pending_approval' ORDER BY created_at DESC LIMIT 20")
        .bind(tid)
        .all()
    ).results || [];
    const recentActions = (
      await db
        .prepare("SELECT * FROM ai_schedule_actions WHERE teacher_id = ? ORDER BY created_at DESC LIMIT 20")
        .bind(tid)
        .all()
    ).results || [];
    const logs = (
      await db
        .prepare("SELECT * FROM ai_schedule_logs WHERE teacher_id = ? ORDER BY created_at DESC LIMIT 15")
        .bind(tid)
        .all()
    ).results || [];
    const calPreview = await fetchGoogleCalendarEvents(env, db, Math.min(config.sync_days, 14)).catch(() => ({ ok: false, events: [] }));
    return {
      ok: true,
      config,
      pending_actions: pendingActions,
      recent_actions: recentActions,
      logs,
      calendar_connected: Boolean(calPreview.ok),
      calendar_error: calPreview.ok ? "" : calPreview.error || "",
      upcoming_events: (calPreview.events || []).slice(0, 25),
    };
  }

  if (method === "POST" && apiPath === "/api/teacher/ai-schedule/config") {
    requireAuth(me, "teacher", "admin");
    const tid = me.role === "teacher" ? me.teacher_id || LEAD_TEACHER_ID : data.teacher_id || LEAD_TEACHER_ID;
    const config = await saveAiScheduleConfig(db, tid, data);
    let sync = null;
    if (data.sync_now !== false && config.enabled) {
      sync = await runAiScheduleSync(env, db, tid, "manual").catch(() => null);
    }
    return { ok: true, config, sync };
  }

  if (method === "POST" && apiPath === "/api/teacher/ai-schedule/sync") {
    requireAuth(me, "teacher", "admin");
    const tid = me.role === "teacher" ? me.teacher_id || LEAD_TEACHER_ID : data.teacher_id || LEAD_TEACHER_ID;
    const sync = await runAiScheduleSync(env, db, tid, "manual");
    const config = await getAiScheduleConfig(db, tid);
    return { ok: sync.ok, sync, config };
  }

  if (method === "POST" && apiPath === "/api/teacher/ai-schedule/action") {
    requireAuth(me, "teacher", "admin");
    const tid = me.role === "teacher" ? me.teacher_id || LEAD_TEACHER_ID : data.teacher_id || LEAD_TEACHER_ID;
    const actionId = String(data.action_id || "").trim();
    const decision = String(data.decision || "").trim().toLowerCase();
    if (!actionId || (decision !== "approve" && decision !== "reject")) {
      throw new ApiError(400, "Provide action_id and decision ('approve' or 'reject').");
    }
    return await resolveAiScheduleAction(env, db, tid, actionId, decision, me);
  }

  if (method === "POST" && apiPath === "/api/teacher/ai-schedule/command") {
    requireAuth(me, "teacher", "admin");
    const tid = me.role === "teacher" ? me.teacher_id || LEAD_TEACHER_ID : data.teacher_id || LEAD_TEACHER_ID;
    return await handleAiScheduleCommand(env, db, tid, data.message, me);
  }

  if (method === "GET" && apiPath === "/api/invite/info") {
    const reqUrl = new URL(request.url);
    const token = String(reqUrl.searchParams.get("token") || "").trim();
    if (!token) throw new ApiError(400, "Missing invitation token.");
    await ensureInvitationsTable(db);
    const inv = await db.prepare("SELECT * FROM invitations WHERE token = ?").bind(token).first();
    if (!inv) throw new ApiError(404, "Invitation link is invalid or not found.");
    if (inv.status === "pending" && inv.expires_at && new Date(inv.expires_at).getTime() < Date.now()) {
      await db.prepare("UPDATE invitations SET status = 'expired' WHERE id = ?").bind(inv.id).run();
      inv.status = "expired";
    }
    return {
      invitation: {
        id: inv.id,
        email: inv.email,
        name: inv.name || "",
        role: inv.role,
        title: inv.title || "",
        status: inv.status,
        expires_at: inv.expires_at,
        invited_by_email: inv.invited_by_email,
      },
    };
  }

  if (method === "POST" && apiPath === "/api/invite/accept") {
    const token = String(data.token || "").trim();
    const name = String(data.name || "").trim();
    const password = String(data.password || "");
    if (!token) throw new ApiError(400, "Missing invitation token.");
    if (!name) throw new ApiError(400, "Please enter your full name.");
    if (password.length < 6) throw new ApiError(400, "Password must be at least 6 characters.");
    await ensureInvitationsTable(db);
    const inv = await db.prepare("SELECT * FROM invitations WHERE token = ?").bind(token).first();
    if (!inv) throw new ApiError(404, "Invitation link is invalid or not found.");
    if (inv.status !== "pending") throw new ApiError(400, `This invitation has already been ${inv.status}.`);
    if (inv.expires_at && new Date(inv.expires_at).getTime() < Date.now()) {
      await db.prepare("UPDATE invitations SET status = 'expired' WHERE id = ?").bind(inv.id).run();
      throw new ApiError(400, "This invitation link has expired. Please ask an admin to send a new invite.");
    }
    const u = await acceptInvitationForUser(db, inv, name, await hashPw(password), "");
    return { token: await createSession(db, u.id), user: pubUser(u), invite_accepted: true };
  }

  if (method === "POST" && apiPath === "/api/admin/invite/create") {
    requireAuth(me, "admin");
    await ensureInvitationsTable(db);
    const email = String(data.email || "").trim().toLowerCase();
    const name = String(data.name || "").trim();
    const role = data.role === "admin" ? "admin" : data.role === "teacher" ? "teacher" : "";
    const title = String(data.title || (role === "teacher" ? "Thai & English Tutor" : "")).trim();
    if (!email || !email.includes("@")) throw new ApiError(400, "Please enter a valid email address.");
    if (!role) throw new ApiError(400, "Invite role must be teacher or admin.");

    const existingUser = await db.prepare("SELECT * FROM users WHERE lower(email) = ? AND is_deleted = 0").bind(email).first();
    if (existingUser && existingUser.role === role) {
      throw new ApiError(409, `${email} already has an active ${role} account.`);
    }

    // Revoke any older pending invites for the same email so only the latest link is active
    await db
      .prepare("UPDATE invitations SET status = 'revoked' WHERE lower(email) = ? AND status = 'pending'")
      .bind(email)
      .run();

    const invId = `inv-${randomHex(4)}`;
    const invToken = randomHex(20);
    const ts = nowIso();
    const expiresAt = new Date(Date.now() + 7 * 24 * 3600 * 1000).toISOString();
    await db
      .prepare(
        `INSERT INTO invitations (id, token, email, name, role, title, invited_by_id, invited_by_email, status, expires_at, created_at)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?, 'pending', ?, ?)`
      )
      .bind(invId, invToken, email, name, role, title, me.id, me.email, expiresAt, ts)
      .run();

    const origin = new URL(request.url).origin;
    const inviteUrl = `${origin}/schedule/?invite=${invToken}`;
    const roleLabel = role === "admin" ? "Admin" : "Teacher";

    const emailRes = await sendEmails(
      env,
      `[Speako] You're invited to join as a ${roleLabel}`,
      {
        "Invited Email": email,
        "Invited Name": name || "New Team Member",
        "Assigned Role": roleLabel,
        ...(title ? { Title: title } : {}),
        "Invited By": `${me.name} (${me.email})`,
        "Accept Invitation Link": inviteUrl,
        "Expires In": "7 days",
      },
      [email, ...NOTIFY_EMAILS]
    );

    await addAuditLog(db, {
      action: "invite_created",
      actorId: me.id,
      actorEmail: me.email,
      targetId: invId,
      targetEmail: email,
      previousValue: existingUser ? existingUser.role : "",
      newValue: role,
      metadata: { title, expires_at: expiresAt },
    });

    const invitation = await db.prepare("SELECT * FROM invitations WHERE id = ?").bind(invId).first();
    return {
      ok: true,
      invitation,
      invite_url: inviteUrl,
      email_sent: emailRes.sent,
      emailed_to: emailRes.deliveries.map((d) => d.to),
      email_undelivered: emailRes.undelivered || [],
      email_payload: emailRes.email_payload,
    };
  }

  if (method === "POST" && apiPath === "/api/admin/invite/revoke") {
    requireAuth(me, "admin");
    await ensureInvitationsTable(db);
    const invId = String(data.invitation_id || "").trim();
    const inv = await db.prepare("SELECT * FROM invitations WHERE id = ?").bind(invId).first();
    if (!inv) throw new ApiError(404, "Invitation not found.");
    await db.prepare("UPDATE invitations SET status = 'revoked' WHERE id = ?").bind(invId).run();
    await addAuditLog(db, {
      action: "invite_revoked",
      actorId: me.id,
      actorEmail: me.email,
      targetId: invId,
      targetEmail: inv.email,
      previousValue: inv.status,
      newValue: "revoked",
    });
    return { ok: true };
  }

  if (method === "POST" && apiPath === "/api/notifications/read") {
    requireAuth(me, "teacher", "admin");
    if (me.role === "admin") {
      await db.prepare("UPDATE notifications SET is_read = 1").run();
    } else {
      await db
        .prepare("UPDATE notifications SET is_read = 1 WHERE booking_id IN (SELECT id FROM bookings WHERE teacher_id = ?)")
        .bind(me.teacher_id || LEAD_TEACHER_ID)
        .run();
    }
    return { ok: true };
  }

  if (method === "POST" && apiPath === "/api/admin/user/create") {
    requireAuth(me, "admin");
    const name = String(data.name || "").trim();
    const email = String(data.email || "").trim().toLowerCase();
    const password = String(data.password || "");
    const role = ROLES.has(data.role) ? data.role : "student";
    if (!name || !email.includes("@")) throw new ApiError(400, "Please enter a name and valid email.");
    if (password.length < 6) throw new ApiError(400, "Password must be at least 6 characters.");
    const dup = await db.prepare("SELECT 1 AS found FROM users WHERE lower(email) = ? LIMIT 1").bind(email).first();
    if (dup) throw new ApiError(409, "That email is already used by another account.");
    const teacherId = role === "teacher" ? await createTeacherProfile(db, name, data.title) : "";
    const uid = `${role}-${randomHex(4)}`;
    const defaultPerm = role === "admin" ? "auto" : role === "teacher" ? "ai_auto" : "approval";
    await db
      .prepare(
        `INSERT INTO users (id, name, email, password_hash, phone, role, avatar, teacher_id, post_permission, created_at, updated_at)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`
      )
      .bind(uid, name, email, await hashPw(password), String(data.phone || "").trim(), role, initials(name), teacherId, defaultPerm, nowStr(), nowIso())
      .run();
    return { user: pubUser(await db.prepare("SELECT * FROM users WHERE id = ?").bind(uid).first()) };
  }

  if (method === "POST" && apiPath === "/api/admin/user/update") {
    requireAuth(me, "admin");
    const action = data.action;
    const ts = nowIso();

    if (action === "approve_transaction") {
      const tx = await db.prepare("SELECT * FROM transactions WHERE id = ?").bind(data.transaction_id || "").first();
      if (!tx) throw new ApiError(404, "Transaction not found.");
      if (tx.status === "paid") return { ok: true, already_paid: true };
      await db
        .prepare("UPDATE transactions SET status = 'paid', payment_method = 'Approved by Admin', updated_at = ? WHERE id = ?")
        .bind(ts, tx.id)
        .run();
      let lessonsToAdd = Number(tx.lessons_added || 0);
      let scholarBonusApplied = false;
      if (lessonsToAdd >= 8) {
        const redeemed = await redeemScholarPassForPackage(db, tx.student_id, tx.id);
        if (redeemed) {
          lessonsToAdd += Number(redeemed.bonus_lessons || 1);
          scholarBonusApplied = true;
        }
      }
      if (lessonsToAdd > 0) {
        const addSql =
          tx.course_type === "thai"
            ? "UPDATE users SET thai_credits = thai_credits + ?, updated_at = ? WHERE id = ?"
            : "UPDATE users SET english_credits = english_credits + ?, updated_at = ? WHERE id = ?";
        await db.prepare(addSql).bind(lessonsToAdd, ts, tx.student_id).run();
      }
      if (PACKAGES[tx.package_id]?.is_trial) {
        await db.prepare("UPDATE users SET trial_used = 1, updated_at = ? WHERE id = ?").bind(ts, tx.student_id).run();
      }
      const u = await db.prepare("SELECT * FROM users WHERE id = ?").bind(tx.student_id).first();
      return { ok: true, user: pubUser(u), scholar_bonus_applied: scholarBonusApplied, lessons_granted: lessonsToAdd };
    }

    const uid = String(data.user_id || "");
    const u = await db.prepare("SELECT * FROM users WHERE id = ?").bind(uid).first();
    if (!u) throw new ApiError(404, "Account not found.");
    const isProtected = uid === MAIN_ADMIN_ID || uid === me.id;

    if (action === "set_credits") {
      const th = Math.max(0, parseInt(data.thai_credits ?? u.thai_credits, 10) || 0);
      const en = Math.max(0, parseInt(data.english_credits ?? u.english_credits, 10) || 0);
      await db.prepare("UPDATE users SET thai_credits = ?, english_credits = ?, updated_at = ? WHERE id = ?").bind(th, en, ts, uid).run();
    } else if (action === "grant_package") {
      const pkgId = data.package_id;
      const pkg = PACKAGES[pkgId];
      if (!pkg) throw new ApiError(400, "Invalid package.");
      const pendingTx = await db
        .prepare(
          "SELECT * FROM transactions WHERE student_id = ? AND package_id = ? AND status = 'pending_payment' ORDER BY created_at DESC LIMIT 1"
        )
        .bind(uid, pkgId)
        .first();
      if (pendingTx) {
        await db
          .prepare("UPDATE transactions SET status = 'paid', payment_method = 'Approved by Admin', updated_at = ? WHERE id = ?")
          .bind(ts, pendingTx.id)
          .run();
        let lessonsToAdd = Number(pkg.lessons || 0);
        if (lessonsToAdd >= 8) {
          const redeemed = await redeemScholarPassForPackage(db, uid, pendingTx.id);
          if (redeemed) lessonsToAdd += Number(redeemed.bonus_lessons || 1);
        }
        if (lessonsToAdd > 0) {
          const addSql =
            pkg.course === "thai"
              ? "UPDATE users SET thai_credits = thai_credits + ?, updated_at = ? WHERE id = ?"
              : "UPDATE users SET english_credits = english_credits + ?, updated_at = ? WHERE id = ?";
          await db.prepare(addSql).bind(lessonsToAdd, ts, uid).run();
        }
        if (pkg.is_trial) {
          await db.prepare("UPDATE users SET trial_used = 1, updated_at = ? WHERE id = ?").bind(ts, uid).run();
        }
      } else {
        await addTransaction(db, u, pkgId, "Admin Assigned");
      }
    } else if (action === "set_role") {
      const role = data.role;
      if (!ROLES.has(role)) throw new ApiError(400, "Invalid role.");
      if (isProtected && role !== "admin") {
        throw new ApiError(400, "You can't remove admin access from the main admin or yourself.");
      }
      let teacherId = u.teacher_id || "";
      if (role === "teacher" && !teacherId) teacherId = await createTeacherProfile(db, u.name);
      const nextPerm = role === "admin" ? "auto" : role === "teacher" ? "ai_auto" : "approval";
      await db
        .prepare("UPDATE users SET role = ?, teacher_id = ?, post_permission = ?, updated_at = ? WHERE id = ?")
        .bind(role, teacherId, nextPerm, ts, uid)
        .run();
      await db.prepare("DELETE FROM sessions WHERE user_id = ?").bind(uid).run();
      await addAuditLog(db, {
        action: "user_role_changed",
        actorId: me.id,
        actorEmail: me.email,
        targetId: u.id,
        targetEmail: u.email,
        previousValue: u.role,
        newValue: role,
        metadata: { source: "admin_portal_ui", teacher_id: teacherId },
      });
    } else if (action === "set_post_permission") {
      const perm = String(data.post_permission || "").trim();
      if (!new Set(["ai_auto", "approval", "disabled"]).has(perm)) {
        throw new ApiError(400, "Invalid posting permission.");
      }
      const finalPerm = u.role === "admin" ? "auto" : perm;
      await db.prepare("UPDATE users SET post_permission = ?, updated_at = ? WHERE id = ?").bind(finalPerm, ts, uid).run();
    } else if (action === "reset_password") {
      const pw = String(data.password || "");
      if (pw.length < 6) throw new ApiError(400, "Password must be at least 6 characters.");
      await db.prepare("UPDATE users SET password_hash = ?, updated_at = ? WHERE id = ?").bind(await hashPw(pw), ts, uid).run();
      await db.prepare("DELETE FROM sessions WHERE user_id = ?").bind(uid).run();
    } else if (action === "delete") {
      if (isProtected) throw new ApiError(400, "You can't delete the main admin or your own account.");
      await db.prepare("UPDATE users SET is_deleted = 1, deleted_at = ?, updated_at = ? WHERE id = ?").bind(nowStr(), ts, uid).run();
      await db.prepare("DELETE FROM sessions WHERE user_id = ?").bind(uid).run();
    } else if (action === "recover") {
      await db.prepare("UPDATE users SET is_deleted = 0, deleted_at = '', updated_at = ? WHERE id = ?").bind(ts, uid).run();
    } else if (action === "permanent_delete") {
      if (isProtected) throw new ApiError(400, "You can't delete the main admin or your own account.");
      if (!u.is_deleted) throw new ApiError(400, "Move the account to Trash first.");
      await db.prepare("DELETE FROM sessions WHERE user_id = ?").bind(uid).run();
      await db.prepare("DELETE FROM users WHERE id = ?").bind(uid).run();
      return { ok: true, deleted: true };
    } else {
      throw new ApiError(400, "Unknown action.");
    }

    return { ok: true, user: pubUser(await db.prepare("SELECT * FROM users WHERE id = ?").bind(uid).first()) };
  }

  if (method === "POST" && apiPath === "/api/admin/teacher/add") {
    requireAuth(me, "admin");
    const name = String(data.name || "").trim();
    if (!name) throw new ApiError(400, "Teacher name is required.");
    const email = String(data.email || "").trim().toLowerCase();
    const password = String(data.password || "");
    if (email) {
      if (!email.includes("@") || password.length < 6) {
        throw new ApiError(400, "Login needs a valid email and a password of at least 6 characters.");
      }
      const dup = await db.prepare("SELECT 1 AS found FROM users WHERE lower(email) = ? LIMIT 1").bind(email).first();
      if (dup) throw new ApiError(409, "That email is already used by another account.");
    }
    const hours = Array.isArray(data.hours) ? data.hours.map((h) => String(h).trim()).filter(Boolean) : [];
    const tid = await createTeacherProfile(db, name, data.title, data.bio, hours.length ? hours : null);
    if (email) {
      await db
        .prepare(
          `INSERT INTO users (id, name, email, password_hash, role, avatar, teacher_id, post_permission, created_at, updated_at)
           VALUES (?, ?, ?, ?, 'teacher', ?, ?, 'ai_auto', ?, ?)`
        )
        .bind(`teacher-${randomHex(4)}`, name, email, await hashPw(password), initials(name), tid, nowStr(), nowIso())
        .run();
    }
    return { ok: true, teacher_id: tid };
  }

  if (method === "POST" && apiPath === "/api/admin/teacher/delete") {
    requireAuth(me, "admin");
    const tid = String(data.teacher_id || "");
    if (tid === LEAD_TEACHER_ID) throw new ApiError(400, "Kendrick's lead teacher profile can't be removed.");
    await db.prepare("DELETE FROM teachers WHERE id = ?").bind(tid).run();
    const ts = nowIso();
    const tUsers = (await db.prepare("SELECT id FROM users WHERE teacher_id = ?").bind(tid).all()).results || [];
    for (const u of tUsers) {
      await db.prepare("UPDATE users SET is_deleted = 1, deleted_at = ?, updated_at = ? WHERE id = ?").bind(nowStr(), ts, u.id).run();
      await db.prepare("DELETE FROM sessions WHERE user_id = ?").bind(u.id).run();
    }
    return { ok: true };
  }

  if (method === "GET" && apiPath === "/api/posts") {
    const postRows = (await db.prepare("SELECT * FROM posts ORDER BY created_at DESC").all()).results || [];
    const tRows = (await db.prepare("SELECT * FROM teachers ORDER BY id = ? DESC, name").bind(LEAD_TEACHER_ID).all()).results || [];
    const uRows =
      (
        await db
          .prepare("SELECT id, name, email, role, avatar, avatar_url, bio, teacher_id, post_permission, learning_goal, is_deleted FROM users")
          .all()
      ).results || [];
    const userMap = new Map(uRows.map((u) => [u.id, u]));
    const teacherMap = new Map(tRows.map((t) => [t.id, t]));

    const allPub = postRows.map((p) => pubPost(p, userMap));
    const visiblePosts = allPub.filter((p) => {
      if (me && me.role === "admin") return true;
      if (p.is_deleted) return true; // default-post tombstone filtering
      if (p.status === "approved") return true;
      if (me && p.authorId === me.id) return true;
      return false;
    }).map((p) => {
      if (p.is_deleted) {
        return { slug: p.slug, is_deleted: 1 };
      }
      return p;
    });

    const approvedAuthorIds = new Set(allPub.filter((p) => !p.is_deleted && p.status === "approved").map((p) => p.authorId));
    const authors = uRows
      .filter(
        (u) =>
          !u.is_deleted &&
          (u.role === "admin" || u.role === "teacher" || approvedAuthorIds.has(u.id) || (me && u.id === me.id))
      )
      .map((u) => {
        const t = u.teacher_id ? teacherMap.get(u.teacher_id) : null;
        return {
          id: u.id,
          name: u.name,
          handle: userHandle(u),
          role: u.role,
          roleBadge:
            u.role === "admin"
              ? "Admin"
              : u.role === "teacher"
                ? u.teacher_id === LEAD_TEACHER_ID
                  ? "Lead Teacher"
                  : "Teacher"
                : "Student",
          title: t ? t.title : u.role === "admin" ? "Founder & Main Admin" : "Speako Community Member",
          avatar: u.avatar || initials(u.name),
          avatar_url: u.avatar_url || ((u.id === "admin-main" || u.id === "user-teacher-kendrick") ? "/schedule/portrait.png" : ""),
          bio: u.bio || (t ? t.bio : u.learning_goal || "Speako Languages community member."),
          post_permission: me && me.role === "admin" ? effectivePostPermission(u) : undefined,
        };
      });

    const pendingCount = me && me.role === "admin" ? allPub.filter((p) => !p.is_deleted && p.status === "pending").length : 0;

    return {
      posts: visiblePosts,
      user: me ? pubUser(me) : null,
      teachers: tRows.map(pubTeacher),
      authors,
      pending_count: pendingCount,
    };
  }

  if (method === "POST" && apiPath === "/api/posts/save") {
    requireAuth(me);
    const perm = effectivePostPermission(me);
    if (perm === "disabled") {
      throw new ApiError(403, "Posting is currently disabled for your account.");
    }
    const slug = String(data.slug || "").trim().slice(0, 120);
    const title = String(data.title || "").trim().slice(0, 240);
    if (!slug || !title) {
      throw new ApiError(400, "Post slug and title are required.");
    }
    const existing = await db.prepare("SELECT * FROM posts WHERE slug = ?").bind(slug).first();
    if (existing && !existing.is_deleted && existing.author_id !== me.id && me.role !== "admin") {
      throw new ApiError(403, "You can only edit your own posts.");
    }

    const coverObj = data.cover && typeof data.cover === "object" ? { ...data.cover } : {};
    if (data.coverPhotoIdx !== undefined && data.coverPhotoIdx !== null) {
      coverObj.coverPhotoIdx = Number(data.coverPhotoIdx || 0);
    }
    const photos = Array.isArray(data.photos) ? data.photos.slice(0, 4) : [];
    const phrases = Array.isArray(data.phrases) ? data.phrases.slice(0, 6) : [];
    const category = String(data.category || "Culture").trim().slice(0, 60);
    const format = String(data.format || "update").trim().slice(0, 30);
    const excerpt = String(data.excerpt || "").trim().slice(0, 500);
    const bodyText = String(data.bodyText || "");
    const bodyHtml = String(data.body || "");
    const pullQuote = String(data.pullQuote || "").slice(0, 400);
    const ts = nowIso();
    const createdAt = existing?.created_at || ts;

    // Author identity strictly derived from authenticated session (unless Admin editing another author's existing post)
    const keepOrigAuthor = Boolean(me.role === "admin" && existing && !existing.is_deleted && existing.author_id && existing.author_id !== me.id);
    const authorId = keepOrigAuthor ? existing.author_id : me.id;
    const authorName = keepOrigAuthor ? existing.author_name : me.name;
    const authorHandle = keepOrigAuthor ? existing.author_handle : userHandle(me);
    const authorRole = keepOrigAuthor ? existing.author_role : me.role;
    const authorBadge = keepOrigAuthor
      ? existing.author_badge
      : me.role === "admin"
        ? "Admin"
        : me.role === "teacher"
          ? me.teacher_id === LEAD_TEACHER_ID
            ? "Lead Teacher"
            : "Teacher"
          : "Student";
    const authorAvatar = keepOrigAuthor ? existing.author_avatar : userDefaultAvatar(me);

    let status = "pending";
    let aiStatus = "passed";
    let aiReason = "";
    let reviewedBy = "";
    let reviewedAt = "";

    if (me.role === "admin") {
      status = "approved";
      aiStatus = "bypass_admin";
      aiReason = "Published by Speako Admin.";
      reviewedBy = me.id;
      reviewedAt = ts;
    } else {
      const mod = await moderatePostWithAI(env, { title, excerpt, bodyText, category, pullQuote, phrases, photos });
      aiStatus = mod.ai_status;
      aiReason = mod.ai_reason;
      if (mod.verdict === "reject") {
        status = "rejected";
      } else if (mod.verdict === "approve" && (perm === "ai_auto" || perm === "auto")) {
        status = "approved";
        reviewedBy = "ai-guard";
        reviewedAt = ts;
      } else {
        status = "pending";
      }
    }

    const featured = me.role === "admin" && data.featured && status === "approved" ? 1 : 0;
    if (featured) {
      await db.prepare("UPDATE posts SET featured = 0").run();
    }

    await db
      .prepare(
        `INSERT INTO posts (slug, title, category, format, excerpt, author_id, author_name,
                            author_handle, author_role, author_badge, author_avatar, date_str,
                            read_time, featured, cover_mode, cover_json, photos_json, phrases_json,
                            body_text, body_html, pull_quote, status, ai_status, ai_reason,
                            reviewed_by, reviewed_at, is_deleted, created_at, updated_at)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 0, ?, ?)
         ON CONFLICT(slug) DO UPDATE SET
           title = excluded.title,
           category = excluded.category,
           format = excluded.format,
           excerpt = excluded.excerpt,
           author_id = excluded.author_id,
           author_name = excluded.author_name,
           author_handle = excluded.author_handle,
           author_role = excluded.author_role,
           author_badge = excluded.author_badge,
           author_avatar = excluded.author_avatar,
           date_str = excluded.date_str,
           read_time = excluded.read_time,
           featured = excluded.featured,
           cover_mode = excluded.cover_mode,
           cover_json = excluded.cover_json,
           photos_json = excluded.photos_json,
           phrases_json = excluded.phrases_json,
           body_text = excluded.body_text,
           body_html = excluded.body_html,
           pull_quote = excluded.pull_quote,
           status = excluded.status,
           ai_status = excluded.ai_status,
           ai_reason = excluded.ai_reason,
           reviewed_by = excluded.reviewed_by,
           reviewed_at = excluded.reviewed_at,
           is_deleted = 0,
           updated_at = excluded.updated_at`
      )
      .bind(
        slug,
        title,
        category,
        format,
        excerpt,
        authorId,
        authorName,
        authorHandle,
        authorRole,
        authorBadge,
        authorAvatar,
        String(data.date || nowStr()).trim().slice(0, 40),
        String(data.readTime || "2 min read").trim().slice(0, 40),
        featured,
        String(data.coverMode || "gradient").trim().slice(0, 30),
        JSON.stringify(coverObj),
        JSON.stringify(photos),
        JSON.stringify(phrases),
        bodyText,
        bodyHtml,
        pullQuote,
        status,
        aiStatus,
        aiReason,
        reviewedBy,
        reviewedAt,
        createdAt,
        ts
      )
      .run();

    if (status === "pending" || status === "rejected") {
      await addNotification(
        db,
        "post_review",
        `Journal post ${status === "rejected" ? "flagged/rejected by AI" : "awaiting Admin approval"}: ${title}`,
        `${me.name} (${me.role}) submitted "${title}". Status: ${status.toUpperCase()} · AI (${aiStatus}): ${aiReason}`,
        me,
        slug,
        "Admin Portal Review"
      );
    }

    const savedRow = await db.prepare("SELECT * FROM posts WHERE slug = ?").bind(slug).first();
    const authorUser = await db.prepare("SELECT * FROM users WHERE id = ?").bind(authorId).first();
    const uMap = authorUser ? new Map([[authorUser.id, authorUser]]) : null;

    return {
      ok: true,
      slug,
      status,
      ai_status: aiStatus,
      ai_reason: aiReason,
      post: pubPost(savedRow, uMap),
    };
  }

  if (method === "POST" && apiPath === "/api/posts/delete") {
    requireAuth(me);
    const slug = String(data.slug || "").trim();
    if (!slug) throw new ApiError(400, "Post slug is required.");
    const ts = nowIso();
    const existing = await db.prepare("SELECT author_id, is_deleted FROM posts WHERE slug = ?").bind(slug).first();
    if (existing) {
      if (existing.author_id !== me.id && me.role !== "admin") {
        throw new ApiError(403, "You can only delete your own posts.");
      }
      await db.prepare("UPDATE posts SET is_deleted = 1, featured = 0, updated_at = ? WHERE slug = ?").bind(ts, slug).run();
    } else {
      if (me.role !== "admin") {
        throw new ApiError(403, "Only admins can remove featured/default journal posts.");
      }
      await db
        .prepare("INSERT INTO posts (slug, title, date_str, author_id, status, is_deleted, created_at, updated_at) VALUES (?, '', ?, ?, 'approved', 1, ?, ?)")
        .bind(slug, nowStr(), me.id, ts, ts)
        .run();
    }
    return { ok: true };
  }

  if (method === "POST" && apiPath === "/api/admin/posts/moderate") {
    requireAuth(me, "admin");
    const slug = String(data.slug || "").trim();
    const action = String(data.action || "").trim();
    const note = String(data.note || "").trim().slice(0, 240);
    if (!slug) throw new ApiError(400, "Post slug is required.");
    const existing = await db.prepare("SELECT * FROM posts WHERE slug = ?").bind(slug).first();
    if (!existing) throw new ApiError(404, "Post not found.");

    const ts = nowIso();
    if (action === "approve") {
      await db
        .prepare("UPDATE posts SET status = 'approved', is_deleted = 0, reviewed_by = ?, reviewed_at = ?, updated_at = ? WHERE slug = ?")
        .bind(me.id, ts, ts, slug)
        .run();
    } else if (action === "reject") {
      const reason = note || existing.ai_reason || "Declined by Speako Admin.";
      await db
        .prepare("UPDATE posts SET status = 'rejected', featured = 0, ai_reason = ?, reviewed_by = ?, reviewed_at = ?, updated_at = ? WHERE slug = ?")
        .bind(reason, me.id, ts, ts, slug)
        .run();
    } else if (action === "pending") {
      await db
        .prepare("UPDATE posts SET status = 'pending', featured = 0, reviewed_by = ?, reviewed_at = ?, updated_at = ? WHERE slug = ?")
        .bind(me.id, ts, ts, slug)
        .run();
    } else if (action === "feature") {
      await db.prepare("UPDATE posts SET featured = 0").run();
      await db.prepare("UPDATE posts SET featured = 1, status = 'approved', reviewed_by = ?, reviewed_at = ?, updated_at = ? WHERE slug = ?").bind(me.id, ts, ts, slug).run();
    } else if (action === "unfeature") {
      await db.prepare("UPDATE posts SET featured = 0, updated_at = ? WHERE slug = ?").bind(ts, slug).run();
    } else if (action === "delete") {
      await db.prepare("UPDATE posts SET is_deleted = 1, featured = 0, updated_at = ? WHERE slug = ?").bind(ts, slug).run();
    } else {
      throw new ApiError(400, "Unknown moderation action.");
    }

    const updated = await db.prepare("SELECT * FROM posts WHERE slug = ?").bind(slug).first();
    const authorUser = updated?.author_id
      ? await db.prepare("SELECT * FROM users WHERE id = ?").bind(updated.author_id).first()
      : null;
    const uMap = authorUser ? new Map([[authorUser.id, authorUser]]) : null;
    return { ok: true, post: pubPost(updated, uMap) };
  }

  // ---------------- MINDMAP PLAYER OBJECTIVES (PHASES 5A–5D) ----------------
  if (apiPath === "/api/vault" || apiPath === "/api/vault/list") {
    requireAuth(me);
    const flags = await getFeatureFlags(db);
    if (!flags.MINDMAP_5A) throw new ApiError(403, "Feature MINDMAP_5A is disabled.");
    return { word_vault: await getWordVaultD1(db, me.id, data.q || "") };
  }

  if (method === "POST" && apiPath === "/api/vault/add") {
    requireAuth(me);
    const flags = await getFeatureFlags(db);
    if (!flags.MINDMAP_5A) throw new ApiError(403, "Feature MINDMAP_5A is disabled.");
    const phrase = String(data.phrase || "").trim();
    if (!phrase) throw new ApiError(400, "Phrase is required.");
    await db
      .prepare("INSERT OR IGNORE INTO word_vault (id, user_id, course_id, lesson_number, phrase, notes, created_at) VALUES (?, ?, ?, ?, ?, ?, ?)")
      .bind(`wv-${randomHex(6)}`, me.id, String(data.course_id || "thai"), Number(data.lesson_number || 1), phrase, String(data.notes || "").trim(), nowIso())
      .run();
    const gamification = await getGamificationSummaryD1(db, me.id, me.timezone);
    return { word_vault: gamification.word_vault, gamification };
  }

  if (method === "POST" && apiPath === "/api/vault/remove") {
    requireAuth(me);
    const flags = await getFeatureFlags(db);
    if (!flags.MINDMAP_5A) throw new ApiError(403, "Feature MINDMAP_5A is disabled.");
    await db.prepare("DELETE FROM word_vault WHERE id = ? AND user_id = ?").bind(String(data.id || ""), me.id).run();
    return { word_vault: await getWordVaultD1(db, me.id) };
  }

  if (method === "POST" && apiPath === "/api/activity") {
    requireAuth(me);
    const flags = await getFeatureFlags(db);
    if (!flags.MINDMAP_5A) throw new ApiError(403, "Feature MINDMAP_5A is disabled.");
    const gamification = await recordDailyActivityD1(db, me.id, String(data.activity_type || "practice"), String(data.ref_id || ""), me.timezone);
    return { gamification };
  }

  if (apiPath === "/api/recordings" || apiPath === "/api/recordings/list") {
    requireAuth(me);
    const flags = await getFeatureFlags(db);
    if (!flags.MINDMAP_5B) throw new ApiError(403, "Feature MINDMAP_5B is disabled.");
    const rows = (await db.prepare("SELECT * FROM voice_recordings WHERE user_id = ? ORDER BY created_at DESC").bind(me.id).all()).results || [];
    return { voice_recordings: rows };
  }

  if (method === "POST" && apiPath === "/api/recordings/save") {
    requireAuth(me);
    const flags = await getFeatureFlags(db);
    if (!flags.MINDMAP_5B) throw new ApiError(403, "Feature MINDMAP_5B is disabled.");
    const phrase = String(data.phrase || "").trim();
    const audioB64 = String(data.audio_b64 || "");
    if (!phrase || !audioB64) throw new ApiError(400, "Phrase and audio data are required.");
    const byteSize = audioB64.length;
    if (byteSize > 512 * 1024) throw new ApiError(400, "Recording exceeds maximum size limit (512 KB).");
    const cntRow = await db.prepare("SELECT COUNT(*) AS c FROM voice_recordings WHERE user_id = ?").bind(me.id).first();
    if (Number(cntRow?.c || 0) >= 30) throw new ApiError(400, "Recording limit reached (30). Please delete an older recording first.");
    const courseId = String(data.course_id || "thai");
    const lessonNum = Number(data.lesson_number || 1);
    await db
      .prepare(
        "INSERT INTO voice_recordings (id, user_id, course_id, lesson_number, phrase, mime_type, audio_b64, byte_size, duration_ms, created_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)"
      )
      .bind(`rec-${randomHex(6)}`, me.id, courseId, lessonNum, phrase, String(data.mime_type || "audio/webm"), audioB64, byteSize, Number(data.duration_ms || 0), nowIso())
      .run();
    const recs = (await db.prepare("SELECT * FROM voice_recordings WHERE user_id = ? ORDER BY created_at DESC").bind(me.id).all()).results || [];
    const gamification = flags.MINDMAP_5A ? await recordDailyActivityD1(db, me.id, "practice", `voice:${courseId}:${lessonNum}`, me.timezone) : null;
    return { voice_recordings: recs, gamification };
  }

  if (method === "POST" && apiPath === "/api/recordings/delete") {
    requireAuth(me);
    const flags = await getFeatureFlags(db);
    if (!flags.MINDMAP_5B) throw new ApiError(403, "Feature MINDMAP_5B is disabled.");
    await db.prepare("DELETE FROM voice_recordings WHERE id = ? AND user_id = ?").bind(String(data.id || ""), me.id).run();
    const recs = (await db.prepare("SELECT * FROM voice_recordings WHERE user_id = ? ORDER BY created_at DESC").bind(me.id).all()).results || [];
    return { voice_recordings: recs };
  }

  if (method === "POST" && apiPath === "/api/scores/save") {
    requireAuth(me);
    const flags = await getFeatureFlags(db);
    if (!flags.MINDMAP_5B) throw new ApiError(403, "Feature MINDMAP_5B is disabled.");
    const phrase = String(data.phrase || "").trim();
    if (!phrase) throw new ApiError(400, "Phrase is required.");
    const courseId = String(data.course_id || "thai");
    const score = Math.max(0, Math.min(100, Number(data.score || 0)));
    const existing = await db
      .prepare("SELECT * FROM phrase_scores WHERE user_id = ? AND course_id = ? AND phrase = ?")
      .bind(me.id, courseId, phrase)
      .first();
    const ts = nowIso();
    let best = score;
    let improved = true;
    if (!existing) {
      await db
        .prepare("INSERT INTO phrase_scores (id, user_id, course_id, phrase, best_score, last_score, attempts, improved, updated_at) VALUES (?, ?, ?, ?, ?, ?, 1, 1, ?)")
        .bind(`scr-${randomHex(6)}`, me.id, courseId, phrase, score, score, ts)
        .run();
    } else {
      const prevBest = Number(existing.best_score || 0);
      improved = score > prevBest;
      best = Math.max(prevBest, score);
      await db
        .prepare("UPDATE phrase_scores SET best_score = ?, last_score = ?, attempts = attempts + 1, improved = ?, updated_at = ? WHERE id = ?")
        .bind(best, score, improved ? 1 : 0, ts, existing.id)
        .run();
    }
    const phrase_scores = (await db.prepare("SELECT * FROM phrase_scores WHERE user_id = ? ORDER BY updated_at DESC").bind(me.id).all()).results || [];
    return { score_result: { phrase, score, best_score: best, improved }, phrase_scores };
  }

  if (apiPath === "/api/decks" || apiPath === "/api/decks/list") {
    requireAuth(me);
    const flags = await getFeatureFlags(db);
    if (!flags.MINDMAP_5B) throw new ApiError(403, "Feature MINDMAP_5B is disabled.");
    const rows = (await db.prepare("SELECT * FROM custom_decks WHERE user_id = ? ORDER BY updated_at DESC").bind(me.id).all()).results || [];
    return {
      custom_decks: rows.map((d) => ({ ...d, items: JSON.parse(d.items_json || "[]") })),
    };
  }

  if (method === "POST" && apiPath === "/api/decks/save") {
    requireAuth(me);
    const flags = await getFeatureFlags(db);
    if (!flags.MINDMAP_5B) throw new ApiError(403, "Feature MINDMAP_5B is disabled.");
    const title = String(data.title || "").trim();
    if (!title) throw new ApiError(400, "Deck title is required.");
    const items = Array.isArray(data.items) ? data.items.map((x) => String(x || "").trim()).filter(Boolean) : [];
    const ts = nowIso();
    const courseId = String(data.course_id || "thai");
    if (data.deck_id) {
      await db
        .prepare("UPDATE custom_decks SET title = ?, course_id = ?, items_json = ?, updated_at = ? WHERE id = ? AND user_id = ?")
        .bind(title, courseId, JSON.stringify(items), ts, String(data.deck_id), me.id)
        .run();
    } else {
      await db
        .prepare("INSERT INTO custom_decks (id, user_id, title, course_id, items_json, created_at, updated_at) VALUES (?, ?, ?, ?, ?, ?, ?)")
        .bind(`dck-${randomHex(6)}`, me.id, title, courseId, JSON.stringify(items), ts, ts)
        .run();
    }
    const rows = (await db.prepare("SELECT * FROM custom_decks WHERE user_id = ? ORDER BY updated_at DESC").bind(me.id).all()).results || [];
    return { custom_decks: rows.map((d) => ({ ...d, items: JSON.parse(d.items_json || "[]") })) };
  }

  if (method === "POST" && apiPath === "/api/decks/delete") {
    requireAuth(me);
    const flags = await getFeatureFlags(db);
    if (!flags.MINDMAP_5B) throw new ApiError(403, "Feature MINDMAP_5B is disabled.");
    await db.prepare("DELETE FROM custom_decks WHERE id = ? AND user_id = ?").bind(String(data.id || ""), me.id).run();
    const rows = (await db.prepare("SELECT * FROM custom_decks WHERE user_id = ? ORDER BY updated_at DESC").bind(me.id).all()).results || [];
    return { custom_decks: rows.map((d) => ({ ...d, items: JSON.parse(d.items_json || "[]") })) };
  }

  if (apiPath === "/api/preferences") {
    requireAuth(me);
    return { preferences: await getUserPreferencesD1(db, me.id) };
  }

  if (method === "POST" && apiPath === "/api/preferences/save") {
    requireAuth(me);
    const flags = await getFeatureFlags(db);
    if (!flags.MINDMAP_5C) throw new ApiError(403, "Feature MINDMAP_5C is disabled.");
    const cur = await getUserPreferencesD1(db, me.id);
    const outfit = data.mascot_outfit !== undefined ? String(data.mascot_outfit) : cur.mascot_outfit;
    const acc = data.mascot_accessory !== undefined ? String(data.mascot_accessory) : cur.mascot_accessory;
    const mood = data.mascot_mood !== undefined ? String(data.mascot_mood) : cur.mascot_mood;
    const topics = Array.isArray(data.favorite_topics) ? data.favorite_topics : cur.favorite_topics;
    const ts = nowIso();
    await db
      .prepare("INSERT OR REPLACE INTO user_preferences (user_id, mascot_outfit, mascot_accessory, mascot_mood, favorite_topics_json, updated_at) VALUES (?, ?, ?, ?, ?, ?)")
      .bind(me.id, outfit, acc, mood, JSON.stringify(topics), ts)
      .run();
    if (data.learning_goal !== undefined) {
      await db.prepare("UPDATE users SET learning_goal = ?, updated_at = ? WHERE id = ?").bind(String(data.learning_goal || "").trim(), ts, me.id).run();
    }
    return { preferences: await getUserPreferencesD1(db, me.id) };
  }

  if (apiPath === "/api/social/leaderboard") {
    requireAuth(me);
    const sp = await getSocialProfileD1(db, me.id);
    return {
      weekly: await getLeaderboardD1(db, sp.group_id, "weekly"),
      all_time: await getLeaderboardD1(db, sp.group_id, "all"),
    };
  }

  if (method === "POST" && apiPath === "/api/social/profile") {
    requireAuth(me);
    const cur = await getSocialProfileD1(db, me.id);
    const optOut = data.leaderboard_opt_out !== undefined ? Boolean(data.leaderboard_opt_out) : cur.leaderboard_opt_out;
    const gid = String(data.group_id || cur.group_id || "global");
    await db
      .prepare("INSERT OR REPLACE INTO social_profiles (user_id, leaderboard_opt_out, group_id, updated_at) VALUES (?, ?, ?, ?)")
      .bind(me.id, optOut ? 1 : 0, gid, nowIso())
      .run();
    return { social_profile: await getSocialProfileD1(db, me.id) };
  }

  if (method === "POST" && apiPath === "/api/social/notes/create") {
    requireAuth(me);
    const content = String(data.content || "").trim();
    if (!content) throw new ApiError(400, "Note content cannot be empty.");
    const sp = await getSocialProfileD1(db, me.id);
    await db
      .prepare("INSERT INTO study_notes (id, user_id, author_name, group_id, content, cheers_count, is_hidden, removed_by_teacher, created_at) VALUES (?, ?, ?, ?, ?, 0, 0, 0, ?)")
      .bind(`nt-${randomHex(6)}`, me.id, me.name, sp.group_id || "global", content.slice(0, 400), nowIso())
      .run();
    const study_notes =
      (
        await db
          .prepare("SELECT id, user_id, author_name, group_id, content, cheers_count, created_at FROM study_notes WHERE group_id = ? AND is_hidden = 0 AND removed_by_teacher = 0 ORDER BY created_at DESC LIMIT 50")
          .bind(sp.group_id || "global")
          .all()
      ).results || [];
    return { study_notes };
  }

  if (method === "POST" && apiPath === "/api/social/notes/cheer") {
    requireAuth(me);
    const noteId = String(data.note_id || "");
    const res = await db
      .prepare("INSERT OR IGNORE INTO note_cheers (id, note_id, user_id, reaction, created_at) VALUES (?, ?, ?, ?, ?)")
      .bind(`chr-${randomHex(6)}`, noteId, me.id, String(data.reaction || "👏"), nowIso())
      .run();
    if (res?.meta?.changes > 0) {
      await db.prepare("UPDATE study_notes SET cheers_count = cheers_count + 1 WHERE id = ?").bind(noteId).run();
    }
    return { ok: true };
  }

  if (method === "POST" && apiPath === "/api/social/notes/moderate") {
    requireAuth(me);
    const noteId = String(data.note_id || "");
    const action = String(data.action || "report");
    if (action === "teacher_remove" && (me.role === "teacher" || me.role === "admin")) {
      await db.prepare("UPDATE study_notes SET removed_by_teacher = 1 WHERE id = ?").bind(noteId).run();
    } else if (action === "hide") {
      await db.prepare("UPDATE study_notes SET is_hidden = 1 WHERE id = ? AND user_id = ?").bind(noteId, me.id).run();
    } else {
      await db
        .prepare("INSERT OR IGNORE INTO note_reports (id, note_id, reporter_id, reason, created_at) VALUES (?, ?, ?, ?, ?)")
        .bind(`rpt-${randomHex(6)}`, noteId, me.id, String(data.reason || "").trim(), nowIso())
        .run();
      const cnt = await db.prepare("SELECT COUNT(*) AS c FROM note_reports WHERE note_id = ?").bind(noteId).first();
      if (Number(cnt?.c || 0) >= 2) {
        await db.prepare("UPDATE study_notes SET is_hidden = 1 WHERE id = ?").bind(noteId).run();
      }
    }
    return { ok: true };
  }

  if (method === "POST" && apiPath === "/api/social/practice/create") {
    requireAuth(me);
    const sp = await getSocialProfileD1(db, me.id);
    const ts = nowIso();
    const mode = data.mode === "audio" ? "audio" : "text";
    await db
      .prepare("INSERT INTO peer_practice_sessions (id, group_id, creator_id, creator_name, topic, mode, messages_json, status, created_at, updated_at) VALUES (?, ?, ?, ?, ?, ?, '[]', 'open', ?, ?)")
      .bind(`pps-${randomHex(6)}`, sp.group_id || "global", me.id, me.name, String(data.topic || "Daily Conversation"), mode, ts, ts)
      .run();
    const rows = (await db.prepare("SELECT * FROM peer_practice_sessions WHERE group_id = ? ORDER BY updated_at DESC LIMIT 30").bind(sp.group_id || "global").all()).results || [];
    return { peer_practice: rows.map((r) => ({ ...r, messages: JSON.parse(r.messages_json || "[]") })) };
  }

  if (method === "POST" && apiPath === "/api/social/practice/message") {
    requireAuth(me);
    const sid = String(data.session_id || "");
    const row = await db.prepare("SELECT * FROM peer_practice_sessions WHERE id = ?").bind(sid).first();
    if (!row) throw new ApiError(404, "Practice session not found.");
    const msgs = JSON.parse(row.messages_json || "[]");
    let partnerId = row.partner_id || "";
    let partnerName = row.partner_name || "";
    let status = row.status || "open";
    if (row.creator_id !== me.id && !partnerId) {
      partnerId = me.id;
      partnerName = me.name;
      status = "active";
    }
    const text = String(data.message || "").trim().slice(0, 300);
    if (text) {
      msgs.push({ sender_id: me.id, sender_name: me.name, text, at: nowIso() });
    }
    await db
      .prepare("UPDATE peer_practice_sessions SET partner_id = ?, partner_name = ?, status = ?, messages_json = ?, updated_at = ? WHERE id = ?")
      .bind(partnerId, partnerName, status, JSON.stringify(msgs), nowIso(), sid)
      .run();
    const rows = (await db.prepare("SELECT * FROM peer_practice_sessions WHERE group_id = ? ORDER BY updated_at DESC LIMIT 30").bind(row.group_id || "global").all()).results || [];
    return { peer_practice: rows.map((r) => ({ ...r, messages: JSON.parse(r.messages_json || "[]") })) };
  }

  throw new ApiError(404, "Unknown API endpoint");
}

function withSecurityHeaders(response) {
  const headers = new Headers(response.headers);
  if (!headers.has("Strict-Transport-Security")) {
    headers.set("Strict-Transport-Security", "max-age=31536000; includeSubDomains");
  }
  if (!headers.has("X-Content-Type-Options")) {
    headers.set("X-Content-Type-Options", "nosniff");
  }
  if (!headers.has("Referrer-Policy")) {
    headers.set("Referrer-Policy", "strict-origin-when-cross-origin");
  }
  return new Response(response.body, {
    status: response.status,
    statusText: response.statusText,
    headers,
  });
}

const CLEAN_HTML_REDIRECTS = {
  "/index.html": "/",
  "/courses.html": "/courses",
  "/thai.html": "/thai",
  "/english.html": "/english",
};

export default {
  async fetch(request, env, ctx) {
    const url = new URL(request.url);
    const { pathname } = url;

    // Enforce canonical apex HTTPS domain (fixes www/non-www & HTTP duplicate indexing)
    if (
      url.hostname === "www.speakolanguages.com" ||
      (url.hostname === "speakolanguages.com" && url.protocol === "http:")
    ) {
      const targetPath = CLEAN_HTML_REDIRECTS[pathname] || (pathname === "/post" ? "/post/" : pathname);
      const target = new URL(`https://speakolanguages.com${targetPath}${url.search}`);
      return withSecurityHeaders(Response.redirect(target.toString(), 301));
    }

    // Permanent 301 redirects from .html URLs to clean canonical URLs
    if (CLEAN_HTML_REDIRECTS[pathname]) {
      return withSecurityHeaders(
        Response.redirect(new URL(`${CLEAN_HTML_REDIRECTS[pathname]}${url.search}`, url).toString(), 301)
      );
    }

    // Normalize /schedule -> /schedule/ and /post -> /post/ so relative paths resolve cleanly
    if (pathname === "/schedule") {
      return withSecurityHeaders(Response.redirect(new URL(`/schedule/${url.search}`, url).toString(), 301));
    }
    if (pathname === "/post" || pathname === "/schedule/post") {
      return withSecurityHeaders(Response.redirect(new URL(`/post/${url.search}`, url).toString(), 301));
    }
    if (pathname.startsWith("/schedule/post/")) {
      return withSecurityHeaders(
        Response.redirect(new URL(`${pathname.slice("/schedule".length)}${url.search}`, url).toString(), 301)
      );
    }

    // Block sensitive paths
    if (
      pathname.endsWith(".db") ||
      pathname.endsWith(".py") ||
      pathname.endsWith(".jsonl") ||
      pathname.includes("/.") ||
      pathname.startsWith("/src/") ||
      pathname.startsWith("/migrations/")
    ) {
      return withSecurityHeaders(new Response("Not Found", { status: 404 }));
    }

    // API endpoints (/schedule/api/* or /api/*)
    let apiPath = null;
    if (pathname.startsWith("/schedule/api/")) {
      apiPath = pathname.slice("/schedule".length);
    } else if (pathname.startsWith("/api/")) {
      apiPath = pathname;
    }

    if (apiPath) {
      if (request.method !== "GET" && request.method !== "POST") {
        return jsonResponse({ error: "Method not allowed" }, 405);
      }
      try {
        const result = await handleApi(apiPath, request.method, request, env, ctx);
        if (result instanceof Response) return result;
        return jsonResponse(result, 200);
      } catch (err) {
        if (err instanceof ApiError) {
          return jsonResponse({ error: err.message }, err.status);
        }
        console.error("Worker API error", apiPath, err);
        return jsonResponse({ error: "Something went wrong. Please try again." }, 500);
      }
    }

    // Clean /post/<slug> SPA rewrite
    if (pathname.startsWith("/post/") && pathname !== "/post/" && pathname !== "/post/index.html") {
      const lastSeg = pathname.split("/").pop() || "";
      if (!lastSeg.includes(".")) {
        return withSecurityHeaders(await env.ASSETS.fetch(new Request(new URL("/post/", url), request)));
      }
    }

    return withSecurityHeaders(await env.ASSETS.fetch(request));
  },

  async scheduled(event, env, ctx) {
    ctx.waitUntil(
      (async () => {
        try {
          await ensureSchema(env.DB);
          const res = await runAiScheduleSync(env, env.DB, LEAD_TEACHER_ID, "cron");
          console.log(JSON.stringify({ event: "ai_schedule_cron_sync", ok: Boolean(res?.ok), skipped: Boolean(res?.skipped), summary: res?.summary || res?.reason || res?.error || "" }));
        } catch (err) {
          console.error(JSON.stringify({ event: "ai_schedule_cron_error", error: String(err?.message || err) }));
        }
      })()
    );
  },
};
