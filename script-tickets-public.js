/* ==========================================================================
   BUBTDC Event Tickets — main-website side
   The registration form and the ticket page now live on their own lightweight
   page (register.html), so they open fast and never wait for the full website.
   This file only:
     - adds the "Register for this event" call-to-action on an event's details page
     - sends old links (#register=..., #ticket=...) to the new page
   ========================================================================== */
import { doc, getDoc } from "https://www.gstatic.com/firebasejs/10.8.0/firebase-firestore.js";
import {
  db, COL, ROLES, roleLabel, esc, el, registerLink, ticketLink, formatDateTime, getSavedTickets
} from "./script-tickets-core.js";

async function loadConfig(eventId) {
  const snap = await getDoc(doc(db, COL.config, String(eventId)));
  if (!snap.exists()) return null;
  return { id: String(eventId), ...snap.data() };
}

async function loadCounts(cfg) {
  const out = {};
  await Promise.all(ROLES.map(async r => {
    if (!cfg.roles?.[r.key]?.enabled) return;
    try {
      const snap = await getDoc(doc(db, COL.counters, cfg.id + "_" + r.key));
      out[r.key] = snap.exists() ? Number(snap.data().count) || 0 : 0;
    } catch (_) { out[r.key] = 0; }
  }));
  return out;
}

function registrationState(cfg) {
  if (!cfg || cfg.enabled === false) return { mode: "none" };
  if (cfg.open !== true) return { mode: "closed", message: "Registration is closed." };
  if (cfg.deadline_ms && Date.now() > cfg.deadline_ms) return { mode: "closed", message: "The registration deadline has passed." };
  return { mode: "open" };
}

/* ------------------------------------------------ event details page hook */
let hookToken = 0;
const removeEventCta = () => document.getElementById("bdt-event-cta")?.remove();

window.__bubtdcOnEventDetails = async function (event) {
  const token = ++hookToken;
  removeEventCta();
  if (!event || !event.id) return;
  let cfg;
  try { cfg = await loadConfig(event.id); } catch (_) { return; }
  if (token !== hookToken || !cfg || cfg.enabled === false) return;

  const state = registrationState(cfg);
  const oldLink = document.getElementById("event-view-register");
  const oldDisabled = document.getElementById("event-view-register-disabled");
  const note = document.getElementById("event-view-note");
  if (oldLink) oldLink.style.display = "none";
  if (oldDisabled) oldDisabled.style.display = "none";

  const box = el("div", "bdt-cta");
  box.id = "bdt-event-cta";
  const mine = getSavedTickets().filter(t => String(t.event_id) === String(cfg.id));

  if (state.mode === "open") {
    const counts = await loadCounts(cfg);
    if (token !== hookToken) return;
    const button = el("a", "event-register-btn event-view-register-cta bdt-cta-btn");
    button.href = registerLink(cfg.id);
    button.innerHTML = '<i class="fa-solid fa-ticket" aria-hidden="true"></i><span>Register for this event</span>';
    box.appendChild(button);

    const chips = el("div", "bdt-cta-roles");
    ROLES.forEach(r => {
      const rc = cfg.roles?.[r.key];
      if (!rc?.enabled) return;
      const left = rc.capacity > 0 ? rc.capacity - (counts[r.key] || 0) : null;
      const chip = el("span", "bdt-chip" + (left !== null && left <= 0 ? " is-full" : ""));
      chip.style.setProperty("--bdt-c", r.color);
      chip.innerHTML = `<i class="fa-solid ${r.icon}" aria-hidden="true"></i>${esc(r.label)}${left !== null ? ` \u00b7 ${left <= 0 ? "Full" : left + " left"}` : ""}`;
      chips.appendChild(chip);
    });
    box.appendChild(chips);
    if (cfg.deadline_ms) box.appendChild(el("p", "bdt-cta-deadline", "Register before " + formatDateTime(cfg.deadline_ms) + " (Bangladesh time)."));
    if (note) note.textContent = "Choose your role, fill in your details and get your personal QR ticket instantly.";
  } else {
    const closed = el("div", "event-register-btn event-view-register-cta disabled bdt-cta-closed");
    closed.innerHTML = '<i class="fa-solid fa-lock" aria-hidden="true"></i><span>' + esc(state.message || "Registration closed") + "</span>";
    box.appendChild(closed);
    if (note) note.textContent = "Registration is not available for this event right now.";
  }

  mine.forEach(t => {
    const link = el("a", "bdt-cta-mine");
    link.href = ticketLink(t.id);
    link.innerHTML = `<i class="fa-solid fa-qrcode" aria-hidden="true"></i><span>You\u2019re registered as <b>${esc(roleLabel(t.role))}</b> \u2014 view ticket</span>`;
    box.appendChild(link);
  });

  const anchor = note || document.getElementById("event-view-details");
  anchor?.parentNode?.insertBefore(box, anchor);
};

/* ------------------------------------------------ old links -> new page */
// index.html also has a tiny inline script that does this before anything else loads;
// this is the safety net for links opened while the site is already running.
function redirectOldLinks() {
  const hash = location.hash || "";
  const ticket = hash.match(/^#ticket=([A-Z2-7]{24})$/);
  if (ticket) { location.replace(ticketLink(ticket[1])); return; }
  const reg = hash.match(/^#register=([^&]+)(?:&role=([a-z_]+))?/);
  if (reg) { location.replace(registerLink(decodeURIComponent(reg[1]), reg[2])); return; }
  if (hash === "#scan") location.replace(new URL("scan.html", document.baseURI).href);
}
window.addEventListener("hashchange", redirectOldLinks);
redirectOldLinks();

window.BUBTDCTickets = {
  openTicket: id => window.open(ticketLink(id), "_blank", "noopener"),
  openRegistrationFor: eventId => window.open(registerLink(eventId), "_blank", "noopener")
};
