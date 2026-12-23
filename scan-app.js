/* ==========================================================================
   BUBTDC — scan.html   (check-in scanner, separate from the main website)
   A volunteer's phone is enrolled ONCE with a code the admin generated
   (Admin Dashboard -> Registrations -> Scanner access). After that the phone
   opens straight into the scanner. Administrators and legacy scanner logins
   can still sign in with e-mail + password.
   The scanner uses its own Firebase app instance, so it never touches the
   member / admin login of the main website on the same phone.
   ========================================================================== */
import { initializeApp } from "https://www.gstatic.com/firebasejs/10.8.0/firebase-app.js";
import {
  getAuth, signInAnonymously, createUserWithEmailAndPassword, signInWithEmailAndPassword, signOut
} from "https://www.gstatic.com/firebasejs/10.8.0/firebase-auth.js";
import {
  getFirestore, doc, getDoc, getDocs, collection, onSnapshot, query, where, runTransaction, writeBatch, increment
} from "https://www.gstatic.com/firebasejs/10.8.0/firebase-firestore.js";
import {
  FIREBASE_CONFIG, COL, ROLES, ROLE_MAP, roleLabel, esc, parseScan, formatDateTime, canonicalEnrollCode, sha256Hex, loadJsQr, teamInfo
} from "./script-tickets-shared.js";

const fbApp = initializeApp(FIREBASE_CONFIG, "bubt-dc-scanner");
const auth = getAuth(fbApp);
const db = getFirestore(fbApp);

const $ = id => document.getElementById(id);
const root = $("root");

/* ------------------------------------------------------------------ icons */
const P = {
  bolt: '<path d="M13 2 3 14h9l-1 8 10-12h-9z"/>',
  check: '<circle cx="12" cy="12" r="10"/><path d="m9 12 2 2 4-4"/>',
  xcircle: '<circle cx="12" cy="12" r="10"/><path d="m15 9-6 6M9 9l6 6"/>',
  alert: '<path d="m21.73 18-8-14a2 2 0 0 0-3.48 0l-8 14A2 2 0 0 0 4 21h16a2 2 0 0 0 1.73-3z"/><path d="M12 9v4M12 17h.01"/>',
  history: '<path d="M3 12a9 9 0 1 0 3-6.7L3 8"/><path d="M3 3v5h5M12 7v5l3 2"/>',
  search: '<circle cx="11" cy="11" r="8"/><path d="m21 21-4.3-4.3"/>',
  logout: '<path d="M9 21H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h4M16 17l5-5-5-5M21 12H9"/>',
  camera: '<path d="M14.5 4h-5L7 7H4a2 2 0 0 0-2 2v9a2 2 0 0 0 2 2h16a2 2 0 0 0 2-2V9a2 2 0 0 0-2-2h-3z"/><circle cx="12" cy="13" r="3"/>',
  loader: '<path d="M21 12a9 9 0 1 1-6.219-8.56"/>'
};
const ic = (n, cls = "") => `<svg class="i ${cls}" viewBox="0 0 24 24" aria-hidden="true">${P[n] || ""}</svg>`;

let toastTimer = 0;
function toast(message, bad = false) {
  const t = $("toast");
  t.textContent = message; t.classList.toggle("bad", bad); t.classList.add("show");
  clearTimeout(toastTimer); toastTimer = setTimeout(() => t.classList.remove("show"), 3200);
}

/* ------------------------------------------------------------ access check */
/** Returns { state: "ok" | "none" | "revoked" | "expired" | "offline", staff? } */
async function resolveAccess() {
  try { await auth.authStateReady?.(); } catch (_) {}
  const user = auth.currentUser;
  if (!user) return { state: "none" };
  try {
    const adminSnap = await getDoc(doc(db, "admins", user.uid));
    if (adminSnap.exists()) {
      const a = adminSnap.data();
      if (a.active === true && ["admin", "administrator"].includes(a.role) && a.email === user.email) {
        return { state: "ok", staff: { kind: "admin", user, name: user.email || "Administrator" } };
      }
    }
  } catch (_) { /* not an admin, or offline: the scanner check below decides */ }
  try {
    const snap = await getDoc(doc(db, COL.scanners, user.uid));
    if (!snap.exists()) return { state: "none" };
    const d = snap.data();
    if (d.active !== true) return { state: "revoked" };
    if (d.expires_ms && Date.now() > d.expires_ms) return { state: "expired" };
    return { state: "ok", staff: { kind: "scanner", user, name: d.name || user.email || "Volunteer", expires: d.expires_ms || 0 } };
  } catch (error) {
    return { state: error?.code === "permission-denied" ? "none" : "offline" };
  }
}

/* --------------------------------------------------------------- enrollment */
function deviceLabel() {
  const ua = navigator.userAgent || "";
  const os = /Android/i.test(ua) ? "Android" : /iPhone|iPad|iPod/i.test(ua) ? "iPhone" : /Windows/i.test(ua) ? "Windows" : /Mac OS X/i.test(ua) ? "Mac" : /Linux/i.test(ua) ? "Linux" : "Device";
  const br = /Edg\//.test(ua) ? "Edge" : /OPR\/|Opera/.test(ua) ? "Opera" : /Firefox\//.test(ua) ? "Firefox" : /CriOS|Chrome\//.test(ua) ? "Chrome" : /Safari\//.test(ua) ? "Safari" : "Browser";
  return (os + " \u00b7 " + br).slice(0, 80);
}

/** Signs this phone in as an anonymous device account. Falls back to a throw-away account if Anonymous sign-in is off. */
async function signInDevice() {
  try { return (await signInAnonymously(auth)).user; }
  catch (error) {
    if (!["auth/operation-not-allowed", "auth/admin-restricted-operation"].includes(error?.code)) throw error;
    const rnd = Array.from(crypto.getRandomValues(new Uint8Array(12)), b => b.toString(16).padStart(2, "0")).join("");
    const pass = Array.from(crypto.getRandomValues(new Uint8Array(24)), b => b.toString(16).padStart(2, "0")).join("");
    return (await createUserWithEmailAndPassword(auth, `scanner-${rnd}@scanner.bubtdc.invalid`, pass)).user;
  }
}

async function enroll(codeInput, name) {
  const code = canonicalEnrollCode(codeInput);
  if (!code) return { ok: false, message: "That code doesn\u2019t look right. It starts with BDS and has 5 groups of 4 letters/numbers." };
  const cleanName = String(name || "").trim().replace(/\s+/g, " ");
  if (cleanName.length < 2) return { ok: false, message: "Please enter your name." };
  const hash = await sha256Hex(code);

  try {
    // If this phone still holds an old (revoked / expired / unknown) session, start fresh.
    if (auth.currentUser) {
      const existing = await resolveAccess();
      if (existing.state === "ok") return { ok: true, staff: existing.staff };
      await signOut(auth);
    }
    const user = await signInDevice();

    const codeSnap = await getDoc(doc(db, COL.enroll, hash));
    if (!codeSnap.exists()) { await signOut(auth).catch(() => {}); return { ok: false, message: "This code is not valid. Check it and try again." }; }
    const c = codeSnap.data();
    const now = Date.now();
    const fail = async message => { await signOut(auth).catch(() => {}); return { ok: false, message }; };
    if (c.active !== true) return fail("This code has been cancelled by the organisers.");
    if (c.expires_ms && now > c.expires_ms) return fail("This code has expired. Ask the organisers for a new one.");
    if ((c.used || 0) >= (c.max_uses || 1)) return fail("This code has already been used on the maximum number of phones.");

    const batch = writeBatch(db);
    batch.set(doc(db, COL.scanners, user.uid), {
      active: true, name: cleanName.slice(0, 60), device: deviceLabel(), code_hash: hash, code_label: String(c.label ?? ""),
      enrolled_via: "code", granted_at: now, expires_ms: Number(c.expires_ms) || 0
    });
    batch.update(doc(db, COL.enroll, hash), { used: increment(1), last_used_at: now });
    try { await batch.commit(); }
    catch (error) {
      await signOut(auth).catch(() => {});
      if (error?.code === "permission-denied") return { ok: false, message: "This code can\u2019t be used any more (expired, cancelled or already used). Ask the organisers for a new one." };
      throw error;
    }
    const after = await resolveAccess();
    if (after.state === "ok") return { ok: true, staff: after.staff };
    return { ok: false, message: "Enrolment was saved but access could not be confirmed. Please reload and try again." };
  } catch (error) {
    console.error("Enrol failed:", error);
    if (error?.code === "auth/network-request-failed" || error?.code === "unavailable") return { ok: false, message: "No connection. Check your internet and try again." };
    if (error?.code === "auth/too-many-requests") return { ok: false, message: "Too many attempts. Please wait a few minutes." };
    return { ok: false, message: "Something went wrong (" + (error?.code || "error") + "). Please try again." };
  }
}

async function emailSignIn(email, password) {
  try {
    await signOut(auth).catch(() => {});
    await signInWithEmailAndPassword(auth, email, password);
    const access = await resolveAccess();
    if (access.state === "ok") return { ok: true, staff: access.staff };
    await signOut(auth).catch(() => {});
    return { ok: false, message: access.state === "none" ? "This account is not an administrator or an approved scanner." : "This account\u2019s scanner access has ended." };
  } catch (error) {
    const code = error?.code || "";
    if (["auth/invalid-credential", "auth/wrong-password", "auth/user-not-found"].includes(code)) return { ok: false, message: "Incorrect email or password." };
    if (code === "auth/invalid-email") return { ok: false, message: "Please enter a valid email address." };
    if (code === "auth/too-many-requests") return { ok: false, message: "Too many attempts. Please wait a few minutes." };
    if (code === "auth/network-request-failed") return { ok: false, message: "No connection. Check your internet and try again." };
    return { ok: false, message: "Sign-in failed. Please try again." };
  }
}

/* ------------------------------------------------------------------ screens */
function showMessage(title, text, buttons = "") {
  root.innerHTML = `<div class="sc-enroll"><img class="sc-logo" src="assets/Logo/logo-96.png" alt="" width="72" height="72"><h1>${esc(title)}</h1><p class="sc-msg">${esc(text)}</p>${buttons}</div>`;
}

function formatCodeInput(value) {
  let raw = value.toUpperCase().replace(/[^A-Z0-9]/g, "");
  if (raw.startsWith("BDS")) raw = raw.slice(3);
  raw = raw.slice(0, 20);
  const groups = raw.match(/.{1,4}/g) || [];
  return raw ? "BDS-" + groups.join("-") : "";
}

function showEnroll(prefillCode = "", notice = "") {
  root.innerHTML = `<div class="sc-enroll">
    <img class="sc-logo" src="assets/Logo/logo-96.png" alt="" width="72" height="72">
    <h1>Check-in scanner</h1>
    <p class="lead">Set up this phone once with the enrollment code from the organisers.</p>
    <form class="sc-box" id="enroll-form" novalidate>
      ${notice ? `<div class="alert warn">${ic("alert")}<span>${esc(notice)}</span></div>` : ""}
      <div class="field"><label for="code">Enrollment code</label>
        <input id="code" class="code-input" inputmode="text" autocapitalize="characters" autocomplete="off" autocorrect="off" spellcheck="false" placeholder="BDS-XXXX-XXXX-XXXX-XXXX-XXXX" value="${esc(prefillCode)}"></div>
      <div class="field"><label for="who">Your name</label>
        <input id="who" autocomplete="name" maxlength="60" placeholder="So check-ins show who scanned"></div>
      <div class="alert" id="enroll-err" role="alert" hidden>${ic("alert")}<span></span></div>
      <button class="btn primary block" id="enroll-btn" type="submit">Enrol this phone</button>
    </form>
    <div class="sc-steps">
      <div><b>1</b><span>Get your code (or QR) from an organiser.</span></div>
      <div><b>2</b><span>Enter it with your name. You only do this once per phone.</span></div>
      <div><b>3</b><span>Allow the camera and scan tickets.</span></div>
    </div>
    <button type="button" class="sc-alt" id="alt-toggle">Sign in with email instead</button>
    <form class="sc-box" id="mail-form" hidden novalidate>
      <p class="sc-msg" style="max-width:none">For administrators and volunteers who were given an email login.</p>
      <div class="field"><label for="m-email">Email</label><input id="m-email" type="email" autocomplete="username" inputmode="email"></div>
      <div class="field"><label for="m-pass">Password</label><input id="m-pass" type="password" autocomplete="current-password"></div>
      <div class="alert" id="mail-err" role="alert" hidden>${ic("alert")}<span></span></div>
      <button class="btn block" type="submit">Sign in</button>
    </form>
  </div>`;

  const code = $("code");
  code.addEventListener("input", () => { code.value = formatCodeInput(code.value); });
  code.addEventListener("paste", () => setTimeout(() => { code.value = formatCodeInput(canonicalEnrollCode(code.value) || code.value); }, 0));
  if (prefillCode) $("who").focus(); else code.focus();

  const err = (id, message) => { const b = $(id); b.hidden = !message; b.querySelector("span").textContent = message || ""; };
  $("enroll-form").addEventListener("submit", async e => {
    e.preventDefault();
    err("enroll-err", "");
    const btn = $("enroll-btn");
    btn.disabled = true; btn.innerHTML = ic("loader", "spin") + " Enrolling\u2026";
    const result = await enroll(code.value, $("who").value);
    if (result.ok) { try { history.replaceState(null, "", location.pathname); } catch (_) {} startScanner(result.staff); }
    else { err("enroll-err", result.message); btn.disabled = false; btn.textContent = "Enrol this phone"; }
  });
  $("alt-toggle").addEventListener("click", () => { const f = $("mail-form"); f.hidden = !f.hidden; if (!f.hidden) $("m-email").focus(); });
  $("mail-form").addEventListener("submit", async e => {
    e.preventDefault();
    err("mail-err", "");
    const email = $("m-email").value.trim(), pass = $("m-pass").value;
    if (!email || !pass) { err("mail-err", "Enter your email and password."); return; }
    const btn = e.target.querySelector("button"); btn.disabled = true; btn.textContent = "Verifying\u2026";
    const result = await emailSignIn(email, pass);
    if (result.ok) startScanner(result.staff);
    else { err("mail-err", result.message); btn.disabled = false; btn.textContent = "Sign in"; }
  });
}

/* ======================================================================
   Scanner
   ====================================================================== */
let staff = null, stream = null, rafId = 0, lastTick = 0, detector = null, paused = false, wakeLock = null;
let lastCode = { value: "", at: 0 };
let unsubTickets = null, tickets = new Map(), events = [], selectedEvent = "", resumeTimer = 0, audioCtx = null;
const recent = [];

function beep(kind) {
  try {
    audioCtx = audioCtx || new (window.AudioContext || window.webkitAudioContext)();
    const plan = kind === "valid" ? [[880, 0, .12], [1320, .13, .16]] : kind === "warn" ? [[520, 0, .18]] : [[200, 0, .16], [160, .2, .22]];
    plan.forEach(([freq, offset, length]) => {
      const osc = audioCtx.createOscillator(), gain = audioCtx.createGain();
      osc.type = kind === "valid" ? "sine" : "square"; osc.frequency.value = freq; gain.gain.value = .12;
      osc.connect(gain); gain.connect(audioCtx.destination);
      osc.start(audioCtx.currentTime + offset); osc.stop(audioCtx.currentTime + offset + length);
    });
  } catch (_) {}
  try { navigator.vibrate?.(kind === "valid" ? 80 : [120, 60, 120]); } catch (_) {}
}

async function startScanner(who) {
  staff = who;
  try {
    const snap = await getDocs(collection(db, COL.config));
    events = snap.docs.map(d => ({ id: d.id, ...d.data() })).filter(e => e.enabled !== false)
      .sort((a, b) => String(b.event_date || "").localeCompare(String(a.event_date || "")));
  } catch (_) { events = []; }

  const stored = (() => { try { return localStorage.getItem("bubtdc_scan_event") || ""; } catch (_) { return ""; } })();
  const today = new Date().toLocaleDateString("en-CA", { timeZone: "Asia/Dhaka" });
  selectedEvent = events.find(e => e.id === stored)?.id
    || events.find(e => e.event_date === today)?.id
    || events.filter(e => String(e.event_date || "") >= today).sort((a, b) => String(a.event_date).localeCompare(String(b.event_date)))[0]?.id
    || events[0]?.id || "";

  const expiry = staff.expires ? " \u00b7 access until " + formatDateTime(staff.expires) : "";
  root.innerHTML = `<div class="sc-wrap">
    <header class="sc-top"><img src="assets/Logo/logo-96.png" alt="" width="36" height="36">
      <div class="sc-who"><b>Check-in</b><small>${esc(staff.name)}${esc(expiry)}</small></div>
      <button type="button" class="sc-out" id="signout">${ic("logout")} Sign out</button></header>
    <select class="sc-event" id="event" aria-label="Event">${events.length ? events.map(e => `<option value="${esc(e.id)}"${e.id === selectedEvent ? " selected" : ""}>${esc(e.event_title || e.id)}</option>`).join("") : "<option value=''>No events with registration</option>"}</select>
    <section class="sc-stats" id="stats" aria-live="polite"></section>
    <section class="stage" id="stage">
      <video id="video" playsinline muted></video>
      <div class="frame" aria-hidden="true"><i></i><i></i><i></i><i></i></div>
      <p class="hint" id="hint">Starting camera\u2026</p>
      <button type="button" class="torch" id="torch" hidden aria-label="Toggle flashlight">${ic("bolt")}</button>
      <div class="result" id="result" hidden></div>
    </section>
    <section class="sc-manual">
      <form id="manual" novalidate><input id="manual-input" type="search" placeholder="No camera? Type code (BDC-XXXX-XXXX), name, phone or email" autocomplete="off" aria-label="Manual search"><button class="btn primary" type="submit" aria-label="Find">${ic("search")}</button></form>
      <div class="matches" id="matches"></div>
    </section>
    <section class="sc-recent"><h3>Recent scans</h3><ul id="recent"></ul></section>
  </div>`;

  $("signout").addEventListener("click", async () => {
    if (!confirm("Sign out of the scanner on this phone? You will need a new enrollment code to scan again.")) return;
    stopCamera(); unsubTickets?.(); await signOut(auth).catch(() => {}); showEnroll();
  });
  $("event").addEventListener("change", e => {
    selectedEvent = e.target.value;
    try { localStorage.setItem("bubtdc_scan_event", selectedEvent); } catch (_) {}
    subscribeTickets();
  });
  $("manual").addEventListener("submit", e => { e.preventDefault(); manualSearch(); });
  $("matches").addEventListener("click", e => { const b = e.target.closest("[data-checkin]"); if (b) processTicket(b.dataset.checkin, "manual"); });
  renderRecent(); subscribeTickets(); startCamera(); keepAwake();
}

async function keepAwake() {
  try { wakeLock = await navigator.wakeLock?.request("screen"); } catch (_) {}
}
document.addEventListener("visibilitychange", () => { if (!document.hidden && staff) keepAwake(); });

function subscribeTickets() {
  unsubTickets?.(); unsubTickets = null; tickets = new Map(); renderStats();
  if (!selectedEvent) return;
  unsubTickets = onSnapshot(query(collection(db, COL.tickets), where("event_id", "==", selectedEvent)), snap => {
    tickets = new Map(snap.docs.map(d => [d.id, d.data()])); renderStats();
  }, async error => {
    const node = $("stats");
    if (!node) return;
    if (error?.code === "permission-denied") {
      const access = await resolveAccess();
      if (access.state === "expired" || access.state === "revoked") {
        stopCamera(); showMessage("Access ended", "Your scanner access has ended. Ask the organisers for a new enrollment code.",
          '<button class="btn primary" id="again">Enter a new code</button>');
        $("again").addEventListener("click", async () => { await signOut(auth).catch(() => {}); showEnroll(); });
        return;
      }
    }
    node.innerHTML = '<span class="sc-warn">Could not load the guest list. Scanning still works while you are online.</span>';
  });
}

function renderStats() {
  const node = $("stats");
  if (!node) return;
  let confirmed = 0, done = 0, pending = 0;
  const per = {};
  tickets.forEach(t => {
    if (t.status === "confirmed") { confirmed++; per[t.role] = per[t.role] || { c: 0, d: 0 }; per[t.role].c++; if (t.checked_in) { done++; per[t.role].d++; } }
    else if (t.status === "pending") pending++;
  });
  const pct = confirmed ? Math.round((done / confirmed) * 100) : 0;
  node.innerHTML = `<div class="sc-count"><strong>${done}</strong><span>of ${confirmed} checked in</span></div>
    <div class="sc-bar" role="progressbar" aria-valuenow="${pct}" aria-valuemin="0" aria-valuemax="100"><span style="width:${pct}%"></span></div>
    <div class="sc-roles">${ROLES.filter(r => per[r.key]).map(r => `<span style="--c:${r.color}">${esc(r.label)} <b>${per[r.key].d}/${per[r.key].c}</b></span>`).join("")}${pending ? `<span class="pend">Pending approval <b>${pending}</b></span>` : ""}</div>`;
}

/* -------------------------------------------------------------------- camera */
async function startCamera() {
  const video = $("video"), hint = $("hint");
  if (!video) return;
  if (!navigator.mediaDevices?.getUserMedia) { hint.textContent = "Camera is not available on this browser. Use the search box below."; return; }
  try {
    stream = await navigator.mediaDevices.getUserMedia({ video: { facingMode: { ideal: "environment" }, width: { ideal: 1280 }, height: { ideal: 720 } }, audio: false });
  } catch (error) {
    const denied = error?.name === "NotAllowedError";
    hint.textContent = denied ? "Camera permission was denied. Allow it in your browser settings, then tap here." : "Could not start the camera. Tap here to try again, or use the search box below.";
    hint.style.pointerEvents = "auto"; hint.style.cursor = "pointer";
    hint.onclick = () => { hint.onclick = null; hint.style.pointerEvents = ""; hint.textContent = "Starting camera\u2026"; startCamera(); };
    return;
  }
  if (!$("video")) { stopCamera(); return; }
  video.srcObject = stream;
  try { await video.play(); } catch (_) {}

  if ("BarcodeDetector" in window) { try { detector = new window.BarcodeDetector({ formats: ["qr_code"] }); } catch (_) { detector = null; } }
  if (!detector && !(await loadJsQr())) { hint.textContent = "The QR reader could not be loaded. Check your connection or use the search box below."; return; }
  hint.textContent = "Point the camera at the ticket QR code";

  const track = stream.getVideoTracks()[0];
  const torchBtn = $("torch");
  if (track?.getCapabilities?.().torch) {
    torchBtn.hidden = false;
    let on = false;
    torchBtn.onclick = async () => {
      on = !on;
      try { await track.applyConstraints({ advanced: [{ torch: on }] }); torchBtn.classList.toggle("on", on); } catch (_) { on = !on; }
    };
  }

  const canvas = document.createElement("canvas");
  const ctx = canvas.getContext("2d", { willReadFrequently: true });
  const loop = async ts => {
    rafId = requestAnimationFrame(loop);
    if (paused || ts - lastTick < 120 || video.readyState < 2) return;
    lastTick = ts;
    let value = "";
    try {
      if (detector) { value = (await detector.detect(video))[0]?.rawValue || ""; }
      else {
        const w = video.videoWidth, h = video.videoHeight;
        if (!w || !h) return;
        const scale = Math.min(1, 640 / w);
        canvas.width = Math.round(w * scale); canvas.height = Math.round(h * scale);
        ctx.drawImage(video, 0, 0, canvas.width, canvas.height);
        const img = ctx.getImageData(0, 0, canvas.width, canvas.height);
        value = window.jsQR(img.data, img.width, img.height, { inversionAttempts: "dontInvert" })?.data || "";
      }
    } catch (_) { return; }
    if (value) onScan(value);
  };
  rafId = requestAnimationFrame(loop);
}

function stopCamera() {
  cancelAnimationFrame(rafId); rafId = 0;
  stream?.getTracks().forEach(t => t.stop()); stream = null; detector = null;
  try { wakeLock?.release?.(); } catch (_) {} wakeLock = null;
}

function onScan(raw) {
  const now = Date.now();
  if (raw === lastCode.value && now - lastCode.at < 3000) return;
  lastCode = { value: raw, at: now };
  const parsed = parseScan(raw);
  if (!parsed) { showResult({ type: "invalid", title: "Not a BUBTDC ticket", detail: "This QR code is not an event ticket." }); return; }
  if (parsed.type === "id") processTicket(parsed.value, "qr"); else lookupShort(parsed.value);
}

/* ---------------------------------------------------------------- processing */
function lookupShort(code) {
  const hit = [...tickets.entries()].find(([, t]) => t.short_code === code);
  if (hit) { processTicket(hit[0], "manual"); return; }
  showResult({ type: "invalid", title: "Code not found", detail: "No ticket with code " + code + " for this event." });
}

async function processTicket(id, method) {
  if (!staff) return;
  if (!selectedEvent) { showResult({ type: "invalid", title: "Choose an event", detail: "Select the event at the top first." }); return; }
  paused = true;
  let outcome = null;
  try {
    await runTransaction(db, async tx => {
      const ref = doc(db, COL.tickets, id);
      const snap = await tx.get(ref);
      if (!snap.exists()) { outcome = { type: "invalid", title: "Invalid ticket", detail: "This ticket does not exist." }; return; }
      const t = snap.data();
      if (String(t.event_id) !== String(selectedEvent)) { outcome = { type: "invalid", title: "Wrong event", detail: "This ticket is for \u201c" + (t.event_title || "another event") + "\u201d.", t }; return; }
      if (t.status === "rejected") { outcome = { type: "invalid", title: "Registration rejected", detail: "This registration was not approved.", t }; return; }
      if (t.status !== "confirmed") { outcome = { type: "warn", title: "Not approved yet", detail: "This registration is still pending approval. Ask an organiser.", t }; return; }
      if (t.checked_in) { outcome = { type: "used", title: "Already checked in", detail: "Checked in " + formatDateTime(t.checked_in_at) + (t.checked_in_by_name ? " by " + t.checked_in_by_name : "") + ".", t }; return; }
      tx.update(ref, { checked_in: true, checked_in_at: Date.now(), checked_in_by: staff.user.uid, checked_in_by_name: staff.name, checked_in_method: method });
      outcome = { type: "valid", title: "Valid \u2014 welcome!", detail: "Checked in just now.", t };
    });
  } catch (error) {
    console.error("Check-in failed:", error);
    outcome = error?.code === "permission-denied"
      ? { type: "invalid", title: "No permission", detail: "Your scanner access may have ended. Ask the organisers." }
      : { type: "warn", title: "Connection problem", detail: "Could not reach the server. Check your internet and scan again." };
  }
  showResult(outcome || { type: "invalid", title: "Invalid ticket", detail: "" });
}

function showResult(r) {
  paused = true;
  const node = $("result");
  if (!node) return;
  const t = r.t;
  const role = t ? (ROLE_MAP[t.role] || { label: t.role }) : null;
  const icon = { valid: "check", used: "history", warn: "alert", invalid: "xcircle" }[r.type];
  node.className = "result is-" + r.type;
  node.hidden = false;
  node.innerHTML = `<div class="res-ic">${ic(icon)}</div><h2>${esc(r.title)}</h2>
    ${t ? (() => { const team = teamInfo(t); return `<div class="res-person"><strong>${esc(team ? team.name : t.name)}</strong><span class="res-role">${esc(role.label)}</span></div>${team ? `<div class="res-meta">${team.members.length} people \u00b7 ${esc(team.members.map(m => m.name.split(" ")[0]).join(", "))}</div>` : ""}<div class="res-meta">${esc(t.institution || "")}${t.short_code ? " \u00b7 " + esc(t.short_code) : ""}</div>`; })() : ""}
    <p>${esc(r.detail || "")}</p><button type="button" class="btn" id="next">Scan next</button>`;
  $("next").addEventListener("click", dismissResult);
  $("next").focus({ preventScroll: true });
  beep(r.type === "valid" ? "valid" : r.type === "invalid" ? "bad" : "warn");

  recent.unshift({ at: Date.now(), type: r.type, name: (t && (teamInfo(t)?.name || t.name)) || "\u2014", role: t ? roleLabel(t.role) : "", title: r.title });
  recent.length = Math.min(recent.length, 8);
  renderRecent();
  clearTimeout(resumeTimer);
  if (r.type === "valid") resumeTimer = setTimeout(dismissResult, 2600);
}

function dismissResult() {
  clearTimeout(resumeTimer);
  const node = $("result");
  if (node) node.hidden = true;
  lastCode = { value: "", at: Date.now() - 2000 };
  paused = false;
}

function renderRecent() {
  const list = $("recent");
  if (!list) return;
  const icon = { valid: "check", used: "history", warn: "alert", invalid: "xcircle" };
  list.innerHTML = recent.length
    ? recent.map(r => `<li class="is-${r.type}">${ic(icon[r.type])}<div><strong>${esc(r.name)}</strong><span>${esc(r.role ? r.role + " \u00b7 " : "")}${esc(r.title)}</span></div><time>${esc(new Date(r.at).toLocaleTimeString("en-GB", { hour: "2-digit", minute: "2-digit" }))}</time></li>`).join("")
    : '<li class="is-empty">No scans yet.</li>';
}

function manualSearch() {
  const input = $("manual-input"), box = $("matches");
  const text = input.value.trim();
  box.innerHTML = "";
  if (!text) return;
  const parsed = parseScan(text);
  if (parsed?.type === "id") { processTicket(parsed.value, "manual"); input.value = ""; return; }
  if (parsed?.type === "short") { lookupShort(parsed.value); input.value = ""; return; }

  const q = text.toLowerCase(), digits = q.replace(/\D/g, "");
  const matches = [...tickets.entries()].filter(([, t]) =>
    String(t.name || "").toLowerCase().includes(q) || String(t.email || "").toLowerCase().includes(q) ||
    [t.extra?.team_name, t.extra?.debater_1_name, t.extra?.debater_2_name, t.extra?.rep_name].some(v => String(v || "").toLowerCase().includes(q)) ||
    String(t.student_id || "").toLowerCase() === q || (digits.length >= 4 && String(t.phone || "").replace(/\D/g, "").includes(digits))
  ).slice(0, 6);
  if (!matches.length) { box.innerHTML = '<p class="none">No matching registration for this event.</p>'; return; }
  box.innerHTML = matches.map(([id, t]) => {
    const state = t.checked_in ? "<em>Checked in</em>" : t.status === "confirmed" ? "" : `<em class="wait">${esc(t.status)}</em>`;
    const can = t.status === "confirmed" && !t.checked_in;
    const team = teamInfo(t);
    return `<div class="match"><div><strong>${esc(team ? team.name : t.name)}</strong><span>${esc(roleLabel(t.role))}${team ? " \u00b7 " + team.members.length + " people" : ""} \u00b7 ${esc(t.short_code || "")}</span></div>${state}${can ? `<button type="button" class="btn primary" data-checkin="${esc(id)}">Check in</button>` : ""}</div>`;
  }).join("");
}

/* ------------------------------------------------------------------- start */
(async function boot() {
  const hashCode = (location.hash.match(/^#enroll=(.+)$/) || [])[1] || "";
  const prefill = hashCode ? (canonicalEnrollCode(decodeURIComponent(hashCode)) || "") : "";
  const access = await resolveAccess();
  if (access.state === "ok") { startScanner(access.staff); return; }
  if (access.state === "offline") {
    showMessage("You\u2019re offline", "Connect to the internet to open the scanner.", '<button class="btn primary" onclick="location.reload()">Try again</button>');
    return;
  }
  if (access.state === "expired" || access.state === "revoked") {
    showEnroll(prefill, access.state === "expired" ? "This phone\u2019s scanner access has expired. Enter a new code to continue." : "This phone\u2019s scanner access was cancelled. Enter a new code to continue.");
    return;
  }
  showEnroll(prefill);
})();
window.addEventListener("hashchange", () => { if (/^#enroll=/.test(location.hash) && !staff) location.reload(); });
