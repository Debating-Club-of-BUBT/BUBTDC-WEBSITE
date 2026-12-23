/* ==========================================================================
   BUBTDC — register.html
   Event registration + personal QR ticket on a page of its own.
   - Event data is read over plain HTTPS first (no SDK), so the form shows almost instantly.
   - The Firebase SDK loads in the background and is used only to write the registration
     (same Firestore transaction and rules as before) and to keep a ticket page live.
   URLs:  register.html?event=EVENT_ID[&role=ROLE_KEY]      registration form
          register.html#ticket=TICKET_ID                    ticket page
   ========================================================================== */
import {
  FIREBASE_CONFIG, FIREBASE_SDK, COL, ROLES, ROLE_MAP, esc, el, newTicketId, newShortCode, dedupeKey,
  ticketLink, formatDate, formatDateTime, getSavedTickets, saveTicketLocally, teamInfo,
  drawBrandedQr, brandedQrCanvas, loadImageCached, BRAND_FULL_LOGO_SRC, roundedPath,
  restGetDoc, restBatchGet, parseBatchGet, decodeFields
} from "./script-tickets-shared.js";
import { createMailer, emailEnabledFor } from "./script-tickets-email.js";

/* ------------------------------------------------------------------ icons */
const P = {
  calendar: '<rect x="3" y="4" width="18" height="18" rx="2"/><path d="M16 2v4M8 2v4M3 10h18"/>',
  clock: '<circle cx="12" cy="12" r="10"/><path d="M12 6v6l4 2"/>',
  pin: '<path d="M20 10c0 6-8 12-8 12S4 16 4 10a8 8 0 0 1 16 0z"/><circle cx="12" cy="10" r="3"/>',
  mic: '<path d="M12 2a3 3 0 0 0-3 3v6a3 3 0 0 0 6 0V5a3 3 0 0 0-3-3z"/><path d="M19 10v1a7 7 0 0 1-14 0v-1M12 18v4"/>',
  gavel: '<path d="m14 13-8.381 8.38a1 1 0 0 1-3.001-3L11 9.999"/><path d="m16 16 6-6M21.5 10.5l-8-8M8 8l6-6M8.5 7.5l8 8"/>',
  mail: '<rect x="2" y="4" width="20" height="16" rx="2"/><path d="m22 7-10 6L2 7"/>',
  scale: '<path d="m16 16 3-8 3 8c-.87.65-1.92 1-3 1s-2.13-.35-3-1z"/><path d="m2 16 3-8 3 8c-.87.65-1.92 1-3 1s-2.13-.35-3-1z"/><path d="M7 21h10M12 3v18M3 7h2c2 0 5-1 7-2 2 1 5 2 7 2h2"/>',
  heart: '<path d="M19 14c1.49-1.46 3-3.21 3-5.5A5.5 5.5 0 0 0 16.5 3c-1.76 0-3 .5-4.5 2-1.5-1.5-2.74-2-4.5-2A5.5 5.5 0 0 0 2 8.5c0 2.3 1.5 4.05 3 5.5l7 7z"/>',
  user: '<circle cx="12" cy="8" r="4"/><path d="M4 21a8 8 0 0 1 16 0"/>',
  back: '<path d="m12 19-7-7 7-7M19 12H5"/>',
  chev: '<path d="m9 18 6-6-6-6"/>',
  check: '<circle cx="12" cy="12" r="10"/><path d="m9 12 2 2 4-4"/>',
  xcircle: '<circle cx="12" cy="12" r="10"/><path d="m15 9-6 6M9 9l6 6"/>',
  hourglass: '<path d="M5 22h14M5 2h14M17 22v-4.172a2 2 0 0 0-.586-1.414L12 12l-4.414 4.414A2 2 0 0 0 7 17.828V22M7 2v4.172a2 2 0 0 0 .586 1.414L12 12l4.414-4.414A2 2 0 0 0 17 6.172V2"/>',
  lock: '<rect x="3" y="11" width="18" height="11" rx="2"/><path d="M7 11V7a5 5 0 0 1 10 0v4"/>',
  download: '<path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4M7 10l5 5 5-5M12 15V3"/>',
  link: '<path d="M10 13a5 5 0 0 0 7.54.54l3-3a5 5 0 0 0-7.07-7.07l-1.72 1.71"/><path d="M14 11a5 5 0 0 0-7.54-.54l-3 3a5 5 0 0 0 7.07 7.07l1.71-1.71"/>',
  ticket: '<path d="M2 9a3 3 0 0 1 0 6v2a2 2 0 0 0 2 2h16a2 2 0 0 0 2-2v-2a3 3 0 0 1 0-6V7a2 2 0 0 0-2-2H4a2 2 0 0 0-2 2z"/><path d="M13 5v2M13 17v2M13 11v2"/>',
  info: '<circle cx="12" cy="12" r="10"/><path d="M12 16v-4M12 8h.01"/>',
  alert: '<path d="m21.73 18-8-14a2 2 0 0 0-3.48 0l-8 14A2 2 0 0 0 4 21h16a2 2 0 0 0 1.73-3z"/><path d="M12 9v4M12 17h.01"/>',
  loader: '<path d="M21 12a9 9 0 1 1-6.219-8.56"/>',
  qr: '<rect x="3" y="3" width="7" height="7" rx="1"/><rect x="14" y="3" width="7" height="7" rx="1"/><rect x="3" y="14" width="7" height="7" rx="1"/><path d="M14 14h3v3M21 14v.01M14 21h3M21 17v4"/>'
};
const ic = (name, cls = "") => `<svg class="i ${cls}" viewBox="0 0 24 24" aria-hidden="true">${P[name] || ""}</svg>`;
const MEMBER_COLORS = { "Team Leader": "#38a9e0", "Debater 1": "#8b5cf6", "Debater 2": "#14b8a6", "Team Representative": "#f59e0b" };
const ROLE_ICON = { participant: "mic", core_adjudicator: "gavel", invited_adjudicator: "mail", independent_adjudicator: "scale", volunteer: "heart", guest: "user" };
const roleIc = key => ic(ROLE_ICON[key] || "user");

/* ------------------------------------------------------- form definitions */
const EXPERIENCE_DEBATE = ["First tournament", "Novice (1\u20132 tournaments)", "Intermediate (3\u20136 tournaments)", "Experienced (7+ tournaments)"];
const EXPERIENCE_ADJ = ["Less than 1 year", "1\u20132 years", "3\u20135 years", "More than 5 years"];
const FORMATS = ["British Parliamentary", "Asian Parliamentary", "WSDC", "Other"];
const VOLUNTEER_TEAMS = ["Registration desk", "Logistics", "Hospitality", "Media & photography", "Tabulation support", "No preference"];
const ADJ_FIELDS = [
  { k: "experience", label: "Adjudication experience", type: "select", options: EXPERIENCE_ADJ, req: true },
  { k: "formats", label: "Formats you can adjudicate", type: "checks", options: FORMATS, req: true },
  { k: "tournaments", label: "Tournaments adjudicated (optional)", type: "textarea", max: 200 }
];
const EXTRA_FIELDS = {
  participant: [],   // participants register as a TEAM: see TEAM_CARDS / renderTeamForm below
  core_adjudicator: ADJ_FIELDS, invited_adjudicator: ADJ_FIELDS, independent_adjudicator: ADJ_FIELDS,
  volunteer: [
    { k: "team", label: "Preferred team", type: "select", options: VOLUNTEER_TEAMS, req: true },
    { k: "availability", label: "Availability or notes (optional)", type: "textarea", max: 200 }
  ],
  guest: [
    { k: "designation", label: "Designation", type: "text", max: 80, req: true },
    { k: "invited_by", label: "Invited by (optional)", type: "text", max: 80 }
  ]
};
const PHONE_RE = /^\+?[0-9][0-9\s-]{8,18}$/;
const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;

/* ------------------------------------------------------------ team (participants) */
/*
 * One Participant registration = one team = ONE ticket and ONE QR code:
 *   Team Leader (main contact, owns the ticket) + Debater 1 + Debater 2 + Team Representative.
 * The Team Leader's details are the ticket's own name / email / phone / student_id fields; everybody else
 * is stored in `extra` (keys below), so the existing Firestore structure, admin tools and e-mails keep working.
 */
const REP_RELATIONS = ["Coach / Trainer", "Faculty advisor", "Club representative", "Team member", "Other"];
const TEAM_CARDS = [
  { id: "leader", title: "Team Leader", color: "#38a9e0", badge: "Main contact",
    hint: "Your ticket and every email go to the Team Leader.",
    fields: [
      { k: "leader_name", label: "Full name", type: "text", max: 80, req: true, auto: "name" },
      { k: "leader_student_id", label: "Student ID (optional)", type: "text", max: 32, auto: "off" },
      { k: "leader_phone", label: "Mobile number", type: "tel", max: 20, req: true, auto: "tel", inputmode: "tel" },
      { k: "leader_email", label: "Email address", type: "email", max: 100, req: true, auto: "email", inputmode: "email" }
    ] },
  { id: "d1", title: "Debater 1", color: "#8b5cf6", hint: "First speaker of the team.",
    fields: [
      { k: "debater_1_name", label: "Full name", type: "text", max: 80, req: true },
      { k: "debater_1_student_id", label: "Student ID (optional)", type: "text", max: 32 },
      { k: "debater_1_phone", label: "Mobile number (optional)", type: "tel", max: 20, inputmode: "tel" },
      { k: "debater_1_email", label: "Email address (optional)", type: "email", max: 100, inputmode: "email" }
    ] },
  { id: "d2", title: "Debater 2", color: "#14b8a6", hint: "Second speaker of the team.",
    fields: [
      { k: "debater_2_name", label: "Full name", type: "text", max: 80, req: true },
      { k: "debater_2_student_id", label: "Student ID (optional)", type: "text", max: 32 },
      { k: "debater_2_phone", label: "Mobile number (optional)", type: "tel", max: 20, inputmode: "tel" },
      { k: "debater_2_email", label: "Email address (optional)", type: "email", max: 100, inputmode: "email" }
    ] },
  { id: "rep", title: "Team Representative", color: "#f59e0b", badge: "Contact for organisers",
    hint: "The person the organisers contact about the team (coach, advisor, or a team member).",
    fields: [
      { k: "rep_name", label: "Full name", type: "text", max: 80, req: true },
      { k: "rep_role", label: "Relation to the team", type: "select", options: REP_RELATIONS, req: true },
      { k: "rep_phone", label: "Mobile number", type: "tel", max: 20, req: true, inputmode: "tel" },
      { k: "rep_email", label: "Email address (optional)", type: "email", max: 100, inputmode: "email" }
    ] }
];
const TEAM_EXPERIENCE = { k: "experience", label: "Team debating experience", type: "select", options: EXPERIENCE_DEBATE, req: true };

/* ------------------------------------------------------------------ basics */
const $ = id => document.getElementById(id);
const app = $("app");
const params = new URLSearchParams(location.search);
const ticketIdFromHash = (location.hash.match(/^#ticket=([A-Z2-7]{24})$/) || [])[1] || "";
const eventId = params.get("event") || "";
const presetRole = params.get("role") || "";

let toastTimer = 0;
function toast(message, bad = false) {
  const t = $("toast");
  t.textContent = message;
  t.classList.toggle("bad", bad);
  t.classList.add("show");
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => t.classList.remove("show"), 3200);
}

$("theme").addEventListener("click", () => {
  const next = document.documentElement.getAttribute("data-theme") === "dark" ? "light" : "dark";
  document.documentElement.setAttribute("data-theme", next);
  try { localStorage.setItem("color-theme", next); } catch (_) {}
});
window.addEventListener("hashchange", () => location.reload());

/* e-mail goes through plain HTTPS reads as well */
const mailer = createMailer(async () => (await restGetDoc("publicSiteData/eventEmail")) || {});

/* --------------------------------------------- Firebase SDK, loaded in the background */
let sdkPromise = null;
function loadSdk() {
  if (!sdkPromise) {
    sdkPromise = Promise.all([import(FIREBASE_SDK + "firebase-app.js"), import(FIREBASE_SDK + "firebase-firestore.js")]).then(([appMod, fs]) => {
      const a = appMod.getApps().length ? appMod.getApp() : appMod.initializeApp(FIREBASE_CONFIG);
      return { fs, db: fs.getFirestore(a) };
    });
    sdkPromise.catch(() => { sdkPromise = null; });
  }
  return sdkPromise;
}

/* ----------------------------------------------------------- data loading */
async function fetchEventData(id) {
  const cfgPath = COL.config + "/" + id;
  const counterPath = key => `${COL.counters}/${id}_${key}`;
  const paths = [cfgPath, ...ROLES.map(r => counterPath(r.key))];
  let map;
  try {
    const pre = window.__bdcPre;
    map = pre && pre.kind === "event" && pre.id === id ? parseBatchGet(await pre.p) : await restBatchGet(paths);
    if (!map.has(cfgPath)) throw new Error("unexpected reply");
  } catch (_) {
    // Plain HTTPS did not work (network filter, blocked request...). Use the SDK instead.
    const { fs, db } = await loadSdk();
    map = new Map();
    await Promise.all(paths.map(async p => {
      const [c, d] = p.split("/");
      try { const s = await fs.getDoc(fs.doc(db, c, d)); map.set(p, s.exists() ? s.data() : null); }
      catch (error) { if (p === cfgPath) throw error; map.set(p, null); }
    }));
  }
  const raw = map.get(cfgPath);
  if (!raw) return null;
  const counts = {};
  ROLES.forEach(r => { counts[r.key] = Number(map.get(counterPath(r.key))?.count) || 0; });
  return { cfg: { id: String(id), ...raw }, counts };
}

function registrationState(cfg) {
  if (!cfg || cfg.enabled === false) return { mode: "none" };
  if (cfg.open !== true) return { mode: "closed", message: "Registration is closed for this event." };
  if (cfg.deadline_ms && Date.now() > cfg.deadline_ms) return { mode: "closed", message: "The registration deadline has passed." };
  return { mode: "open" };
}

/* ======================================================================
   Registration flow
   ====================================================================== */
let hero = $("hero");
let panel = $("panel");
let current = { cfg: null, counts: {} };

function stateCard(kind, title, text, extra = "") {
  const bad = kind === "bad";
  return `<div class="state"><div class="big ${bad ? "bad" : ""}">${ic(bad ? "xcircle" : kind === "lock" ? "lock" : "info")}</div><h2>${esc(title)}</h2><p>${esc(text)}</p>${extra}</div>`;
}

function savedTicketsHtml(filterEvent) {
  const list = getSavedTickets().filter(t => !filterEvent || String(t.event_id) === String(filterEvent));
  if (!list.length) return "";
  return `<div class="mine">${list.map(t => `<a href="${esc(ticketLink(t.id))}">${ic("qr")}<span><b>${esc(t.event_title || "Event")}</b><br><small>${esc(ROLE_MAP[t.role]?.label || t.role)} \u00b7 ${esc(t.name || "")}</small></span></a>`).join("")}</div>`;
}

function showNoEvent() {
  hero.hidden = true;
  app.style.gridTemplateColumns = "1fr";
  app.style.maxWidth = "620px";
  const mine = savedTicketsHtml();
  panel.innerHTML = stateCard("info", mine ? "Your tickets" : "Open an event to register",
    mine ? "These tickets were saved on this device." : "This page needs an event link. Open the Events section of the club website and choose \u201cRegister for this event\u201d.",
    mine + '<a class="btn primary" href="./">Go to the website</a>');
}

async function startRegistration() {
  let data;
  try { data = await fetchEventData(eventId); }
  catch (error) {
    console.warn("Event load failed:", error);
    hero.hidden = true; app.style.gridTemplateColumns = "1fr"; app.style.maxWidth = "620px";
    panel.innerHTML = stateCard("bad", "Couldn\u2019t load the event", "Please check your internet connection and try again.", '<button type="button" class="btn primary" id="retry">Try again</button>');
    $("retry").addEventListener("click", () => location.reload());
    return;
  }
  if (!data || data.cfg.enabled === false) {
    hero.hidden = true; app.style.gridTemplateColumns = "1fr"; app.style.maxWidth = "620px";
    panel.innerHTML = stateCard("bad", "Registration not available", "This event does not have open registration, or the link is incorrect.", savedTicketsHtml(eventId) + '<a class="btn primary" href="./">Go to the website</a>');
    return;
  }
  current = data;
  document.title = (data.cfg.event_title || "Event") + " \u00b7 Registration \u00b7 Debating Club of BUBT";
  renderHero(data.cfg);
  loadSdk().catch(() => {}); // warm up while the visitor reads the page

  const state = registrationState(data.cfg);
  if (state.mode !== "open") {
    panel.innerHTML = `<div class="body">${stateCard("lock", state.message || "Registration closed", "If you already registered, open your ticket below.", savedTicketsHtml(eventId) + '<a class="btn" href="./">Back to the website</a>')}</div>`;
    return;
  }
  if (presetRole && data.cfg.roles?.[presetRole]?.enabled) renderForm(presetRole);
  else renderRoles();
}

function renderHero(cfg) {
  const rows = [];
  if (cfg.event_date) rows.push(["calendar", formatDate(cfg.event_date)]);
  if (cfg.event_time) rows.push(["clock", cfg.event_time]);
  if (cfg.venue) rows.push(["pin", cfg.venue]);
  if (cfg.deadline_ms) rows.push(["hourglass", "Register before " + formatDateTime(cfg.deadline_ms) + " (Bangladesh time)"]);
  hero.innerHTML = `<span class="eyebrow">EVENT REGISTRATION</span>
    <h1>${esc(cfg.event_title || "Event")}</h1>
    <ul class="meta">${rows.map(([i, t]) => `<li>${ic(i)}<span>${esc(t)}</span></li>`).join("")}</ul>
    ${cfg.note ? `<p class="hero-note">${esc(cfg.note)}</p>` : ""}`;
}

function stepper(n) {
  const labels = ["Role", "Details", "Ticket"];
  return `<ol class="steps" aria-label="Progress">${labels.map((l, i) => `<li class="${i + 1 === n ? "on" : i + 1 < n ? "done" : ""}"><b>${i + 1 < n ? "\u2713" : i + 1}</b>${l}</li>`).join("")}</ol>`;
}

function renderRoles() {
  const { cfg, counts } = current;
  let any = false;
  const cards = ROLES.map(r => {
    const rc = cfg.roles?.[r.key];
    if (!rc?.enabled) return "";
    any = true;
    const taken = counts[r.key] || 0;
    const full = rc.capacity > 0 && taken >= rc.capacity;
    const left = rc.capacity > 0 ? rc.capacity - taken : null;
    return `<button type="button" class="role" data-role="${r.key}" style="--c:${r.color}"${full ? " disabled" : ""}>
      <span class="role-ic">${roleIc(r.key)}</span>
      <span><strong>${esc(r.label)}</strong><small>${esc(r.desc)}</small>
        <span class="tag ${rc.approval === "manual" ? "" : "ok"}">${rc.approval === "manual" ? "Needs approval" : "Instant ticket"}</span>${rc.capacity > 0 ? `<span class="tag ${full ? "bad" : ""}">${full ? "Full" : left + " seat" + (left === 1 ? "" : "s") + " left"}</span>` : ""}</span>
      <span class="chev">${ic("chev")}</span></button>`;
  }).join("");
  panel.innerHTML = `${stepper(1)}<div class="body">
    <h2 class="h2">How will you take part?</h2><p class="sub">Pick one role. You can register again later with a different email for another role.</p>
    ${any ? `<div class="roles">${cards}</div>` : '<div class="note">' + ic("info") + "<span>No roles are open for registration right now.</span></div>"}
  </div>`;
  panel.querySelectorAll("[data-role]").forEach(b => b.addEventListener("click", () => { renderForm(b.dataset.role); scrollTo({ top: 0, behavior: "smooth" }); }));
}

function fieldHtml(f) {
  const id = "f-" + f.k;
  const star = f.req ? ' <span class="req" aria-hidden="true">*</span>' : "";
  const wide = f.type === "textarea" || f.type === "checks" ? " full" : "";
  const desc = `aria-describedby="err-${f.k}"`;
  let control;
  if (f.type === "select") control = `<select id="${id}" name="${f.k}" ${desc}${f.req ? " required" : ""}><option value="">Select\u2026</option>${f.options.map(o => `<option>${esc(o)}</option>`).join("")}</select>`;
  else if (f.type === "textarea") control = `<textarea id="${id}" name="${f.k}" rows="3" maxlength="${f.max || 200}" ${desc}></textarea>`;
  else if (f.type === "checks") {
    return `<fieldset class="field full" data-checks="${f.k}"><legend>${esc(f.label)}${star}</legend><div class="checks">${f.options.map(o => `<label><input type="checkbox" value="${esc(o)}"><span>${esc(o)}</span></label>`).join("")}</div><div class="err" id="err-${f.k}"></div></fieldset>`;
  }
  else control = `<input id="${id}" name="${f.k}" type="${f.type || "text"}" maxlength="${f.max || 80}" autocomplete="${f.auto || "off"}"${f.inputmode ? ` inputmode="${f.inputmode}"` : ""} ${desc}${f.req ? " required" : ""}>`;
  return `<div class="field${wide}"><label for="${id}">${esc(f.label)}${star}</label>${control}<div class="err" id="err-${f.k}"></div></div>`;
}

function renderForm(roleKey) {
  if (roleKey === "participant") { renderTeamForm(); return; }
  const { cfg } = current;
  const role = ROLE_MAP[roleKey];
  const rc = cfg.roles[roleKey];
  const common = [
    { k: "name", label: "Full name", type: "text", max: 80, req: true, auto: "name" },
    { k: "email", label: "Email address", type: "email", max: 100, req: true, auto: "email", inputmode: "email" },
    { k: "phone", label: "Mobile number", type: "tel", max: 20, req: true, auto: "tel", inputmode: "tel" },
    { k: "institution", label: roleKey === "guest" ? "Organisation" : "University / Organisation", type: "text", max: 100, req: true, auto: "organization" }
  ];
  if (roleKey !== "guest") common.push({ k: "student_id", label: "Student ID (if applicable)", type: "text", max: 32 });
  const extras = EXTRA_FIELDS[roleKey] || [];

  panel.innerHTML = `${stepper(2)}<div class="body">
    <button type="button" class="back" id="back">${ic("back")} Change role</button>
    <div class="picked" style="--c:${role.color}"><span class="role-ic" style="--c:${role.color}">${roleIc(roleKey)}</span>
      <div><strong>${esc(role.label)}</strong><small>${rc.approval === "manual" ? "The organisers will review your registration before your ticket is confirmed." : "Your ticket is confirmed instantly after you submit."}</small></div></div>
    <form id="form" novalidate>
      <div class="grid2">${common.map(fieldHtml).join("")}</div>
      ${extras.length ? `<div class="sep">${esc(role.label)} details</div><div class="grid2">${extras.map(fieldHtml).join("")}</div>` : ""}
      <div class="field" style="margin-top:14px"><label for="f-note">Anything else we should know? (optional)</label><textarea id="f-note" name="note" rows="2" maxlength="300"></textarea></div>
      <label class="consent"><input type="checkbox" id="f-consent"><span>I confirm the information above is correct and agree to be contacted about this event.</span></label>
      <div class="err" id="err-consent" style="margin-left:28px"></div>
      <div class="alert" id="form-error" role="alert" hidden>${ic("alert")}<span></span></div>
      <div class="submit-row"><button type="submit" class="btn primary block" id="submit">${ic("ticket")} ${rc.approval === "manual" ? "Submit registration" : "Get my ticket"}</button></div>
    </form></div>`;

  $("back").addEventListener("click", () => { history.replaceState(null, "", location.pathname + "?event=" + encodeURIComponent(eventId)); renderRoles(); });
  const form = $("form");
  form.addEventListener("submit", e => { e.preventDefault(); submitForm(roleKey, form); });
  form.addEventListener("input", e => {
    const t = e.target;
    if (t.getAttribute?.("aria-invalid")) { t.removeAttribute("aria-invalid"); const er = $("err-" + t.name); if (er) er.textContent = ""; }
  });
  form.elements.name?.focus({ preventScroll: true });
}


/* ---------------------------------------------------------------- team form */
function teamCardHtml(card, index) {
  const sameRep = card.id === "rep"
    ? `<label class="same-rep"><input type="checkbox" id="rep-same"><span>The Team Leader is also the Team Representative</span></label>` : "";
  return `<section class="team-card" id="card-${card.id}" style="--c:${card.color}" role="group" aria-labelledby="th-${card.id}">
    <div class="team-head"><span class="team-num">${index + 1}</span>
      <div><strong id="th-${card.id}">${esc(card.title)}</strong><small>${esc(card.hint)}</small></div>
      ${card.badge ? `<span class="team-tag">${esc(card.badge)}</span>` : ""}</div>
    ${sameRep}
    <div class="grid2" id="fields-${card.id}">${card.fields.map(fieldHtml).join("")}</div>
  </section>`;
}

function renderTeamForm() {
  const { cfg } = current;
  const role = ROLE_MAP.participant;
  const rc = cfg.roles.participant;
  panel.innerHTML = `${stepper(2)}<div class="body">
    <button type="button" class="back" id="back">${ic("back")} Change role</button>
    <div class="picked" style="--c:${role.color}"><span class="role-ic" style="--c:${role.color}">${roleIc("participant")}</span>
      <div><strong>Participant \u00b7 Team registration</strong><small>${rc.approval === "manual" ? "The organisers will review your team before the ticket is confirmed." : "Your team ticket is confirmed instantly after you submit."} One team gets one QR ticket.</small></div></div>
    <form id="form" novalidate>
      <div class="sep">Your team</div>
      <div class="team-legend" aria-hidden="true">${TEAM_CARDS.map((c, i) => `<span class="team-chip" style="--c:${c.color}"><b>${i + 1}</b>${esc(c.title)}</span>`).join("")}</div>
      <div class="grid2" style="margin-top:12px">
        ${fieldHtml({ k: "team_name", label: "Team name", type: "text", max: 60, req: true })}
        ${fieldHtml({ k: "institution", label: "University / Institution", type: "text", max: 100, req: true, auto: "organization" })}
        ${fieldHtml(TEAM_EXPERIENCE)}
      </div>
      ${TEAM_CARDS.map(teamCardHtml).join("")}
      <div class="field" style="margin-top:16px"><label for="f-note">Anything else we should know? (optional)</label><textarea id="f-note" name="note" rows="2" maxlength="300"></textarea></div>
      <label class="consent"><input type="checkbox" id="f-consent"><span>I confirm that the information above is correct, that every member of the team agrees to take part, and that we agree to be contacted about this event.</span></label>
      <div class="err" id="err-consent" style="margin-left:28px"></div>
      <div class="alert" id="form-error" role="alert" hidden>${ic("alert")}<span></span></div>
      <div class="submit-row"><button type="submit" class="btn primary block" id="submit">${ic("ticket")} ${rc.approval === "manual" ? "Submit team registration" : "Get my team ticket"}</button></div>
    </form></div>`;

  $("back").addEventListener("click", () => { history.replaceState(null, "", location.pathname + "?event=" + encodeURIComponent(eventId)); renderRoles(); });
  const form = $("form");
  form.addEventListener("submit", e => { e.preventDefault(); submitForm("participant", form); });
  form.addEventListener("input", e => {
    const t = e.target;
    if (t.getAttribute?.("aria-invalid")) { t.removeAttribute("aria-invalid"); const er = $("err-" + t.name); if (er) er.textContent = ""; }
  });
  const same = $("rep-same");
  same.addEventListener("change", () => {
    $("fields-rep").hidden = same.checked;
    $("card-rep").classList.toggle("is-same", same.checked);
  });
  form.elements.team_name?.focus({ preventScroll: true });
}

/** Reads the team form into the same {name,email,phone,institution,student_id,note,extra} shape as every other role. */
function collectTeamForm(form) {
  const val = n => (form.elements[n]?.value || "").trim();
  const sameRep = !!$("rep-same")?.checked;
  const extra = {
    team_name: val("team_name"), experience: val("experience"),
    debater_1_name: val("debater_1_name"), debater_1_student_id: val("debater_1_student_id"), debater_1_phone: val("debater_1_phone"), debater_1_email: val("debater_1_email").toLowerCase(),
    debater_2_name: val("debater_2_name"), debater_2_student_id: val("debater_2_student_id"), debater_2_phone: val("debater_2_phone"), debater_2_email: val("debater_2_email").toLowerCase(),
    rep_name: sameRep ? val("leader_name") : val("rep_name"),
    rep_role: sameRep ? "Team Leader" : val("rep_role"),
    rep_phone: sameRep ? val("leader_phone") : val("rep_phone"),
    rep_email: sameRep ? val("leader_email").toLowerCase() : val("rep_email").toLowerCase()
  };
  return {
    name: val("leader_name"), email: val("leader_email").toLowerCase(), phone: val("leader_phone"),
    institution: val("institution"), student_id: val("leader_student_id"), note: val("note"), extra, sameRep
  };
}

function validateTeam(form, v) {
  const problems = [];
  const bad = (name, message) => problems.push({ name, message });
  const x = v.extra;
  if (x.team_name.length < 2) bad("team_name", "Please enter your team name.");
  if (v.institution.length < 2) bad("institution", "Please enter your university or institution.");
  if (!x.experience) bad("experience", "Please complete this field.");

  if (v.name.length < 3) bad("leader_name", "Please enter the Team Leader\u2019s full name.");
  if (!PHONE_RE.test(v.phone)) bad("leader_phone", "Please enter a valid mobile number (digits only, e.g. 01XXXXXXXXX).");
  if (!EMAIL_RE.test(v.email)) bad("leader_email", "Please enter a valid email address.");

  [1, 2].forEach(n => {
    if (x[`debater_${n}_name`].length < 3) bad(`debater_${n}_name`, `Please enter Debater ${n}\u2019s full name.`);
    if (x[`debater_${n}_phone`] && !PHONE_RE.test(x[`debater_${n}_phone`])) bad(`debater_${n}_phone`, "Please enter a valid mobile number or leave it empty.");
    if (x[`debater_${n}_email`] && !EMAIL_RE.test(x[`debater_${n}_email`])) bad(`debater_${n}_email`, "Please enter a valid email address or leave it empty.");
  });

  if (!v.sameRep) {
    if (x.rep_name.length < 3) bad("rep_name", "Please enter the Team Representative\u2019s full name.");
    if (!x.rep_role) bad("rep_role", "Please choose the relation to the team.");
    if (!PHONE_RE.test(x.rep_phone)) bad("rep_phone", "Please enter a valid mobile number (digits only, e.g. 01XXXXXXXXX).");
    if (x.rep_email && !EMAIL_RE.test(x.rep_email)) bad("rep_email", "Please enter a valid email address or leave it empty.");
  }

  // the three team members must be three different people
  const members = [
    { who: "the Team Leader", id: v.student_id, email: v.email, fid: "leader_student_id", femail: "leader_email" },
    { who: "Debater 1", id: x.debater_1_student_id, email: x.debater_1_email, fid: "debater_1_student_id", femail: "debater_1_email" },
    { who: "Debater 2", id: x.debater_2_student_id, email: x.debater_2_email, fid: "debater_2_student_id", femail: "debater_2_email" }
  ];
  const ids = new Map(), mails = new Map();
  members.forEach(m => {
    const id = m.id.toLowerCase(), em = m.email.toLowerCase();
    if (id) { if (ids.has(id)) bad(m.fid, `This Student ID is already used for ${ids.get(id)}.`); else ids.set(id, m.who); }
    if (em) { if (mails.has(em)) bad(m.femail, `This email is already used for ${mails.get(em)}.`); else mails.set(em, m.who); }
  });

  if (!form.querySelector("#f-consent").checked) bad("consent", "Please tick the confirmation box to continue.");
  return problems;
}

function collectForm(form, roleKey) {
  const val = n => (form.elements[n]?.value || "").trim();
  const values = { name: val("name"), email: val("email").toLowerCase(), phone: val("phone"), institution: val("institution"), student_id: val("student_id"), note: val("note"), extra: {} };
  (EXTRA_FIELDS[roleKey] || []).forEach(f => {
    values.extra[f.k] = f.type === "checks"
      ? Array.from(form.querySelectorAll(`[data-checks="${f.k}"] input:checked`)).map(i => i.value).join(", ")
      : val(f.k);
  });
  return values;
}

function validate(form, roleKey, v) {
  const problems = [];
  const bad = (name, message) => problems.push({ name, message });
  if (v.name.length < 3) bad("name", "Please enter your full name.");
  if (!EMAIL_RE.test(v.email)) bad("email", "Please enter a valid email address.");
  if (!PHONE_RE.test(v.phone)) bad("phone", "Please enter a valid mobile number (digits only, e.g. 01XXXXXXXXX).");
  if (v.institution.length < 2) bad("institution", "Please enter your university or organisation.");
  (EXTRA_FIELDS[roleKey] || []).forEach(f => { if (f.req && !v.extra[f.k]) bad(f.k, "Please complete this field."); });
  if (!form.querySelector("#f-consent").checked) bad("consent", "Please tick the confirmation box to continue.");
  return problems;
}

function showFormError(message) {
  const box = $("form-error");
  if (!box) return;
  box.hidden = !message;
  box.querySelector("span").textContent = message || "";
  if (message) box.scrollIntoView({ block: "center", behavior: "smooth" });
}

async function submitForm(roleKey, form) {
  showFormError("");
  form.querySelectorAll("[aria-invalid]").forEach(n => n.removeAttribute("aria-invalid"));
  form.querySelectorAll(".err").forEach(n => { n.textContent = ""; });
  const values = roleKey === "participant" ? collectTeamForm(form) : collectForm(form, roleKey);
  const problems = roleKey === "participant" ? validateTeam(form, values) : validate(form, roleKey, values);
  if (problems.length) {
    problems.forEach(p => {
      const node = form.elements[p.name];
      node?.setAttribute?.("aria-invalid", "true");
      const er = $("err-" + p.name); if (er) er.textContent = p.message;
    });
    const first = problems[0];
    (form.elements[first.name] || form.querySelector(`[data-checks="${first.name}"] input`) || $("f-consent"))?.focus();
    return;
  }

  const submit = $("submit");
  const original = submit.innerHTML;
  submit.disabled = true;
  submit.innerHTML = ic("loader", "spin") + " Submitting\u2026";
  const restore = () => { submit.disabled = false; submit.innerHTML = original; };

  // Re-check that registration is still open and the role still has seats.
  let cfg = current.cfg;
  try {
    const fresh = await restGetDoc(COL.config + "/" + cfg.id);
    if (fresh) cfg = { id: cfg.id, ...fresh };
  } catch (_) {}
  const state = registrationState(cfg);
  if (state.mode !== "open") { restore(); showFormError(state.message || "Registration is closed."); return; }
  const rc = cfg.roles?.[roleKey];
  if (!rc?.enabled) { restore(); showFormError("This role is no longer open for registration."); return; }

  let sdk;
  try { sdk = await loadSdk(); }
  catch (_) { restore(); showFormError("Couldn\u2019t reach the server. Please check your connection and try again."); return; }
  const { fs, db } = sdk;

  const id = newTicketId();
  const status = rc.approval === "manual" ? "pending" : "confirmed";
  const extra = Object.fromEntries(Object.entries(values.extra).filter(([, value]) => value));
  const ticket = {
    event_id: String(cfg.id), event_title: String(cfg.event_title || ""), event_date: String(cfg.event_date || ""),
    event_time: String(cfg.event_time || ""), venue: String(cfg.venue || ""), role: roleKey, status,
    name: values.name, email: values.email, phone: values.phone, institution: values.institution,
    student_id: values.student_id, extra, note: values.note, short_code: newShortCode(),
    dedupe_key: await dedupeKey(cfg.id, values.email), checked_in: false, created_at: Date.now()
  };

  try {
    await fs.runTransaction(db, async tx => {
      const counterRef = fs.doc(db, COL.counters, cfg.id + "_" + roleKey);
      const counterSnap = await tx.get(counterRef);
      const previous = counterSnap.exists() ? Number(counterSnap.data().count) || 0 : 0;
      if (rc.capacity > 0 && previous >= rc.capacity) throw new Error("ROLE_FULL");
      tx.set(fs.doc(db, COL.tickets, id), ticket);
      tx.set(counterRef, { count: previous + 1, event_id: String(cfg.id), role: roleKey, last_ticket: id, updated_at: Date.now() });
      tx.set(fs.doc(db, COL.dedupe, ticket.dedupe_key), { ticket_id: id, event_id: String(cfg.id), created_at: Date.now() });
    });
  } catch (error) {
    console.error("Registration failed:", error);
    restore();
    if (error?.message === "ROLE_FULL") showFormError("Sorry, this role has just become full.");
    else if (error?.code === "permission-denied") showFormError("We couldn\u2019t complete your registration. This email may already be registered for this event, the role may be full, or registration has just closed. If you registered before, open your ticket from the same device or contact the organisers.");
    else if (error?.code === "unavailable" || error?.code === "failed-precondition") showFormError("Network problem. Please check your connection and try again.");
    else showFormError("Something went wrong. Please try again.");
    return;
  }

  saveTicketLocally({ id, ...ticket });
  history.replaceState(null, "", location.pathname + "#ticket=" + id);

  // E-mail in the background; the ticket is already on screen.
  const emailNote = (async () => {
    try {
      const emailCfg = await mailer.getEmailConfig();
      if (!emailEnabledFor(emailCfg, "received")) return "";
      mailer.notifyTicket("received", id, ticket);
      return ticket.email;
    } catch (_) { return ""; }
  })();

  showTicketPage(id, { data: ticket, justRegistered: true, emailNote });
}

/* ======================================================================
   Ticket page
   ====================================================================== */
let liveSignature = "";
let unsubscribe = null;
let pollTimer = 0;

function ticketShell(inner) {
  app.className = "";
  app.style.cssText = "";
  app.innerHTML = `<div class="ticket-wrap">${inner}</div>`;
}

async function showTicketPage(id, opts = {}) {
  window.scrollTo(0, 0);
  ticketShell('<div class="ticket"><div class="ticket-head" style="--c:#0a7ab8"><span class="ticket-brand">DEBATING CLUB OF BUBT</span><span class="sk" style="width:70%;height:24px;margin:14px auto 12px"></span></div><div class="ticket-body"><span class="sk" style="width:55%;height:22px;margin:0 auto 18px"></span><span class="sk" style="width:240px;height:240px;margin:0 auto"></span></div></div>');

  let data = opts.data || null;
  if (!data) {
    try {
      const pre = window.__bdcPre;
      if (pre && pre.kind === "ticket" && pre.id === id) {
        const json = await pre.p;
        data = json.missing ? null : decodeFields(json.fields || {});
      } else data = await restGetDoc(COL.tickets + "/" + id);
    } catch (_) {
      try { const { fs, db } = await loadSdk(); const s = await fs.getDoc(fs.doc(db, COL.tickets, id)); data = s.exists() ? s.data() : null; }
      catch (error) { ticketShell(`<div class="ticket"><div class="ticket-body">${stateCard("bad", "Couldn\u2019t load the ticket", "Please check your internet connection and try again.", '<button type="button" class="btn primary" onclick="location.reload()">Try again</button>')}</div></div>`); return; }
    }
  }
  if (!data) {
    ticketShell(`<div class="ticket"><div class="ticket-body">${stateCard("bad", "Ticket not found", "This ticket link is not valid, or the registration was removed. Please check the link or contact the organisers.", '<a class="btn primary" href="./">Go to the website</a>')}</div></div>`);
    return;
  }
  liveSignature = "";
  renderTicket(data, id, opts);
  startLive(id);
}

function startLive(id) {
  unsubscribe?.(); unsubscribe = null; clearInterval(pollTimer);
  loadSdk().then(({ fs, db }) => {
    unsubscribe = fs.onSnapshot(fs.doc(db, COL.tickets, id), snap => {
      if (snap.exists()) renderTicket(snap.data(), id, {});
    }, () => {});
  }).catch(() => {
    pollTimer = setInterval(async () => {
      if (document.hidden) return;
      try { const d = await restGetDoc(COL.tickets + "/" + id); if (d) renderTicket(d, id, {}); } catch (_) {}
    }, 20000);
  });
}

function renderTicket(t, id, opts) {
  const signature = [t.status, t.checked_in, t.checked_in_at].join("|");
  if (signature === liveSignature && !opts.justRegistered) return;
  const first = !liveSignature;
  liveSignature = signature;

  const role = ROLE_MAP[t.role] || { label: t.role, color: "#0a7ab8" };
  const confirmed = t.status === "confirmed", pending = t.status === "pending", rejected = t.status === "rejected";

  let banner = "";
  if (t.checked_in) banner = `<div class="banner done">${ic("check")}<div><strong>Checked in</strong><span>${esc(formatDateTime(t.checked_in_at))}</span></div></div>`;
  else if (confirmed) banner = `<div class="banner ok">${ic("check")}<div><strong>Confirmed</strong><span>Show this QR code at the registration desk.</span></div></div>`;
  else if (pending) banner = `<div class="banner wait">${ic("hourglass")}<div><strong>Pending approval</strong><span>The organisers will review your registration. This page updates by itself \u2014 keep this link.</span></div></div>`;
  else if (rejected) banner = `<div class="banner bad">${ic("xcircle")}<div><strong>Not approved</strong><span>Please contact the organisers if you think this is a mistake.</span></div></div>`;

  const team = teamInfo(t);
  const details = [["Date", formatDate(t.event_date)], ["Time", t.event_time], ["Venue", t.venue], ["Institution", t.institution]].filter(r => r[1]);
  const wrap = app.querySelector(".ticket-wrap");
  wrap.innerHTML = `<article class="ticket" style="--c:${role.color}">
      <header class="ticket-head"><img class="ticket-logo" src="assets/Logo/logo-192.png" width="64" height="64" alt="Debating Club of BUBT"><span class="ticket-brand">DEBATING CLUB OF BUBT</span><h1>${esc(t.event_title)}</h1>
        <span class="ticket-role">${roleIc(t.role)} ${esc(role.label)}</span></header>
      <div class="ticket-body">
        ${opts.justRegistered ? `<p class="success">${ic("check")} ${pending ? "Registration received!" : "You\u2019re registered!"}</p><div id="mail-note"></div>` : ""}
        ${banner}
        <div class="t-name">${esc(team ? team.name : t.name)}</div>
        ${team ? `<p class="t-teamsub">Team registration \u00b7 ${team.members.length} people</p>` : ""}
        <dl class="t-details">${details.map(([k, v]) => `<div><dt>${esc(k)}</dt><dd>${esc(v)}</dd></div>`).join("")}</dl>
        ${team ? `<div class="t-team"><div class="t-team-title">TEAM MEMBERS</div><ul class="t-members">${team.members.map(m => `<li style="--c:${MEMBER_COLORS[m.role] || "#0a7ab8"}"><i></i><span class="m-role">${esc(m.role)}</span><span class="m-name">${esc(m.name)}${m.note ? `<small>${esc(m.note)}</small>` : ""}</span></li>`).join("")}</ul></div>` : ""}
        <div class="qr-zone" id="qr-zone">${rejected ? "" : confirmed ? '<span class="sub" style="margin:0">Preparing QR code\u2026</span>' : `<div class="qr-locked">${ic("lock")}<span>Your QR code appears here once your registration is approved.</span></div>`}</div>
        <div class="t-code"><span>TICKET CODE</span><strong>${esc(t.short_code)}</strong></div>
        <div class="t-actions">
          ${confirmed ? `<button type="button" class="btn primary" id="dl">${ic("download")} Download ticket</button>` : ""}
          <button type="button" class="btn" id="share">${ic("link")} Copy ticket link</button>
          <a class="btn" href="./">Back to the website</a>
        </div>
        <p class="fine">Keep this link private \u2014 anyone with it can see this ticket. Bring a photo ID if asked.</p>
      </div></article>`;

  if (opts.emailNote) opts.emailNote.then(to => {
    const slot = $("mail-note");
    if (slot && to) slot.innerHTML = `<p class="mailnote">A confirmation email is on its way to <b>${esc(to)}</b>. Check your spam folder if you don\u2019t see it.</p>`;
  });

  $("share").addEventListener("click", async () => {
    const link = ticketLink(id);
    try {
      if (navigator.share) await navigator.share({ title: t.event_title + " ticket", url: link });
      else { await navigator.clipboard.writeText(link); toast("Ticket link copied."); }
    } catch (_) { try { await navigator.clipboard.writeText(link); toast("Ticket link copied."); } catch (e) { toast(link); } }
  });

  if (confirmed) {
    const zone = $("qr-zone");
    brandedQrCanvas(ticketLink(id), 640).then(canvas => {
      if (!zone.isConnected) return;
      zone.textContent = "";
      if (canvas) { canvas.classList.add("branded"); canvas.setAttribute("role", "img"); canvas.setAttribute("aria-label", "Ticket QR code with the club logo"); zone.appendChild(canvas); if (t.checked_in) zone.classList.add("used"); }
      else zone.innerHTML = '<span class="sub" style="margin:0">The QR code could not be generated. Show your ticket code instead.</span>';
    });
    $("dl")?.addEventListener("click", () => downloadTicketPng(t, id, role));
  }
  if (first) window.scrollTo(0, 0);
}

if (typeof CanvasRenderingContext2D !== "undefined" && !CanvasRenderingContext2D.prototype.roundRect) {
  CanvasRenderingContext2D.prototype.roundRect = function (x, y, w, h) { this.rect(x, y, w, h); };
}

async function downloadTicketPng(t, id, role) {
  const team = teamInfo(t);
  try { await Promise.all([document.fonts?.load("800 40px Inter"), document.fonts?.load("600 24px Inter")]); } catch (_) {}
  const logo = await loadImageCached(BRAND_FULL_LOGO_SRC);
  const W = 900, MAXH = 2600;
  const canvas = document.createElement("canvas");
  canvas.width = W; canvas.height = MAXH;
  const ctx = canvas.getContext("2d");
  const FONT = "Inter, Arial, sans-serif";

  const fill = (color, x, y, w, h, r) => { ctx.fillStyle = color; ctx.beginPath(); roundedPath(ctx, x, y, w, h, [r, r, r, r]); ctx.fill(); };
  const wrapLines = (text, maxWidth, maxLines) => {
    const words = String(text).split(/\s+/); const lines = []; let line = "";
    for (const word of words) {
      const test = line ? line + " " + word : word;
      if (ctx.measureText(test).width > maxWidth && line) { lines.push(line); line = word; } else line = test;
    }
    if (line) lines.push(line);
    if (lines.length > maxLines) { lines.length = maxLines; lines[maxLines - 1] = lines[maxLines - 1].replace(/\s*\S*$/, "") + "\u2026"; }
    return lines;
  };
  const fit = (text, maxWidth) => { let s = String(text); while (s.length > 1 && ctx.measureText(s).width > maxWidth) s = s.slice(0, -1); return s.length < String(text).length ? s.trimEnd() + "\u2026" : s; };

  ctx.fillStyle = "#0b1220"; ctx.fillRect(0, 0, W, MAXH);

  // ---- header with the club logo
  const headH = 470;
  const grad = ctx.createLinearGradient(0, 0, W, headH);
  grad.addColorStop(0, role.color); grad.addColorStop(1, "#0a2540");
  ctx.fillStyle = grad; ctx.fillRect(0, 0, W, headH);
  ctx.save(); ctx.fillStyle = "rgba(255,255,255,.07)"; ctx.beginPath(); ctx.arc(W - 40, 40, 230, 0, Math.PI * 2); ctx.fill(); ctx.restore();

  const lx = W / 2, ly = 118, lr = 78;
  ctx.save(); ctx.shadowColor = "rgba(0,0,0,.35)"; ctx.shadowBlur = 30; ctx.shadowOffsetY = 10;
  ctx.fillStyle = "#fff"; ctx.beginPath(); ctx.arc(lx, ly, lr, 0, Math.PI * 2); ctx.fill(); ctx.restore();
  if (logo) {
    ctx.save(); ctx.beginPath(); ctx.arc(lx, ly, lr - 4, 0, Math.PI * 2); ctx.clip();
    const ls = (lr - 4) * 2 * 1.18; ctx.drawImage(logo, lx - ls / 2, ly - ls / 2, ls, ls); ctx.restore();
  }
  ctx.textAlign = "center";
  ctx.fillStyle = "rgba(255,255,255,.9)"; ctx.font = `700 24px ${FONT}`; ctx.fillText("DEBATING CLUB OF BUBT", W / 2, 244);
  ctx.fillStyle = "#fff"; ctx.font = `800 50px ${FONT}`;
  const titleLines = wrapLines(t.event_title, W - 120, 2);
  titleLines.forEach((line, i) => ctx.fillText(line, W / 2, 308 + i * 58));
  const pillY = 308 + (titleLines.length - 1) * 58 + 34;
  ctx.font = `800 26px ${FONT}`;
  const label = role.label.toUpperCase();
  const lw = ctx.measureText(label).width + 56;
  fill("rgba(0,0,0,.35)", W / 2 - lw / 2, pillY, lw, 48, 24);
  ctx.fillStyle = "#fff"; ctx.fillText(label, W / 2, pillY + 33);

  // ---- who / when / where
  let y = headH + 78;
  ctx.fillStyle = "#fff"; ctx.font = `800 46px ${FONT}`;
  wrapLines(team ? team.name : t.name, W - 120, 2).forEach(line => { ctx.fillText(line, W / 2, y); y += 56; });
  if (team) { ctx.fillStyle = "#7f93aa"; ctx.font = `600 22px ${FONT}`; ctx.fillText("TEAM REGISTRATION", W / 2, y - 6); y += 22; }
  ctx.fillStyle = "#9db0c6"; ctx.font = `500 28px ${FONT}`;
  y += 10;
  [formatDate(t.event_date) + (t.event_time ? " \u00b7 " + t.event_time : ""), t.venue, t.institution].filter(Boolean).forEach(line => { ctx.fillText(fit(line, W - 120), W / 2, y); y += 42; });

  // ---- team members
  if (team) {
    y += 14;
    const bx = 90, bw = W - 180, rowH = 62;
    ctx.textAlign = "left";
    team.members.forEach(m => {
      const c = MEMBER_COLORS[m.role] || "#38a9e0";
      fill("rgba(255,255,255,.06)", bx, y, bw, rowH - 10, 14);
      fill(c, bx, y, 8, rowH - 10, 4);
      ctx.fillStyle = "#9db0c6"; ctx.font = `700 20px ${FONT}`; ctx.fillText(m.role.toUpperCase(), bx + 28, y + 35);
      ctx.fillStyle = "#fff"; ctx.font = `700 26px ${FONT}`; ctx.fillText(fit(m.name, bw - 300), bx + 300, y + 36);
      y += rowH;
    });
    ctx.textAlign = "center";
  }

  // ---- branded QR
  y += 26;
  const qrSize = 560, qx = (W - qrSize) / 2, qy = y + 28;
  ctx.save(); ctx.shadowColor = "rgba(0,0,0,.45)"; ctx.shadowBlur = 40; ctx.shadowOffsetY = 14;
  fill("#ffffff", qx - 28, qy - 28, qrSize + 56, qrSize + 56, 36); ctx.restore();
  await drawBrandedQr(ctx, ticketLink(id), qx, qy, qrSize, { verify: true, margin: 2 });

  y = qy + qrSize + 92;
  ctx.fillStyle = "#9db0c6"; ctx.font = `600 22px ${FONT}`; ctx.fillText("TICKET CODE", W / 2, y);
  ctx.fillStyle = "#fff"; ctx.font = "800 50px 'Courier New', monospace"; ctx.fillText(t.short_code, W / 2, y + 58);
  ctx.fillStyle = "#6f8399"; ctx.font = `500 21px ${FONT}`; ctx.fillText("Show this ticket at the registration desk", W / 2, y + 112);
  ctx.fillStyle = "#4f95d4"; ctx.font = `italic 600 21px ${FONT}`; ctx.fillText("Learn to Debate, Debate to Learn", W / 2, y + 148);
  const H = Math.min(MAXH, Math.ceil(y + 190));

  const out = document.createElement("canvas");
  out.width = W; out.height = H;
  out.getContext("2d").drawImage(canvas, 0, 0, W, H, 0, 0, W, H);
  out.toBlob(blob => {
    if (!blob) { toast("Could not create the image. Take a screenshot instead.", true); return; }
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url; a.download = "BUBTDC-ticket-" + t.short_code + ".png";
    document.body.appendChild(a); a.click(); a.remove();
    setTimeout(() => URL.revokeObjectURL(url), 2000);
  }, "image/png");
}

/* ------------------------------------------------------------------ start */
if (ticketIdFromHash) showTicketPage(ticketIdFromHash);
else if (eventId) startRegistration();
else showNoEvent();
