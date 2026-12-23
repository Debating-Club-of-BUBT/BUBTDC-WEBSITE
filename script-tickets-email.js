/* ==========================================================================
   BUBTDC Event Tickets — e-mail notifications (no Firebase SDK imports)
   Providers (chosen by the admin in Registrations -> Settings -> Email notifications,
   stored in the public document publicSiteData/eventEmail):
     apps_script  Google Apps Script web app that sends from the club Gmail (docs/apps-script/EventMailer.gs).
                  The browser only sends  ticket ID + message type; the script re-reads the ticket from
                  Firestore and builds the e-mail itself, so it can only mail the address on that ticket.
     emailjs      One EmailJS template (variables listed in docs/dev-notes/EMAIL-SETUP.md).
   ========================================================================== */
import { ticketLink, roleLabel, STATUS_LABEL, formatDate, loadScript } from "./script-tickets-shared.js";

const EMAILJS_SDK = "https://cdn.jsdelivr.net/npm/@emailjs/browser@3/dist/email.min.js";
const EMAILJS_PUBLIC_KEY = "bROxb0FadQKUIuxU2"; // public by design, same key as script-emailjs-init.js

export function emailReady(cfg) {
  if (!cfg || !cfg.provider || cfg.provider === "none") return false;
  if (cfg.provider === "apps_script") return /^https:\/\/script\.google\.com\//.test(cfg.script_url || "");
  if (cfg.provider === "emailjs") return !!cfg.template_id;
  return false;
}
export function emailEnabledFor(cfg, kind) {
  if (!emailReady(cfg)) return false;
  const on = cfg.send_on || {};
  if (kind === "received") return on.received !== false;
  if (kind === "approved") return on.approved !== false;
  if (kind === "rejected") return on.rejected !== false;
  return true;
}

const EMAIL_COPY = {
  received_pending: { subject: "We received your registration", headline: "Registration received", message: "Thank you for registering. The organisers will review your registration and you will receive another email once it is approved." },
  received_confirmed: { subject: "Your ticket is ready", headline: "You\u2019re registered!", message: "Your registration is confirmed. Show the QR code below at the registration desk on the event day." },
  approved: { subject: "Your registration is approved", headline: "You\u2019re in!", message: "Good news \u2014 your registration has been approved. Show the QR code below at the registration desk on the event day." },
  rejected: { subject: "Update on your registration", headline: "Registration update", message: "Thank you for your interest. Unfortunately we are unable to confirm your registration for this event. Please contact the organisers if you have any questions." },
  reminder: { subject: "Event reminder", headline: "See you soon!", message: "This is a friendly reminder about the event. Please bring your QR ticket (below) and arrive a little early." }
};

async function ensureEmailJs() {
  if (typeof window.emailjs?.send === "function") return true;
  try {
    await loadScript(EMAILJS_SDK);
    window.emailjs?.init?.(EMAILJS_PUBLIC_KEY);
  } catch (_) {}
  return typeof window.emailjs?.send === "function";
}

/**
 * readConfig: async () => the publicSiteData/eventEmail document (or {}).
 * Each page supplies its own reader (Firestore SDK on the main site, plain HTTPS on the standalone pages).
 */
export function createMailer(readConfig) {
  let cache = null;

  async function getEmailConfig(force = false) {
    if (!force && cache && Date.now() - cache.at < 60000) return cache.value;
    let value = {};
    try { value = (await readConfig()) || {}; } catch (_) {}
    cache = { value, at: Date.now() };
    return value;
  }

  /**
   * Sends one ticket e-mail. kind: received | approved | rejected | reminder.
   * opts.manual = true ignores the "send automatically" switches (used by Resend / Reminder buttons).
   * Never throws. Returns { ok, skipped?, unknown?, message? }.
   */
  async function notifyTicket(kind, id, ticket, opts = {}) {
    try {
      const cfg = await getEmailConfig(!!opts.fresh);
      if (!opts.manual && !emailEnabledFor(cfg, kind)) return { ok: false, skipped: true };
      if (!emailReady(cfg)) return { ok: false, skipped: true, message: "E-mail is not set up yet." };

      if (cfg.provider === "apps_script") {
        const url = cfg.script_url + (cfg.script_url.includes("?") ? "&" : "?") + "t=" + encodeURIComponent(id) + "&k=" + encodeURIComponent(kind) + (opts.manual ? "&force=1" : "");
        try {
          const res = await fetch(url, { redirect: "follow" });
          const json = await res.json();
          return { ok: json.ok === true, message: json.message || json.error || "" };
        } catch (_) {
          // The browser may block reading the reply; the request itself is still delivered.
          try { await fetch(url, { mode: "no-cors", redirect: "follow" }); return { ok: true, unknown: true }; }
          catch (error) { return { ok: false, message: "Network error while contacting the e-mail service." }; }
        }
      }

      if (cfg.provider === "emailjs") {
        if (!(await ensureEmailJs())) return { ok: false, message: "EmailJS is not loaded." };
        const emailCfg = window.BUBTDC_EMAIL_CONFIG || {};
        const copyKey = kind === "received" ? (ticket.status === "confirmed" ? "received_confirmed" : "received_pending") : kind;
        const copy = EMAIL_COPY[copyKey] || EMAIL_COPY.approved;
        const showQr = ticket.status === "confirmed" && kind !== "rejected";
        await window.emailjs.send(emailCfg.serviceId || "service_ozjdhuk", cfg.template_id, {
          to_email: ticket.email, to_name: ticket.name,
          subject: copy.subject + " \u2014 " + ticket.event_title, headline: copy.headline, message: copy.message,
          event_title: ticket.event_title, event_date: formatDate(ticket.event_date), event_time: ticket.event_time || "", venue: ticket.venue || "",
          role: roleLabel(ticket.role), status: STATUS_LABEL[ticket.status] || ticket.status, short_code: ticket.short_code,
          ticket_link: ticketLink(id), club_name: "Debating Club of BUBT",
          qr_url: showQr ? "https://api.qrserver.com/v1/create-qr-code/?size=300x300&margin=8&data=" + encodeURIComponent(ticketLink(id)) : ""
        });
        return { ok: true };
      }
      return { ok: false, skipped: true };
    } catch (error) {
      console.warn("Ticket e-mail failed:", error);
      return { ok: false, message: error?.text || error?.message || "Could not send the e-mail." };
    }
  }

  /** Sends a test message so the admin can verify the setup. */
  async function sendTestEmail(toEmail) {
    const cfg = await getEmailConfig(true);
    if (!emailReady(cfg)) return { ok: false, message: "Save the e-mail settings first." };
    if (cfg.provider === "apps_script") {
      const url = cfg.script_url + (cfg.script_url.includes("?") ? "&" : "?") + "k=test";
      try {
        const res = await fetch(url, { redirect: "follow" });
        const json = await res.json();
        return { ok: json.ok === true, message: json.message || json.error || "" };
      } catch (_) {
        return { ok: false, message: "The browser could not read the reply. Open the Web app URL in a new tab: it should show {\"ok\":true,...}. If it asks you to sign in, redeploy with access set to Anyone." };
      }
    }
    const sample = { email: toEmail, name: "Test Recipient", event_title: "Sample Event", event_date: new Date().toISOString().slice(0, 10), event_time: "10:00 AM", venue: "BUBT Campus", role: "participant", status: "confirmed", short_code: "BDC-TEST-0000" };
    return notifyTicket("approved", "TESTTESTTESTTESTTESTTEST", sample, { manual: true, fresh: true });
  }

  return { getEmailConfig, notifyTicket, sendTestEmail };
}
