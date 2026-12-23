/* ==========================================================================
   BUBTDC Event Tickets — shared helpers (NO Firebase SDK imports)
   Used by the standalone pages (register.html, scan.html), by the main
   website and by the Admin dashboard, so every part speaks the same format.
   ========================================================================== */

export const FIREBASE_CONFIG = {
  apiKey: "AIzaSyBiAFV0_5-aIe6sISALA7S2X0H1i1ChRM0",
  authDomain: "bubt-dc-portal.firebaseapp.com",
  projectId: "bubt-dc-portal",
  storageBucket: "bubt-dc-portal.firebasestorage.app",
  messagingSenderId: "264749246353",
  appId: "1:264749246353:web:1f36f4c06e78fb347f5c30"
};
export const FIREBASE_SDK = "https://www.gstatic.com/firebasejs/10.8.0/";

/* ---------------------------------------------------------------- collections */
export const COL = {
  config: "eventRegConfig",
  tickets: "eventTickets",
  counters: "eventRegCounters",
  dedupe: "eventRegDedupe",
  scanners: "scannerAccess",
  enroll: "enrollCodes"
};

/* ------------------------------------------------------------------ roles */
export const ROLES = [
  { key: "participant", label: "Participant", icon: "fa-microphone-lines", color: "#38a9e0",
    desc: "Register your debating team: Team Leader, 2 Debaters and a Team Representative.", approval: "auto" },
  { key: "core_adjudicator", label: "Core Adjudicator", icon: "fa-gavel", color: "#a78bfa",
    desc: "Member of the tournament\u2019s adjudication core.", approval: "manual" },
  { key: "invited_adjudicator", label: "Invited Adjudicator", icon: "fa-envelope-open-text", color: "#2dd4bf",
    desc: "Adjudicator invited by the organisers.", approval: "manual" },
  { key: "independent_adjudicator", label: "Independent Adjudicator", icon: "fa-scale-balanced", color: "#fbbf24",
    desc: "Apply to adjudicate independently.", approval: "manual" },
  { key: "volunteer", label: "Volunteer", icon: "fa-handshake-angle", color: "#34d399",
    desc: "Help the organising team run the event.", approval: "manual" },
  { key: "guest", label: "Guest", icon: "fa-user-tie", color: "#f472b6",
    desc: "Attend as a guest or observer.", approval: "manual" }
];
export const ROLE_MAP = Object.fromEntries(ROLES.map(r => [r.key, r]));
export const roleLabel = key => ROLE_MAP[key]?.label || key;
export const STATUS_LABEL = { pending: "Pending approval", confirmed: "Confirmed", rejected: "Rejected" };

/* ------------------------------------------------------------------ helpers */
export const sleep = ms => new Promise(resolve => setTimeout(resolve, ms));

export function esc(value) {
  return String(value ?? "").replace(/[&<>"']/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
}

export function el(tag, className, text) {
  const node = document.createElement(tag);
  if (className) node.className = className;
  if (text != null) node.textContent = text;
  return node;
}

const B32 = "ABCDEFGHIJKLMNOPQRSTUVWXYZ234567";
/** 24 chars x 5 bits = 120 bits of randomness. Used as the secret Firestore ticket ID. */
export function newTicketId() {
  const bytes = crypto.getRandomValues(new Uint8Array(24));
  let out = "";
  for (const b of bytes) out += B32[b % 32]; // 256 is divisible by 32, so no modulo bias
  return out;
}

const SC = "ABCDEFGHJKMNPQRSTVWXYZ23456789"; // no 0/O/1/I/L
/** Human-readable fallback code for manual entry at the desk, e.g. BDC-7K3M-9QX2 */
export function newShortCode() {
  const bytes = crypto.getRandomValues(new Uint8Array(8));
  const chars = Array.from(bytes, b => SC[b % SC.length]).join("");
  return "BDC-" + chars.slice(0, 4) + "-" + chars.slice(4);
}

export async function sha256Hex(text) {
  const buf = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(text));
  return Array.from(new Uint8Array(buf), b => b.toString(16).padStart(2, "0")).join("");
}
export const dedupeKey = async (eventId, email) =>
  (await sha256Hex(eventId + "|" + String(email).trim().toLowerCase())).slice(0, 40);

/* ----------------------------------------------------- scanner enrollment codes */
/*
 * A code looks like  BDS-K7M2-9QXT-4HNP-W3VD-8ZRC  (20 random characters = about 99 bits).
 * The Firestore document that stores it is named after the SHA-256 of the canonical
 * text, so the security rules can verify a code without anyone being able to list or guess it.
 */
const EC = "ABCDEFGHJKMNPQRSTUVWXYZ23456789"; // 31 characters, no 0/O/1/I/L
export function newEnrollCode() {
  let raw = "";
  while (raw.length < 20) {
    const bytes = crypto.getRandomValues(new Uint8Array(32));
    for (const b of bytes) {
      if (b < 248 && raw.length < 20) raw += EC[b % 31]; // 248 = 31 x 8: rejection sampling, no bias
    }
  }
  return "BDS-" + raw.match(/.{4}/g).join("-");
}
/** Accepts a typed / pasted code or a full enrollment link. Returns the canonical code or "" if invalid. */
export function canonicalEnrollCode(input) {
  let text = String(input || "").trim();
  const fromLink = text.match(/enroll=([^&\s]+)/i);
  if (fromLink) { try { text = decodeURIComponent(fromLink[1]); } catch (_) { text = fromLink[1]; } }
  let raw = text.toUpperCase().replace(/[^A-Z0-9]/g, "");
  if (raw.startsWith("BDS")) raw = raw.slice(3);
  if (raw.length !== 20 || [...raw].some(c => !EC.includes(c))) return "";
  return "BDS-" + raw.match(/.{4}/g).join("-");
}
export const enrollCodeHash = code => sha256Hex(canonicalEnrollCode(code));

/* ----------------------------------------------------------------------- links */
/** Folder URL of the current page, with a trailing slash. All site links are built from this. */
export const siteBase = () => new URL("./", document.baseURI).href;
export const ticketLink = id => siteBase() + "register.html#ticket=" + id;
export const registerLink = (eventId, role) =>
  siteBase() + "register.html?event=" + encodeURIComponent(eventId) + (role ? "&role=" + encodeURIComponent(role) : "");
export const scannerLink = () => siteBase() + "scan.html";
export const enrollLink = code => siteBase() + "scan.html#enroll=" + encodeURIComponent(code);

/** Accepts a scanned QR payload (URL or bare ID) or a typed short code. */
export function parseScan(raw) {
  const text = String(raw || "").trim();
  const url = text.match(/#ticket=([A-Z2-7]{24})/);
  if (url) return { type: "id", value: url[1] };
  if (/^[A-Z2-7]{24}$/.test(text)) return { type: "id", value: text };
  const short = text.toUpperCase().replace(/\s+/g, "").match(/^(?:BDC-?)?([A-Z0-9]{4})-?([A-Z0-9]{4})$/);
  if (short) return { type: "short", value: "BDC-" + short[1] + "-" + short[2] };
  return null;
}

export function formatDate(value) {
  if (!value) return "";
  const d = /^\d{4}-\d{2}-\d{2}$/.test(String(value)) ? new Date(value + "T00:00:00") : new Date(value);
  if (Number.isNaN(d.getTime())) return String(value);
  return d.toLocaleDateString("en-GB", { weekday: "short", day: "numeric", month: "short", year: "numeric" });
}
export function formatDateTime(ms) {
  if (!ms) return "";
  return new Date(ms).toLocaleString("en-GB", { timeZone: "Asia/Dhaka", day: "numeric", month: "short", hour: "numeric", minute: "2-digit", hour12: true });
}

/* --------------------------------------------------- tickets saved on a device */
const SAVED_KEY = "bubtdc_my_tickets_v1";
export function getSavedTickets() {
  try { const list = JSON.parse(localStorage.getItem(SAVED_KEY) || "[]"); return Array.isArray(list) ? list : []; } catch (_) { return []; }
}
export function saveTicketLocally(info) {
  try {
    const list = getSavedTickets().filter(t => t.id !== info.id);
    list.unshift({ id: info.id, event_id: info.event_id, event_title: info.event_title, role: info.role, name: info.name, email: info.email });
    localStorage.setItem(SAVED_KEY, JSON.stringify(list.slice(0, 20)));
  } catch (_) {}
}

/* ------------------------------------------------------------------- QR code */
/* Local copies first (fast, work with a weak network on event day), CDN only as a fallback. */
const QR_SOURCES = [
  "assets/vendor/qrcode.min.js",
  "https://cdn.jsdelivr.net/npm/qrcode-generator@1.4.4/qrcode.js",
  "https://cdnjs.cloudflare.com/ajax/libs/qrcode-generator/1.4.4/qrcode.min.js"
];
const JSQR_SOURCES = [
  "assets/vendor/jsQR.min.js",
  "https://cdn.jsdelivr.net/npm/jsqr@1.4.0/dist/jsQR.js",
  "https://cdnjs.cloudflare.com/ajax/libs/jsQR/1.4.0/jsQR.min.js"
];
export function loadScript(src) {
  return new Promise((resolve, reject) => {
    const s = document.createElement("script");
    s.src = src; s.async = true;
    s.onload = resolve; s.onerror = () => { s.remove(); reject(new Error("load failed: " + src)); };
    document.head.appendChild(s);
  });
}
async function loadFirst(sources, test) {
  if (test()) return true;
  for (const src of sources) {
    try { await loadScript(src); if (test()) return true; } catch (_) {}
  }
  return false;
}
export const loadQrGenerator = () => loadFirst(QR_SOURCES, () => typeof window.qrcode === "function");
export const loadJsQr = () => loadFirst(JSQR_SOURCES, () => typeof window.jsQR === "function");

/** Draws a QR code for `text` onto ctx inside the square (x, y, size). Returns false if the library is unavailable. */
export async function drawQr(ctx, text, x, y, size, opts = {}) {
  if (!(await loadQrGenerator())) return false;
  const qr = window.qrcode(0, "M");
  qr.addData(text);
  qr.make();
  const n = qr.getModuleCount();
  const margin = opts.margin ?? 2;
  const cell = size / (n + margin * 2);
  ctx.fillStyle = opts.bg || "#ffffff";
  ctx.fillRect(x, y, size, size);
  ctx.fillStyle = opts.fg || "#0b1220";
  for (let r = 0; r < n; r++) {
    for (let c = 0; c < n; c++) {
      if (qr.isDark(r, c)) ctx.fillRect(Math.round(x + (c + margin) * cell), Math.round(y + (r + margin) * cell), Math.ceil(cell), Math.ceil(cell));
    }
  }
  return true;
}

export async function qrCanvas(text, px = 280) {
  const canvas = document.createElement("canvas");
  canvas.width = canvas.height = px;
  canvas.className = "bdt-qr-canvas";
  const ok = await drawQr(canvas.getContext("2d"), text, 0, 0, px);
  return ok ? canvas : null;
}

/* ------------------------------------------------------------------ teams */
/**
 * A Participant ticket is one TEAM: Team Leader (the ticket's own name / email / phone / student_id fields),
 * two debaters and a Team Representative (stored in `extra`). Returns null for every other ticket.
 */
export function teamInfo(t) {
  const x = t && t.extra;
  if (!t || t.role !== "participant" || !x || !x.team_name) return null;
  const members = [
    { role: "Team Leader", name: t.name, phone: t.phone, student_id: t.student_id, email: t.email },
    { role: "Debater 1", name: x.debater_1_name, phone: x.debater_1_phone, student_id: x.debater_1_student_id, email: x.debater_1_email },
    { role: "Debater 2", name: x.debater_2_name, phone: x.debater_2_phone, student_id: x.debater_2_student_id, email: x.debater_2_email },
    { role: "Team Representative", name: x.rep_name, phone: x.rep_phone, student_id: "", email: x.rep_email, note: x.rep_role }
  ].filter(m => m.name);
  return { name: String(x.team_name), members };
}

/* ------------------------------------------------------------ branded QR code */
/*
 * The ticket QR carries exactly the same payload as before (the ticket link), so tickets that were
 * already issued and every scanner keep working. Only the drawing is different:
 *   - softly rounded, connected modules with a club-blue to club-purple gradient
 *   - purple dots inside the three finder eyes (the eyes keep square corners: strongly rounded eyes were
 *     the one style feature that made some scanners fail in testing)
 *   - the club logo in a round badge in the middle
 * The error-correction level is Q (25 % can be lost) and the logo hides only about 6 % of the modules, so the
 * code stays easy to scan (H would add ~20 % more, smaller modules and scan worse on small screens). For downloads the result is read back with jsQR as a safety net.
 */
export const BRAND_MARK_SRC = "assets/Logo/qr-mark.png";
export const BRAND_FULL_LOGO_SRC = "assets/Logo/logo-512.png";
export const QR_BRAND = { from: "#0d4a98", to: "#7a2f93", ring: "#8dc63f" };

export function loadImage(src) {
  return new Promise(resolve => {
    const img = new Image();
    img.onload = () => resolve(img);
    img.onerror = () => resolve(null);
    img.src = src;
  });
}
const imageCache = new Map();
export function loadImageCached(src) {
  if (!imageCache.has(src)) imageCache.set(src, loadImage(src).then(img => { if (!img) imageCache.delete(src); return img; }));
  return imageCache.get(src);
}
export const loadBrandMark = () => loadImageCached(BRAND_MARK_SRC);

/** Rounded-rectangle path with an individual radius per corner: radii = [topLeft, topRight, bottomRight, bottomLeft]. */
export function roundedPath(ctx, x, y, w, h, radii) {
  const [tl, tr, br, bl] = radii.map(r => Math.max(0, Math.min(r, w / 2, h / 2)));
  ctx.moveTo(x + tl, y);
  ctx.lineTo(x + w - tr, y);
  ctx.arcTo(x + w, y, x + w, y + tr, tr);
  ctx.lineTo(x + w, y + h - br);
  ctx.arcTo(x + w, y + h, x + w - br, y + h, br);
  ctx.lineTo(x + bl, y + h);
  ctx.arcTo(x, y + h, x, y + h - bl, bl);
  ctx.lineTo(x, y + tl);
  ctx.arcTo(x, y, x + tl, y, tl);
  ctx.closePath();
}

function paintBrandedQr(ctx, qr, x, y, size, opts, clearRatio, mark) {
  const n = qr.getModuleCount();
  const margin = opts.margin ?? 3;
  const cell = size / (n + margin * 2);
  const ox = x + margin * cell, oy = y + margin * cell;
  const grid = n * cell;
  const bg = opts.bg || "#ffffff";

  // card
  ctx.save();
  ctx.fillStyle = bg;
  ctx.beginPath(); const card = size * 0.05; roundedPath(ctx, x, y, size, size, [card, card, card, card]); ctx.fill();

  const grad = ctx.createLinearGradient(ox, oy, ox + grid, oy + grid);
  grad.addColorStop(0, QR_BRAND.from); grad.addColorStop(1, opts.solid ? QR_BRAND.from : QR_BRAND.to);

  const cx = n / 2, cy = n / 2;
  const clearR = clearRatio > 0 ? (clearRatio * n) / 2 + 0.7 : 0;   // modules removed behind the logo badge
  const inClear = (r, c) => clearR > 0 && (c + 0.5 - cx) ** 2 + (r + 0.5 - cy) ** 2 <= clearR * clearR;
  const inEye = (r, c) => (r < 7 && c < 7) || (r < 7 && c >= n - 7) || (r >= n - 7 && c < 7);
  const dark = (r, c) => r >= 0 && c >= 0 && r < n && c < n && qr.isDark(r, c) && !inClear(r, c);

  // data modules: rounded where they stand alone, joined to neighbours otherwise
  ctx.fillStyle = grad;
  ctx.beginPath();
  const rad = cell * (opts.dotRound ?? 0.28);
  for (let r = 0; r < n; r++) {
    for (let c = 0; c < n; c++) {
      if (inEye(r, c) || !dark(r, c)) continue;
      const up = dark(r - 1, c), down = dark(r + 1, c), left = dark(r, c - 1), right = dark(r, c + 1);
      const px = ox + c * cell, py = oy + r * cell;
      const w = cell + (right ? 0.5 : 0), h = cell + (down ? 0.5 : 0);   // tiny overlap hides hairline seams
      roundedPath(ctx, px, py, w, h, [!up && !left ? rad : 0, !up && !right ? rad : 0, !down && !right ? rad : 0, !down && !left ? rad : 0]);
    }
  }
  ctx.fill();

  // finder eyes
  [[0, 0], [0, n - 7], [n - 7, 0]].forEach(([r0, c0]) => {
    const ex = ox + c0 * cell, ey = oy + r0 * cell;
    ctx.fillStyle = grad; ctx.beginPath(); roundedPath(ctx, ex, ey, 7 * cell, 7 * cell, Array(4).fill((opts.eyeRound ?? 0) * cell)); ctx.fill();
    ctx.fillStyle = bg; ctx.beginPath(); roundedPath(ctx, ex + cell, ey + cell, 5 * cell, 5 * cell, Array(4).fill((opts.eyeRound ?? 0) * 0.7 * cell)); ctx.fill();
    ctx.fillStyle = QR_BRAND.to; ctx.beginPath(); roundedPath(ctx, ex + 2 * cell, ey + 2 * cell, 3 * cell, 3 * cell, Array(4).fill((opts.eyeDot ?? 0.3) * cell)); ctx.fill();
  });

  // logo badge
  if (mark && clearRatio > 0) {
    const D = clearRatio * n * cell, mx = ox + grid / 2, my = oy + grid / 2;
    const ring = Math.max(2, cell * 0.38);
    ctx.fillStyle = "#ffffff"; ctx.beginPath(); ctx.arc(mx, my, D / 2 + ring * 0.2, 0, Math.PI * 2); ctx.fill();
    const rg = ctx.createLinearGradient(mx - D / 2, my - D / 2, mx + D / 2, my + D / 2);
    rg.addColorStop(0, QR_BRAND.from); rg.addColorStop(0.5, QR_BRAND.ring); rg.addColorStop(1, QR_BRAND.to);
    ctx.strokeStyle = rg; ctx.lineWidth = ring; ctx.beginPath(); ctx.arc(mx, my, D / 2 - ring / 2, 0, Math.PI * 2); ctx.stroke();
    const inner = D - ring * 2;
    ctx.save();
    ctx.beginPath(); ctx.arc(mx, my, inner / 2, 0, Math.PI * 2); ctx.clip();
    const s = inner * 0.93;
    ctx.drawImage(mark, mx - s / 2, my - s / 2, s, s);
    ctx.restore();
  }
  ctx.restore();
}

/** Reads the drawn QR back with jsQR. Resolves true when it decodes to exactly `text`. */
async function qrReadsBack(ctx, x, y, size, text) {
  try {
    if (!(await loadJsQr())) return true;           // no reader available: nothing to check against
    const img = ctx.getImageData(Math.round(x), Math.round(y), Math.round(size), Math.round(size));
    const hit = window.jsQR(img.data, img.width, img.height, { inversionAttempts: "dontInvert" });
    return !!hit && hit.data === text;
  } catch (_) { return true; }                       // tainted canvas etc. - keep what we drew
}

/**
 * Draws the club-branded QR for `text` into the square (x, y, size). Returns false if the QR library is
 * unavailable. opts: { verify, logo, bg, margin }.  verify = read the result back and fall back to a
 * smaller logo (or none) if it ever fails to decode.
 */
export async function drawBrandedQr(ctx, text, x, y, size, opts = {}) {
  if (!(await loadQrGenerator())) return false;
  const mark = opts.logo === false ? null : await loadBrandMark();
  const attempts = mark ? [opts.logoSize ?? 0.26, 0.2, 0] : [0];
  for (let i = 0; i < attempts.length; i++) {
    const clear = attempts[i];
    const qr = window.qrcode(0, opts.level || "Q");
    qr.addData(text); qr.make();
    paintBrandedQr(ctx, qr, x, y, size, opts, clear, mark);
    if (!opts.verify || i === attempts.length - 1) return true;
    if (await qrReadsBack(ctx, x, y, size, text)) return true;
  }
  return true;
}

export async function brandedQrCanvas(text, px = 640, opts = {}) {
  const canvas = document.createElement("canvas");
  canvas.width = canvas.height = px;
  canvas.className = "bdt-qr-canvas";
  const ok = await drawBrandedQr(canvas.getContext("2d"), text, 0, 0, px, opts);
  return ok ? canvas : null;
}

/* ----------------------------------------------------- Firestore over plain HTTPS */
/*
 * Reading a public document through the REST API needs no SDK, so a page can show
 * real data a fraction of a second after it opens. The SDK is only needed to write.
 */
const DOC_ROOT = `projects/${FIREBASE_CONFIG.projectId}/databases/(default)/documents`;
const REST_BASE = `https://firestore.googleapis.com/v1/${DOC_ROOT}`;

export function decodeValue(v) {
  if (!v || typeof v !== "object") return null;
  if ("stringValue" in v) return v.stringValue;
  if ("integerValue" in v) return Number(v.integerValue);
  if ("doubleValue" in v) return Number(v.doubleValue);
  if ("booleanValue" in v) return v.booleanValue;
  if ("timestampValue" in v) return Date.parse(v.timestampValue) || null;
  if ("mapValue" in v) return decodeFields(v.mapValue.fields || {});
  if ("arrayValue" in v) return (v.arrayValue.values || []).map(decodeValue);
  return null; // nullValue, geoPoint, reference...
}
export function decodeFields(fields) {
  const out = {};
  for (const k of Object.keys(fields || {})) out[k] = decodeValue(fields[k]);
  return out;
}

function withTimeout(ms) {
  const ctrl = new AbortController();
  const timer = setTimeout(() => ctrl.abort(), ms);
  return { signal: ctrl.signal, done: () => clearTimeout(timer) };
}

/** Reads one document. Resolves to its data, or null when it does not exist. Rejects on network / permission errors. */
export async function restGetDoc(path, timeoutMs = 9000) {
  const t = withTimeout(timeoutMs);
  try {
    const res = await fetch(`${REST_BASE}/${path}?key=${FIREBASE_CONFIG.apiKey}`, { signal: t.signal });
    if (res.status === 404) return null;
    if (!res.ok) throw new Error("REST " + res.status);
    const json = await res.json();
    return decodeFields(json.fields || {});
  } finally { t.done(); }
}

/** Reads several documents in ONE round trip. Resolves to a Map(path -> data | null). */
export async function restBatchGet(paths, timeoutMs = 9000) {
  const t = withTimeout(timeoutMs);
  try {
    const res = await fetch(`https://firestore.googleapis.com/v1/${DOC_ROOT}:batchGet?key=${FIREBASE_CONFIG.apiKey}`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ documents: paths.map(p => `${DOC_ROOT}/${p}`) }),
      signal: t.signal
    });
    if (!res.ok) throw new Error("REST " + res.status);
    return parseBatchGet(await res.json());
  } finally { t.done(); }
}
export function parseBatchGet(json) {
  const out = new Map();
  for (const item of Array.isArray(json) ? json : []) {
    if (item.found) out.set(item.found.name.split("/documents/")[1], decodeFields(item.found.fields || {}));
    else if (item.missing) out.set(item.missing.split("/documents/")[1], null);
  }
  return out;
}
