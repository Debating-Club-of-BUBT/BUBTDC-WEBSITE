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
  ticketLink, formatDate, formatDateTime, getSavedTickets, saveTicketLocally, drawBrandQr, qrCanvas, teamMembers, loadLogo,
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
  participant: [], // participants register as a team, see TEAM_* below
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
        <span class="tag ${rc.approval === "manual" ? "" : "ok"}">${rc.approval === "manual" ? "Needs approval" : "Instant ticket"}</span>${rc.capacity > 0 ? `<span class="tag ${full ? "bad" : ""}">${full ? "Full" : left + (r.key === "participant" ? " team slot" : " seat") + (left === 1 ? "" : "s") + " left"}</span>` : ""}</span>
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

/* ----------------------------------------------------- team (participant) form */
const TEAM_MEMBERS = [
  { key: "l", title: "Team Leader", note: "Leads the team. Full contact details are needed.", fields: [["name", "Full name", "text", 80, "name"], ["sid", "Student ID", "text", 32, "off"], ["phone", "Mobile number", "tel", 20, "tel"], ["email", "Email address", "email", 100, "email"]] },
  { key: "d2", title: "Debater 2", note: "", fields: [["name", "Full name", "text", 80, "name"], ["sid", "Student ID", "text", 32, "off"], ["phone", "Mobile number", "tel", 20, "tel"]] },
  { key: "d3", title: "Debater 3", note: "", fields: [["name", "Full name", "text", 80, "name"], ["sid", "Student ID", "text", 32, "off"], ["phone", "Mobile number", "tel", 20, "tel"]] }
];
const memberField = (prefix, [k, label, type, max, auto]) =>
  fieldHtml({ k: prefix + "_" + k, label, type, max, req: true, auto: auto === "off" ? "off" : auto, inputmode: type === "tel" ? "tel" : type === "email" ? "email" : undefined });

function teamFormHtml() {
  const num = n => `<span class="mnum">${n}</span>`;
  return `
    <div class="sep">Team</div>
    <div class="grid2">
      ${fieldHtml({ k: "team_name", label: "Team name", type: "text", max: 80, req: true })}
      ${fieldHtml({ k: "institution", label: "University / Organisation", type: "text", max: 100, req: true, auto: "organization" })}
      ${fieldHtml({ k: "experience", label: "Team experience", type: "select", options: EXPERIENCE_DEBATE, req: true })}
    </div>
    ${TEAM_MEMBERS.map((m, i) => `
      <div class="sep">${num(i + 1)} ${esc(m.title)}</div>
      ${m.note ? `<p class="mnote">${esc(m.note)}</p>` : ""}
      <div class="grid2">${m.fields.map(f => memberField(m.key, f)).join("")}</div>`).join("")}
    <div class="sep">${num(4)} Team Representative</div>
    <p class="mnote">Our contact person for the team. The ticket and all updates are sent to this email.</p>
    <label class="consent rep-same"><input type="checkbox" id="rep-same"><span>The team leader is also the team representative</span></label>
    <div id="rep-fields" class="grid2">
      ${fieldHtml({ k: "r_name", label: "Full name", type: "text", max: 80, req: true, auto: "off" })}
      ${fieldHtml({ k: "r_phone", label: "Mobile number", type: "tel", max: 20, req: true, auto: "off", inputmode: "tel" })}
      ${fieldHtml({ k: "r_email", label: "Email address", type: "email", max: 100, req: true, auto: "off", inputmode: "email" })}
      ${fieldHtml({ k: "r_role", label: "Role (optional)", type: "text", max: 60, auto: "off" })}
    </div>`;
}

function renderForm(roleKey) {
  const { cfg } = current;
  const role = ROLE_MAP[roleKey];
  const rc = cfg.roles[roleKey];
  const isTeam = roleKey === "participant";
  const common = [
    { k: "name", label: "Full name", type: "text", max: 80, req: true, auto: "name" },
    { k: "email", label: "Email address", type: "email", max: 100, req: true, auto: "email", inputmode: "email" },
    { k: "phone", label: "Mobile number", type: "tel", max: 20, req: true, auto: "tel", inputmode: "tel" },
    { k: "institution", label: roleKey === "guest" ? "Organisation" : "University / Organisation", type: "text", max: 100, req: true, auto: "organization" }
  ];
  if (roleKey !== "guest") common.push({ k: "student_id", label: "Student ID (if applicable)", type: "text", max: 32 });
  const extras = EXTRA_FIELDS[roleKey] || [];
  const pickedNote = isTeam
    ? "One team = 1 team leader, 2 debaters and a team representative. You get one QR ticket for the whole team."
    : rc.approval === "manual" ? "The organisers will review your registration before your ticket is confirmed." : "Your ticket is confirmed instantly after you submit.";

  panel.innerHTML = `${stepper(2)}<div class="body">
    <button type="button" class="back" id="back">${ic("back")} Change role</button>
    <div class="picked" style="--c:${role.color}"><span class="role-ic" style="--c:${role.color}">${roleIc(roleKey)}</span>
      <div><strong>${esc(isTeam ? "Participant \u2014 team registration" : role.label)}</strong><small>${esc(pickedNote)}</small></div></div>
    <form id="form" novalidate>
      ${isTeam ? teamFormHtml() : `<div class="grid2">${common.map(fieldHtml).join("")}</div>`}
      ${extras.length ? `<div class="sep">${esc(role.label)} details</div><div class="grid2">${extras.map(fieldHtml).join("")}</div>` : ""}
      <div class="field" style="margin-top:14px"><label for="f-note">Anything else we should know? (optional)</label><textarea id="f-note" name="note" rows="2" maxlength="300"></textarea></div>
      <label class="consent"><input type="checkbox" id="f-consent"><span>I confirm the information above is correct and agree to be contacted about this event.</span></label>
      <div class="err" id="err-consent" style="margin-left:28px"></div>
      <div class="alert" id="form-error" role="alert" hidden>${ic("alert")}<span></span></div>
      <div class="submit-row"><button type="submit" class="btn primary block" id="submit">${ic("ticket")} ${rc.approval === "manual" ? "Submit registration" : isTeam ? "Register team & get ticket" : "Get my ticket"}</button></div>
    </form></div>`;

  $("back").addEventListener("click", () => { history.replaceState(null, "", location.pathname + "?event=" + encodeURIComponent(eventId)); renderRoles(); });
  const form = $("form");
  form.addEventListener("submit", e => { e.preventDefault(); submitForm(roleKey, form); });
  form.addEventListener("input", e => {
    const t = e.target;
    if (t.getAttribute?.("aria-invalid")) { t.removeAttribute("aria-invalid"); const er = $("err-" + t.name); if (er) er.textContent = ""; }
  });
  $("rep-same")?.addEventListener("change", e => { $("rep-fields").hidden = e.target.checked; });
  (form.elements.name || form.elements.team_name)?.focus({ preventScroll: true });
}

const val = (form, n) => (form.elements[n]?.value || "").trim();

function collectForm(form, roleKey) {
  const values = { name: val(form, "name"), email: val(form, "email").toLowerCase(), phone: val(form, "phone"), institution: val(form, "institution"), student_id: val(form, "student_id"), note: val(form, "note"), extra: {} };
  (EXTRA_FIELDS[roleKey] || []).forEach(f => {
    values.extra[f.k] = f.type === "checks"
      ? Array.from(form.querySelectorAll(`[data-checks="${f.k}"] input:checked`)).map(i => i.value).join(", ")
      : val(form, f.k);
  });
  return values;
}

/** Turns the team form into the ticket fields. One ticket (and one QR) per team. */
function collectTeam(form) {
  const m = (p, withEmail) => ({ name: val(form, p + "_name"), student_id: val(form, p + "_sid"), phone: val(form, p + "_phone"), ...(withEmail ? { email: val(form, p + "_email").toLowerCase() } : {}) });
  const leader = m("l", true), d2 = m("d2"), d3 = m("d3");
  const same = $("rep-same").checked;
  const rep = same
    ? { name: leader.name, phone: leader.phone, email: leader.email, designation: "Team Leader" }
    : { name: val(form, "r_name"), phone: val(form, "r_phone"), email: val(form, "r_email").toLowerCase(), designation: val(form, "r_role") };
  const teamName = val(form, "team_name").replace(/\s+/g, " ");
  return {
    name: teamName, email: rep.email, phone: rep.phone, institution: val(form, "institution"), student_id: leader.student_id, note: val(form, "note"),
    extra: { team_name: teamName, experience: val(form, "experience"), leader, debater_2: d2, debater_3: d3, representative: rep },
    repSame: same
  };
}

function validate(form, roleKey, v) {
  const problems = [];
  const bad = (name, message) => problems.push({ name, message });
  if (roleKey === "participant") {
    const e = v.extra;
    if (v.name.length < 3) bad("team_name", "Please enter your team name (at least 3 letters).");
    if (v.institution.length < 2) bad("institution", "Please enter your university or organisation.");
    if (!e.experience) bad("experience", "Please select your team\u2019s experience.");
    [["l", "Team Leader", e.leader], ["d2", "Debater 2", e.debater_2], ["d3", "Debater 3", e.debater_3]].forEach(([p, title, mem]) => {
      if (mem.name.length < 3) bad(p + "_name", `Please enter the full name of ${title}.`);
      if (mem.student_id.length < 3) bad(p + "_sid", "Please enter the Student ID.");
      if (!PHONE_RE.test(mem.phone)) bad(p + "_phone", "Please enter a valid mobile number (e.g. 01XXXXXXXXX).");
    });
    if (!EMAIL_RE.test(e.leader.email)) bad("l_email", "Please enter a valid email address.");
    const ids = [e.leader.student_id, e.debater_2.student_id, e.debater_3.student_id].map(x => x.toLowerCase());
    ["d2", "d3"].forEach((p, i) => { const id = ids[i + 1]; if (id && ids.filter(x => x === id).length > 1) bad(p + "_sid", "Each team member needs a different Student ID."); });
    if (!v.repSame) {
      if (e.representative.name.length < 3) bad("r_name", "Please enter the representative\u2019s full name.");
      if (!PHONE_RE.test(e.representative.phone)) bad("r_phone", "Please enter a valid mobile number.");
      if (!EMAIL_RE.test(e.representative.email)) bad("r_email", "Please enter a valid email address.");
    }
  } else {
    if (v.name.length < 3) bad("name", "Please enter your full name.");
    if (!EMAIL_RE.test(v.email)) bad("email", "Please enter a valid email address.");
    if (!PHONE_RE.test(v.phone)) bad("phone", "Please enter a valid mobile number (digits only, e.g. 01XXXXXXXXX).");
    if (v.institution.length < 2) bad("institution", "Please enter your university or organisation.");
    (EXTRA_FIELDS[roleKey] || []).forEach(f => { if (f.req && !v.extra[f.k]) bad(f.k, "Please complete this field."); });
  }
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
  const values = roleKey === "participant" ? collectTeam(form) : collectForm(form, roleKey);
  const problems = validate(form, roleKey, values);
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
  const dedupeSource = roleKey === "participant"
    ? "team|" + values.institution.toLowerCase().replace(/\s+/g, " ") + "|" + values.name.toLowerCase().replace(/\s+/g, " ")
    : values.email;
  const ticket = {
    event_id: String(cfg.id), event_title: String(cfg.event_title || ""), event_date: String(cfg.event_date || ""),
    event_time: String(cfg.event_time || ""), venue: String(cfg.venue || ""), role: roleKey, status,
    name: values.name, email: values.email, phone: values.phone, institution: values.institution,
    student_id: values.student_id, extra, note: values.note, short_code: newShortCode(),
    dedupe_key: await dedupeKey(cfg.id, dedupeSource), checked_in: false, created_at: Date.now()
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

  const members = teamMembers(t);
  const details = [["Date", formatDate(t.event_date)], ["Time", t.event_time], ["Venue", t.venue], ["Institution", t.institution]].filter(r => r[1]);
  const wrap = app.querySelector(".ticket-wrap");
  wrap.innerHTML = `<article class="ticket" style="--c:${role.color}">
      <header class="ticket-head"><img class="ticket-logo" src="assets/Logo/logo-96.png" width="52" height="52" alt=""><span class="ticket-brand">DEBATING CLUB OF BUBT</span><h1>${esc(t.event_title)}</h1>
        <span class="ticket-role">${roleIc(t.role)} ${esc(role.label)}${members.length ? " \u00b7 Team" : ""}</span></header>
      <div class="ticket-body">
        ${opts.justRegistered ? `<p class="success">${ic("check")} ${pending ? "Registration received!" : "You\u2019re registered!"}</p><div id="mail-note"></div>` : ""}
        ${banner}
        <div class="t-name">${members.length ? '<small class="t-kicker">TEAM</small>' : ""}${esc(t.name)}</div>
        <dl class="t-details">${details.map(([k, v]) => `<div><dt>${esc(k)}</dt><dd>${esc(v)}</dd></div>`).join("")}</dl>
        ${members.length ? `<ul class="t-team" aria-label="Team members">${members.map(m => `<li><span class="mrole">${esc(m.label)}</span><strong>${esc(m.name)}</strong>${m.student_id ? `<small>ID ${esc(m.student_id)}</small>` : ""}</li>`).join("")}</ul>` : ""}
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
    qrCanvas(ticketLink(id), 640).then(canvas => {
      if (!zone.isConnected) return;
      zone.textContent = "";
      if (canvas) { canvas.setAttribute("role", "img"); canvas.setAttribute("aria-label", "Ticket QR code"); zone.appendChild(canvas); if (t.checked_in) zone.classList.add("used"); }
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
  const members = teamMembers(t);
  const lines = [formatDate(t.event_date) + (t.event_time ? " \u00b7 " + t.event_time : ""), t.venue, t.institution].filter(Boolean);
  const W = 900, qrSize = 560, headH = 400;
  let y = 480;                                   // name baseline
  const detailsStart = y + 52;
  const afterDetails = detailsStart + lines.length * 42;
  const membersH = members.length ? 24 + members.length * 40 : 0;
  const qy = afterDetails + membersH + 44;
  const H = qy + qrSize + 230;
  const canvas = document.createElement("canvas");
  canvas.width = W; canvas.height = H;
  const ctx = canvas.getContext("2d");
  ctx.fillStyle = "#0b1220"; ctx.fillRect(0, 0, W, H);
  const grad = ctx.createLinearGradient(0, 0, W, headH);
  grad.addColorStop(0, role.color); grad.addColorStop(1, "#0a2540");
  ctx.fillStyle = grad; ctx.fillRect(0, 0, W, headH);

  const logo = await loadLogo();
  if (logo) {
    ctx.fillStyle = "#fff"; ctx.beginPath(); ctx.arc(W / 2, 74, 44, 0, Math.PI * 2); ctx.fill();
    ctx.save(); ctx.beginPath(); ctx.arc(W / 2, 74, 41, 0, Math.PI * 2); ctx.clip(); ctx.drawImage(logo, W / 2 - 43, 74 - 43, 86, 86); ctx.restore();
  }
  const wrapText = (text, x, yy, maxWidth, lineHeight, maxLines) => {
    const words = String(text).split(/\s+/); let line = ""; let n = 0;
    for (const word of words) {
      const test = line ? line + " " + word : word;
      if (ctx.measureText(test).width > maxWidth && line) { ctx.fillText(line, x, yy); yy += lineHeight; line = word; if (++n >= maxLines - 1) break; }
      else line = test;
    }
    ctx.fillText(line, x, yy); return yy + lineHeight;
  };
  ctx.textAlign = "center"; ctx.fillStyle = "rgba(255,255,255,.85)";
  ctx.font = "700 24px Inter, Arial, sans-serif"; ctx.fillText("DEBATING CLUB OF BUBT", W / 2, 158);
  ctx.fillStyle = "#fff"; ctx.font = "800 50px Inter, Arial, sans-serif";
  wrapText(t.event_title, W / 2, 228, W - 120, 60, 2);
  ctx.font = "800 26px Inter, Arial, sans-serif";
  const label = (role.label + (members.length ? " \u00b7 Team" : "")).toUpperCase();
  const lw = ctx.measureText(label).width + 56;
  ctx.fillStyle = "rgba(0,0,0,.35)"; ctx.beginPath(); ctx.roundRect(W / 2 - lw / 2, 326, lw, 50, 25); ctx.fill();
  ctx.fillStyle = "#fff"; ctx.fillText(label, W / 2, 360);

  ctx.fillStyle = "#fff"; ctx.font = "800 46px Inter, Arial, sans-serif"; ctx.fillText(t.name, W / 2, y);
  ctx.fillStyle = "#9db0c6"; ctx.font = "500 27px Inter, Arial, sans-serif";
  let ly = detailsStart;
  lines.forEach(line => { ctx.fillText(line, W / 2, ly); ly += 42; });
  if (members.length) {
    ly += 8;
    members.forEach(m => {
      ctx.textAlign = "right"; ctx.fillStyle = "#6f8399"; ctx.font = "600 22px Inter, Arial, sans-serif"; ctx.fillText(m.label.toUpperCase(), W / 2 - 14, ly);
      ctx.textAlign = "left"; ctx.fillStyle = "#e7eef7"; ctx.font = "700 26px Inter, Arial, sans-serif"; ctx.fillText(m.name, W / 2 + 14, ly);
      ly += 40;
    });
    ctx.textAlign = "center";
  }

  const qx = (W - qrSize) / 2;
  ctx.fillStyle = "#fff"; ctx.beginPath(); ctx.roundRect(qx - 24, qy - 24, qrSize + 48, qrSize + 48, 30); ctx.fill();
  await drawBrandQr(ctx, ticketLink(id), qx, qy, qrSize, { margin: 1 });

  ctx.textAlign = "center";
  ctx.fillStyle = "#9db0c6"; ctx.font = "600 22px Inter, Arial, sans-serif"; ctx.fillText("TICKET CODE", W / 2, qy + qrSize + 82);
  ctx.fillStyle = "#fff"; ctx.font = "800 48px 'Courier New', monospace"; ctx.fillText(t.short_code, W / 2, qy + qrSize + 142);
  ctx.fillStyle = "#6f8399"; ctx.font = "500 20px Inter, Arial, sans-serif"; ctx.fillText("Show this ticket at the registration desk", W / 2, H - 40);

  canvas.toBlob(blob => {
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
