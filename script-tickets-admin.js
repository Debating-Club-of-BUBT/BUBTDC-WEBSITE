/* ==========================================================================
   BUBTDC Event Tickets — Admin dashboard panel ("Event Registrations")
   Settings per event, live overview, approval / manual check-in, CSV export
   and scanner-access management.
   ========================================================================== */
import {
  doc, getDoc, getDocs, setDoc as raw_setDoc, updateDoc as raw_updateDoc, deleteDoc as raw_deleteDoc, collection, onSnapshot, query, where, runTransaction, writeBatch
} from "https://www.gstatic.com/firebasejs/10.8.0/firebase-firestore.js";
import { initializeApp } from "https://www.gstatic.com/firebasejs/10.8.0/firebase-app.js";
import { getAuth, createUserWithEmailAndPassword, sendPasswordResetEmail, signOut } from "https://www.gstatic.com/firebasejs/10.8.0/firebase-auth.js";
import {
  db, auth, FIREBASE_CONFIG, COL, ROLES, ROLE_MAP, roleLabel, STATUS_LABEL, esc, toast, sleep,
  ticketLink, registerLink, scannerLink, enrollLink, newEnrollCode, sha256Hex, qrCanvas, loadQrGenerator, loadLogo, extraEntries, formatDate, formatDateTime,
  getEmailConfig, emailReady, notifyTicket, sendTestEmail
} from "./script-tickets-core.js";

// A save that the server never confirms ends with a message instead of an endless spinner.
const limitWrite = write => (...args) => new Promise((resolve, reject) => {
  const timer = setTimeout(() => reject(new Error('save-timeout: the server did not confirm')), 25000);
  write(...args).then(resolve, reject).finally(() => clearTimeout(timer));
});
const setDoc = limitWrite(raw_setDoc);
const updateDoc = limitWrite(raw_updateDoc);
const deleteDoc = limitWrite(raw_deleteDoc);


const root = document.getElementById("admin-event-tickets-manager");

const DHAKA_OFFSET_MS = 6 * 60 * 60 * 1000;
const toInput = ms => (ms ? new Date(ms + DHAKA_OFFSET_MS).toISOString().slice(0, 16) : "");
const fromInput = value => { if (!value) return 0; const t = Date.parse(value + ":00+06:00"); return Number.isNaN(t) ? 0 : t; };
const isAdminNow = () => window.__bubtdcAdminAuthenticated === true && !!auth.currentUser;
const PAGE_SIZE = 20;

function init() {
  let events = [];
  let eventId = "";
  let cfg = null;               // saved config for the selected event (or null)
  let tickets = new Map();
  let unsubTickets = null;
  let tab = "overview";
  let page = 1;
  let loaded = false;
  let scanners = [];
  let codes = [];
  let members = null;
  let emailCfg = {};
  const filters = { q: "", role: "all", status: "all", checkin: "all" };

  root.classList.add("bdt-admin");
  root.innerHTML = `
    <div class="bdt-a-top">
      <div class="bdt-a-eventpick">
        <label for="bdt-a-event">Event</label>
        <select id="bdt-a-event" aria-label="Select event"></select>
      </div>
      <div class="bdt-a-quick">
        <button type="button" class="bdt-a-btn primary" id="bdt-a-scan"><i class="fa-solid fa-qrcode" aria-hidden="true"></i> Open scanner</button>
        <button type="button" class="bdt-a-btn" id="bdt-a-copyreg"><i class="fa-solid fa-link" aria-hidden="true"></i> Copy registration link</button>
        <button type="button" class="bdt-a-btn" id="bdt-a-copyscan"><i class="fa-solid fa-copy" aria-hidden="true"></i> Copy scanner link</button>
      </div>
    </div>
    <nav class="bdt-a-tabs" role="tablist" aria-label="Event registration sections">
      <button type="button" role="tab" data-tab="overview" class="is-active"><i class="fa-solid fa-chart-pie" aria-hidden="true"></i> Overview</button>
      <button type="button" role="tab" data-tab="registrations"><i class="fa-solid fa-list-check" aria-hidden="true"></i> Registrations <b id="bdt-a-pendingbadge" hidden></b></button>
      <button type="button" role="tab" data-tab="settings"><i class="fa-solid fa-sliders" aria-hidden="true"></i> Settings</button>
      <button type="button" role="tab" data-tab="scanners"><i class="fa-solid fa-user-shield" aria-hidden="true"></i> Scanner access</button>
    </nav>
    <div id="bdt-a-view"></div>`;

  const $ = id => root.querySelector("#" + id);
  const view = $("bdt-a-view");

  /* --------------------------------------------------------------- loading */
  async function loadEvents() {
    try {
      const snap = await getDocs(collection(db, "publicEvents"));
      events = snap.docs.map(d => {
        const data = d.data() || {};
        return { id: String(data.source_id || d.id), title: data.title || "Untitled event", date: data.event_date || "", time: data.event_time || "", venue: data.venue || "" };
      }).sort((a, b) => String(b.date).localeCompare(String(a.date)));
    } catch (error) {
      console.warn("Events could not be loaded:", error?.code || error);
      events = [];
    }
    const sel = $("bdt-a-event");
    sel.innerHTML = events.length
      ? events.map(e => `<option value="${esc(e.id)}">${esc(e.title)}${e.date ? " \u00b7 " + esc(formatDate(e.date)) : ""}</option>`).join("")
      : '<option value="">No published events yet</option>';
    const saved = (() => { try { return localStorage.getItem("bubtdc_admin_ticket_event") || ""; } catch (_) { return ""; } })();
    eventId = events.find(e => e.id === saved)?.id || events[0]?.id || "";
    sel.value = eventId;
    await selectEvent(eventId);
  }

  async function selectEvent(id) {
    eventId = id;
    try { localStorage.setItem("bubtdc_admin_ticket_event", id); } catch (_) {}
    unsubTickets?.(); unsubTickets = null;
    tickets = new Map(); cfg = null; page = 1;
    if (!id) { render(); return; }
    try {
      const snap = await getDoc(doc(db, COL.config, id));
      cfg = snap.exists() ? snap.data() : null;
    } catch (_) { cfg = null; }
    unsubTickets = onSnapshot(query(collection(db, COL.tickets), where("event_id", "==", id)), snap => {
      tickets = new Map(snap.docs.map(d => [d.id, d.data()]));
      updatePendingBadge();
      if (tab === "overview" || tab === "registrations") render();
    }, error => console.warn("Tickets listener failed:", error?.code || error));
    render();
  }

  function currentEvent() { return events.find(e => e.id === eventId); }

  function updatePendingBadge() {
    let pending = 0;
    tickets.forEach(t => { if (t.status === "pending") pending++; });
    const badge = $("bdt-a-pendingbadge");
    badge.hidden = !pending; badge.textContent = pending;
    const nav = document.getElementById("admin-sidebar-tickets-state");
    if (nav) { nav.textContent = pending ? String(pending) : "0"; nav.classList.toggle("is-on", pending > 0); }
  }

  /* --------------------------------------------------------------- render */
  function render() {
    root.querySelectorAll(".bdt-a-tabs button").forEach(b => b.classList.toggle("is-active", b.dataset.tab === tab));
    if (!eventId) {
      view.innerHTML = '<div class="bdt-a-empty"><i class="fa-solid fa-calendar-plus" aria-hidden="true"></i><h4>No events yet</h4><p>Create and publish an event in the Events tab first. Then come back here to turn on registration for it.</p></div>';
      return;
    }
    if (tab === "overview") renderOverview();
    else if (tab === "registrations") renderRegistrations();
    else if (tab === "settings") renderSettings();
    else renderScanners();
  }

  /* -------------------------------------------------------------- overview */
  function stats() {
    const per = {};
    ROLES.forEach(r => { per[r.key] = { total: 0, confirmed: 0, pending: 0, rejected: 0, checked: 0 }; });
    tickets.forEach(t => {
      const p = per[t.role]; if (!p) return;
      if (t.status === "rejected") { p.rejected++; return; }
      p.total++;
      if (t.status === "confirmed") p.confirmed++; else p.pending++;
      if (t.checked_in) p.checked++;
    });
    const sum = key => Object.values(per).reduce((n, p) => n + p[key], 0);
    return { per, total: sum("total"), confirmed: sum("confirmed"), pending: sum("pending"), rejected: sum("rejected"), checked: sum("checked") };
  }

  function renderOverview() {
    const s = stats();
    const open = cfg && cfg.enabled !== false && cfg.open === true && !(cfg.deadline_ms && Date.now() > cfg.deadline_ms);
    const statusLine = !cfg ? "Built-in registration is not set up for this event yet."
      : cfg.enabled === false ? "Built-in registration is switched off. The event page uses its old link."
      : open ? "Registration is open." : "Registration is closed.";
    view.innerHTML = `
      <div class="bdt-a-banner ${open ? "is-open" : ""}">
        <span class="bdt-a-dot"></span>
        <div><strong>${esc(currentEvent()?.title || "")}</strong><span>${esc(statusLine)}</span></div>
        <button type="button" class="bdt-a-btn" data-goto="settings">${cfg ? "Change settings" : "Set up registration"}</button>
      </div>
      <div class="bdt-a-cards">
        <div class="bdt-a-card"><span>Registered</span><strong>${s.total}</strong></div>
        <div class="bdt-a-card"><span>Confirmed</span><strong>${s.confirmed}</strong></div>
        <div class="bdt-a-card ${s.pending ? "is-attn" : ""}"><span>Pending approval</span><strong>${s.pending}</strong></div>
        <div class="bdt-a-card is-ok"><span>Checked in</span><strong>${s.checked}<small> / ${s.confirmed}</small></strong></div>
      </div>
      <div class="bdt-a-panel">
        <h4>By role</h4>
        <div class="bdt-a-table-wrap"><table class="bdt-a-table">
          <thead><tr><th>Role</th><th>Registered</th><th>Capacity</th><th>Confirmed</th><th>Pending</th><th>Checked in</th></tr></thead>
          <tbody>${ROLES.map(r => {
            const p = s.per[r.key]; const rc = cfg?.roles?.[r.key];
            const cap = rc?.capacity > 0 ? rc.capacity : "\u221e";
            const pct = p.confirmed ? Math.round(p.checked / p.confirmed * 100) : 0;
            return `<tr><td><span class="bdt-a-role" style="--bdt-c:${r.color}"><i class="fa-solid ${r.icon}" aria-hidden="true"></i>${esc(r.label)}${rc && rc.enabled === false ? ' <em>(off)</em>' : ""}</span></td><td>${p.total}</td><td>${cap}</td><td>${p.confirmed}</td><td>${p.pending}</td><td><div class="bdt-a-mini"><span style="width:${pct}%;background:${r.color}"></span></div>${p.checked}</td></tr>`;
          }).join("")}</tbody>
        </table></div>
      </div>`;
  }

  /* --------------------------------------------------------- registrations */
  function filtered() {
    const q = filters.q.trim().toLowerCase();
    return [...tickets.entries()].filter(([, t]) => {
      if (filters.role !== "all" && t.role !== filters.role) return false;
      if (filters.status !== "all" && t.status !== filters.status) return false;
      if (filters.checkin === "in" && !t.checked_in) return false;
      if (filters.checkin === "out" && t.checked_in) return false;
      if (!q) return true;
      return [t.name, t.email, t.phone, t.institution, t.student_id, t.short_code].some(v => String(v || "").toLowerCase().includes(q));
    }).sort((a, b) => (b[1].created_at || 0) - (a[1].created_at || 0));
  }

  function renderRegistrations() {
    const rows = filtered();
    const pages = Math.max(1, Math.ceil(rows.length / PAGE_SIZE));
    page = Math.min(page, pages);
    const slice = rows.slice((page - 1) * PAGE_SIZE, page * PAGE_SIZE);
    const keepSearch = document.activeElement?.id === "bdt-a-q";

    view.innerHTML = `
      <div class="bdt-a-toolbar">
        <label class="bdt-a-search"><i class="fa-solid fa-magnifying-glass" aria-hidden="true"></i><input id="bdt-a-q" type="search" placeholder="Search name, email, phone, ID or ticket code" value="${esc(filters.q)}" aria-label="Search registrations"></label>
        <select id="bdt-a-frole" aria-label="Filter by role"><option value="all">All roles</option>${ROLES.map(r => `<option value="${r.key}"${filters.role === r.key ? " selected" : ""}>${esc(r.label)}</option>`).join("")}</select>
        <select id="bdt-a-fstatus" aria-label="Filter by status"><option value="all">All statuses</option>${["pending", "confirmed", "rejected"].map(s => `<option value="${s}"${filters.status === s ? " selected" : ""}>${esc(STATUS_LABEL[s])}</option>`).join("")}</select>
        <select id="bdt-a-fcheck" aria-label="Filter by check-in"><option value="all">Check-in: any</option><option value="in"${filters.checkin === "in" ? " selected" : ""}>Checked in</option><option value="out"${filters.checkin === "out" ? " selected" : ""}>Not yet</option></select>
      </div>
      <div class="bdt-a-toolbar bdt-a-toolbar2">
        <span class="bdt-a-count">${rows.length} registration${rows.length === 1 ? "" : "s"}</span>
        <button type="button" class="bdt-a-btn" data-act="approve-all"><i class="fa-solid fa-check-double" aria-hidden="true"></i> Approve all pending (filtered)</button>
        <button type="button" class="bdt-a-btn" data-act="remind"><i class="fa-solid fa-bell" aria-hidden="true"></i> Email reminder (confirmed)</button>
        <button type="button" class="bdt-a-btn" data-act="csv"><i class="fa-solid fa-file-csv" aria-hidden="true"></i> Export CSV</button>
        <button type="button" class="bdt-a-btn" data-act="copy"><i class="fa-solid fa-copy" aria-hidden="true"></i> Copy for Sheets</button>
      </div>
      <div class="bdt-a-table-wrap"><table class="bdt-a-table bdt-a-reg">
        <thead><tr><th>Ticket</th><th>Name</th><th>Role</th><th>Status</th><th>Check-in</th><th>Registered</th><th class="bdt-a-actions-h">Actions</th></tr></thead>
        <tbody>${slice.length ? slice.map(([id, t]) => rowHtml(id, t)).join("") : '<tr><td colspan="7" class="bdt-a-none">No registrations match.</td></tr>'}</tbody>
      </table></div>
      <div class="bdt-a-pager"><button type="button" data-page="-1" ${page <= 1 ? "disabled" : ""}><i class="fa-solid fa-chevron-left" aria-hidden="true"></i> Previous</button><span>Page ${page} of ${pages}</span><button type="button" data-page="1" ${page >= pages ? "disabled" : ""}>Next <i class="fa-solid fa-chevron-right" aria-hidden="true"></i></button></div>`;
    if (keepSearch) { const input = $("bdt-a-q"); input.focus(); input.setSelectionRange(input.value.length, input.value.length); }
  }

  function rowHtml(id, t) {
    const r = ROLE_MAP[t.role] || { label: t.role, color: "#888", icon: "fa-user" };
    const status = `<span class="bdt-a-status is-${esc(t.status)}">${esc(STATUS_LABEL[t.status] || t.status)}</span>`;
    const check = t.checked_in ? `<span class="bdt-a-in"><i class="fa-solid fa-circle-check" aria-hidden="true"></i> ${esc(formatDateTime(t.checked_in_at))}</span>` : '<span class="bdt-a-muted">\u2014</span>';
    const btn = (act, icon, label, cls = "") => `<button type="button" class="bdt-a-icon ${cls}" data-act="${act}" data-id="${esc(id)}" title="${label}" aria-label="${label}"><i class="fa-solid ${icon}" aria-hidden="true"></i></button>`;
    return `<tr>
      <td><code>${esc(t.short_code || "")}</code></td>
      <td><strong>${esc(t.name)}</strong><small>${esc(t.email)} \u00b7 ${esc(t.phone)}</small></td>
      <td><span class="bdt-a-role" style="--bdt-c:${r.color}"><i class="fa-solid ${r.icon}" aria-hidden="true"></i>${esc(r.label)}</span></td>
      <td>${status}</td><td>${check}</td>
      <td><small class="bdt-a-nowrap">${esc(formatDateTime(t.created_at))}</small></td>
      <td class="bdt-a-actions">
        ${btn("view", "fa-eye", "View details")}
        ${t.status !== "confirmed" ? btn("approve", "fa-check", "Approve", "ok") : ""}
        ${t.status !== "rejected" ? btn("reject", "fa-xmark", "Reject", "bad") : ""}
        ${t.status === "confirmed" && !t.checked_in ? btn("checkin", "fa-person-walking-arrow-right", "Check in manually", "ok") : ""}
        ${t.checked_in ? btn("undo", "fa-rotate-left", "Undo check-in") : ""}
        ${btn("email", "fa-envelope", "Send / resend email")}
        ${btn("ticket", "fa-ticket", "Open ticket")}
        ${btn("delete", "fa-trash", "Delete registration", "bad")}
      </td></tr>`;
  }

  /* -------------------------------------------------------------- settings */
  function defaultConfig() {
    const roles = {};
    ROLES.forEach(r => { roles[r.key] = { enabled: true, approval: r.approval, capacity: 0 }; });
    return { enabled: true, open: false, deadline_ms: 0, note: "", roles };
  }

  function renderSettings() {
    const c = cfg ? { ...defaultConfig(), ...cfg, roles: { ...defaultConfig().roles, ...(cfg.roles || {}) } } : defaultConfig();
    view.innerHTML = `
      <div class="bdt-a-panel">
        <h4>Registration status</h4>
        <label class="bdt-a-opt"><input type="checkbox" id="bdt-s-enabled" ${c.enabled !== false ? "checked" : ""}><span><strong>Use built-in registration on this event page</strong><small>Visitors register on the website and receive a QR ticket. The old registration link is hidden while this is on.</small></span></label>
        <label class="bdt-a-opt"><input type="checkbox" id="bdt-s-open" ${c.open === true ? "checked" : ""}><span><strong>Registration is open</strong><small>Turn this off to stop new registrations at any time. Existing tickets keep working.</small></span></label>
        <div class="bdt-a-row">
          <div class="bdt-a-field"><label for="bdt-s-deadline">Registration deadline (Bangladesh time, optional)</label><input type="datetime-local" id="bdt-s-deadline" value="${toInput(c.deadline_ms)}"></div>
        </div>
        <div class="bdt-a-field"><label for="bdt-s-note">Instructions shown on the registration form (optional)</label><textarea id="bdt-s-note" rows="3" maxlength="300" placeholder="For example: Adjudicator applications close on 10 December.">${esc(c.note || "")}</textarea></div>
      </div>
      <div class="bdt-a-panel">
        <h4>Roles</h4>
        <p class="bdt-a-hint">Choose which roles can register, whether the ticket is issued instantly or after your approval, and an optional seat limit (0 = no limit).</p>
        <div class="bdt-a-table-wrap"><table class="bdt-a-table bdt-a-roles">
          <thead><tr><th>Role</th><th>Open</th><th>Ticket</th><th>Seat limit</th></tr></thead>
          <tbody>${ROLES.map(r => { const rc = c.roles[r.key]; return `<tr data-role="${r.key}">
            <td><span class="bdt-a-role" style="--bdt-c:${r.color}"><i class="fa-solid ${r.icon}" aria-hidden="true"></i>${esc(r.label)}</span></td>
            <td><input type="checkbox" class="s-en" ${rc.enabled !== false ? "checked" : ""} aria-label="${esc(r.label)} enabled"></td>
            <td><select class="s-ap" aria-label="${esc(r.label)} approval"><option value="auto"${rc.approval !== "manual" ? " selected" : ""}>Instant</option><option value="manual"${rc.approval === "manual" ? " selected" : ""}>After approval</option></select></td>
            <td><input type="number" class="s-cap" min="0" max="5000" value="${Number(rc.capacity) || 0}" aria-label="${esc(r.label)} seat limit"></td></tr>`; }).join("")}</tbody>
        </table></div>
      </div>
      <div class="bdt-a-panel" id="bdt-email-panel">
        <h4>Email notifications</h4>
        <p class="bdt-a-hint">Registrants receive an email with their ticket (or a \u201cpending\u201d notice), and another one when you approve or reject them. These settings apply to all events.</p>
        <div class="bdt-a-field"><label for="bdt-e-provider">Send emails using</label>
          <select id="bdt-e-provider" aria-label="Email provider">
            <option value="none"${!emailCfg.provider || emailCfg.provider === "none" ? " selected" : ""}>Not set up (no emails)</option>
            <option value="apps_script"${emailCfg.provider === "apps_script" ? " selected" : ""}>Club Gmail via Google Apps Script (free, recommended)</option>
            <option value="emailjs"${emailCfg.provider === "emailjs" ? " selected" : ""}>EmailJS (needs one extra template)</option>
          </select></div>
        <div data-emailbox data-provider="${esc(emailCfg.provider || "none")}">
          <div class="bdt-e-as bdt-a-field"><label for="bdt-e-url">Google Apps Script web app URL</label>
            <input type="text" id="bdt-e-url" inputmode="url" placeholder="https://script.google.com/macros/s/.../exec" value="${esc(emailCfg.script_url || "")}">
            <p class="bdt-a-hint">Follow docs/dev-notes/EMAIL-SETUP.md (5 minutes). Paste the URL you get after \u201cDeploy\u201d.</p></div>
          <div class="bdt-e-js bdt-a-field"><label for="bdt-e-tpl">EmailJS template ID</label>
            <input type="text" id="bdt-e-tpl" placeholder="template_xxxxxxx" value="${esc(emailCfg.template_id || "")}">
            <p class="bdt-a-hint">The free EmailJS plan allows only 2 templates. Your membership emails already use both.</p></div>
          <div class="bdt-e-opts">
            <label class="bdt-a-opt"><input type="checkbox" id="bdt-e-received" ${(emailCfg.send_on || {}).received !== false ? "checked" : ""}><span><strong>When someone registers</strong><small>Ticket email, or \u201cwe received your registration\u201d if approval is needed.</small></span></label>
            <label class="bdt-a-opt"><input type="checkbox" id="bdt-e-approved" ${(emailCfg.send_on || {}).approved !== false ? "checked" : ""}><span><strong>When you approve a registration</strong><small>Sends the QR ticket.</small></span></label>
            <label class="bdt-a-opt"><input type="checkbox" id="bdt-e-rejected" ${(emailCfg.send_on || {}).rejected !== false ? "checked" : ""}><span><strong>When you reject a registration</strong><small>Sends a polite update.</small></span></label>
          </div>
        </div>
        <div class="bdt-a-share" style="margin-top:.8rem">
          <button type="button" class="bdt-a-btn primary" data-act="save-email"><i class="fa-solid fa-floppy-disk" aria-hidden="true"></i> Save email settings</button>
          <button type="button" class="bdt-a-btn" data-act="test-email"><i class="fa-solid fa-paper-plane" aria-hidden="true"></i> Send test email</button>
        </div>
        <p class="bdt-a-hint" id="bdt-e-status" style="margin-top:.7rem">${emailReady(emailCfg) ? "Email is set up." : "Email is not set up yet. Tickets are still shown on screen after registration."}</p>
      </div>
      <div class="bdt-a-panel">
        <h4>Share</h4>
        <p class="bdt-a-hint">Post this link on Facebook or send it to invited adjudicators. It opens the registration form directly.</p>
        <div class="bdt-a-share"><input readonly value="${esc(registerLink(eventId))}" aria-label="Registration link"><button type="button" class="bdt-a-btn" data-act="copyreg2"><i class="fa-solid fa-copy" aria-hidden="true"></i> Copy</button></div>
        <p class="bdt-a-hint">Direct link for one role, for example invited adjudicators: add <code>&amp;role=invited_adjudicator</code> at the end.</p>
      </div>
      <div class="bdt-a-actions-bar"><button type="button" class="bdt-a-btn primary" data-act="save-settings"><i class="fa-solid fa-floppy-disk" aria-hidden="true"></i> Save settings</button></div>`;
  }

  async function saveSettings() {
    if (!isAdminNow()) { toast("Please sign in as an administrator first.", "error"); return; }
    const ev = currentEvent();
    const roles = {};
    view.querySelectorAll("tr[data-role]").forEach(tr => {
      roles[tr.dataset.role] = {
        enabled: tr.querySelector(".s-en").checked,
        approval: tr.querySelector(".s-ap").value === "manual" ? "manual" : "auto",
        capacity: Math.max(0, Math.min(5000, parseInt(tr.querySelector(".s-cap").value, 10) || 0))
      };
    });
    if (!Object.values(roles).some(r => r.enabled)) { toast("Enable at least one role.", "error"); return; }
    const open = view.querySelector("#bdt-s-open").checked;
    const deadline = fromInput(view.querySelector("#bdt-s-deadline").value);
    if (open && deadline && deadline <= Date.now()) { toast("The deadline is in the past. Choose a later time or clear it.", "error"); return; }
    const data = {
      enabled: view.querySelector("#bdt-s-enabled").checked,
      open,
      deadline_ms: deadline,
      note: view.querySelector("#bdt-s-note").value.trim().slice(0, 300),
      roles,
      event_title: ev?.title || "", event_date: ev?.date || "", event_time: ev?.time || "", venue: ev?.venue || "",
      updated_at: Date.now()
    };
    try {
      await setDoc(doc(db, COL.config, eventId), data, { merge: true });
      cfg = { ...(cfg || {}), ...data };
      toast("Registration settings saved.");
    } catch (error) {
      console.error(error);
      toast(error?.code === "permission-denied" ? "Permission denied. Publish the updated Firestore rules first." : "Could not save settings.", "error");
    }
  }

  /* ------------------------------------------------------ email settings */
  function readEmailForm() {
    const provider = view.querySelector("#bdt-e-provider").value;
    return {
      provider,
      script_url: view.querySelector("#bdt-e-url").value.trim(),
      template_id: view.querySelector("#bdt-e-tpl").value.trim(),
      send_on: { received: view.querySelector("#bdt-e-received").checked, approved: view.querySelector("#bdt-e-approved").checked, rejected: view.querySelector("#bdt-e-rejected").checked }
    };
  }

  async function saveEmailSettings() {
    if (!isAdminNow()) { toast("Please sign in as an administrator first.", "error"); return; }
    const f = readEmailForm();
    if (f.provider === "apps_script" && !/^https:\/\/script\.google\.com\/macros\/s\/[A-Za-z0-9_-]+\/exec$/.test(f.script_url)) {
      toast("Paste the full web app URL. It ends with /exec.", "error"); return;
    }
    if (f.provider === "emailjs" && !/^template_[A-Za-z0-9]+$/.test(f.template_id)) { toast("Enter the EmailJS template ID (starts with template_).", "error"); return; }
    try {
      await setDoc(doc(db, "publicSiteData", "eventEmail"), { ...f, updated_at: Date.now() });
      emailCfg = await getEmailConfig(true);
      view.querySelector("#bdt-e-status").textContent = emailReady(emailCfg) ? "Saved. Press \u201cSend test email\u201d to check it works." : "Saved. Email is turned off.";
      toast("Email settings saved.");
    } catch (error) {
      console.error(error);
      toast(error?.code === "permission-denied" ? "Permission denied. Publish the updated Firestore rules first." : "Could not save email settings.", "error");
    }
  }

  async function runTestEmail() {
    const status = view.querySelector("#bdt-e-status");
    status.textContent = "Sending test email\u2026";
    emailCfg = await getEmailConfig(true);
    const r = await sendTestEmail(auth.currentUser?.email || "");
    status.textContent = r.ok ? (r.message || "Test email sent. Check your inbox (and spam).") : "Test failed: " + (r.message || "unknown error");
    toast(r.ok ? "Test email sent." : "Test email failed.", r.ok ? "success" : "error");
  }

  /* ------------------------------------------------------- ticket actions */
  async function adjustCounterAndTicket(id, patch, opts = {}) {
    await runTransaction(db, async tx => {
      const tRef = doc(db, COL.tickets, id);
      const tSnap = await tx.get(tRef);
      if (!tSnap.exists()) throw new Error("Ticket no longer exists.");
      const t = tSnap.data();
      const cRef = doc(db, COL.counters, t.event_id + "_" + t.role);
      const cSnap = await tx.get(cRef);
      const count = cSnap.exists() ? Number(cSnap.data().count) || 0 : 0;
      let delta = 0;
      if (opts.remove) delta = t.status === "rejected" ? 0 : -1;
      else if (patch.status && patch.status !== t.status) {
        if (patch.status === "rejected") delta = -1;
        else if (t.status === "rejected") delta = 1;
      }
      let dedupeRef = null;
      if (opts.remove && t.dedupe_key) dedupeRef = doc(db, COL.dedupe, t.dedupe_key);
      if (delta !== 0 || !cSnap.exists()) {
        tx.set(cRef, { count: Math.max(0, count + delta), event_id: t.event_id, role: t.role, last_ticket: id, updated_at: Date.now() });
      }
      if (opts.remove) { tx.delete(tRef); if (dedupeRef) tx.delete(dedupeRef); }
      else tx.update(tRef, patch);
    });
  }

  const emailNote = r => (r?.ok ? " Email sent." : r?.skipped ? "" : " (Email could not be sent: " + (r?.message || "unknown error") + ")");

  async function emailTicket(id, kind, manual, statusOverride) {
    const t = tickets.get(id);
    if (!t) return { ok: false, message: "Ticket not found." };
    const result = await notifyTicket(kind, id, { ...t, status: statusOverride || t.status }, { manual, fresh: true });
    if (result.ok) { try { await updateDoc(doc(db, COL.tickets, id), { last_email_kind: kind, last_email_at: Date.now() }); } catch (_) {} }
    return result;
  }

  async function act(action, id) {
    if (!isAdminNow()) { toast("Please sign in as an administrator first.", "error"); return; }
    const t = tickets.get(id);
    try {
      if (action === "approve") {
        await adjustCounterAndTicket(id, { status: "confirmed" });
        const r = await emailTicket(id, "approved", false, "confirmed");
        toast("Approved. The ticket QR is now available." + emailNote(r));
      }
      else if (action === "reject") {
        await adjustCounterAndTicket(id, { status: "rejected", checked_in: false });
        const r = await emailTicket(id, "rejected", false, "rejected");
        toast("Registration rejected." + emailNote(r));
      }
      else if (action === "email") {
        const status = t?.status;
        const r = await emailTicket(id, status === "rejected" ? "rejected" : "received", true, status);
        toast(r.ok ? "Email sent to " + (t?.email || "the registrant") + "." : "Email not sent: " + (r.message || "set up email in Settings first."), r.ok ? "success" : "error");
      }
      else if (action === "checkin") {
        await updateDoc(doc(db, COL.tickets, id), { checked_in: true, checked_in_at: Date.now(), checked_in_by: auth.currentUser.uid, checked_in_by_name: auth.currentUser.email || "Administrator", checked_in_method: "admin" });
        toast("Checked in.");
      }
      else if (action === "undo") {
        await updateDoc(doc(db, COL.tickets, id), { checked_in: false, checked_in_at: null, checked_in_by: null, checked_in_by_name: null, checked_in_method: null });
        toast("Check-in undone.");
      }
      else if (action === "ticket") window.BUBTDCTickets?.openTicket(id);
      else if (action === "view") showDetails(id, t);
      else if (action === "delete") {
        if (!window.confirm(`Delete the registration of ${t?.name || "this person"}? This frees their seat and cannot be undone.`)) return;
        await adjustCounterAndTicket(id, {}, { remove: true });
        toast("Registration deleted.");
      }
    } catch (error) {
      console.error(error);
      toast(error?.code === "permission-denied" ? "Permission denied. Publish the updated Firestore rules first." : (error?.message || "Action failed."), "error");
    }
  }

  async function approveAll() {
    if (!isAdminNow()) return;
    const targets = filtered().filter(([, t]) => t.status === "pending");
    if (!targets.length) { toast("No pending registrations in the current filter."); return; }
    if (!window.confirm(`Approve ${targets.length} pending registration${targets.length === 1 ? "" : "s"}?`)) return;
    try {
      for (let i = 0; i < targets.length; i += 400) {
        const batch = writeBatch(db);
        targets.slice(i, i + 400).forEach(([id]) => batch.update(doc(db, COL.tickets, id), { status: "confirmed" }));
        await batch.commit();
      }
      toast(`${targets.length} registration${targets.length === 1 ? "" : "s"} approved. Sending emails\u2026`);
      let sent = 0, failed = 0, skipped = false;
      for (const [id] of targets) {
        const r = await emailTicket(id, "approved", false, "confirmed");
        if (r.skipped) { skipped = true; break; }
        r.ok ? sent++ : failed++;
        await sleep(350);
      }
      if (!skipped) toast(`Emails sent: ${sent}${failed ? ", failed: " + failed : ""}.`, failed ? "error" : "success");
    } catch (error) {
      console.error(error);
      toast("Could not approve all. Try again.", "error");
    }
  }

  async function remindAll() {
    if (!isAdminNow()) return;
    emailCfg = await getEmailConfig(true);
    if (!emailReady(emailCfg)) { toast("Set up email in the Settings tab first.", "error"); return; }
    const targets = filtered().filter(([, t]) => t.status === "confirmed" && !t.checked_in);
    if (!targets.length) { toast("No confirmed registrations in the current filter."); return; }
    if (!window.confirm(`Send a reminder email to ${targets.length} confirmed registrant${targets.length === 1 ? "" : "s"}?\n\nA normal Gmail account can send about 100 emails per day.`)) return;
    toast("Sending reminders\u2026 keep this page open.");
    let sent = 0, failed = 0;
    for (const [id] of targets) {
      const r = await emailTicket(id, "reminder", true, "confirmed");
      r.ok ? sent++ : failed++;
      if (!r.ok && /limit/i.test(r.message || "")) break;
      await sleep(350);
    }
    toast(`Reminders sent: ${sent}${failed ? ", not sent: " + failed : ""}.`, failed ? "error" : "success");
  }

  function showDetails(id, t) {
    if (!t) return;
    const modal = document.createElement("div");
    modal.className = "bdt-modal";
    modal.setAttribute("role", "dialog"); modal.setAttribute("aria-modal", "true");
    const extra = extraEntries(t);
    const rows = [
      ["Ticket code", t.short_code], ["Role", roleLabel(t.role)], ["Status", STATUS_LABEL[t.status] || t.status],
      ["Email", t.email], ["Phone", t.phone], ["Institution", t.institution], ["Student ID", t.student_id],
      ...extra, ["Note", t.note], ["Registered", formatDateTime(t.created_at)],
      ["Last email", t.last_email_at ? t.last_email_kind + " \u00b7 " + formatDateTime(t.last_email_at) : ""],
      ["Checked in", t.checked_in ? formatDateTime(t.checked_in_at) + (t.checked_in_by_name ? " by " + t.checked_in_by_name : "") : "No"]
    ].filter(r => r[1]);
    modal.innerHTML = `<div class="bdt-sheet bdt-sheet-sm"><header class="bdt-sheet-head"><div><span class="bdt-eyebrow">REGISTRATION</span><h2>${esc(t.name)}</h2></div><button type="button" class="bdt-x" aria-label="Close"><i class="fa-solid fa-xmark" aria-hidden="true"></i></button></header>
      <dl class="bdt-a-dl">${rows.map(([k, v]) => `<div><dt>${esc(k)}</dt><dd>${esc(v)}</dd></div>`).join("")}</dl></div>`;
    const closeIt = () => { modal.remove(); document.removeEventListener("keydown", onKey, true); };
    const onKey = e => { if (e.key === "Escape") { e.stopPropagation(); closeIt(); } };
    modal.addEventListener("click", e => { if (e.target === modal) closeIt(); });
    modal.querySelector(".bdt-x").addEventListener("click", closeIt);
    document.addEventListener("keydown", onKey, true);
    document.body.appendChild(modal);
    modal.querySelector(".bdt-x").focus();
  }

  /* --------------------------------------------------------------- export */
  function exportRows() {
    const header = ["Ticket code", "Name", "Role", "Status", "Email", "Phone", "Institution", "Student ID", "Details", "Note", "Registered at", "Checked in", "Checked in at", "Checked in by"];
    const rows = filtered().map(([, t]) => [
      t.short_code, t.name, roleLabel(t.role), STATUS_LABEL[t.status] || t.status, t.email, t.phone, t.institution, t.student_id,
      extraEntries(t).map(([k, v]) => k + ": " + v).join(" | "), t.note,
      t.created_at ? new Date(t.created_at).toISOString() : "", t.checked_in ? "Yes" : "No",
      t.checked_in_at ? new Date(t.checked_in_at).toISOString() : "", t.checked_in_by_name || ""
    ]);
    return [header, ...rows];
  }
  const csvCell = v => { let s = String(v ?? ""); if (/^[=+\-@]/.test(s)) s = "'" + s; return /[",\n\r]/.test(s) ? '"' + s.replace(/"/g, '""') + '"' : s; };

  function downloadCsv() {
    const csv = "\ufeff" + exportRows().map(r => r.map(csvCell).join(",")).join("\r\n");
    const blob = new Blob([csv], { type: "text/csv;charset=utf-8" });
    const a = document.createElement("a");
    a.href = URL.createObjectURL(blob);
    a.download = "registrations-" + (currentEvent()?.title || "event").replace(/[^a-z0-9]+/gi, "-").toLowerCase() + ".csv";
    document.body.appendChild(a); a.click(); a.remove();
    setTimeout(() => URL.revokeObjectURL(a.href), 2000);
  }
  async function copySheets() {
    const tsv = exportRows().map(r => r.map(v => String(v ?? "").replace(/[\t\r\n]+/g, " ")).join("\t")).join("\n");
    try { await navigator.clipboard.writeText(tsv); toast("Copied. Paste into Google Sheets."); } catch (_) { toast("Copy failed. Use Export CSV.", "error"); }
  }

  /* -------------------------------------------------------------- scanners */
  const CODE_HOURS = [[6, "6 hours"], [12, "12 hours"], [24, "24 hours"], [48, "2 days"], [168, "7 days"], [720, "30 days"]];

  function codeStatus(c) {
    if (c.active !== true) return { key: "revoked", label: "Cancelled", cls: "is-rejected" };
    if (c.expires_ms && Date.now() > c.expires_ms) return { key: "expired", label: "Expired", cls: "is-rejected" };
    if ((c.used || 0) >= (c.max_uses || 1)) return { key: "full", label: "All phones enrolled", cls: "is-pending" };
    return { key: "active", label: "Active", cls: "is-confirmed" };
  }
  const maskCode = code => String(code || "").replace(/^(BDS)-([A-Z0-9]{4})-([A-Z0-9]{4})-([A-Z0-9]{4})-([A-Z0-9]{4})-([A-Z0-9]{4})$/, "$1-\u2022\u2022\u2022\u2022-\u2022\u2022\u2022\u2022-\u2022\u2022\u2022\u2022-\u2022\u2022\u2022\u2022-$6");

  let scLoaded = false;

  /* The page shell is drawn instantly; the lists fill in from what is already known and refresh quietly. */
  function renderScanners() {
    view.innerHTML = `
      <div class="bdt-a-alert" id="bdt-sc-error" hidden></div>
      <div class="bdt-a-panel">
        <h4>Generate an enrollment code <span class="bdt-a-tag">recommended</span></h4>
        <p class="bdt-a-hint">Make a code, give it to a volunteer (copy, WhatsApp, or let them scan the QR). They open the scanner on their phone, enter the code and their name once \u2014 and that phone can scan tickets. No email or password needed.</p>
        <div class="bdt-a-row2">
          <div class="bdt-a-field"><label for="bdt-cg-label">Volunteer or team (optional)</label><input type="text" id="bdt-cg-label" maxlength="60" placeholder="e.g. Gate 1 \u2013 Rahim" autocomplete="off"></div>
          <div class="bdt-a-field"><label for="bdt-cg-max">Phones that can use this code</label><select id="bdt-cg-max"><option value="1" selected>1 phone (most secure)</option><option value="2">2 phones</option><option value="3">3 phones</option><option value="5">5 phones</option><option value="10">10 phones</option></select></div>
        </div>
        <div class="bdt-a-row2" style="margin-top:.7rem">
          <div class="bdt-a-field"><label for="bdt-cg-hours">Code and scanner access valid for</label><select id="bdt-cg-hours">${CODE_HOURS.map(([h, l]) => `<option value="${h}"${h === 24 ? " selected" : ""}>${l}</option>`).join("")}</select></div>
          <div class="bdt-a-field"><label>&nbsp;</label><button type="button" class="bdt-a-btn primary" data-act="code-gen" style="height:100%;min-height:2.6rem"><i class="fa-solid fa-key" aria-hidden="true"></i> Generate code</button></div>
        </div>
        <p class="bdt-a-hint" style="margin-top:.6rem">Scanner link for volunteers: <code>${esc(scannerLink())}</code>. Scanner phones can see the guest list of the event, so hand codes only to people you trust.</p>
        <div id="bdt-code-fresh" aria-live="polite"></div>
      </div>
      <div class="bdt-a-panel">
        <h4>Enrollment codes</h4>
        <ul class="bdt-a-list" id="bdt-codes-list"></ul>
        <p class="bdt-a-hint">Cancelling a code stops new phones from using it. Phones that already enrolled keep access until you revoke them below or their time runs out.</p>
      </div>
      <div class="bdt-a-panel">
        <h4>Scanner phones &amp; people</h4>
        <p class="bdt-a-hint">Administrators can always scan. Revoke a phone and it stops working immediately.</p>
        <ul class="bdt-a-list" id="bdt-scanners-list"></ul>
      </div>
      <details class="bdt-a-panel bdt-a-more">
        <summary>Other ways to give access (email login or existing member)</summary>
        <div class="bdt-a-sub">
          <h4>Create a scanner login</h4>
          <p class="bdt-a-hint">For a volunteer who prefers an email + password. We create their account and Firebase emails them a link to choose a password. They sign in at the scanner link using \u201cSign in with email\u201d.</p>
          <div class="bdt-a-row2">
            <div class="bdt-a-field"><label for="bdt-sc-name">Full name</label><input type="text" id="bdt-sc-name" maxlength="80" autocomplete="off"></div>
            <div class="bdt-a-field"><label for="bdt-sc-email">Email</label><input type="text" id="bdt-sc-email" maxlength="100" inputmode="email" autocomplete="off"></div>
          </div>
          <div class="bdt-a-actions-bar" style="margin-top:.8rem"><button type="button" class="bdt-a-btn primary" data-act="sc-create"><i class="fa-solid fa-user-plus" aria-hidden="true"></i> Create login &amp; send setup email</button></div>
          <p class="bdt-a-hint" id="bdt-sc-msg" role="status" style="margin-top:.6rem"></p>
        </div>
        <div class="bdt-a-sub">
          <h4>Give an existing member scanner access</h4>
          <p class="bdt-a-hint">Search the member list. Members who already have a website login can scan with their normal email and password.</p>
          <div class="bdt-a-share"><input id="bdt-sc-q" type="search" placeholder="Search members by name, email or student ID" aria-label="Search members"><button type="button" class="bdt-a-btn" data-act="sc-search"><i class="fa-solid fa-magnifying-glass" aria-hidden="true"></i> Search</button></div>
          <div id="bdt-sc-results" class="bdt-a-matches"></div>
        </div>
      </details>`;
    loadQrGenerator(); loadLogo();           // warm up so the QR draws instantly
    paintScannerLists(!scLoaded);
    refreshScannerData();
  }

  function paintScannerLists(loading = false) {
    const codesUl = view.querySelector("#bdt-codes-list"), scUl = view.querySelector("#bdt-scanners-list");
    if (!codesUl || !scUl) return;
    if (loading) { codesUl.innerHTML = scUl.innerHTML = '<li class="bdt-a-none">Loading\u2026</li>'; return; }
    const phonesOf = hash => scanners.filter(x => x.code_hash === hash);
    codesUl.innerHTML = codes.length ? codes.map(c => {
      const st = codeStatus(c), who = phonesOf(c.hash);
      return `<li><div><strong>${esc(c.label || "Unnamed code")}</strong><small><code>${esc(maskCode(c.code))}</code> \u00b7 ${c.used || 0}/${c.max_uses || 1} phone${(c.max_uses || 1) === 1 ? "" : "s"}${c.expires_ms ? " \u00b7 until " + esc(formatDateTime(c.expires_ms)) : ""}${who.length ? " \u00b7 " + esc(who.map(x => x.name).join(", ")) : ""}</small></div><span class="bdt-a-status ${st.cls}">${st.label}</span><span class="bdt-a-inline"><button type="button" class="bdt-a-btn" data-act="code-show" data-hash="${esc(c.hash)}">Show</button><button type="button" class="bdt-a-btn" data-act="code-toggle" data-hash="${esc(c.hash)}" data-active="${c.active === true ? "1" : "0"}">${c.active === true ? "Cancel" : "Restore"}</button><button type="button" class="bdt-a-btn" data-act="code-del" data-hash="${esc(c.hash)}" aria-label="Delete code"><i class="fa-solid fa-trash" aria-hidden="true"></i></button></span></li>`;
    }).join("") : '<li class="bdt-a-none">No codes yet. Generate one above.</li>';
    scUl.innerHTML = scanners.length ? scanners.map(s2 => {
      const expired = s2.expires_ms && Date.now() > s2.expires_ms, on = s2.active === true && !expired;
      return `<li><div><strong>${esc(s2.name || s2.email || s2.uid)}</strong><small>${s2.enrolled_via === "code" ? "Enrolled with code" + (s2.code_label ? " \u201c" + esc(s2.code_label) + "\u201d" : "") + (s2.device ? " \u00b7 " + esc(s2.device) : "") : esc(s2.email || "")}${s2.student_id ? " \u00b7 " + esc(s2.student_id) : ""}${s2.expires_ms ? " \u00b7 until " + esc(formatDateTime(s2.expires_ms)) : ""}</small></div><span class="bdt-a-status ${on ? "is-confirmed" : "is-rejected"}">${s2.active !== true ? "Revoked" : expired ? "Expired" : "Active"}</span><span class="bdt-a-inline"><button type="button" class="bdt-a-btn" data-act="sc-toggle" data-uid="${esc(s2.uid)}" data-active="${s2.active === true ? "1" : "0"}">${s2.active === true ? "Revoke" : "Re-enable"}</button><button type="button" class="bdt-a-btn" data-act="sc-del" data-uid="${esc(s2.uid)}" aria-label="Remove"><i class="fa-solid fa-trash" aria-hidden="true"></i></button></span></li>`;
    }).join("") : '<li class="bdt-a-none">No scanner phones yet.</li>';
  }

  async function refreshScannerData() {
    const box = view.querySelector("#bdt-sc-error");
    try {
      const [snap, codeSnap] = await Promise.all([getDocs(collection(db, COL.scanners)), getDocs(collection(db, COL.enroll))]);
      scanners = snap.docs.map(d => ({ uid: d.id, ...d.data() }));
      const fresh = codeSnap.docs.map(d => ({ hash: d.id, ...d.data() }));
      // keep a code that is still being saved
      codes = [...codes.filter(c => c._saving && !fresh.some(f => f.hash === c.hash)), ...fresh].sort((a, b) => (b.created_at || 0) - (a.created_at || 0));
      scLoaded = true;
      const errBox = view.querySelector("#bdt-sc-error"); if (errBox) errBox.hidden = true;
    } catch (error) {
      console.warn(error);
      const el2 = view.querySelector("#bdt-sc-error") || box;
      if (el2) { el2.hidden = false; el2.textContent = error?.code === "permission-denied" ? "Permission denied. Publish the updated firestore.rules in the Firebase console, then reload." : "Could not load the list (" + (error?.code || "error") + ")."; }
      scLoaded = true;
    }
    if (tab === "scanners") paintScannerLists();
  }

  async function generateCode() {
    if (!isAdminNow()) { toast("Please sign in as an administrator first.", "error"); return; }
    const label = view.querySelector("#bdt-cg-label").value.trim().slice(0, 60);
    const maxUses = Number(view.querySelector("#bdt-cg-max").value) || 1;
    const hours = Number(view.querySelector("#bdt-cg-hours").value) || 24;
    const btn = view.querySelector('[data-act="code-gen"]');
    btn.disabled = true;
    const code = newEnrollCode();
    const hash = await sha256Hex(code);
    const data = { code, label, active: true, max_uses: maxUses, used: 0, expires_ms: Date.now() + hours * 3600000, created_at: Date.now(), created_by: auth.currentUser?.email || "" };
    // 1) show it immediately (copy buttons unlock the moment it is saved)
    const entry = { hash, ...data, _saving: true };
    codes.unshift(entry);
    paintScannerLists();
    showCodeCard(entry, true);
    // 2) save in the background
    try {
      await setDoc(doc(db, COL.enroll, hash), data);
      delete entry._saving;
      unlockCodeCard(hash);
      paintScannerLists();
      toast("Code ready \u2014 you can share it now.");
    } catch (error) {
      console.error(error);
      codes = codes.filter(c => c.hash !== hash);
      paintScannerLists();
      const fresh = view.querySelector("#bdt-code-fresh"); if (fresh) fresh.innerHTML = "";
      toast(error?.code === "permission-denied" ? "Permission denied. Publish the updated firestore.rules in the Firebase console first." : "Could not save the code (" + (error?.code || "error") + "). Please try again.", "error");
    } finally { btn.disabled = false; }
  }

  function showCodeCard(c, saving = false) {
    const box = view.querySelector("#bdt-code-fresh");
    if (!box) return;
    const link = enrollLink(c.code);
    const lock = saving ? " disabled" : "";
    box.innerHTML = `<div class="bdt-code-card" data-hash="${esc(c.hash)}">
      <div class="bdt-code-qr" id="bdt-code-qr" aria-label="Enrollment QR code"><span class="bdt-code-qr-ph" aria-hidden="true"></span></div>
      <div class="bdt-code-info">
        <small>${esc(c.label || "Enrollment code")} \u00b7 ${c.max_uses || 1} phone${(c.max_uses || 1) === 1 ? "" : "s"}${c.expires_ms ? " \u00b7 valid until " + esc(formatDateTime(c.expires_ms)) : ""} <span class="bdt-code-state" id="bdt-code-state">${saving ? "\u00b7 saving\u2026" : "\u00b7 ready"}</span></small>
        <strong class="bdt-code-text" id="bdt-code-text">${esc(c.code)}</strong>
        <p class="bdt-a-hint">The volunteer can scan this QR with the phone camera (it opens the scanner with the code filled in) or type the code.</p>
        <div class="bdt-a-inline">
          <button type="button" class="bdt-a-btn primary" data-act="code-copy" data-lock data-code="${esc(c.code)}"${lock}><i class="fa-solid fa-copy" aria-hidden="true"></i> Copy code</button>
          <button type="button" class="bdt-a-btn" data-act="code-copylink" data-lock data-code="${esc(c.code)}"${lock}><i class="fa-solid fa-link" aria-hidden="true"></i> Copy link</button>
          <a class="bdt-a-btn" data-lock${saving ? ' aria-disabled="true" style="pointer-events:none;opacity:.5"' : ""} target="_blank" rel="noopener" href="https://wa.me/?text=${encodeURIComponent("Debating Club of BUBT \u2013 scanner enrollment\nCode: " + c.code + "\nOpen on your phone: " + link)}"><i class="fa-brands fa-whatsapp" aria-hidden="true"></i> WhatsApp</a>
          <button type="button" class="bdt-a-btn" data-act="code-hide">Close</button>
        </div>
      </div></div>`;
    qrCanvas(link, 360).then(canvas => { const q = box.querySelector("#bdt-code-qr"); if (q && canvas) { q.textContent = ""; q.appendChild(canvas); } });
    box.scrollIntoView({ block: "nearest", behavior: "smooth" });
  }

  function unlockCodeCard(hash) {
    const card = view.querySelector(`.bdt-code-card[data-hash="${hash}"]`);
    if (!card) return;
    card.querySelectorAll("[data-lock]").forEach(n => { n.disabled = false; n.removeAttribute("aria-disabled"); if (n.tagName === "A") { n.style.pointerEvents = ""; n.style.opacity = ""; } });
    const st = card.querySelector("#bdt-code-state"); if (st) st.textContent = "\u00b7 ready";
  }

  async function toggleCode(hash, active) {
    try { await updateDoc(doc(db, COL.enroll, hash), { active: !active }); const c = codes.find(x => x.hash === hash); if (c) c.active = !active; paintScannerLists(); toast(active ? "Code cancelled." : "Code restored."); }
    catch (error) { console.error(error); toast("Could not update the code.", "error"); }
  }
  async function deleteCode(hash) {
    if (!window.confirm("Delete this code? Phones that already enrolled with it keep their access until you revoke them.")) return;
    try { await deleteDoc(doc(db, COL.enroll, hash)); codes = codes.filter(c => c.hash !== hash); paintScannerLists(); toast("Code deleted."); }
    catch (error) { console.error(error); toast("Could not delete the code.", "error"); }
  }
  async function deleteScanner(uid) {
    const who = scanners.find(x => x.uid === uid);
    if (!window.confirm(`Remove ${who?.name || "this scanner"}? They will need a new code to scan again.`)) return;
    try { await deleteDoc(doc(db, COL.scanners, uid)); scanners = scanners.filter(x => x.uid !== uid); paintScannerLists(); toast("Removed."); }
    catch (error) { console.error(error); toast("Could not remove.", "error"); }
  }

  async function searchMembers() {
    const q = view.querySelector("#bdt-sc-q").value.trim().toLowerCase();
    const out = view.querySelector("#bdt-sc-results");
    if (q.length < 2) { out.innerHTML = '<p class="bdt-a-hint">Type at least 2 characters.</p>'; return; }
    out.innerHTML = '<p class="bdt-a-hint">Searching\u2026</p>';
    let list;
    try { list = (await loadMembers()).filter(m => [m.name, m.email, m.student_id].some(v => String(v).toLowerCase().includes(q))).slice(0, 8); }
    catch (error) { out.innerHTML = `<div class="bdt-a-alert">Could not read the member list (${esc(error?.code || "error")}).</div>`; return; }
    out.innerHTML = list.length ? list.map(m => m.uid
      ? `<div class="bdt-a-match"><div><strong>${esc(m.name)}</strong><small>${esc(m.email)}${m.student_id ? " \u00b7 " + esc(m.student_id) : ""}</small></div><button type="button" class="bdt-a-btn primary" data-act="sc-grant" data-uid="${esc(m.uid)}">Grant access</button></div>`
      : `<div class="bdt-a-match"><div><strong>${esc(m.name)}</strong><small>${esc(m.email)} \u00b7 no website login yet</small></div><button type="button" class="bdt-a-btn" data-act="sc-prefill" data-name="${esc(m.name)}" data-email="${esc(m.email)}">Create login</button></div>`).join("")
      : '<p class="bdt-a-hint">No matching member. Use \u201cCreate a scanner login\u201d above instead.</p>';
  }

  async function loadMembers() {
    if (members) return members;
    const snap = await getDocs(collection(db, "members"));
    members = snap.docs.map(d => d.data()).filter(m => m.name)
      .map(m => ({ uid: m.auth_uid || "", name: m.name, email: m.email || m.auth_email || "", student_id: m.student_id || "" }));
    return members;
  }

  async function grantScanner(uid) {
    const m = (members || []).find(x => x.uid === uid);
    if (!m) return;
    try {
      await setDoc(doc(db, COL.scanners, uid), { active: true, name: m.name, email: m.email, student_id: m.student_id, granted_at: Date.now(), granted_by: auth.currentUser?.email || "" });
      toast(m.name + " can now scan tickets. They sign in at the scanner link.");
      renderScanners();
    } catch (error) {
      console.error(error);
      toast(error?.code === "permission-denied" ? "Permission denied. Publish the updated firestore.rules in the Firebase console first." : "Could not grant access (" + (error?.code || "error") + ").", "error");
    }
  }

  function randomPassword() {
    const chars = "ABCDEFGHJKLMNPQRSTUVWXYZabcdefghijkmnpqrstuvwxyz23456789!@#$%";
    return Array.from(crypto.getRandomValues(new Uint8Array(24)), b => chars[b % chars.length]).join("");
  }

  async function createScannerLogin() {
    if (!isAdminNow()) { toast("Please sign in as an administrator first.", "error"); return; }
    const name = view.querySelector("#bdt-sc-name").value.trim();
    const email = view.querySelector("#bdt-sc-email").value.trim().toLowerCase();
    const msg = view.querySelector("#bdt-sc-msg");
    if (name.length < 3) { msg.textContent = "Enter the volunteer\u2019s full name."; return; }
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(email)) { msg.textContent = "Enter a valid email address."; return; }
    msg.textContent = "Creating login\u2026";
    const tmpApp = initializeApp(FIREBASE_CONFIG, "bubt-dc-scanner-create");
    const tmpAuth = getAuth(tmpApp);
    let uid = "";
    try {
      const cred = await createUserWithEmailAndPassword(tmpAuth, email, randomPassword());
      uid = cred.user.uid;
    } catch (error) {
      msg.textContent = error?.code === "auth/email-already-in-use"
        ? "This email already has a website account. Search for the person under \u201cexisting member\u201d below and grant access, or use a different email."
        : error?.code === "auth/operation-not-allowed" ? "Email/password sign-in is turned off in Firebase Authentication."
        : "Could not create the login (" + (error?.code || "error") + ").";
      return;
    }
    try {
      await setDoc(doc(db, COL.scanners, uid), { active: true, name, email, granted_at: Date.now(), granted_by: auth.currentUser?.email || "", created_by_admin: true });
    } catch (error) {
      console.error(error);
      msg.textContent = error?.code === "permission-denied" ? "The account was created, but saving the access failed: publish the updated firestore.rules, then use \u201cGrant access\u201d." : "The account was created, but saving access failed (" + (error?.code || "error") + ").";
      try { await signOut(tmpAuth); } catch (_) {}
      return;
    }
    let mailed = true;
    try { await sendPasswordResetEmail(tmpAuth, email); } catch (_) { mailed = false; }
    try { await signOut(tmpAuth); } catch (_) {}
    toast(name + " can now scan." + (mailed ? " Setup email sent." : ""));
    await renderScanners();
    const again = view.querySelector("#bdt-sc-msg");
    if (again) again.textContent = mailed ? `Done. ${email} will receive an email from Firebase to choose a password (check spam).` : `Access created, but the setup email could not be sent. Ask ${email} to use \u201cForgot password\u201d on the member login page.`;
  }

  async function toggleScanner(uid, active) {
    try { await updateDoc(doc(db, COL.scanners, uid), { active: !active }); const sc = scanners.find(x => x.uid === uid); if (sc) sc.active = !active; paintScannerLists(); toast(active ? "Access revoked." : "Access restored."); }
    catch (error) { console.error(error); toast("Could not update access.", "error"); }
  }

  /* --------------------------------------------------------------- events */
  root.addEventListener("click", event => {
    const tabBtn = event.target.closest(".bdt-a-tabs [data-tab]");
    if (tabBtn) { tab = tabBtn.dataset.tab; page = 1; render(); return; }
    const goto = event.target.closest("[data-goto]");
    if (goto) { tab = goto.dataset.goto; render(); return; }
    const pager = event.target.closest("[data-page]");
    if (pager) { page += Number(pager.dataset.page); renderRegistrations(); return; }
    const button = event.target.closest("[data-act]");
    if (!button) return;
    const a = button.dataset.act;
    if (a === "save-settings") saveSettings();
    else if (a === "save-email") saveEmailSettings();
    else if (a === "test-email") runTestEmail();
    else if (a === "remind") remindAll();
    else if (a === "sc-create") createScannerLogin();
    else if (a === "code-gen") generateCode();
    else if (a === "code-show") { const c = codes.find(x => x.hash === button.dataset.hash); if (c) showCodeCard(c); }
    else if (a === "code-hide") { const b = view.querySelector("#bdt-code-fresh"); if (b) b.innerHTML = ""; }
    else if (a === "code-copy") navigator.clipboard?.writeText(button.dataset.code).then(() => toast("Code copied."));
    else if (a === "code-copylink") navigator.clipboard?.writeText(enrollLink(button.dataset.code)).then(() => toast("Link copied."));
    else if (a === "code-toggle") toggleCode(button.dataset.hash, button.dataset.active === "1");
    else if (a === "code-del") deleteCode(button.dataset.hash);
    else if (a === "sc-del") deleteScanner(button.dataset.uid);
    else if (a === "sc-prefill") { const n = view.querySelector("#bdt-sc-name"), m = view.querySelector("#bdt-sc-email"); n.value = button.dataset.name || ""; m.value = button.dataset.email || ""; m.focus(); }
    else if (a === "csv") downloadCsv();
    else if (a === "copy") copySheets();
    else if (a === "approve-all") approveAll();
    else if (a === "copyreg2") navigator.clipboard?.writeText(registerLink(eventId)).then(() => toast("Registration link copied."));
    else if (a === "sc-search") searchMembers();
    else if (a === "sc-grant") grantScanner(button.dataset.uid);
    else if (a === "sc-toggle") toggleScanner(button.dataset.uid, button.dataset.active === "1");
    else if (button.dataset.id) act(a, button.dataset.id);
  });

  root.addEventListener("input", event => {
    if (event.target.id === "bdt-a-q") { filters.q = event.target.value; page = 1; renderRegistrations(); }
  });
  root.addEventListener("change", event => {
    const id = event.target.id;
    if (id === "bdt-a-event") selectEvent(event.target.value);
    else if (id === "bdt-e-provider") { const box = view.querySelector("[data-emailbox]"); if (box) box.dataset.provider = event.target.value; }
    else if (id === "bdt-a-frole") { filters.role = event.target.value; page = 1; renderRegistrations(); }
    else if (id === "bdt-a-fstatus") { filters.status = event.target.value; page = 1; renderRegistrations(); }
    else if (id === "bdt-a-fcheck") { filters.checkin = event.target.value; page = 1; renderRegistrations(); }
  });
  root.addEventListener("keydown", event => {
    if (event.key === "Enter" && event.target.id === "bdt-sc-q") searchMembers();
  });

  $("bdt-a-scan").addEventListener("click", () => window.open(scannerLink(), "_blank", "noopener"));
  $("bdt-a-copyscan").addEventListener("click", () => navigator.clipboard?.writeText(scannerLink()).then(() => toast("Scanner link copied.")));
  $("bdt-a-copyreg").addEventListener("click", () => {
    if (!eventId) { toast("Select an event first.", "error"); return; }
    navigator.clipboard?.writeText(registerLink(eventId)).then(() => toast("Registration link copied."));
  });

  /* ---------------------------------------------------------------- start */
  async function ensureLoaded() {
    if (loaded || !isAdminNow()) return;
    loaded = true;
    emailCfg = await getEmailConfig(true);
    await loadEvents();
  }
  document.addEventListener("click", event => {
    if (event.target.closest?.('[data-admin-panel="tickets"]')) { ensureLoaded(); }
  });
  (async () => {
    for (let i = 0; i < 90 && !loaded; i++) {
      if (isAdminNow()) { await ensureLoaded(); return; }
      await sleep(1000);
    }
  })();
  view.innerHTML = '<div class="bdt-a-empty"><i class="fa-solid fa-circle-notch fa-spin" aria-hidden="true"></i><h4>Loading events\u2026</h4></div>';
}

if (root) init();
