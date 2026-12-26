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
    desc: "Register your team: 1 team leader, 2 debaters and a team representative.", approval: "auto" },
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

/** Plain black-on-white QR (fallback). Draws inside the square (x, y, size). Returns false if the library is unavailable. */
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

/* ---------------------------------------------------- club-branded QR code */
/*
 * Same data as a normal QR code, dressed in the club's colours: rounded modules with a navy -> blue
 * gradient, custom finder squares and the club logo in the middle.
 * Error correction is level H (30 %) and the logo hides only ~5 % of the code, so every phone camera and
 * the scanner still read it with a wide safety margin.
 */
const LOGO_URL = "assets/Logo/logo-192.png";
let logoPromise = null;
export function loadLogo() {
  if (!logoPromise) {
    logoPromise = new Promise(resolve => {
      const img = new Image();
      img.onload = () => resolve(img);
      img.onerror = () => resolve(null);
      img.src = new URL(LOGO_URL, document.baseURI).href;
    });
  }
  return logoPromise;
}

function roundRectPath(ctx, x, y, w, h, r) {
  r = Math.min(r, w / 2, h / 2);
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}

export async function drawBrandQr(ctx, text, x, y, size, opts = {}) {
  if (!(await loadQrGenerator())) return false;
  const qr = window.qrcode(0, "H");
  qr.addData(text);
  qr.make();
  const n = qr.getModuleCount();
  const margin = opts.margin ?? 2;
  const cell = size / (n + margin * 2);
  const ox = x + margin * cell, oy = y + margin * cell;
  const DARK = opts.dark || "#0a2540", MID = opts.mid || "#0a6aa8";

  ctx.fillStyle = opts.bg || "#ffffff";
  ctx.fillRect(x, y, size, size);

  const grad = ctx.createLinearGradient(ox, oy, ox + n * cell, oy + n * cell);
  grad.addColorStop(0, DARK); grad.addColorStop(1, MID);

  // keep the middle free for the logo
  const withLogo = opts.logo !== false;
  const zone = withLogo ? Math.ceil(n * 0.2) : 0;           // modules
  const lo = Math.floor((n - zone) / 2), hi = lo + zone;     // [lo, hi)
  const inLogo = (r, c) => withLogo && r >= lo && r < hi && c >= lo && c < hi;
  const inFinder = (r, c) => (r < 7 && c < 7) || (r < 7 && c >= n - 7) || (r >= n - 7 && c < 7);

  // data modules: slightly inset rounded squares
  ctx.fillStyle = grad;
  const inset = cell * 0.06, rad = cell * 0.32;
  for (let r = 0; r < n; r++) {
    for (let c = 0; c < n; c++) {
      if (!qr.isDark(r, c) || inFinder(r, c) || inLogo(r, c)) continue;
      roundRectPath(ctx, ox + c * cell + inset, oy + r * cell + inset, cell - inset * 2, cell - inset * 2, rad);
      ctx.fill();
    }
  }

  // finder squares: navy ring, white gap, blue core
  const finder = (r0, c0) => {
    const fx = ox + c0 * cell, fy = oy + r0 * cell;
    ctx.fillStyle = DARK; roundRectPath(ctx, fx, fy, 7 * cell, 7 * cell, cell * 2); ctx.fill();
    ctx.fillStyle = opts.bg || "#ffffff"; roundRectPath(ctx, fx + cell, fy + cell, 5 * cell, 5 * cell, cell * 1.4); ctx.fill();
    ctx.fillStyle = MID; roundRectPath(ctx, fx + 2 * cell, fy + 2 * cell, 3 * cell, 3 * cell, cell * 0.9); ctx.fill();
  };
  finder(0, 0); finder(0, n - 7); finder(n - 7, 0);

  // logo badge
  if (withLogo) {
    const img = await loadLogo();
    const zs = zone * cell, zx = ox + lo * cell, zy = oy + lo * cell;
    const cx = zx + zs / 2, cy = zy + zs / 2, rr = zs / 2;
    ctx.fillStyle = "#ffffff"; ctx.beginPath(); ctx.arc(cx, cy, rr, 0, Math.PI * 2); ctx.fill();
    ctx.lineWidth = Math.max(1, cell * 0.28); ctx.strokeStyle = grad; ctx.stroke();
    if (img) {
      ctx.save();
      ctx.beginPath(); ctx.arc(cx, cy, rr - cell * 0.35, 0, Math.PI * 2); ctx.clip();
      const side = (rr - cell * 0.35) * 2 * 1.04;
      ctx.drawImage(img, cx - side / 2, cy - side / 2, side, side);
      ctx.restore();
    }
  }
  return true;
}

export async function qrCanvas(text, px = 280, opts = {}) {
  const canvas = document.createElement("canvas");
  canvas.width = canvas.height = px;
  canvas.className = "bdt-qr-canvas";
  const ctx = canvas.getContext("2d");
  const ok = opts.plain ? await drawQr(ctx, text, 0, 0, px) : await drawBrandQr(ctx, text, 0, 0, px, opts);
  return ok ? canvas : null;
}

/* --------------------------------------- ticket details (team members etc.) */
/** Team members of a participant team ticket, in display order. Empty for individual tickets. */
export function teamMembers(t) {
  const e = t?.extra || {};
  if (!e.leader || typeof e.leader !== "object") return [];
  const out = [];
  const add = (label, m) => { if (m && typeof m === "object" && m.name) out.push({ label, ...m }); };
  add("Team Leader", e.leader);
  add("Debater", e.debater_2);
  add("Debater", e.debater_3);
  add("Team Representative", e.representative);
  return out;
}

/** [label, text] rows for the "extra" data of a ticket: simple answers plus one row per team member. */
export function extraEntries(t) {
  const e = t?.extra || {};
  const rows = [];
  const members = teamMembers(t);
  Object.entries(e).forEach(([k, v]) => {
    if (v && typeof v === "object") return;
    rows.push([k.replace(/_/g, " "), v]);
  });
  members.forEach((m, i) => {
    const label = m.label === "Debater" ? "Debater " + (i) : m.label;
    rows.push([label, [m.name, m.student_id && "ID " + m.student_id, m.phone, m.email, m.designation].filter(Boolean).join(" \u00b7 ")]);
  });
  return rows;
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
