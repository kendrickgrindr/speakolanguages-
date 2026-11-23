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

async function sendEmails(env, subject, payload, recipients = NOTIFY_EMAILS) {
  const deliveries = [];
  const errors = [];
  const targetList = [...new Set((Array.isArray(recipients) ? recipients : [recipients]).map((e) => String(e || "").trim()).filter((e) => e && e.includes("@")))];
  const { html, text } = formatNotificationEmail(subject, payload);
  const fromAddr = "bookings@speakolanguages.com";

  if (env && env.EMAIL && typeof env.EMAIL.send === "function") {
    for (const target of targetList) {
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
    }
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
    _schemaEnsured = true;
  } catch (err) {
    console.error("ensureSchema error:", err);
  }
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
  if (sEmail && sEmail.includes("@") && !byEmail.has(sEmail.toLowerCase())) {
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
    const out = { user: pubUser(me), teachers, busy };

    if (me.role === "student") {
      out.bookings = (await db.prepare("SELECT * FROM bookings WHERE student_id = ? ORDER BY date_str, time_slot").bind(me.id).all()).results || [];
      out.transactions = (await db.prepare("SELECT * FROM transactions WHERE student_id = ? ORDER BY created_at DESC").bind(me.id).all()).results || [];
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
    }
    return out;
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
      const avail = JSON.parse(teacher.availability_json || "{}")[slotInfo.weekday] || [];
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

    const credits = Number(courseId === "thai" ? student.thai_credits : student.english_credits) || 0;
    const durationMin = Number(data.duration_min) === 30 || requestedPkg?.duration_min === 30 ? 30 : 60;
    let pendingPayment = false;
    let paymentStatus = "";
    const ts = nowIso();
    const courseLabel = courseId[0].toUpperCase() + courseId.slice(1);
    const creditUsed = credits > 0 ? 1 : 0;
    if (credits > 0) {
      const decSql =
        courseId === "thai"
          ? "UPDATE users SET thai_credits = thai_credits - 1, updated_at = ? WHERE id = ?"
          : "UPDATE users SET english_credits = english_credits - 1, updated_at = ? WHERE id = ?";
      await db.prepare(decSql).bind(ts, student.id).run();
      paymentStatus = `1 ${courseLabel} credit used (${credits - 1} credits remaining)`;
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
    const calRes = await syncGoogleCalendarBooking(env, db, createdBk, student, teacher);
    const bk = await db.prepare("SELECT * FROM bookings WHERE id = ?").bind(bkId).first();
    const meetLinkLabel = bk?.meeting_link || "Pending Google Calendar authorization (will be emailed shortly)";

    const who = role === "student" ? "booked" : `was scheduled by ${me.name} for`;
    const emailRes = await sendEmails(
      env,
      `[Speako Booking] ${student.name} – Lesson ${lessonNumber}: ${lessonTitle} (${dateStr} ${timeSlot})`,
      {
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
      },
      [...NOTIFY_EMAILS, student.email]
    );
    await addNotification(
      db,
      "booking",
      `New class: ${student.name} · ${dateStr} ${timeSlot}`,
      `${student.name} (${student.email}) ${who} Lesson ${lessonNumber}: ${lessonTitle} (${courseLabel}, ${durationMin}m) with ${teacher.name} on ${dateStr} at ${timeSlot}. Meet: ${bk?.meeting_link || "pending OAuth"} [${paymentStatus}]`,
      student,
      bkId,
      deliveredLabel(emailRes)
    );

    const updated = await db.prepare("SELECT * FROM users WHERE id = ?").bind(student.id).first();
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

    if (action === "cancel") {
      if (bk.status !== "confirmed") throw new ApiError(400, "Only upcoming classes can be cancelled.");
      await db.prepare("UPDATE bookings SET status = 'cancelled', updated_at = ? WHERE id = ?").bind(ts, bk.id).run();
      if (student) {
        const curCredits = Number(bk.course_id === "thai" ? student.thai_credits : student.english_credits) || 0;
        const shouldRefund =
          Number(bk.credit_used) === 1 || ((bk.credit_used === -1 || bk.credit_used == null) && curCredits > 0);
        if (shouldRefund) {
          const refSql =
            bk.course_id === "thai"
              ? "UPDATE users SET thai_credits = thai_credits + 1, updated_at = ? WHERE id = ?"
              : "UPDATE users SET english_credits = english_credits + 1, updated_at = ? WHERE id = ?";
          await db.prepare(refSql).bind(ts, bk.student_id).run();
        }
      }
      calRes = await deleteGoogleCalendarBooking(env, db, bk, me);
      const by = me.role === "student" ? "the student" : me.name;
      const recipients = [...NOTIFY_EMAILS, ...(bk.student_email ? [bk.student_email] : [])];
      emailRes = await sendEmails(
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
        emailRes ? deliveredLabel(emailRes) : null
      );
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
        const avail = JSON.parse(teacher?.availability_json || "{}")[slotInfo.weekday] || [];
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
      emailRes = await sendEmails(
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
        deliveredLabel(emailRes)
      );
    } else if (action === "complete") {
      if (bk.status !== "confirmed") throw new ApiError(400, "Only upcoming classes can be marked complete.");
      const fb = data.teacher_feedback !== undefined ? String(data.teacher_feedback || "") : bk.teacher_feedback || "";
      await db
        .prepare("UPDATE bookings SET status = 'completed', teacher_feedback = ?, updated_at = ? WHERE id = ?")
        .bind(fb, ts, bk.id)
        .run();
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

    const updated = await db.prepare("SELECT * FROM bookings WHERE id = ?").bind(bk.id).first();
    return {
      booking: updated,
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
      clean[d] = [...new Set(list.map(String).filter((h) => h.length === 5))].sort();
    }
    await db
      .prepare("UPDATE teachers SET availability_json = ?, updated_at = ? WHERE id = ?")
      .bind(JSON.stringify(clean), nowIso(), tid)
      .run();
    return { ok: true, availability: clean };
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
      const lessonsToAdd = Number(tx.lessons_added || 0);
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
      return { ok: true, user: pubUser(u) };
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
        if (Number(pkg.lessons || 0) > 0) {
          const addSql =
            pkg.course === "thai"
              ? "UPDATE users SET thai_credits = thai_credits + ?, updated_at = ? WHERE id = ?"
              : "UPDATE users SET english_credits = english_credits + ?, updated_at = ? WHERE id = ?";
          await db.prepare(addSql).bind(pkg.lessons, ts, uid).run();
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

  throw new ApiError(404, "Unknown API endpoint");
}

export default {
  async fetch(request, env, ctx) {
    const url = new URL(request.url);
    const { pathname } = url;

    // Normalize /schedule -> /schedule/ and /post -> /post/ so relative paths resolve cleanly
    if (pathname === "/schedule") {
      return Response.redirect(new URL(`/schedule/${url.search}`, url).toString(), 302);
    }
    if (pathname === "/post" || pathname === "/schedule/post") {
      return Response.redirect(new URL(`/post/${url.search}`, url).toString(), 302);
    }
    if (pathname.startsWith("/schedule/post/")) {
      return Response.redirect(new URL(`${pathname.slice("/schedule".length)}${url.search}`, url).toString(), 302);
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
      return new Response("Not Found", { status: 404 });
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
        return env.ASSETS.fetch(new Request(new URL("/post/", url), request));
      }
    }

    return env.ASSETS.fetch(request);
  },
};
