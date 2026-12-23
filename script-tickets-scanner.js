/* ==========================================================================
   BUBTDC Event Tickets — check-in scanner  (open with  #scan )
   Staff = administrators, or members the admin granted "scanner access".
   Check-in runs in a Firestore transaction, so a ticket can be admitted once.
   ========================================================================== */
import { doc, getDoc, getDocs, collection, onSnapshot, query, where, runTransaction } from "https://www.gstatic.com/firebasejs/10.8.0/firebase-firestore.js";
import {
  db, COL, ROLES, ROLE_MAP, roleLabel, esc, el, toast, parseScan, formatDate, formatDateTime,
  resolveStaff, staffSignIn, loadJsQr, sleep
} from "./script-tickets-core.js";

let root = null;
let staff = null;
let stream = null;
let rafId = 0;
let lastTick = 0;
let detector = null;
let paused = false;
let lastCode = { value: "", at: 0 };
let unsubTickets = null;
let tickets = new Map();
let events = [];
let selectedEvent = "";
const recent = [];
let resumeTimer = null;
let audioCtx = null;

/* ------------------------------------------------------------ feedback (sound) */
function beep(kind) {
  try {
    audioCtx = audioCtx || new (window.AudioContext || window.webkitAudioContext)();
    const plan = kind === "valid" ? [[880, 0, .12], [1320, .13, .16]] : kind === "warn" ? [[520, 0, .18]] : [[200, 0, .16], [160, .2, .22]];
    plan.forEach(([freq, offset, length]) => {
      const osc = audioCtx.createOscillator();
      const gain = audioCtx.createGain();
      osc.type = kind === "valid" ? "sine" : "square";
      osc.frequency.value = freq;
      gain.gain.value = .12;
      osc.connect(gain); gain.connect(audioCtx.destination);
      osc.start(audioCtx.currentTime + offset);
      osc.stop(audioCtx.currentTime + offset + length);
    });
  } catch (_) {}
  try { navigator.vibrate?.(kind === "valid" ? 80 : [120, 60, 120]); } catch (_) {}
}

/* ----------------------------------------------------------------- open/close */
function open() {
  if (root) return;
  root = el("div", "bdt-scan");
  root.id = "bdt-scan";
  root.setAttribute("role", "dialog");
  root.setAttribute("aria-modal", "true");
  root.setAttribute("aria-label", "Check-in scanner");
  document.body.appendChild(root);
  document.documentElement.classList.add("bdt-lock");
  document.addEventListener("keydown", onKey, true);
  showGate();
}

function close() {
  stopCamera();
  unsubTickets?.(); unsubTickets = null;
  clearTimeout(resumeTimer);
  root?.remove(); root = null;
  tickets = new Map();
  document.removeEventListener("keydown", onKey, true);
  document.documentElement.classList.remove("bdt-lock");
  if (location.hash === "#scan") history.replaceState(null, "", location.pathname + location.search);
}
function onKey(event) { if (event.key === "Escape") { event.stopPropagation(); close(); } }

/* ------------------------------------------------------------------ login gate */
async function showGate() {
  root.innerHTML = '<div class="bdt-scan-center"><i class="fa-solid fa-circle-notch fa-spin" aria-hidden="true"></i><p>Checking access\u2026</p></div>';
  staff = await resolveStaff(1500);
  if (!root) return;
  if (staff) { startApp(); return; }

  root.innerHTML = `
    <div class="bdt-scan-center">
      <button type="button" class="bdt-scan-x" aria-label="Close"><i class="fa-solid fa-xmark" aria-hidden="true"></i></button>
      <div class="bdt-scan-login">
        <span class="bdt-scan-logo"><i class="fa-solid fa-qrcode" aria-hidden="true"></i></span>
        <h2>Check-in scanner</h2>
        <p>Sign in with the scanner login your administrator created for you (or your admin account). Access is limited to approved volunteers.</p>
        <form novalidate>
          <input type="email" name="email" placeholder="Email" autocomplete="username" aria-label="Email" required>
          <input type="password" name="password" placeholder="Password" autocomplete="current-password" aria-label="Password" required>
          <button type="submit" class="bdt-scan-btn">Sign in</button>
          <p class="bdt-scan-err" role="alert"></p>
        </form>
      </div>
    </div>`;
  root.querySelector(".bdt-scan-x").addEventListener("click", close);
  const form = root.querySelector("form");
  form.addEventListener("submit", async event => {
    event.preventDefault();
    const err = form.querySelector(".bdt-scan-err");
    const btn = form.querySelector("button");
    const email = form.elements.email.value.trim();
    const password = form.elements.password.value;
    if (!email || !password) { err.textContent = "Enter your email and password."; return; }
    btn.disabled = true; btn.textContent = "Verifying\u2026"; err.textContent = "";
    const result = await staffSignIn(email, password);
    if (!root) return;
    if (result.ok) { staff = result.staff; startApp(); }
    else { err.textContent = result.message; btn.disabled = false; btn.textContent = "Sign in"; }
  });
  form.elements.email.focus();
}

/* ------------------------------------------------------------------- main UI */
async function startApp() {
  try {
    const snap = await getDocs(collection(db, COL.config));
    events = snap.docs.map(d => ({ id: d.id, ...d.data() })).filter(e => e.enabled !== false)
      .sort((a, b) => String(b.event_date || "").localeCompare(String(a.event_date || "")));
  } catch (_) { events = []; }
  if (!root) return;

  const stored = (() => { try { return localStorage.getItem("bubtdc_scan_event") || ""; } catch (_) { return ""; } })();
  const today = new Date().toLocaleDateString("en-CA", { timeZone: "Asia/Dhaka" });
  selectedEvent = events.find(e => e.id === stored)?.id
    || events.find(e => e.event_date === today)?.id
    || events.filter(e => String(e.event_date || "") >= today).sort((a, b) => String(a.event_date).localeCompare(String(b.event_date)))[0]?.id
    || events[0]?.id || "";

  root.innerHTML = `
    <header class="bdt-scan-top">
      <button type="button" class="bdt-scan-x" aria-label="Close scanner"><i class="fa-solid fa-xmark" aria-hidden="true"></i></button>
      <div class="bdt-scan-title"><strong>Check-in</strong><span>${esc(staff.name)}</span></div>
      <select id="bdt-scan-event" aria-label="Event">${events.length ? events.map(e => `<option value="${esc(e.id)}"${e.id === selectedEvent ? " selected" : ""}>${esc(e.event_title || e.id)}</option>`).join("") : "<option value=''>No events with registration</option>"}</select>
    </header>
    <section class="bdt-scan-stats" id="bdt-scan-stats" aria-live="polite"></section>
    <section class="bdt-scan-stage">
      <video id="bdt-scan-video" playsinline muted></video>
      <div class="bdt-scan-frame" aria-hidden="true"><i></i><i></i><i></i><i></i></div>
      <p class="bdt-scan-hint" id="bdt-scan-hint">Starting camera\u2026</p>
      <button type="button" class="bdt-scan-torch" id="bdt-scan-torch" hidden aria-label="Toggle flashlight"><i class="fa-solid fa-bolt" aria-hidden="true"></i></button>
      <div class="bdt-scan-result" id="bdt-scan-result" hidden></div>
    </section>
    <section class="bdt-scan-manual">
      <form id="bdt-scan-form" novalidate>
        <input id="bdt-scan-input" type="search" placeholder="No camera? Type code (BDC-XXXX-XXXX), name, phone or email" autocomplete="off" aria-label="Manual search">
        <button type="submit" class="bdt-scan-btn"><i class="fa-solid fa-magnifying-glass" aria-hidden="true"></i><span>Find</span></button>
      </form>
      <div id="bdt-scan-matches" class="bdt-scan-matches"></div>
    </section>
    <section class="bdt-scan-recent"><h3>Recent scans</h3><ul id="bdt-scan-recent"></ul></section>`;

  root.querySelector(".bdt-scan-x").addEventListener("click", close);
  root.querySelector("#bdt-scan-event").addEventListener("change", event => {
    selectedEvent = event.target.value;
    try { localStorage.setItem("bubtdc_scan_event", selectedEvent); } catch (_) {}
    subscribeTickets();
  });
  root.querySelector("#bdt-scan-form").addEventListener("submit", event => { event.preventDefault(); manualSearch(); });
  root.querySelector("#bdt-scan-matches").addEventListener("click", event => {
    const btn = event.target.closest("[data-checkin]");
    if (btn) processTicket(btn.dataset.checkin, "manual");
  });
  renderRecent();
  subscribeTickets();
  startCamera();
}

function subscribeTickets() {
  unsubTickets?.(); unsubTickets = null;
  tickets = new Map();
  renderStats();
  if (!selectedEvent) return;
  unsubTickets = onSnapshot(query(collection(staff.db, COL.tickets), where("event_id", "==", selectedEvent)), snap => {
    tickets = new Map(snap.docs.map(d => [d.id, d.data()]));
    renderStats();
  }, error => {
    console.warn("Ticket list failed:", error?.code || error);
    const node = root?.querySelector("#bdt-scan-stats");
    if (node) node.innerHTML = '<span class="bdt-scan-warn">Could not load the guest list. Scanning still works while you are online.</span>';
  });
}

function renderStats() {
  const node = root?.querySelector("#bdt-scan-stats");
  if (!node) return;
  let confirmed = 0, done = 0, pending = 0;
  const per = {};
  tickets.forEach(t => {
    if (t.status === "confirmed") { confirmed++; per[t.role] = per[t.role] || { c: 0, d: 0 }; per[t.role].c++; if (t.checked_in) { done++; per[t.role].d++; } }
    else if (t.status === "pending") pending++;
  });
  const pct = confirmed ? Math.round((done / confirmed) * 100) : 0;
  node.innerHTML = `
    <div class="bdt-scan-count"><strong>${done}</strong><span>of ${confirmed} checked in</span></div>
    <div class="bdt-scan-bar" role="progressbar" aria-valuenow="${pct}" aria-valuemin="0" aria-valuemax="100"><span style="width:${pct}%"></span></div>
    <div class="bdt-scan-roles">${ROLES.filter(r => per[r.key]).map(r => `<span style="--bdt-c:${r.color}">${esc(r.label)} <b>${per[r.key].d}/${per[r.key].c}</b></span>`).join("")}${pending ? `<span class="is-pending">Pending approval <b>${pending}</b></span>` : ""}</div>`;
}

/* -------------------------------------------------------------------- camera */
async function startCamera() {
  const video = root?.querySelector("#bdt-scan-video");
  const hint = root?.querySelector("#bdt-scan-hint");
  if (!video) return;
  if (!navigator.mediaDevices?.getUserMedia) {
    hint.textContent = "Camera is not available on this browser. Use the search box below.";
    return;
  }
  try {
    stream = await navigator.mediaDevices.getUserMedia({ video: { facingMode: { ideal: "environment" }, width: { ideal: 1280 }, height: { ideal: 720 } }, audio: false });
  } catch (error) {
    hint.textContent = error?.name === "NotAllowedError" ? "Camera permission was denied. Allow it in your browser settings, or use the search box below." : "Could not start the camera. Use the search box below.";
    return;
  }
  if (!root) { stopCamera(); return; }
  video.srcObject = stream;
  try { await video.play(); } catch (_) {}

  if ("BarcodeDetector" in window) {
    try { detector = new window.BarcodeDetector({ formats: ["qr_code"] }); } catch (_) { detector = null; }
  }
  if (!detector && !(await loadJsQr())) {
    hint.textContent = "The QR reader could not be loaded. Check your connection or use the search box below.";
    return;
  }
  hint.textContent = "Point the camera at the ticket QR code";

  const track = stream.getVideoTracks()[0];
  const torchBtn = root.querySelector("#bdt-scan-torch");
  if (track?.getCapabilities?.().torch) {
    torchBtn.hidden = false;
    let on = false;
    torchBtn.addEventListener("click", async () => {
      on = !on;
      try { await track.applyConstraints({ advanced: [{ torch: on }] }); torchBtn.classList.toggle("is-on", on); } catch (_) { on = !on; }
    });
  }

  const canvas = document.createElement("canvas");
  const ctx = canvas.getContext("2d", { willReadFrequently: true });
  const loop = async ts => {
    rafId = requestAnimationFrame(loop);
    if (paused || ts - lastTick < 120 || video.readyState < 2) return;
    lastTick = ts;
    let value = "";
    try {
      if (detector) {
        const found = await detector.detect(video);
        value = found[0]?.rawValue || "";
      } else {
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
  stream?.getTracks().forEach(t => t.stop()); stream = null;
  detector = null;
}

function onScan(raw) {
  const now = Date.now();
  if (raw === lastCode.value && now - lastCode.at < 3000) return;
  lastCode = { value: raw, at: now };
  const parsed = parseScan(raw);
  if (!parsed) { showResult({ type: "invalid", title: "Not a BUBTDC ticket", detail: "This QR code is not an event ticket." }); return; }
  if (parsed.type === "id") processTicket(parsed.value, "qr");
  else lookupShort(parsed.value);
}

/* ---------------------------------------------------------------- processing */
async function lookupShort(code) {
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
    await runTransaction(staff.db, async tx => {
      const ref = doc(staff.db, COL.tickets, id);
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
      ? { type: "invalid", title: "No permission", detail: "Your account is not allowed to check people in." }
      : { type: "warn", title: "Connection problem", detail: "Could not reach the server. Check your internet and scan again." };
  }
  showResult(outcome || { type: "invalid", title: "Invalid ticket", detail: "" });
}

function showResult(r) {
  paused = true;
  const node = root?.querySelector("#bdt-scan-result");
  if (!node) return;
  const t = r.t;
  const role = t ? (ROLE_MAP[t.role] || { label: t.role, color: "#38a9e0" }) : null;
  const icon = { valid: "fa-circle-check", used: "fa-clock-rotate-left", warn: "fa-triangle-exclamation", invalid: "fa-circle-xmark" }[r.type];
  node.className = "bdt-scan-result is-" + r.type;
  node.hidden = false;
  node.innerHTML = `
    <div class="bdt-res-icon"><i class="fa-solid ${icon}" aria-hidden="true"></i></div>
    <h2>${esc(r.title)}</h2>
    ${t ? `<div class="bdt-res-person"><strong>${esc(t.name)}</strong><span class="bdt-res-role" style="--bdt-c:${role.color}">${esc(role.label)}</span></div>
      <div class="bdt-res-meta">${esc(t.institution || "")}${t.short_code ? " \u00b7 " + esc(t.short_code) : ""}</div>` : ""}
    <p>${esc(r.detail || "")}</p>
    <button type="button" class="bdt-scan-btn" id="bdt-res-next">Scan next</button>`;
  node.querySelector("#bdt-res-next").addEventListener("click", dismissResult);
  node.querySelector("#bdt-res-next").focus({ preventScroll: true });
  beep(r.type === "valid" ? "valid" : r.type === "invalid" ? "bad" : "warn");

  recent.unshift({ at: Date.now(), type: r.type, name: t?.name || "\u2014", role: t ? roleLabel(t.role) : "", title: r.title });
  recent.length = Math.min(recent.length, 8);
  renderRecent();

  clearTimeout(resumeTimer);
  if (r.type === "valid") resumeTimer = setTimeout(dismissResult, 2600);
}

function dismissResult() {
  clearTimeout(resumeTimer);
  const node = root?.querySelector("#bdt-scan-result");
  if (node) node.hidden = true;
  lastCode = { value: "", at: Date.now() - 2000 };
  paused = false;
}

function renderRecent() {
  const list = root?.querySelector("#bdt-scan-recent");
  if (!list) return;
  list.innerHTML = recent.length
    ? recent.map(r => `<li class="is-${r.type}"><i class="fa-solid ${r.type === "valid" ? "fa-circle-check" : r.type === "used" ? "fa-clock-rotate-left" : r.type === "warn" ? "fa-triangle-exclamation" : "fa-circle-xmark"}" aria-hidden="true"></i><div><strong>${esc(r.name)}</strong><span>${esc(r.role ? r.role + " \u00b7 " : "")}${esc(r.title)}</span></div><time>${esc(new Date(r.at).toLocaleTimeString("en-GB", { hour: "2-digit", minute: "2-digit" }))}</time></li>`).join("")
    : '<li class="is-empty">No scans yet.</li>';
}

/* ----------------------------------------------------------- manual search */
function manualSearch() {
  const input = root.querySelector("#bdt-scan-input");
  const box = root.querySelector("#bdt-scan-matches");
  const text = input.value.trim();
  box.innerHTML = "";
  if (!text) return;

  const parsed = parseScan(text);
  if (parsed?.type === "id") { processTicket(parsed.value, "manual"); input.value = ""; return; }
  if (parsed?.type === "short") { lookupShort(parsed.value); input.value = ""; return; }

  const q = text.toLowerCase();
  const digits = q.replace(/\D/g, "");
  const matches = [...tickets.entries()].filter(([, t]) =>
    String(t.name || "").toLowerCase().includes(q) ||
    String(t.email || "").toLowerCase().includes(q) ||
    String(t.student_id || "").toLowerCase() === q ||
    (digits.length >= 4 && String(t.phone || "").replace(/\D/g, "").includes(digits))
  ).slice(0, 6);

  if (!matches.length) { box.innerHTML = '<p class="bdt-scan-none">No matching registration for this event.</p>'; return; }
  box.innerHTML = matches.map(([id, t]) => {
    const state = t.checked_in ? '<em class="is-done">Checked in</em>' : t.status === "confirmed" ? "" : `<em class="is-wait">${esc(t.status)}</em>`;
    const can = t.status === "confirmed" && !t.checked_in;
    return `<div class="bdt-scan-match"><div><strong>${esc(t.name)}</strong><span>${esc(roleLabel(t.role))} \u00b7 ${esc(t.short_code || "")}</span></div>${state}${can ? `<button type="button" class="bdt-scan-btn small" data-checkin="${esc(id)}">Check in</button>` : ""}</div>`;
  }).join("");
}

/* -------------------------------------------------------------------- route */
function handleHash() {
  if (location.hash === "#scan") open();
  else if (root && location.hash !== "#scan") close();
}
window.addEventListener("hashchange", handleHash);
if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", handleHash);
else handleHash();

window.BUBTDCScanner = { open: () => { if (location.hash !== "#scan") location.hash = "#scan"; else open(); } };
