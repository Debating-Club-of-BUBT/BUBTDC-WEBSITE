/* ==========================================================================
   BUBTDC Event Tickets — core for the MAIN website (event page CTA + Admin panel)
   Firebase handles on top of the shared helpers. The public registration page
   (register.html) and the scanner (scan.html) are separate lightweight pages that
   use script-tickets-shared.js directly and do not load this file.
   ========================================================================== */
import { getApps, initializeApp } from "https://www.gstatic.com/firebasejs/10.8.0/firebase-app.js";
import { getFirestore, doc, getDoc } from "https://www.gstatic.com/firebasejs/10.8.0/firebase-firestore.js";
import { getAuth } from "https://www.gstatic.com/firebasejs/10.8.0/firebase-auth.js";
import { FIREBASE_CONFIG } from "./script-tickets-shared.js";
import { createMailer, emailReady, emailEnabledFor } from "./script-tickets-email.js";

export * from "./script-tickets-shared.js";
export { emailReady, emailEnabledFor };

const defaultApp = getApps().find(a => a.name === "[DEFAULT]") || initializeApp(FIREBASE_CONFIG);
export const db = getFirestore(defaultApp);
export const auth = getAuth(defaultApp);

export const toast = (message, type = "success") => { try { window.showToast?.(message, type); } catch (_) {} };

const mailer = createMailer(async () => {
  const snap = await getDoc(doc(db, "publicSiteData", "eventEmail"));
  return snap.exists() ? snap.data() : {};
});
export const { getEmailConfig, notifyTicket, sendTestEmail } = mailer;
