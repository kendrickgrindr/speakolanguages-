/**
 * Speako Languages — Unified Cloudflare Worker (Static Assets + D1 Portal API)
 *
 * - Serves the main website (/) and /schedule/ static portal via env.ASSETS
 * - Serves /schedule/api/* (and /api/*) backed by Cloudflare D1 (env.DB)
 */
import { EmailMessage } from "cloudflare:email";

const DEFAULT_WEB3FORMS_KEY = "80eb59e8-9b95-46ba-9c0d-8c84d49e4889";
const GOOGLE_CLIENT_ID = "79359271791-9vlm6a8gmtbbv5vpa17frd568le3srfl.apps.googleusercontent.com";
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
  "thai-trial": { title: "Free Thai Trial (1 Lesson)", course: "thai", lessons: 1, price: 0, is_trial: true },
  "thai-8": { title: "8 Thai Lessons Package", course: "thai", lessons: 8, price: 4490, is_trial: false },
  "thai-16": { title: "16 Thai Lessons Package", course: "thai", lessons: 16, price: 8880, is_trial: false },
  "english-trial": { title: "Free English Trial (1 Lesson)", course: "english", lessons: 1, price: 0, is_trial: true },
  "english-8": { title: "8 English Lessons Package", course: "english", lessons: 8, price: 3690, is_trial: false },
  "english-16": { title: "16 English Lessons Package", course: "english", lessons: 16, price: 7380, is_trial: false },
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

async function sendEmails(env, subject, payload) {
  const deliveries = [];
  const errors = [];
  const { html, text } = formatNotificationEmail(subject, payload);
  const fromAddr = "bookings@speakolanguages.com";

  if (env && env.EMAIL && typeof env.EMAIL.send === "function") {
    for (const target of NOTIFY_EMAILS) {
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
    const remaining = NOTIFY_EMAILS.filter((t) => !deliveries.some((d) => d.to === t));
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

  if (errors.length) console.error("Email send partial/errors:", JSON.stringify({ deliveries, errors }));
  return {
    sent: deliveries.length > 0,
    deliveries,
    errors,
    email_payload: deliveries.length > 0 ? null : { subject, ...payload },
  };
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
  const payLabel = pkg.price === 0 && method !== "Admin Assigned" ? "Free Trial" : method;
  await db
    .prepare(
      `INSERT INTO transactions (id, invoice_no, student_id, student_name, student_email, package_id, package_title,
                                 course_type, lessons_added, amount_thb, payment_method, status, created_at, updated_at)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 'paid', ?, ?)`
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
      pkg.price,
      payLabel,
      nowStr(),
      ts
    )
    .run();

  const creditSql =
    pkg.course === "thai"
      ? "UPDATE users SET thai_credits = thai_credits + ?, updated_at = ? WHERE id = ?"
      : "UPDATE users SET english_credits = english_credits + ?, updated_at = ? WHERE id = ?";
  await db.prepare(creditSql).bind(pkg.lessons, ts, student.id).run();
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
  await db
    .prepare(
      `INSERT INTO transactions (id, invoice_no, student_id, student_name, student_email, package_id, package_title,
                                 course_type, lessons_added, amount_thb, payment_method, status, created_at, updated_at)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 'pending_payment', ?, ?)`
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
      pkg.price,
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

async function handleApi(apiPath, method, request, env, ctx) {
  const db = env.DB;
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

  const me = await getSessionUser(db, request);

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
      out.users = uRows.map(pubUser);
      out.bookings = (await db.prepare("SELECT * FROM bookings ORDER BY date_str, time_slot").all()).results || [];
      out.transactions = (await db.prepare("SELECT * FROM transactions ORDER BY created_at DESC").all()).results || [];
      out.notifications = (await db.prepare("SELECT * FROM notifications ORDER BY created_at DESC LIMIT 200").all()).results || [];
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
    const txId = await addPackageRequest(db, me, packageId, "Pending Admin Payment");
    const emailRes = await sendEmails(
      env,
      `[Speako Package Booking] ${me.name} – ${pkg.title} (฿${pkg.price.toLocaleString("en-US")} THB)`,
      {
        "Student Name": me.name,
        "Student Email": me.email,
        "Student Phone": me.phone || "Not provided",
        "Package Requested": pkg.title,
        Course: COURSE_TITLES[pkg.course],
        "Credits to Grant": `+${pkg.lessons} ${pkg.course[0].toUpperCase() + pkg.course.slice(1)} lessons`,
        "Package Fee": `฿${pkg.price.toLocaleString("en-US")} THB`,
        "Action Required": "Contact student to continue with fees & payment, then grant credits in Speako Admin Portal.",
        "Requested At": nowStr(),
      }
    );
    await addNotification(
      db,
      "purchase",
      `Package booking request: ${me.name} · ${pkg.title}`,
      `${me.name} (${me.email}) requested ${pkg.title} (฿${pkg.price.toLocaleString("en-US")} THB · +${pkg.lessons} lessons). Please contact student for fees & payment, then grant credits in Admin.`,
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
    let pendingPayment = false;
    let paymentStatus = "";
    const ts = nowIso();
    const courseLabel = courseId[0].toUpperCase() + courseId.slice(1);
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
        paymentStatus = `Pending Fees & Payment — Requested ${requestedPkg.title} (฿${requestedPkg.price.toLocaleString("en-US")} THB · +${requestedPkg.lessons} lessons). Contact student for payment, then grant credits in Admin.`;
      } else {
        paymentStatus = "Pending Fees & Payment (0 credits) — Contact student for fees & payment, then grant credits in Admin.";
      }
    }

    const bkId = `bk-${randomHex(4)}`;
    await db
      .prepare(
        `INSERT INTO bookings (id, student_id, student_name, student_email, teacher_id, teacher_name, course_id,
                               course_title, lesson_number, lesson_title, date_str, time_slot, timezone, status,
                               meeting_link, student_notes, teacher_feedback, homework_status, created_at, updated_at)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 'confirmed', ?, ?, '', 'pending', ?, ?)`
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
        `https://meet.speako.live/${bkId}`,
        String(data.student_notes || ""),
        nowStr(),
        ts
      )
      .run();

    const who = role === "student" ? "booked" : `was scheduled by ${me.name} for`;
    const emailRes = await sendEmails(
      env,
      `[Speako Booking] ${student.name} – Lesson ${lessonNumber}: ${lessonTitle} (${dateStr} ${timeSlot})`,
      {
        "Student Name": student.name,
        "Student Email": student.email,
        "Student Phone": student.phone || "Not provided",
        Teacher: teacher.name,
        Course: COURSE_TITLES[courseId],
        Lesson: `Lesson ${lessonNumber}: ${lessonTitle}`,
        Date: dateStr,
        Time: `${timeSlot} (Thailand GMT+7)`,
        "Payment & Credits": paymentStatus,
        "Student Notes": data.student_notes || "None",
        "Booked By": me.name,
      }
    );
    await addNotification(
      db,
      "booking",
      `New class: ${student.name} · ${dateStr} ${timeSlot}`,
      `${student.name} (${student.email}) ${who} Lesson ${lessonNumber}: ${lessonTitle} (${courseLabel}) with ${teacher.name} on ${dateStr} at ${timeSlot}. [${paymentStatus}]`,
      student,
      bkId,
      deliveredLabel(emailRes)
    );

    const updated = await db.prepare("SELECT * FROM users WHERE id = ?").bind(student.id).first();
    const bk = await db.prepare("SELECT * FROM bookings WHERE id = ?").bind(bkId).first();
    return {
      booking: bk,
      user: pubUser(updated),
      pending_payment: pendingPayment,
      payment_status: paymentStatus,
      emailed_to: emailRes.deliveries.map((d) => d.to),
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
      if (bk.student_id !== me.id || action !== "cancel") {
        throw new ApiError(403, "You can only cancel your own upcoming classes.");
      }
    } else if (me.role === "teacher") {
      if (bk.teacher_id !== (me.teacher_id || LEAD_TEACHER_ID)) {
        throw new ApiError(403, "This class belongs to another teacher.");
      }
    }

    const student = await db.prepare("SELECT * FROM users WHERE id = ?").bind(bk.student_id).first();
    const ts = nowIso();
    let emailRes = null;

    if (action === "cancel") {
      if (bk.status !== "confirmed") throw new ApiError(400, "Only upcoming classes can be cancelled.");
      await db.prepare("UPDATE bookings SET status = 'cancelled', updated_at = ? WHERE id = ?").bind(ts, bk.id).run();
      if (student) {
        const curCredits = Number(bk.course_id === "thai" ? student.thai_credits : student.english_credits) || 0;
        if (curCredits > 0) {
          const refSql =
            bk.course_id === "thai"
              ? "UPDATE users SET thai_credits = thai_credits + 1, updated_at = ? WHERE id = ?"
              : "UPDATE users SET english_credits = english_credits + 1, updated_at = ? WHERE id = ?";
          await db.prepare(refSql).bind(ts, bk.student_id).run();
        }
      }
      const by = me.role === "student" ? "the student" : me.name;
      if (me.role === "student") {
        emailRes = await sendEmails(
          env,
          `[Speako Cancellation] ${bk.student_name} – ${bk.lesson_title} (${bk.date_str} ${bk.time_slot})`,
          {
            "Student Name": bk.student_name,
            "Student Email": bk.student_email,
            Lesson: bk.lesson_title,
            Date: bk.date_str,
            Time: bk.time_slot,
            Note: "Cancelled by student.",
          }
        );
      }
      await addNotification(
        db,
        "cancel",
        `Class cancelled: ${bk.student_name}`,
        `${bk.lesson_title} on ${bk.date_str} at ${bk.time_slot} was cancelled by ${by}.`,
        student,
        bk.id,
        emailRes ? deliveredLabel(emailRes) : null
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
        await db.prepare(incOld).bind(ts, bk.student_id).run();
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

      if (newDate !== bk.date_str || newTime !== bk.time_slot) {
        await addNotification(
          db,
          "reschedule",
          `Class rescheduled: ${bk.student_name}`,
          `${newTitle} moved to ${newDate} at ${newTime} by ${me.name}.`,
          student,
          bk.id
        );
      }
    } else {
      throw new ApiError(400, "Unknown action.");
    }

    const updated = await db.prepare("SELECT * FROM bookings WHERE id = ?").bind(bk.id).first();
    return {
      booking: updated,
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
      const addSql =
        tx.course_type === "thai"
          ? "UPDATE users SET thai_credits = thai_credits + ?, updated_at = ? WHERE id = ?"
          : "UPDATE users SET english_credits = english_credits + ?, updated_at = ? WHERE id = ?";
      await db.prepare(addSql).bind(Number(tx.lessons_added || 0), ts, tx.student_id).run();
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
        const addSql =
          pkg.course === "thai"
            ? "UPDATE users SET thai_credits = thai_credits + ?, updated_at = ? WHERE id = ?"
            : "UPDATE users SET english_credits = english_credits + ?, updated_at = ? WHERE id = ?";
        await db.prepare(addSql).bind(pkg.lessons, ts, uid).run();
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
