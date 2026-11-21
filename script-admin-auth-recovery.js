
  // Independent Admin Auth Recovery
  // This tiny module intentionally sits outside the large portal module so the
  // Admin login remains usable even if an unrelated website editor feature fails.
  import { getApps, getApp, initializeApp } from "https://www.gstatic.com/firebasejs/10.8.0/firebase-app.js";
  import { getAuth, signInWithEmailAndPassword, onAuthStateChanged, signOut } from "https://www.gstatic.com/firebasejs/10.8.0/firebase-auth.js";

  const RECOVERY_FIREBASE_CONFIG = {
    apiKey: "AIzaSyBiAFV0_5-aIe6sISALA7S2X0H1i1ChRM0",
    authDomain: "bubt-dc-portal.firebaseapp.com",
    projectId: "bubt-dc-portal",
    storageBucket: "bubt-dc-portal.firebasestorage.app",
    messagingSenderId: "264749246353",
    appId: "1:264749246353:web:1f36f4c06e78fb347f5c30"
  };

  let recoveryApp;
  try {
    recoveryApp = getApps().find(app => app.name === "[DEFAULT]") || initializeApp(RECOVERY_FIREBASE_CONFIG);
  } catch (e) {
    try { recoveryApp = getApp(); } catch (_) {}
  }

  if (recoveryApp) {
    const recoveryAuth = getAuth(recoveryApp);
    const loginBox = document.getElementById("admin-login");
    const dashboard = document.getElementById("admin-dashboard");
    const form = document.getElementById("login-form");
    const btn = document.getElementById("btn-login");
    const status = document.getElementById("admin-auth-status");

    const showStatus = (message, isError = true) => {
      if (!status) return;
      status.textContent = message || "";
      status.style.display = message ? "block" : "none";
      status.style.borderColor = isError ? "rgba(239,68,68,.22)" : "rgba(16,185,129,.22)";
      status.style.background = isError ? "rgba(239,68,68,.08)" : "rgba(16,185,129,.08)";
      status.style.color = isError ? "#fca5a5" : "#86efac";
    };

    const sync = async (user) => {
      let authorized = false;
      if (typeof window.__bubtdcAdminStateSync === "function") {
        try { authorized = await window.__bubtdcAdminStateSync(user); }
        catch (error) { console.error("Admin claim verification failed:", error); }
      }
      window.__bubtdcAdminAuthenticated = authorized === true;
      if (user && authorized) {
        loginBox?.classList.add("hidden-section");
        dashboard?.classList.remove("hidden-section");
        const email = document.getElementById("current-admin-email");
        if (email) email.textContent = user.email || user.uid || "Firebase Administrator";
        showStatus("Administrator session verified.", false);
        setTimeout(() => showStatus("", false), 1200);
        return true;
      }
      loginBox?.classList.remove("hidden-section");
      dashboard?.classList.add("hidden-section");
      if (user) showStatus("This account does not have the BUBTDC admin role. Ask the project owner to grant access.", true);
      else showStatus("", false);
      return false;
    };

    onAuthStateChanged(recoveryAuth, user => { void sync(user); });

    if (form) {
      form.onsubmit = async (event) => {
        event.preventDefault();
        event.stopPropagation();
        const email = String(document.getElementById("admin-email")?.value || "").trim().toLowerCase();
        const password = String(document.getElementById("admin-pass")?.value || "");
        if (!email || !password) {
          showStatus("Please enter your admin email and password.");
          return false;
        }
        if (btn) { btn.disabled = true; btn.innerHTML = '<i class="fa-solid fa-circle-notch fa-spin"></i> Verifying…'; }
        showStatus("Connecting to Firebase Authentication…", false);
        try {
          const credential = await signInWithEmailAndPassword(recoveryAuth, email, password);
          const authorized = await sync(credential?.user || recoveryAuth.currentUser);
          if (!authorized) {
            try { await signOut(recoveryAuth); } catch (_) {}
            throw new Error("This Firebase account does not have the required BUBTDC administrator claim. Ask the project owner to grant admin access, then sign in again.");
          }
          if (typeof window.navigate === "function") window.navigate("admin");
        } catch (error) {
          const code = error?.code || "";
          let message = "Admin login failed. Please check your email and password.";
          if (["auth/invalid-credential","auth/wrong-password","auth/user-not-found"].includes(code)) message = "Incorrect admin email or password.";
          else if (code === "auth/invalid-email") message = "Please enter a valid admin email address.";
          else if (code === "auth/operation-not-allowed") message = "Firebase Email/Password sign-in is disabled. Enable it in Firebase Authentication.";
          else if (code === "auth/unauthorized-domain") message = "This website domain is not authorized in Firebase Authentication.";
          else if (code === "auth/too-many-requests") message = "Too many login attempts. Please wait and try again.";
          else if (error?.message) message = error.message;
          console.error("Admin authentication recovery error:", error);
          showStatus(message, true);
        } finally {
          if (btn) { btn.disabled = false; btn.innerHTML = "Access Dashboard"; }
        }
        return false;
      };
    }

    document.getElementById("btn-logout")?.addEventListener("click", async () => {
      try {
        if (typeof window.bubtdcAdminSignOutCurrent === "function") await window.bubtdcAdminSignOutCurrent();
        else await signOut(recoveryAuth);
      } catch (_) {}
      sync(null);
    }, true);
  }
