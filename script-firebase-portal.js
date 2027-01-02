

  import {
    initializeApp
  } from
    "https://www.gstatic.com/firebasejs/10.8.0/firebase-app.js";


  import {
    getFirestore,
    collection,
    addDoc as raw_addDoc,
    onSnapshot,
    doc,
    getDoc,
    updateDoc as raw_updateDoc,
    setDoc as raw_setDoc,
    deleteDoc as raw_deleteDoc,
    query,
    orderBy,
    getDocs,
    where,
    runTransaction,
    writeBatch
  } from
    "https://www.gstatic.com/firebasejs/10.8.0/firebase-firestore.js";

// A save that the server never confirms ends with a message instead of an endless spinner.
const limitWrite = write => (...args) => new Promise((resolve, reject) => {
  const timer = setTimeout(() => reject(new Error('save-timeout: the server did not confirm')), 25000);
  write(...args).then(resolve, reject).finally(() => clearTimeout(timer));
});
const addDoc = limitWrite(raw_addDoc);
const updateDoc = limitWrite(raw_updateDoc);
const setDoc = limitWrite(raw_setDoc);
const deleteDoc = limitWrite(raw_deleteDoc);





  import {
    getAuth,
    signInWithEmailAndPassword,
    createUserWithEmailAndPassword,
    updatePassword,
    EmailAuthProvider,
    reauthenticateWithCredential,
    onAuthStateChanged,
    signOut
  } from
    "https://www.gstatic.com/firebasejs/10.8.0/firebase-auth.js";

  import {
    getFunctions,
    httpsCallable
  } from "https://www.gstatic.com/firebasejs/10.8.0/firebase-functions.js";


  import {
    getStorage,
    ref as storageRef,
    uploadBytes,
    getDownloadURL,
    deleteObject
  } from
    "https://www.gstatic.com/firebasejs/10.8.0/firebase-storage.js";


  // ==========================================
  // FIREBASE CONFIG
  // ==========================================
  const firebaseConfig = {
    apiKey: "AIzaSyBiAFV0_5-aIe6sISALA7S2X0H1i1ChRM0",
    authDomain: "bubt-dc-portal.firebaseapp.com",
    projectId: "bubt-dc-portal",
    storageBucket: "bubt-dc-portal.firebasestorage.app",
    messagingSenderId: "264749246353",
    appId: "1:264749246353:web:1f36f4c06e78fb347f5c30"
  };

  const app = initializeApp(firebaseConfig);
  const memberAuthApp = initializeApp(firebaseConfig, "bubt-dc-member-auth");

  const db = getFirestore(app);
  // Member-side Firestore uses the separate member Auth app so a member can
  // read only their own record without granting public read access to members.
  const memberDb = getFirestore(memberAuthApp);
  const storage = getStorage(app);
  const auth = getAuth(app);
  const memberAuth = getAuth(memberAuthApp);
  // The matching callable function must be deployed to this region.
  const cloudFunctions = getFunctions(app, "asia-south1");

  // Administrator device/session tracking is stored alongside the existing
  // private admin profile document. Each device receives a stable local ID;
  // an incremented session epoch invalidates all devices on their next sync.
  const ADMIN_SESSION_TTL_MS = 30 * 24 * 60 * 60 * 1000;
  const ADMIN_SESSION_HEARTBEAT_MS = 4 * 60 * 1000;
  const ADMIN_SESSION_ID_KEY = 'bubtdc_admin_device_session_id';
  const ADMIN_SESSION_EPOCH_KEY = 'bubtdc_admin_session_epoch';
  const ADMIN_FRESH_LOGIN_KEY = 'bubtdc_admin_fresh_login';
  let activeAdminSessionId = '';
  let activeAdminSessionUid = '';
  let activeAdminSessionEpoch = 0;
  let activeAdminSessionUnsubscribe = null;
  let activeAdminSessionHeartbeat = null;
  let adminSessionShutdownInProgress = false;

  document.getElementById('student-login-form')?.addEventListener('submit', () => {
    try { sessionStorage.setItem(ADMIN_FRESH_LOGIN_KEY, '1'); } catch (_) {}
  }, true);

  function adminSessionStorageGet(key) {
    try { return localStorage.getItem(key); } catch (_) { return null; }
  }
  function adminSessionStorageSet(key, value) {
    try { localStorage.setItem(key, String(value)); } catch (_) {}
  }
  function getAdminDeviceSessionId() {
    let id = adminSessionStorageGet(ADMIN_SESSION_ID_KEY);
    if (!id) {
      id = (window.crypto?.randomUUID?.() || `adm_${Date.now()}_${Math.random().toString(36).slice(2, 12)}`);
      adminSessionStorageSet(ADMIN_SESSION_ID_KEY, id);
    }
    return id;
  }
  function getAdminDeviceDetails() {
    const ua = String(navigator.userAgent || '');
    const platform = String(navigator.userAgentData?.platform || navigator.platform || '');
    const isMobile = /android|iphone|ipad|ipod|mobile|tablet/i.test(`${ua} ${platform}`);
    let browser = 'Unknown browser';
    if (/edg\//i.test(ua)) browser = 'Microsoft Edge';
    else if (/opr\//i.test(ua) || /opera/i.test(ua)) browser = 'Opera';
    else if (/firefox\//i.test(ua)) browser = 'Mozilla Firefox';
    else if (/chrome\//i.test(ua) && !/edg\//i.test(ua)) browser = 'Google Chrome';
    else if (/safari\//i.test(ua) && !/chrome\//i.test(ua)) browser = 'Safari';
    let devicePlatform = platform;
    if (/android/i.test(ua)) devicePlatform = 'Android';
    else if (/iphone|ipad|ipod/i.test(ua)) devicePlatform = 'iOS';
    else if (/windows/i.test(ua)) devicePlatform = 'Windows';
    else if (/mac os|macintosh/i.test(ua)) devicePlatform = 'macOS';
    else if (/cros/i.test(ua)) devicePlatform = 'ChromeOS';
    else if (/linux/i.test(ua)) devicePlatform = 'Linux';
    if (!devicePlatform) devicePlatform = 'Unknown platform';
    return {
      device_type: isMobile ? 'mobile' : 'desktop',
      browser,
      platform: devicePlatform,
      user_agent: ua.slice(0, 420)
    };
  }
  function adminSessionFormatDate(value) {
    const timestamp = Number(value || 0);
    if (!timestamp) return 'Not available';
    try { return new Intl.DateTimeFormat('en-BD', { dateStyle: 'medium', timeStyle: 'short' }).format(new Date(timestamp)); }
    catch (_) { return new Date(timestamp).toLocaleString(); }
  }
  async function getAdminPublicIp() {
    try {
      const response = await fetch('https://api.ipify.org?format=json', { cache: 'no-store', signal: AbortSignal.timeout(5000) });
      if (!response.ok) throw new Error('IP lookup unavailable');
      const payload = await response.json();
      return String(payload?.ip || '').slice(0, 64) || 'Not available';
    } catch (_) { return 'Not available'; }
  }
  function publishAdminSessionState(sessions = {}, currentId = activeAdminSessionId, epoch = activeAdminSessionEpoch) {
    const state = { sessions: sessions || {}, currentId: currentId || '', epoch: Number(epoch || 0) };
    window.__bubtdcAdminSessionState = state;
    window.dispatchEvent(new CustomEvent('bubtdc-admin-session-update', { detail: state }));
  }
  function stopAdminSessionWatchers() {
    if (activeAdminSessionUnsubscribe) {
      try { activeAdminSessionUnsubscribe(); } catch (_) {}
      activeAdminSessionUnsubscribe = null;
    }
    if (activeAdminSessionHeartbeat) {
      clearInterval(activeAdminSessionHeartbeat);
      activeAdminSessionHeartbeat = null;
    }
  }
  async function forceAdminSessionLogout(message) {
    if (adminSessionShutdownInProgress) return;
    adminSessionShutdownInProgress = true;
    stopAdminSessionWatchers();
    activeAdminSessionId = '';
    activeAdminSessionUid = '';
    activeAdminSessionEpoch = 0;
    try { await signOut(auth); } catch (_) {}
    if (message && typeof showToast === 'function') showToast(message, 'error');
    adminSessionShutdownInProgress = false;
  }
  async function updateAdminSessionHeartbeat() {
    const user = auth.currentUser;
    if (!user || !activeAdminSessionId || !activeAdminSessionUid) return;
    const now = Date.now();
    const profileRef = doc(db, 'members', `${ADMIN_PROFILE_DOC_PREFIX}${activeAdminSessionUid}`);
    try {
      const result = await runTransaction(db, async transaction => {
        const snap = await transaction.get(profileRef);
        const data = snap.exists() ? snap.data() || {} : {};
        const epoch = Number(data.admin_session_epoch || 0);
        if (epoch !== activeAdminSessionEpoch) return { invalid: true, epoch };
        const sessions = { ...(data.admin_sessions || {}) };
        if (!sessions[activeAdminSessionId]) return { invalid: true, epoch };
        sessions[activeAdminSessionId] = {
          ...sessions[activeAdminSessionId],
          last_active: now,
          expires_at: now + ADMIN_SESSION_TTL_MS
        };
        transaction.update(profileRef, { admin_sessions: sessions, admin_session_updated_at: now });
        return { invalid: false, epoch, sessions };
      });
      if (result?.invalid) {
        await forceAdminSessionLogout('This administrator session has ended. Please sign in again.');
        return;
      }
      publishAdminSessionState(result.sessions, activeAdminSessionId, result.epoch);
    } catch (error) {
      console.warn('Admin session heartbeat could not be saved:', error?.code || error);
    }
  }
  let adminSessionStartPromise = null;
  async function startAdminDeviceSession(user) {
    if (!user?.uid) return true;
    if (activeAdminSessionUid === user.uid && activeAdminSessionId) return true;
    if (adminSessionStartPromise) return adminSessionStartPromise;
    adminSessionStartPromise = startAdminDeviceSessionNow(user);
    try { return await adminSessionStartPromise; }
    finally { adminSessionStartPromise = null; }
  }
  async function startAdminDeviceSessionNow(user) {
    if (!user?.uid) return true;
    stopAdminSessionWatchers();
    adminSessionShutdownInProgress = false;
    const sessionId = getAdminDeviceSessionId();
    const details = getAdminDeviceDetails();
    const profileRef = doc(db, 'members', `${ADMIN_PROFILE_DOC_PREFIX}${user.uid}`);
    const epochStorageKey = `${ADMIN_SESSION_EPOCH_KEY}_${user.uid}`;
    let freshLogin = false;
    try {
      freshLogin = sessionStorage.getItem(ADMIN_FRESH_LOGIN_KEY) === '1';
      sessionStorage.removeItem(ADMIN_FRESH_LOGIN_KEY);
    } catch (_) {}
    const storedEpoch = adminSessionStorageGet(epochStorageKey);
    const ipAddress = await getAdminPublicIp();
    const now = Date.now();

    let registration;
    try {
      registration = await runTransaction(db, async transaction => {
        const snap = await transaction.get(profileRef);
        const data = snap.exists() ? snap.data() || {} : {};
        const epoch = Number(data.admin_session_epoch || 0);
        // Existing browser sessions with an old epoch are stale after Logout from All Devices.
        if (!freshLogin && ((storedEpoch !== null && Number(storedEpoch) !== epoch) || (storedEpoch === null && epoch > 0))) {
          return { allowed: false, epoch };
        }
        const sessions = { ...(data.admin_sessions || {}) };
        Object.entries(sessions).forEach(([id, item]) => {
          const expiry = Number(item?.expires_at || 0);
          if (!expiry || expiry <= now) delete sessions[id];
        });
        sessions[sessionId] = {
          id: sessionId,
          ...details,
          ip_address: ipAddress,
          created_at: Number(sessions[sessionId]?.created_at || now),
          last_active: now,
          expires_at: now + ADMIN_SESSION_TTL_MS
        };
        const sessionPayload = {
          role: ADMIN_PROFILE_ROLE,
          admin_uid: user.uid,
          email: user.email || '',
          admin_sessions: sessions,
          admin_session_epoch: epoch,
          admin_session_updated_at: now
        };
        if (snap.exists()) transaction.update(profileRef, sessionPayload);
        else transaction.set(profileRef, sessionPayload);
        return { allowed: true, epoch, sessions };
      });
    } catch (error) {
      console.warn('Admin session registration failed:', error?.code || error);
      publishAdminSessionState({}, sessionId, 0);
      const detail = error?.code === 'permission-denied'
        ? 'Session tracking needs admin write access to the administrator profile record.'
        : 'Session information could not be synchronized. Check your internet connection.';
      if (typeof showToast === 'function') showToast(detail, 'error');
      return true; // Keep the already-verified administrator account usable if tracking is unavailable.
    }

    if (!registration?.allowed) {
      try { sessionStorage.removeItem(ADMIN_FRESH_LOGIN_KEY); } catch (_) {}
      return false;
    }

    activeAdminSessionId = sessionId;
    activeAdminSessionUid = user.uid;
    activeAdminSessionEpoch = Number(registration.epoch || 0);
    adminSessionStorageSet(epochStorageKey, activeAdminSessionEpoch);
    publishAdminSessionState(registration.sessions, sessionId, activeAdminSessionEpoch);

    const providerIds = Array.isArray(user.providerData) ? user.providerData.map(item => item?.providerId).filter(Boolean) : [];
    const currentDevice = `${details.device_type === 'mobile' ? 'Mobile' : 'Desktop'} · ${details.platform} · ${details.browser}`;
    const accountDetails = {
      name: user.displayName || user.providerData?.find(item => item?.displayName)?.displayName || 'Administrator',
      email: user.email || 'Not available',
      phone: user.phoneNumber || 'Not added',
      uid: user.uid || 'Not available',
      website: window.location.host || window.location.origin || 'This website',
      provider: providerIds.length ? providerIds.map(id => id === 'password' ? 'Email & Password' : id).join(', ') : 'Email & Password',
      created: adminSessionFormatDate(user.metadata?.creationTime ? Date.parse(user.metadata.creationTime) : 0),
      lastSignIn: adminSessionFormatDate(user.metadata?.lastSignInTime ? Date.parse(user.metadata.lastSignInTime) : 0),
      emailVerified: user.emailVerified ? 'Verified' : 'Not verified',
      currentDevice,
      currentIp: ipAddress
    };
    window.__bubtdcAdminAccountDetails = accountDetails;
    window.bubtdcAdminProfileUI?.renderAccount?.(accountDetails);

    activeAdminSessionUnsubscribe = onSnapshot(profileRef, snap => {
      if (!snap.exists()) {
        void forceAdminSessionLogout('Your administrator session record is no longer available. Please sign in again.');
        return;
      }
      const data = snap.data() || {};
      const liveEpoch = Number(data.admin_session_epoch || 0);
      const liveSessions = data.admin_sessions || {};
      const ownSession = liveSessions[sessionId];
      if (liveEpoch !== activeAdminSessionEpoch || !ownSession || Number(ownSession.expires_at || 0) <= Date.now()) {
        void forceAdminSessionLogout('You have been signed out because this session was ended from another device.');
        return;
      }
      publishAdminSessionState(liveSessions, sessionId, liveEpoch);
    }, error => console.warn('Admin session listener failed:', error?.code || error));

    activeAdminSessionHeartbeat = setInterval(() => { void updateAdminSessionHeartbeat(); }, ADMIN_SESSION_HEARTBEAT_MS);
    return true;
  }

  async function removeCurrentAdminDeviceSession() {
    const uid = activeAdminSessionUid || auth.currentUser?.uid || '';
    const sessionId = activeAdminSessionId;
    if (!uid || !sessionId) return;
    stopAdminSessionWatchers();
    const profileRef = doc(db, 'members', `${ADMIN_PROFILE_DOC_PREFIX}${uid}`);
    try {
      await runTransaction(db, async transaction => {
        const snap = await transaction.get(profileRef);
        if (!snap.exists()) return;
        const data = snap.data() || {};
        const sessions = { ...(data.admin_sessions || {}) };
        delete sessions[sessionId];
        transaction.update(profileRef, { admin_sessions: sessions, admin_session_updated_at: Date.now() });
      });
    } catch (error) { console.warn('Could not remove current admin session:', error?.code || error); }
    activeAdminSessionId = '';
    activeAdminSessionUid = '';
    activeAdminSessionEpoch = 0;
  }

  window.bubtdcAdminLogoutAllSessions = async () => {
    const user = auth.currentUser;
    if (!user?.uid) throw new Error('Please sign in again before ending all sessions.');
    const profileRef = doc(db, 'members', `${ADMIN_PROFILE_DOC_PREFIX}${user.uid}`);
    const result = await runTransaction(db, async transaction => {
      const snap = await transaction.get(profileRef);
      const data = snap.exists() ? snap.data() || {} : {};
      const nextEpoch = Number(data.admin_session_epoch || 0) + 1;
      const sessionPayload = {
        role: ADMIN_PROFILE_ROLE,
        admin_uid: user.uid,
        email: user.email || '',
        admin_sessions: {},
        admin_session_epoch: nextEpoch,
        admin_session_updated_at: Date.now()
      };
      if (snap.exists()) transaction.update(profileRef, sessionPayload);
      else transaction.set(profileRef, sessionPayload);
      return nextEpoch;
    });
    stopAdminSessionWatchers();
    activeAdminSessionId = '';
    activeAdminSessionUid = '';
    activeAdminSessionEpoch = 0;
    await signOut(auth);
    showToast('Signed out from all registered devices.');
    return result;
  };


  // End a single remote device session. Its live Firestore listener will detect
  // the removed session and sign that device out when it is connected.
  window.bubtdcAdminLogoutOneSession = async (sessionId) => {
    const user = auth.currentUser;
    const targetId = String(sessionId || '').trim();
    if (!user?.uid || !targetId) throw new Error('The selected session is not available.');
    if (targetId === activeAdminSessionId) throw new Error('Use Logout from All Devices to end the current session.');
    const profileRef = doc(db, 'members', `${ADMIN_PROFILE_DOC_PREFIX}${user.uid}`);
    const removed = await runTransaction(db, async transaction => {
      const snap = await transaction.get(profileRef);
      if (!snap.exists()) return false;
      const data = snap.data() || {};
      const sessions = { ...(data.admin_sessions || {}) };
      if (!sessions[targetId]) return false;
      delete sessions[targetId];
      transaction.update(profileRef, { admin_sessions: sessions, admin_session_updated_at: Date.now() });
      return true;
    });
    if (!removed) throw new Error('That session is no longer active.');
    return true;
  };

  // Change the current administrator password with Firebase re-authentication.
  document.getElementById('admin-public-change-password-form')?.addEventListener('submit', async event => {
    event.preventDefault();
    const form = event.currentTarget;
    const currentInput = document.getElementById('admin-public-current-password');
    const nextInput = document.getElementById('admin-public-new-password');
    const confirmInput = document.getElementById('admin-public-confirm-password');
    const submit = document.getElementById('admin-public-password-submit');
    const user = auth.currentUser;
    const currentPassword = currentInput?.value || '';
    const nextPassword = nextInput?.value || '';
    const confirmPassword = confirmInput?.value || '';
    if (!user?.email) { showToast('Please sign in again before changing your password.', 'error'); return; }
    if (nextPassword.length < 8) { showToast('Your new password must contain at least 8 characters.', 'error'); return; }
    if (nextPassword !== confirmPassword) { showToast('The new password and confirmation do not match.', 'error'); return; }
    const supportsPassword = Array.isArray(user.providerData) && user.providerData.some(provider => provider.providerId === 'password');
    if (!supportsPassword) { showToast('This administrator account does not use email/password sign-in. Change the password through its identity provider.', 'error'); return; }
    if (!currentPassword) { showToast('Enter your current password to continue.', 'error'); return; }
    const original = submit?.innerHTML || 'Update Password';
    if (submit) { submit.disabled = true; submit.innerHTML = '<i class="fa-solid fa-circle-notch fa-spin"></i> Updating…'; }
    try {
      const credential = EmailAuthProvider.credential(user.email, currentPassword);
      await reauthenticateWithCredential(user, credential);
      await updatePassword(user, nextPassword);
      form.reset();
      showToast('Administrator password updated successfully.');
    } catch (error) {
      const code = String(error?.code || '');
      const message = code.includes('wrong-password') || code.includes('invalid-credential')
        ? 'The current password is incorrect.'
        : code.includes('weak-password')
          ? 'Choose a stronger password with at least 8 characters.'
          : error?.message || 'Could not update the password.';
      showToast(message, 'error');
    } finally {
      if (submit) { submit.disabled = false; submit.innerHTML = original; }
    }
  });
  let adminSignOutPromise = null;
  window.bubtdcAdminSignOutCurrent = async () => {
    if (adminSignOutPromise) return adminSignOutPromise;
    adminSignOutPromise = (async () => {
      await removeCurrentAdminDeviceSession();
      await signOut(auth);
    })();
    try { return await adminSignOutPromise; }
    finally { adminSignOutPromise = null; }
  };

  let memberAuthReadyResolved = false;
  const memberAuthReadyPromise = new Promise((resolve) => {
    onAuthStateChanged(memberAuth, (user) => {
      if (memberAuthReadyResolved) return;
      memberAuthReadyResolved = true;
      resolve(user);
    });
  });
  window.__bubtdcMemberAuthReady = memberAuthReadyPromise;



  const $ =
    (id) =>
      document.getElementById(id);


  let isAdmin = false;

  // One-time backfill of non-sensitive Student ID index entries for existing
  // member records. This runs only while an authorized administrator is signed in.
  async function seedStudentIdRegistryFromExistingMembers() {
    if (!isAdmin || !auth.currentUser) return;
    try {
      const [membersSnap, registrySnap] = await Promise.all([
        getDocs(collection(db, "members")),
        getDocs(collection(db, "studentIdRegistry"))
      ]);
      const existingIds = new Set(registrySnap.docs.map(d => d.id));
      const hiddenRoles = new Set([HERO_SLIDE_ROLE, ADMIN_PROFILE_ROLE, GALLERY_ROLE, SITE_EDITOR_ROLE, EVENT_ROLE]);
      const toSeed = new Map();
      membersSnap.docs.forEach(d => {
        const data = d.data() || {};
        const studentId = String(data.student_id || "").trim();
        if (!/^[A-Za-z0-9._-]{3,32}$/.test(studentId)) return;
        const role = String(data.role || "").trim();
        if (hiddenRoles.has(role) || role.startsWith("__")) return;
        if (!toSeed.has(studentId)) toSeed.set(studentId, { student_id: studentId, member_id: d.id, migrated: true, created_at: Number(data.timestamp || Date.now()) });
      });
      const missing = [...toSeed.entries()].filter(([id]) => !existingIds.has(id));
      for (let offset = 0; offset < missing.length; offset += 450) {
        const batch = writeBatch(db);
        missing.slice(offset, offset + 450).forEach(([id, data]) => batch.set(doc(db, "studentIdRegistry", id), data));
        await batch.commit();
      }
    } catch (error) {
      console.warn("Student ID registry backfill skipped:", error?.code || error);
    }
  }

  // Database-driven administrator authorization.
  // Password verification is handled by Firebase Authentication; Firestore
  // stores only the administrator role/allowlist, never a plaintext password.
  // The primary registry document ID is the Firebase Auth UID.
  async function readBubtdcAdminAccess(user) {
    if (!user?.uid || !user?.email) {
      const diagnostic = { authorized: false, reason: 'missing-auth-user', projectId: firebaseConfig.projectId || '', uid: user?.uid || '', email: user?.email || '' };
      window.__bubtdcAdminLastCheck = diagnostic;
      return { ...diagnostic, source: 'none' };
    }

    const email = String(user.email).trim().toLowerCase();
    const uid = String(user.uid).trim();
    let registryError = null;
    let diagnostic = {
      authorized: false,
      projectId: firebaseConfig.projectId || '',
      uid,
      email,
      documentPath: `admins/${uid}`,
      documentExists: false,
      emailMatch: false,
      role: '',
      active: false,
      reason: 'registry-document-not-found'
    };

    try {
      const adminSnap = await getDoc(doc(db, 'admins', uid));
      diagnostic.documentExists = adminSnap.exists();
      if (adminSnap.exists()) {
        const data = adminSnap.data() || {};
        const savedEmail = String(data.email || '').trim().toLowerCase();
        const role = String(data.role || '').trim().toLowerCase();
        const active = data.active === true || String(data.status || '').trim().toLowerCase() === 'active';
        const emailMatch = savedEmail === email;
        const roleMatch = ['admin', 'administrator'].includes(role);

        diagnostic = {
          ...diagnostic,
          emailMatch,
          role,
          active,
          reason: !emailMatch ? 'email-mismatch' : !roleMatch ? 'role-mismatch' : !active ? 'inactive-admin-record' : 'authorized',
          savedEmail
        };

        if (emailMatch && active && roleMatch) {
          diagnostic.authorized = true;
          window.__bubtdcAdminLastCheck = diagnostic;
          return { authorized: true, source: 'firestore-admin-registry', record: data, diagnostic };
        }
      }
      window.__bubtdcAdminLastCheck = diagnostic;
    } catch (error) {
      registryError = error;
      diagnostic.reason = error?.code === 'permission-denied' || error?.code === 'firestore/permission-denied'
        ? 'registry-read-permission-denied'
        : 'registry-read-failed';
      diagnostic.errorCode = String(error?.code || 'unknown');
      window.__bubtdcAdminLastCheck = diagnostic;
      console.error('Could not read the administrator registry:', error?.code || error);
    }

    // Keep compatibility for an existing account with a trusted Firebase claim.
    try {
      const tokenResult = await user.getIdTokenResult(true);
      if (tokenResult?.claims?.admin === true) {
        const claimDiagnostic = {
          ...diagnostic,
          authorized: true,
          reason: 'authorized-by-custom-claim',
          registryReason: diagnostic.reason,
          registryErrorCode: diagnostic.errorCode || '',
          registryDocumentExists: diagnostic.documentExists === true
        };
        window.__bubtdcAdminLastCheck = claimDiagnostic;
        return { authorized: true, source: 'firebase-custom-claim', diagnostic: claimDiagnostic };
      }
    } catch (error) {
      console.error('Unable to verify the legacy Firebase administrator claim:', error);
    }

    if (registryError?.code === 'permission-denied' || registryError?.code === 'firestore/permission-denied') {
      const error = new Error(`Firestore denied reading ${diagnostic.documentPath} in Firebase project ${diagnostic.projectId}. The signed-in UID is ${uid}. Check the /admins/{adminUid} get rule and ensure it is published in this same project.`);
      error.code = 'app/admin-registry-permission-denied';
      error.cause = registryError;
      error.diagnostic = diagnostic;
      throw error;
    }

    return { ...diagnostic, authorized: false, source: 'none', diagnostic };
  }


  window.__bubtdcAdminStateSync = async (user) => {
    const loginBox = document.getElementById('admin-login');
    const dashboard = document.getElementById('admin-dashboard');
    const status = document.getElementById('admin-auth-status');

    isAdmin = false;
    window.__bubtdcAdminAuthenticated = false;

    if (!user) {
      loginBox?.classList.remove('hidden-section');
      dashboard?.classList.add('hidden-section');
      try { updateHeaderProfile(); } catch (_) {}
      return false;
    }

    const adminAccess = await readBubtdcAdminAccess(user);
    const authorized = !!adminAccess.authorized;

    if (authorized) {
      const sessionAllowed = await startAdminDeviceSession(user);
      if (!sessionAllowed) {
        window.__bubtdcAdminLastCheck = {
          ...(window.__bubtdcAdminLastCheck || {}),
          authorized: false,
          reason: 'admin-session-epoch-mismatch',
          sessionAllowed: false
        };
        loginBox?.classList.remove('hidden-section');
        dashboard?.classList.add('hidden-section');
        if (status) {
          status.textContent = 'This device session has ended. Please sign in again to continue.';
          status.style.display = 'block';
          status.style.borderColor = 'rgba(239,68,68,.22)';
          status.style.background = 'rgba(239,68,68,.08)';
          status.style.color = '#fca5a5';
        }
        try { await signOut(auth); } catch (_) {}
        return false;
      }
    }

    if (!authorized) {
      loginBox?.classList.remove('hidden-section');
      dashboard?.classList.add('hidden-section');
      if (status) {
        status.textContent = 'This Gmail is not assigned an active BUBTDC administrator role. A member account can still sign in to its member profile.';
        status.style.display = 'block';
        status.style.borderColor = 'rgba(239,68,68,.22)';
        status.style.background = 'rgba(239,68,68,.08)';
        status.style.color = '#fca5a5';
      }
      try { updateHeaderProfile(); } catch (_) {}
      return false;
    }

    isAdmin = true;
    window.__bubtdcAdminAuthenticated = true;
    window.__bubtdcAdminAccessSource = adminAccess.source;
    window.__bubtdcAdminAccessRecord = adminAccess.record || null;
    loginBox?.classList.add('hidden-section');
    dashboard?.classList.remove('hidden-section');
    const email = document.getElementById('current-admin-email');
    if (email) email.textContent = user.email || user.uid || 'Firebase Administrator';
    if (status) status.style.display = 'none';
    try { updateHeaderProfile(); } catch (_) {}
    return true;
  };

  let membersList = [];
  let existingMembersList = [];

  // Existing membership requests and already-approved legacy members are saved in
  // the same Firestore collection, but must always render in their own dashboard panel.
  function isExistingMemberRecord(member) {
    if (!member || typeof member !== 'object') return false;
    const role = String(member.role || '').trim();
    const source = String(member.membership_source || '').trim().toLowerCase();
    const paymentMethod = String(member.payment_method || '').trim().toLowerCase();
    const paymentRef = String(member.payment_ref || '').trim().toLowerCase();
    return role === '__existing_member_claim__' ||
      role === '__existing_member_claim_rejected__' ||
      member.existing_member_claim === true ||
      member.receipt_exempt === true ||
      source.startsWith('legacy-member-activation') ||
      /existing member|existing club member|no (new )?payment required|no payment collected/.test(paymentRef) ||
      paymentMethod === 'not applicable';
  }

  function getMembershipCycle(member) {
    const saved = String(member?.membership_cycle || member?.membership_session || '').trim();
    return saved || 'Fall 2026';
  }

  function firestoreWriteError(error, action) {
    const code = String(error?.code || '').toLowerCase();
    if (code.includes('permission-denied')) return `Firebase Security Rules blocked this action (${action}). HTML cannot override database permissions. In Firebase Console → Firestore Database → Rules, ensure the signed-in administrator is authorized to update/delete members. Do not enable public writes; use an admin-only rule.`;
    if (code.includes('unauthenticated') || code.includes('auth')) return `Please sign in to the administrator dashboard again before trying to ${action}.`;
    if (code.includes('not-found')) return `This member record no longer exists. Refresh the Member Directory and try again.`;
    if (code.includes('unavailable') || code.includes('deadline-exceeded')) return `Firebase could not complete the ${action} because of a connection or service issue. Check your connection and retry.`;
    return error?.message || `Could not ${action}.${code ? ` Firebase error: ${code}.` : ''}`;
  }

  function findAdminMemberRecord(id) {
    const key = String(id ?? '');
    return membersList.find(item => String(item.id) === key) || existingMembersList.find(item => String(item.id) === key) || null;
  }

  // Prevent double-clicks while an approval request is in progress.
  // Membership totals are derived from real member records; no serial counter is used.
  const approvalInFlightIds = new Set();

  // Send a receipt-style acknowledgement immediately after a new member
  // registration has been committed to Firestore. This is deliberately a
  // separate template from the approval email: pending applications must not
  // receive an email that sounds like membership has already been approved.
  async function sendRegistrationConfirmationEmail(member) {
    const email = String(member?.email || '').trim();
    if (!email) throw new Error('No registered email address was provided.');

    const emailConfig = window.BUBTDC_EMAIL_CONFIG || {};
    const serviceId = String(emailConfig.serviceId || 'service_ozjdhuk');
    const templateId = String(emailConfig.registrationTemplateId || '').trim();
    if (!templateId) {
      throw new Error('Registration email template is not configured. Create the BUBTDC Registration Submitted template in EmailJS and add its Template ID to script-emailjs-init.js.');
    }
    if (typeof emailjs === 'undefined' || typeof emailjs.send !== 'function') {
      throw new Error('EmailJS SDK is not available on this page.');
    }

    const submittedAt = Number(member?.timestamp || Date.now());
    const amount = /bkash|nagad/i.test(String(member?.payment_method || '')) ? '155 BDT' : '150 BDT';
    const params = {
      to_email: email,
      to_name: String(member?.name || 'BUBTDC Member'),
      student_id: String(member?.student_id || ''),
      department: String(member?.department || ''),
      intake: String(member?.intake || ''),
      membership_cycle: String(member?.membership_cycle || ''),
      tracking_id: String(member?.tracking_id || ''),
      submitted_at: new Date(submittedAt).toLocaleString('en-BD', { dateStyle: 'medium', timeStyle: 'short' }),
      application_status: 'Pending Review',
      membership_fee: amount,
      club_name: 'Debating Club of BUBT'
    };

    await emailjs.send(serviceId, templateId, params);
    return true;
  }

  async function sendApprovalConfirmationOnce(memberRef, member) {
    const email = String(member?.email || '').trim();
    if (!email) {
      try { await updateDoc(memberRef, { confirmation_email_status:'no-email', confirmation_email_attempted_at:Date.now(), confirmation_email_error:'No registered email address.' }); }
      catch (error) { console.warn('Could not save no-email confirmation status:', error); }
      return false;
    }
    try {
      if (typeof emailjs === 'undefined' || typeof emailjs.send !== 'function') throw new Error('EmailJS is not available on this page.');
      await emailjs.send(
        String(window.BUBTDC_EMAIL_CONFIG?.serviceId || 'service_ozjdhuk'),
        String(window.BUBTDC_EMAIL_CONFIG?.approvalTemplateId || 'template_5x2lrfh'),
        {
        to_email: email,
        to_name: member.name || 'BUBTDC Member',
        student_id: member.student_id || '',
        department: member.department || '',
receipt_no: buildReceiptNumber(member)
      });
    } catch (error) {
      console.error('Membership approval confirmation email failed:', error);
      try { await updateDoc(memberRef, { confirmation_email_status:'failed', confirmation_email_attempted_at:Date.now(), confirmation_email_error:String(error?.text || error?.message || 'EmailJS send failed').slice(0,300) }); }
      catch (saveError) { console.warn('Could not save email failure status:', saveError); }
      return false;
    }
    // Mark sent after EmailJS accepts the request; never resend on a later page refresh.
    try { await updateDoc(memberRef, { confirmation_email_status:'sent', confirmation_email_sent_at:Date.now(), confirmation_email_error:null }); }
    catch (error) { console.warn('Email sent, but confirmation status could not be saved:', error); }
    return true;
  }

  const SITE_DEFAULTS = {
    ticker_message: '📢 Welcome to the Fall 2026 Membership Portal of Debating Club of BUBT!',
    ticker_items: ['📢 Welcome to the Fall 2026 Membership Portal of Debating Club of BUBT!'],
    hero_title: 'The Art of Eloquence.',
    hero_subtitle: 'The Power of Logic.',
    hero_desc: 'A student-led community at Bangladesh University of Business and Technology for debating, public speaking, critical thinking, leadership, and meaningful dialogue.',
    registration_enabled: true,
    active_membership_cycle: 'Fall 2026',
    public_active_member_count: null,
    legacy_member_activation_enabled: false,
    legacy_member_activation_start_ms: null,
    legacy_member_activation_end_ms: null,
    admin_profile_photos: {},
    hero_moment_title: 'Debating Club of BUBT',
    hero_moment_desc: 'Think critically, speak confidently, and grow together through debate.',
    hero_moment_meta: 'BUBT • Dhaka',
    hero_images: [
      {
        url: 'assets/Home/761858804_122312907584195685_5668800948289094182_n.jpg',
        name: 'Slider 1',
        storage_path: null
      },
      {
        url: 'assets/Home/IMG_2408%20(1).JPG',
        name: 'Slider 2',
        storage_path: null
      },
      {
        url: 'assets/Home/IMG_2513.JPG',
        name: 'Slider 3',
        storage_path: null
      }
    ]
  };

  let siteSettings = { ...SITE_DEFAULTS };
  const HERO_SLIDE_ROLE = '__hero_slider__';
  const ADMIN_PROFILE_ROLE = '__admin_profile__';
  const ADMIN_PROFILE_DOC_PREFIX = 'admin_profile_';
  const GALLERY_ROLE = '__gallery__';
  const SITE_EDITOR_ROLE = '__site_editor_settings__';
  // Firestore rejects the role marker above as a document resource ID, so
  // always use this safe ID when storing the Live Radar settings document.
  const SITE_EDITOR_DOC_ID = 'site_editor_settings';
  let heroMemberSlides = [];
  let adminProfileCache = {};
  let galleryItems = [];
  let resolveInitialGalleryLoad = null;
  window.__bubtdcGalleryReady = new Promise(resolve => { resolveInitialGalleryLoad = resolve; });

  // Public website content is published into dedicated, allowlisted Firestore
  // projection collections. Private member records are NEVER made public.
  const PUBLIC_SITE_DATA_COLLECTION = 'publicSiteData';
  const PUBLIC_HERO_COLLECTION = 'publicHeroSlides';
  const PUBLIC_GALLERY_COLLECTION = 'publicGallery';
  const PUBLIC_EVENT_COLLECTION = 'publicEvents';
  const PUBLIC_COMMITTEE_COLLECTION = 'publicCommittee';
  // Firestore document IDs cannot match the reserved pattern __.*__.
  const PUBLIC_COMMITTEE_SETTINGS_ID = 'committee_settings';

  function publicProjectionId(value) {
    const raw = String(value || '').trim();
    let safe = raw.replace(/\//g, '_').replace(/[^A-Za-z0-9_.-]/g, '_').slice(0, 180);
    if (!safe || /^__.*__$/.test(safe)) safe = `item_${safe.replace(/^_+|_+$/g, '') || Date.now()}`;
    return safe;
  }

  function firestoreSafeObject(value) {
    return Object.fromEntries(Object.entries(value || {}).filter(([, item]) => item !== undefined));
  }

  async function replaceAdminPublicProjection(collectionName, rows) {
    if (!isAdmin || !auth?.currentUser) return false;
    const collectionRef = collection(db, collectionName);
    const existingSnap = await getDocs(collectionRef);
    const desired = new Map();

    (Array.isArray(rows) ? rows : []).forEach(row => {
      const id = publicProjectionId(row?.id);
      if (!id || !row?.data || typeof row.data !== 'object') return;
      desired.set(id, firestoreSafeObject(row.data));
    });

    const operations = [];
    desired.forEach((data, id) => operations.push({ type: 'set', id, data }));
    existingSnap.docs.forEach(snapshot => {
      if (!desired.has(snapshot.id)) operations.push({ type: 'delete', id: snapshot.id });
    });

    for (let offset = 0; offset < operations.length; offset += 8) {
      const batch = writeBatch(db);
      operations.slice(offset, offset + 8).forEach(operation => {
        const ref = doc(db, collectionName, operation.id);
        if (operation.type === 'delete') batch.delete(ref);
        else batch.set(ref, operation.data);
      });
      try {
        await batch.commit();
      } catch (error) {
        console.error(`Public projection write failed for collection ${collectionName}, batch starting at ${offset}:`, error?.code || error, error?.message || '');
        throw error;
      }
    }
    return true;
  }

  async function syncPublicHomeSettings() {
    if (!isAdmin || !auth?.currentUser) return false;
    const allowedKeys = [
      'hero_title', 'hero_subtitle', 'hero_desc', 'ticker_message', 'ticker_items',
      'ticker_updated_at', 'registration_enabled', 'active_membership_cycle',
      'legacy_member_activation_enabled', 'legacy_member_activation_start_ms',
      'legacy_member_activation_end_ms',
      'hero_moment_title', 'hero_moment_desc', 'hero_moment_meta', 'hero_images'
    ];
    const payload = {};
    allowedKeys.forEach(key => {
      if (siteSettings[key] !== undefined) payload[key] = siteSettings[key];
    });
    if (Array.isArray(payload.hero_images)) {
      payload.hero_images = payload.hero_images.map(item => ({
        url: String(item?.url || ''),
        name: String(item?.name || 'Homepage image'),
        storage_path: item?.storage_path || null
      })).filter(item => item.url);
    }
    payload.published_at = Date.now();
    await setDoc(doc(db, PUBLIC_SITE_DATA_COLLECTION, 'home'), firestoreSafeObject(payload), { merge: true });
    return true;
  }

  async function syncPublicHeroSlides(sourceRows) {
    const rows = (sourceRows || [])
      .filter(item => item?.photo_url && !item.hero_hidden)
      .map((item, index) => ({
        id: item.id,
        data: {
          source_id: String(item.id),
          photo_url: String(item.photo_url),
          name: String(item.name || `Hero Slide ${index + 1}`),
          hero_order: Number.isFinite(Number(item.hero_order)) ? Number(item.hero_order) : index,
          hero_default: item.hero_default === true,
          hero_source_key: item.hero_source_key || null,
          published: true
        }
      }));
    return replaceAdminPublicProjection(PUBLIC_HERO_COLLECTION, rows);
  }

  async function syncPublicGallery(sourceRows) {
    const rows = (sourceRows || [])
      .filter(item => item?.photo_url && !item.gallery_hidden)
      .map(item => ({
        id: item.id,
        data: {
          source_id: String(item.id),
          role: GALLERY_ROLE,
          title: String(item.title || item.gallery_album_title || 'BUBTDC Gallery'),
          description: String(item.description || item.gallery_album_description || ''),
          photo_url: String(item.photo_url),
          gallery_album_id: String(item.gallery_album_id || item.id),
          gallery_album_title: String(item.gallery_album_title || item.title || 'BUBTDC Gallery'),
          gallery_album_description: String(item.gallery_album_description || item.description || ''),
          gallery_album_date: String(item.gallery_album_date || ''),
          gallery_image_order: Number(item.gallery_image_order) || 0,
          gallery_order: Number(item.gallery_order) || 0,
          timestamp: Number(item.timestamp) || 0,
          gallery_hidden: false,
          published: true
        }
      }));
    return replaceAdminPublicProjection(PUBLIC_GALLERY_COLLECTION, rows);
  }

  async function syncPublicEventsProjection(items) {
    const allowed = [
      'title', 'slug', 'event_date', 'event_time', 'start_time', 'end_time', 'venue',
      'organizer', 'category', 'short_description', 'description', 'description_paragraphs',
      'timeline', 'requirements', 'prizes', 'event_status', 'certificate_available',
      'featured_event', 'registration_url', 'registration_label', 'registration_open',
      'photo_url', 'event_order', 'timestamp', 'updated_at', 'status'
    ];
    const rows = (items || [])
      .filter(item => !['hidden', 'draft', 'system'].includes(String(item.status || 'Published').toLowerCase()))
      .map(item => {
        const data = {};
        allowed.forEach(key => { if (item[key] !== undefined) data[key] = item[key]; });
        data.source_id = String(item.id || '');
        data.published = true;
        return { id: item.id, data };
      });
    return replaceAdminPublicProjection(PUBLIC_EVENT_COLLECTION, rows);
  }

  async function syncPublicCommitteeArchive() {
    if (!isAdmin || !auth?.currentUser) {
      return { ok: false, reason: 'admin-auth-required', publishedCount: 0 };
    }

    // Only already-approved committee profiles are exposed. These fields are
    // deliberately allowlisted; contact, identity, payment and auth fields are
    // never copied from the private members collection.
    const approvedStatuses = new Set(['approved', 'active', 'published']);
    const safeMembers = (committeeArchiveMembers || [])
      .filter(member => {
        if (!member || member.committee_term_placeholder === true) return false;
        if (member[COMMITTEE_ARCHIVE_FLAG] !== true) return false;
        const status = String(member.status || 'Approved').trim().toLowerCase();
        return approvedStatuses.has(status);
      })
      .map(member => {
        const termTitle = String(member.term_title || member.term || 'Executive Committee').trim();
        const termId = String(member.committee_term_id || member.term_id || `term-${publicProjectionId(termTitle)}`);
        return { ...member, __publicTermId: termId, __publicTermTitle: termTitle };
      });

    // If the settings document is empty or older, derive only the public term
    // labels from the approved profiles rather than publishing an empty archive.
    const termMap = new Map();
    (committeeArchiveTerms || []).forEach((term, index) => {
      const id = String(term.id || `term-${index + 1}`);
      termMap.set(id, {
        id,
        title: String(term.title || `Committee ${index + 1}`),
        description: String(term.description || ''),
        order: Number(term.order) || index + 1,
        is_current: String(id) === String(committeeCurrentTermId)
      });
    });
    safeMembers.forEach(member => {
      if (!termMap.has(member.__publicTermId)) {
        termMap.set(member.__publicTermId, {
          id: member.__publicTermId,
          title: member.__publicTermTitle,
          description: String(member.term_description || 'Meet the elected leadership team of Debating Club of BUBT.'),
          order: termMap.size + 1,
          is_current: member.is_current_term === true
        });
      }
    });
    const terms = [...termMap.values()].sort((a, b) => (Number(a.order) || 999) - (Number(b.order) || 999));
    if (!safeMembers.length && !terms.length) {
      const result = { ok: false, reason: 'no-approved-committee-source-records', publishedCount: 0, termCount: 0 };
      window.__bubtdcCommitteePublishState = {
        ...result,
        collection: PUBLIC_COMMITTEE_COLLECTION,
        sourceDocuments: Number(window.__bubtdcCommitteeAdminSourceState?.committeeSourceDocuments || 0),
        loadedAt: Date.now()
      };
      console.warn('No approved Committee source records were found. Existing publicCommittee documents were preserved.');
      return result;
    }
    let currentTermId = String(committeeCurrentTermId || '');
    if (!terms.some(term => String(term.id) === currentTermId)) {
      currentTermId = String(terms.find(term => term.is_current)?.id || terms[terms.length - 1]?.id || '');
    }

    const rows = [{
      id: PUBLIC_COMMITTEE_SETTINGS_ID,
      data: {
        record_type: 'settings',
        terms: terms.map((term, index) => ({
          id: String(term.id || `term-${index + 1}`),
          title: String(term.title || `Committee ${index + 1}`),
          description: String(term.description || ''),
          order: Number(term.order) || index + 1,
          is_current: String(term.id) === currentTermId
        })),
        current_term_id: currentTermId,
        published_count: safeMembers.length,
        reset_complete: true,
        published_at: Date.now()
      }
    }];

    safeMembers.forEach(member => {
      const sourceId = String(member.id || '');
      if (!sourceId) return;
      rows.push({
        id: `member_${sourceId}`,
        data: firestoreSafeObject({
          record_type: 'member',
          source_id: sourceId,
          committee_archive: true,
          committee_term_placeholder: false,
          committee_term_id: member.__publicTermId,
          term: member.__publicTermTitle,
          term_title: member.__publicTermTitle,
          term_description: String(member.term_description || ''),
          name: String(member.name || ''),
          position: String(member.position || 'Executive Member'),
          department: String(member.department || ''),
          intake: String(member.intake || ''),
          photo_url: String(member.photo_url || member.committee_photo_url || member.profile_photo || ''),
          bio: String(member.bio || ''),
          facebook: safeUrl(member.facebook || ''),
          linkedin: safeUrl(member.linkedin || ''),
          committee_order: Number(member.committee_order) || 9999,
          status: 'Approved',
          published: true
        })
      });
    });

    // Do not replace/delete the existing public roster unless the admin source
    // has been loaded successfully by loadCommitteeArchiveData().
    await replaceAdminPublicProjection(PUBLIC_COMMITTEE_COLLECTION, rows);
    window.__bubtdcCommitteePublishState = {
      ok: true,
      collection: PUBLIC_COMMITTEE_COLLECTION,
      publishedCount: safeMembers.length,
      termCount: terms.length,
      sourceDocuments: Number(window.__bubtdcCommitteeAdminSourceState?.committeeSourceDocuments || 0),
      totalMemberDocuments: Number(window.__bubtdcCommitteeAdminSourceState?.totalMemberDocuments || 0),
      publishedAt: Date.now()
    };
    console.info(`BUBTDC public committee sync complete: ${safeMembers.length} approved profile(s), ${terms.length} term(s).`);
    return { ok: true, publishedCount: safeMembers.length, termCount: terms.length };
  }

  function renderLiveTickerMessages(messages) {
    const host = $('live-ticker-text');
    if (!host) return;
    const items = [...new Set((Array.isArray(messages) ? messages : [messages])
      .map(item => String(item ?? '').trim())
      .filter(Boolean)
      .map(item => item.replace(/\s+/g, ' ')))];

    // An empty list is a valid saved state: clear the public ticker rather than
    // silently restoring a default announcement the administrator deleted.
    if (!items.length) {
      host.replaceChildren();
      host.style.removeProperty('--ticker-duration');
      host.setAttribute('aria-label', 'No announcements published');
      return;
    }

    // Each announcement is a self-contained moving unit: its own label,
    // separator marker and message travel together through the continuous ticker.
    // The duplicated group keeps the animation seamless without any fixed label.
    const renderGroup = (ariaHidden = false) => `<div class="ticker-group"${ariaHidden ? ' aria-hidden="true"' : ''}>${items.map(item => `<span class="ticker-item"><span class="ticker-stream-label">NOTICE:</span><span class="ticker-item-marker" aria-hidden="true"></span><span class="ticker-item-copy">${escapeHTML(item)}</span></span>`).join('')}</div>`;
    host.innerHTML = renderGroup(false) + renderGroup(true);
    const charCount = items.reduce((total, item) => total + 'ANNOUNCEMENT'.length + item.length, 0);
    host.style.setProperty('--ticker-duration', `${Math.min(48, Math.max(16, charCount / 7.2))}s`);
    host.setAttribute('aria-label', items.map(item => `Announcement: ${item}`).join('. '));
  }

  function applySiteSettings() {
    const ticker = $('live-ticker-text');
    const heroTitle = $('hero-title-main');
    const heroSubtitle = $('hero-subtitle-text');
    const heroDesc = $('hero-desc');

    if (ticker) {
      const tickerMessages = getTickerMessages();
      renderLiveTickerMessages(tickerMessages.length ? tickerMessages : [SITE_DEFAULTS.ticker_message]);
    }
    const resolvedHeroTitle = String(siteSettings.hero_title || '').trim();
    const resolvedHeroSubtitle = String(siteSettings.hero_subtitle || '').trim();
    const heroTitleText = resolvedHeroTitle === 'Think Deep.' ? SITE_DEFAULTS.hero_title : (resolvedHeroTitle || SITE_DEFAULTS.hero_title);
    const heroSubtitleText = resolvedHeroSubtitle === 'Speak Boldly.' ? SITE_DEFAULTS.hero_subtitle : (resolvedHeroSubtitle || SITE_DEFAULTS.hero_subtitle);
    if (heroTitle) heroTitle.textContent = heroTitleText;
    if (heroSubtitle) heroSubtitle.textContent = heroSubtitleText;
    if (heroDesc) heroDesc.textContent = siteSettings.hero_desc;

    const achievementCountEl = $('achievement-member-count');
    const cachedAchievementCount = siteSettings.public_active_member_count;
    if (achievementCountEl && cachedAchievementCount !== null && cachedAchievementCount !== undefined && Number.isFinite(Number(cachedAchievementCount)) && Number(cachedAchievementCount) >= 0) {
      achievementCountEl.textContent = Number(cachedAchievementCount).toLocaleString('en-US');
    }

    window.__bubtdcHeroMomentSettings = {
      title: String(siteSettings.hero_moment_title || SITE_DEFAULTS.hero_moment_title),
      desc: String(siteSettings.hero_moment_desc || SITE_DEFAULTS.hero_moment_desc),
      meta: String(siteSettings.hero_moment_meta || SITE_DEFAULTS.hero_moment_meta)
    };

    const activeHeroItem = Array.isArray(window.heroSliderImages) && window.heroSliderImages.length
      ? window.heroSliderImages[Math.max(0, Number(window.heroSliderIndex) || 0)]
      : null;
    if (typeof window.__bubtdcRefreshHeroMoment === 'function') {
      try { window.__bubtdcRefreshHeroMoment(activeHeroItem, Number(window.heroSliderIndex) || 0, Number(window.heroSliderImages?.length) || 0); } catch (_) {}
    }

    const heroImages = getHeroImages();

    if (typeof window.setHeroSliderImages === 'function') {
      window.setHeroSliderImages(heroImages);
    }

    if (typeof renderHeroImageManager === 'function') {
      renderHeroImageManager(heroImages);
    }

    const registrationButton = $('btn-submit');
    if (registrationButton) {
      registrationButton.disabled = !siteSettings.registration_enabled;
      registrationButton.style.opacity = siteSettings.registration_enabled ? '1' : '.55';
      registrationButton.style.cursor = siteSettings.registration_enabled ? 'pointer' : 'not-allowed';
      registrationButton.innerHTML = siteSettings.registration_enabled
        ? '<i class="fa-solid fa-circle-check" style="margin-right:8px;"></i> Register'
        : '<i class="fa-solid fa-lock" style="margin-right:8px;"></i> Registration Closed';
    }

    const adminTicker = $('admin-site-ticker');
    const adminHeroTitle = $('admin-site-hero-title');
    const adminHeroSubtitle = $('admin-site-hero-subtitle');
    const adminHeroDesc = $('admin-site-hero-desc');
    const adminMomentTitle = $('admin-hero-moment-title');
    const adminMomentDesc = $('admin-hero-moment-desc');
    const adminMomentMeta = $('admin-hero-moment-meta');
    if (adminTicker && document.activeElement !== adminTicker) adminTicker.value = siteSettings.ticker_message;
    if (adminHeroTitle && document.activeElement !== adminHeroTitle) adminHeroTitle.value = heroTitleText;
    if (adminHeroSubtitle && document.activeElement !== adminHeroSubtitle) adminHeroSubtitle.value = heroSubtitleText;
    if (adminHeroDesc && document.activeElement !== adminHeroDesc) adminHeroDesc.value = siteSettings.hero_desc;
    if (adminMomentTitle && document.activeElement !== adminMomentTitle) adminMomentTitle.value = siteSettings.hero_moment_title || SITE_DEFAULTS.hero_moment_title;
    if (adminMomentDesc && document.activeElement !== adminMomentDesc) adminMomentDesc.value = siteSettings.hero_moment_desc || SITE_DEFAULTS.hero_moment_desc;
    if (adminMomentMeta && document.activeElement !== adminMomentMeta) adminMomentMeta.value = siteSettings.hero_moment_meta || SITE_DEFAULTS.hero_moment_meta;

    const activeCycle = String(siteSettings.active_membership_cycle || SITE_DEFAULTS.active_membership_cycle || 'Fall 2026');
    window.__bubtdcActiveMembershipCycle = activeCycle;
    const activeCycleInput = $('admin-active-membership-cycle');
    ensureMembershipSessionOption(activeCycleInput, activeCycle);
    if (activeCycleInput && document.activeElement !== activeCycleInput) activeCycleInput.value = activeCycle;
    refreshMembershipSessionOptions([...membersList, ...existingMembersList]);
    const portalCycleBadge = document.querySelector('#view-portal .portal-badge');
    if (portalCycleBadge) portalCycleBadge.textContent = activeCycle;

    const regSwitch = $('admin-registration-open');
    const regState = $('registration-state-label');
    if (regSwitch) regSwitch.checked = !!siteSettings.registration_enabled;
    if (regState) {
      regState.textContent = siteSettings.registration_enabled ? 'Open — students can register' : 'Closed — new registrations are blocked';
      regState.style.color = siteSettings.registration_enabled ? '#10b981' : '#ef4444';
    }
  }


  function getAdminPhotoUrl() {
    const uid = auth?.currentUser?.uid || '';
    if (!uid) return '';

    const map = siteSettings?.admin_profile_photos || {};
    if (map && map[uid]) return String(map[uid]);

    if (adminProfileCache[uid]) return String(adminProfileCache[uid]);

    try {
      return localStorage.getItem(`bubtdc_admin_photo_${uid}`) || '';
    } catch (_) {
      return '';
    }
  }


  async function loadAdminProfilePhoto(uid) {
    if (!uid) return '';

    try {
      const profileRef = doc(db, 'members', `${ADMIN_PROFILE_DOC_PREFIX}${uid}`);
      const snap = await getDoc(profileRef);
      if (snap.exists()) {
        const data = snap.data() || {};
        if (data.role === ADMIN_PROFILE_ROLE && data.photo_url) {
          adminProfileCache[uid] = String(data.photo_url);
          try { localStorage.setItem(`bubtdc_admin_photo_${uid}`, String(data.photo_url)); } catch (_) {}
          return String(data.photo_url);
        }
      }
    } catch (e) {
      console.warn('Admin profile Firestore read unavailable:', e?.code || e);
    }

    return getAdminPhotoUrl();
  }


  // Match the administrator to the member registration created with the same Gmail.
  // Query only that email so the profile never has to scan unrelated records.
  async function findAdminMembershipRecord(user) {
    if (!user?.uid || !user?.email) return null;
    const email = String(user.email).trim().toLowerCase();
    try {
      const [byMemberEmail, byAuthEmail] = await Promise.all([
        getDocs(query(collection(db, 'members'), where('email', '==', email))),
        getDocs(query(collection(db, 'members'), where('auth_email', '==', email)))
      ]);
      const candidates = new Map();
      [...byMemberEmail.docs, ...byAuthEmail.docs].forEach(item => {
        const data = item.data() || {};
        if (data.role === ADMIN_PROFILE_ROLE || String(data.role || '').startsWith('__')) return;
        candidates.set(item.id, { id: item.id, ...data });
      });
      const matched = [...candidates.values()].map(item => {
        const memberEmailMatch = String(item.email || '').trim().toLowerCase() === email;
        const authEmailMatch = String(item.auth_email || '').trim().toLowerCase() === email;
        return { item, score: authEmailMatch ? 200 : memberEmailMatch ? 100 : 0 };
      }).filter(entry => entry.score > 0)
        .sort((a, b) => b.score - a.score || Number(String(b.item.status || '').toLowerCase() === 'approved') - Number(String(a.item.status || '').toLowerCase() === 'approved'));
      return matched[0]?.item || null;
    } catch (error) {
      console.warn('Could not locate the administrator membership record by its Gmail:', error?.code || error);
      return null;
    }
  }

  function applyAdminProfilePhoto(photoUrl = getAdminPhotoUrl()) {
    const img = $('admin-profile-photo-preview');
    const placeholder = $('admin-profile-photo-placeholder');
    const saveBtn = $('save-admin-profile-photo');
    const removeBtn = $('remove-admin-profile-photo');
    const input = $('admin-profile-photo-input');
    const status = $('admin-profile-photo-status');
    const email = $('admin-profile-email-display');

    if (email && auth?.currentUser) {
      email.textContent = auth.currentUser.email || auth.currentUser.uid || 'Firebase Administrator';
    }

    if (photoUrl) {
      if (img) {
        img.onload = () => {
          img.style.display = 'block';
          if (placeholder) placeholder.style.display = 'none';
        };
        img.onerror = () => {
          img.removeAttribute('src');
          img.style.display = 'none';
          if (placeholder) placeholder.style.display = 'flex';
        };
        img.src = photoUrl;
      }
      if (removeBtn) removeBtn.style.display = 'inline-flex';
      if (status) status.textContent = 'Administrator profile photo is active.';
    } else {
      if (img) { img.removeAttribute('src'); img.style.display = 'none'; }
      if (placeholder) placeholder.style.display = 'flex';
      if (removeBtn) removeBtn.style.display = 'none';
      if (status) status.textContent = 'JPG, PNG or WEBP • max 5 MB';
    }
    if (saveBtn) saveBtn.style.display = input?.files?.length ? 'inline-flex' : 'none';
  }

  async function optimizeAdminProfilePhoto(file) {
    if (!file) throw new Error('Please choose a profile photo.');
    if (!['image/jpeg','image/png','image/webp'].includes(file.type)) {
      throw new Error('Please choose a JPG, PNG or WEBP image.');
    }
    if (file.size > 5 * 1024 * 1024) {
      throw new Error('Admin profile photo must be 5 MB or smaller.');
    }

    const objectUrl = URL.createObjectURL(file);
    try {
      const img = new Image();
      img.decoding = 'async';
      img.src = objectUrl;
      await new Promise((resolve,reject) => {
        img.onload = resolve;
        img.onerror = () => reject(new Error('Could not read this image.'));
      });

      let maxSide = 420;
      let dataUrl = '';
      for (let pass = 0; pass < 4; pass++) {
        const scale = Math.min(1, maxSide / img.naturalWidth, maxSide / img.naturalHeight);
        const canvas = document.createElement('canvas');
        canvas.width = Math.max(1, Math.round(img.naturalWidth * scale));
        canvas.height = Math.max(1, Math.round(img.naturalHeight * scale));
        const ctx = canvas.getContext('2d', { alpha:false });
        if (!ctx) throw new Error('Canvas is not supported by this browser.');
        ctx.fillStyle = '#ffffff';
        ctx.fillRect(0,0,canvas.width,canvas.height);
        ctx.drawImage(img,0,0,canvas.width,canvas.height);

        for (const quality of [0.78,0.68,0.58,0.48]) {
          dataUrl = canvas.toDataURL('image/jpeg', quality);
          if (dataUrl.length <= 180000) return dataUrl;
        }
        maxSide = Math.max(220, Math.round(maxSide * 0.78));
      }

      if (!dataUrl || dataUrl.length > 260000) {
        throw new Error('This profile photo could not be optimized enough. Please try another image.');
      }
      return dataUrl;
    } finally {
      URL.revokeObjectURL(objectUrl);
    }
  }


  // Home hero = every gallery photo, newest album first. Each slide carries the
  // album title, description and date shown in the "Club moments" card.
  function getGalleryHeroSlides() {
    try {
      return getGalleryAlbums().flatMap(album => album.images.map(img => ({
        url: img.photo_url,
        name: album.title,
        member_id: img.id,
        hero_source_key: 'gallery:' + img.id,
        hero_moment_title: album.title,
        hero_moment_desc: album.description || '',
        hero_moment_meta: album.date || '',
        source: 'gallery'
      })));
    } catch (_) { return []; }
  }

  function getHeroImages() {
    const gallerySlides = getGalleryHeroSlides();
    if (gallerySlides.length) {
      const seenGallery = new Set();
      return gallerySlides.filter(item => item.url && !seenGallery.has(item.url) && seenGallery.add(item.url));
    }
    return getLegacyHeroImages();
  }

  function getLegacyHeroImages() {
    // Always keep a reliable built-in photo fallback. Uploaded/admin-managed
    // slides are shown first, while the default club photos remain available
    // whenever a saved Firestore image is missing or temporarily unreachable.
    const memberSlides = [...heroMemberSlides].sort((a, b) => {
      const ao = Number.isFinite(Number(a.hero_order)) ? Number(a.hero_order) : Number.MAX_SAFE_INTEGER;
      const bo = Number.isFinite(Number(b.hero_order)) ? Number(b.hero_order) : Number.MAX_SAFE_INTEGER;
      if (ao !== bo) return ao - bo;
      return (Number(a.timestamp) || 0) - (Number(b.timestamp) || 0);
    });

    const configured = Array.isArray(siteSettings.hero_images) && siteSettings.hero_images.length
      ? siteSettings.hero_images
      : SITE_DEFAULTS.hero_images;

    const combined = [...memberSlides, ...configured, ...SITE_DEFAULTS.hero_images];
    const seen = new Set();
    return combined.filter(item => {
      const url = String(item?.url || '');
      if (!url || seen.has(url)) return false;
      seen.add(url);
      return true;
    });
  }


  async function loadHeroSlidesFromMembers() {
    try {
      const adminSource = !!(isAdmin && auth?.currentUser);
      const sourceCollection = adminSource ? 'members' : PUBLIC_HERO_COLLECTION;
      const snap = await getDocs(collection(db, sourceCollection));
      const raw = snap.docs
        .map(d => ({ id: d.id, ...d.data() }))
        .filter(m => adminSource
          ? m.role === HERO_SLIDE_ROLE && m.photo_url && !m.hero_hidden
          : m.photo_url && m.published !== false);

      const seenDefaults = new Set();
      const unique = raw.filter(m => {
        if (!m.hero_default) return true;
        const key = m.hero_source_key || m.photo_url;
        if (seenDefaults.has(key)) return false;
        seenDefaults.add(key);
        return true;
      });

      if (adminSource) {
        try { await syncPublicHeroSlides(unique); }
        catch (publishError) { console.warn('Public homepage photo publishing failed:', publishError?.code || publishError); }
      }

      heroMemberSlides = unique
        .sort((a, b) => {
          const ao = Number.isFinite(Number(a.hero_order)) ? Number(a.hero_order) : Number.MAX_SAFE_INTEGER;
          const bo = Number.isFinite(Number(b.hero_order)) ? Number(b.hero_order) : Number.MAX_SAFE_INTEGER;
          if (ao !== bo) return ao - bo;
          return (Number(a.timestamp) || 0) - (Number(b.timestamp) || 0);
        })
        .map((m, index) => ({
          url: m.photo_url,
          name: m.name || `Hero Slide ${index + 1}`,
          storage_path: null,
          member_id: m.source_id || m.id,
          source: adminSource ? 'members' : 'public',
          hero_default: !!m.hero_default,
          hero_source_key: m.hero_source_key || null,
          hero_order: Number.isFinite(Number(m.hero_order)) ? Number(m.hero_order) : index
        }));

      applySiteSettings();
    } catch (error) {
      console.warn('Homepage photo load failed:', error?.code || error);
      heroMemberSlides = [];
      applySiteSettings();
    }
  }



  // Convert the three built-in homepage slides into normal editable admin
  // records. This is done only after an admin is signed in, so public visitors
  // never need write access. A hidden/deleted default is never recreated.
  async function ensureHeroDefaultsAreEditable() {
    if (!isAdmin || !auth.currentUser) return;

    try {
      const snap = await getDocs(collection(db, 'members'));
      const records = snap.docs.map(d => ({ id: d.id, ...d.data() }));
      const existingDefaults = records.filter(m => m.role === HERO_SLIDE_ROLE && m.hero_default);

      const visibleDefaults = [...SITE_DEFAULTS.hero_images];
      const newDefaults = [];

      for (let i = 0; i < visibleDefaults.length; i++) {
        const item = visibleDefaults[i];
        const key = item.url;
        const alreadyExists = existingDefaults.some(m => m.hero_source_key === key);

        if (!alreadyExists) {
          const ref = await addDoc(collection(db, 'members'), {
            role: HERO_SLIDE_ROLE,
            name: item.name || `Default Slide ${i + 1}`,
            photo_url: item.url,
            hero_default: true,
            hero_source_key: key,
            hero_slide: true,
            hero_hidden: false,
            status: 'System',
            timestamp: Date.now() + i,
            hero_order: i,
            uploaded_by: auth.currentUser.uid
          });
          newDefaults.push({ id: ref.id, hero_source_key: key });
        }
      }

      // Refresh once so both default and uploaded slides are represented.
      await loadHeroSlidesFromMembers();

      // Do not reset or reshuffle the saved order here. The admin's current
      // hero_order is the source of truth, including any custom order.
      heroMemberSlides = [...heroMemberSlides].sort((a, b) => {
        const ao = Number.isFinite(Number(a.hero_order)) ? Number(a.hero_order) : Number.MAX_SAFE_INTEGER;
        const bo = Number.isFinite(Number(b.hero_order)) ? Number(b.hero_order) : Number.MAX_SAFE_INTEGER;
        if (ao !== bo) return ao - bo;
        return String(a.member_id || '').localeCompare(String(b.member_id || ''));
      });
      applySiteSettings();
    } catch (error) {
      console.warn('Hero default materialization skipped:', error);
    }
  }


  async function optimizeHeroImage(file) {
    if (!file) throw new Error('Invalid image file.');

    const allowed = ['image/jpeg', 'image/png', 'image/webp'];
    if (!allowed.includes(file.type)) {
      throw new Error('Only JPG, PNG or WEBP images are supported.');
    }

    if (file.size > 30 * 1024 * 1024) {
      throw new Error('Each hero image must be 30 MB or smaller.');
    }

    const objectUrl = URL.createObjectURL(file);

    try {
      const img = new Image();
      img.decoding = 'async';
      img.src = objectUrl;

      await new Promise((resolve, reject) => {
        img.onload = resolve;
        img.onerror = () => reject(new Error('Could not read this image.'));
      });

      // Store the optimized image directly in Firestore instead of Firebase Storage.
      // This avoids Storage-rule/CORS issues and matches the existing profile-photo
      // approach used elsewhere in the site. Keep each image compact so the
      // homepage settings document stays safely below Firestore's document limit.
      // Keep the stored image small enough for a Firestore document, but do not
      // reject otherwise-valid photos just because they are detailed/large. We
      // progressively reduce both quality and dimensions until the image fits.
      let maxWidth = 1280;
      let maxHeight = 720;
      const targetChars = 180000;
      const hardLimitChars = 240000;

      let dataUrl = '';

      for (let pass = 0; pass < 5; pass++) {
        const scale = Math.min(
          1,
          maxWidth / img.naturalWidth,
          maxHeight / img.naturalHeight
        );

        const canvas = document.createElement('canvas');
        canvas.width = Math.max(1, Math.round(img.naturalWidth * scale));
        canvas.height = Math.max(1, Math.round(img.naturalHeight * scale));

        const ctx = canvas.getContext('2d', { alpha: false });
        if (!ctx) throw new Error('Canvas is not supported by this browser.');

        ctx.fillStyle = '#0b0b0d';
        ctx.fillRect(0, 0, canvas.width, canvas.height);
        ctx.drawImage(img, 0, 0, canvas.width, canvas.height);

        // Try a high-quality JPEG first, then progressively compress it.
        for (let quality = 0.82; quality >= 0.28; quality -= 0.08) {
          dataUrl = canvas.toDataURL('image/jpeg', quality);
          if (dataUrl.length <= targetChars) return dataUrl;
        }

        // Still too large? Make the next pass smaller and try again.
        maxWidth = Math.max(640, Math.round(maxWidth * 0.78));
        maxHeight = Math.max(360, Math.round(maxHeight * 0.78));
      }

      // Final fallback at the smallest safe size.
      if (!dataUrl) {
        throw new Error('Could not process this image in the browser.');
      }

      if (dataUrl.length > hardLimitChars) {
        throw new Error('This photo is too complex to process. Please try the photo again.');
      }

      return dataUrl;
    } finally {
      URL.revokeObjectURL(objectUrl);
    }
  }


  function renderHeroImageManager(images = getHeroImages()) {
    const list = $('admin-hero-image-list');
    if (!list) return;

    if (!images.length) {
      list.innerHTML = '<div style="grid-column:1/-1;padding:1rem;border:1px dashed var(--border-color);border-radius:.8rem;text-align:center;color:var(--text-muted);font-size:.76rem;">No homepage photos yet. Upload some above.</div>';
      return;
    }

    list.innerHTML = images.map((item, index) => {
      const isUploaded = !!item.member_id;
      const uploadedIndex = heroMemberSlides.findIndex(slide => slide.member_id === item.member_id);
      const canMove = isUploaded && uploadedIndex >= 0;
      const isFirst = canMove && uploadedIndex === 0;
      const isLast = canMove && uploadedIndex === heroMemberSlides.length - 1;

      return `
        <div
          class="hero-manager-card"
          data-hero-card-index="${index}"
          data-hero-member-id="${escapeHTML(item.member_id || '')}"
          draggable="${isUploaded ? 'true' : 'false'}"
          style="position:relative;border:1px solid var(--border-color);border-radius:.9rem;overflow:hidden;background:var(--card-bg);"
        >
          <div style="height:125px;background:var(--input-bg);overflow:hidden;position:relative;">
            <img src="${escapeHTML(item.url)}" alt="${escapeHTML(item.name || `Hero ${index + 1}`)}" style="width:100%;height:100%;object-fit:contain;display:block;background:#09090b;" onerror="this.style.opacity='.2'">
            ${isUploaded ? `<div class="hero-drag-handle" data-drag-handle="${escapeHTML(item.member_id)}" title="Drag to reorder" style="position:absolute;left:.45rem;top:.45rem;width:31px;height:31px;border-radius:.55rem;background:rgba(0,0,0,.58);color:#fff;display:flex;align-items:center;justify-content:center;backdrop-filter:blur(6px);"><i class="fa-solid fa-grip-vertical"></i></div>` : ''}
          </div>
          <div style="padding:.65rem;display:flex;align-items:center;justify-content:space-between;gap:.55rem;">
            <div style="min-width:0;flex:1;">
              <div style="font-size:.72rem;font-weight:800;color:var(--text-main);white-space:nowrap;overflow:hidden;text-overflow:ellipsis;">${escapeHTML(item.name || `Hero ${index + 1}`)}</div>
              <div style="font-size:.62rem;color:var(--text-muted);margin-top:.15rem;">Slide ${index + 1}</div>
              ${item.hero_default ? '<div class="hero-default-badge"><i class="fa-solid fa-unlock"></i> Default • Editable</div>' : '<div class="hero-default-badge"><i class="fa-solid fa-cloud-arrow-up"></i> Uploaded</div>'}
            </div>
            ${isUploaded ? `
              <div class="hero-order-actions">
                <button type="button" class="hero-order-btn" title="Move up" data-hero-move="up" data-hero-member-id="${escapeHTML(item.member_id)}" ${isFirst ? 'disabled' : ''}><i class="fa-solid fa-chevron-up"></i></button>
                <button type="button" class="hero-order-btn" title="Move down" data-hero-move="down" data-hero-member-id="${escapeHTML(item.member_id)}" ${isLast ? 'disabled' : ''}><i class="fa-solid fa-chevron-down"></i></button>
                <button type="button" class="action-btn btn-delete" title="Remove slide" data-hero-delete="${escapeHTML(item.member_id)}" style="padding:.3rem .45rem;"><i class="fa-solid fa-trash"></i></button>
              </div>
            ` : ''}
          </div>
        </div>
      `;
    }).join('');

    // Delete uploaded slides.
    list.querySelectorAll('[data-hero-delete]').forEach(button => {
      button.addEventListener('click', async (event) => {
        event.stopPropagation();
        const id = button.dataset.heroDelete;
        const item = heroMemberSlides.find(slide => slide.member_id === id);
        if (!item) return;

        if (!confirm(`Remove "${item.name || 'this slide'}" from the homepage slider?`)) return;

        button.disabled = true;
        try {
          if (item.hero_default) {
            await updateDoc(doc(db, 'members', id), {
              hero_hidden: true,
              hero_updated_at: Date.now()
            });
          } else {
            await deleteDoc(doc(db, 'members', id));
          }
          heroMemberSlides = heroMemberSlides.filter(slide => slide.member_id !== id);
          applySiteSettings();
          showToast('Homepage slide removed.');
        } catch (error) {
          console.error('Hero slide delete failed:', error);
          showToast('Could not remove the homepage slide.', 'error');
          button.disabled = false;
        }
      });
    });

    // Mobile-friendly up/down reorder buttons.
    list.querySelectorAll('[data-hero-move]').forEach(button => {
      button.addEventListener('click', async (event) => {
        event.stopPropagation();
        const id = button.dataset.heroMemberId;
        const direction = button.dataset.heroMove;
        await moveHeroMemberSlide(id, direction);
      });
    });

    // Desktop drag & drop.
    let draggedId = null;
    list.querySelectorAll('.hero-manager-card[draggable="true"]').forEach(card => {
      card.addEventListener('dragstart', (event) => {
        draggedId = card.dataset.heroMemberId;
        card.classList.add('dragging');
        event.dataTransfer.effectAllowed = 'move';
        event.dataTransfer.setData('text/plain', draggedId || '');
      });
      card.addEventListener('dragend', () => {
        card.classList.remove('dragging');
        list.querySelectorAll('.hero-manager-card').forEach(el => el.classList.remove('drop-target'));
        draggedId = null;
      });
      card.addEventListener('dragover', (event) => {
        if (!draggedId || draggedId === card.dataset.heroMemberId) return;
        event.preventDefault();
        card.classList.add('drop-target');
        event.dataTransfer.dropEffect = 'move';
      });
      card.addEventListener('dragleave', () => card.classList.remove('drop-target'));
      card.addEventListener('drop', async (event) => {
        event.preventDefault();
        card.classList.remove('drop-target');
        const targetId = card.dataset.heroMemberId;
        if (!draggedId || !targetId || draggedId === targetId) return;
        await reorderHeroMemberSlide(draggedId, targetId);
      });
    });
  }


  async function persistHeroMemberOrder() {
    const ordered = [...heroMemberSlides];
    for (let index = 0; index < ordered.length; index++) {
      const slide = ordered[index];
      await updateDoc(doc(db, 'members', slide.member_id), {
        hero_order: index,
        hero_updated_at: Date.now()
      });
      slide.hero_order = index;
    }
  }


  async function moveHeroMemberSlide(memberId, direction) {
    const current = heroMemberSlides.findIndex(slide => slide.member_id === memberId);
    if (current < 0) return;

    const target = direction === 'up' ? current - 1 : current + 1;
    if (target < 0 || target >= heroMemberSlides.length) return;

    const next = [...heroMemberSlides];
    [next[current], next[target]] = [next[target], next[current]];

    try {
      const previous = [...heroMemberSlides];
      heroMemberSlides = next;
      applySiteSettings();
      try {
        await persistHeroMemberOrder();
        await loadHeroSlidesFromMembers();
        showToast('Homepage photo order updated.');
      } catch (persistError) {
        heroMemberSlides = previous;
        applySiteSettings();
        throw persistError;
      }
    } catch (error) {
      console.error('Hero reorder failed:', error);
      await loadHeroSlidesFromMembers();
      showToast(error?.message || 'Could not reorder homepage photos.', 'error');
    }
  }


  async function reorderHeroMemberSlide(draggedId, targetId) {
    const from = heroMemberSlides.findIndex(slide => slide.member_id === draggedId);
    const to = heroMemberSlides.findIndex(slide => slide.member_id === targetId);
    if (from < 0 || to < 0 || from === to) return;

    const next = [...heroMemberSlides];
    const [moved] = next.splice(from, 1);
    next.splice(to, 0, moved);

    try {
      const previous = [...heroMemberSlides];
      heroMemberSlides = next;
      applySiteSettings();
      try {
        await persistHeroMemberOrder();
        await loadHeroSlidesFromMembers();
        showToast('Homepage photo order updated.');
      } catch (persistError) {
        heroMemberSlides = previous;
        applySiteSettings();
        throw persistError;
      }
    } catch (error) {
      console.error('Hero drag reorder failed:', error);
      await loadHeroSlidesFromMembers();
      showToast(error?.message || 'Could not reorder homepage photos.', 'error');
    }
  }

  async function uploadHeroImages(files) {
    if (!isAdmin || !auth.currentUser) {
      showToast('Please login as admin first.', 'error');
      return;
    }

    const fileList = Array.from(files || []);
    if (!fileList.length) return;

    const uploader = $('upload-hero-images');
    const counter = $('admin-hero-image-count');
    const original = uploader ? uploader.innerHTML : '';

    try {
      if (uploader) uploader.disabled = true;

      const uploadedSlides = [];

      for (let i = 0; i < fileList.length; i++) {
        const file = fileList[i];

        if (uploader) {
          uploader.innerHTML = `<i class="fa-solid fa-circle-notch fa-spin"></i> Preparing ${i + 1}/${fileList.length}...`;
        }
        if (counter) counter.textContent = `Preparing ${file.name}...`;

        const url = await optimizeHeroImage(file);
        const name = file.name.replace(/\.[^.]+$/, '');

        if (counter) counter.textContent = `Saving ${file.name}...`;

        // Use the existing public-write collection instead of siteSettings.
        // The membership portal already uses addDoc(members) successfully,
        // so this avoids the siteSettings permission error seen during upload.
        const ref = await addDoc(collection(db, 'members'), {
          role: HERO_SLIDE_ROLE,
          name,
          photo_url: url,
          status: 'System',
          timestamp: Date.now() + i,
          hero_slide: true,
          hero_order: heroMemberSlides.length + uploadedSlides.length,
          uploaded_by: auth.currentUser.uid
        });

        uploadedSlides.push({
          url,
          name,
          storage_path: null,
          member_id: ref.id,
          source: 'members'
        });
      }

      heroMemberSlides = [...heroMemberSlides, ...uploadedSlides];
      applySiteSettings();

      // Confirm the records are actually persisted before reporting success.
      await loadHeroSlidesFromMembers();
      showToast(`${uploadedSlides.length} homepage photo${uploadedSlides.length > 1 ? 's' : ''} added successfully!`);
    } catch (error) {
      console.error('Hero image upload failed:', error);

      if (error?.code === 'permission-denied') {
        showToast('Admin authentication is required to save homepage photos.', 'error');
      } else {
        showToast(error?.message || 'Hero image upload failed. Please try again.', 'error');
      }
    } finally {
      if (uploader) {
        uploader.disabled = false;
        uploader.innerHTML = original;
      }
      if (counter) counter.textContent = 'No new photos selected';
      const input = $('admin-hero-images');
      if (input) input.value = '';
    }
  }


  // ==========================================
  // GALLERY ALBUM MANAGER
  // Each upload is a photo document; gallery_album_id groups many photos
  // into one public gallery and one editable admin collection.
  // ==========================================
  let galleryEditorState = null;

  function galleryDateFromTimestamp(value) {
    const date = new Date(Number(value) || Date.now());
    if (Number.isNaN(date.getTime())) return new Date().toISOString().slice(0, 10);
    const year = date.getFullYear();
    const month = String(date.getMonth() + 1).padStart(2, '0');
    const day = String(date.getDate()).padStart(2, '0');
    return `${year}-${month}-${day}`;
  }

  function formatGalleryDate(value) {
    const raw = String(value || '').trim();
    if (!raw) return 'Date not set';
    const date = new Date(`${raw.slice(0, 10)}T00:00:00`);
    if (Number.isNaN(date.getTime())) return escapeHTML(raw);
    return new Intl.DateTimeFormat('en-CA', { year: 'numeric', month: '2-digit', day: '2-digit' }).format(date);
  }

  function getGalleryAlbums() {
    const grouped = new Map();
    galleryItems.forEach((item, index) => {
      const key = String(item.gallery_album_id || `legacy-${item.id}`);
      if (!grouped.has(key)) {
        const date = String(item.gallery_album_date || item.gallery_date || galleryDateFromTimestamp(item.timestamp));
        grouped.set(key, {
          id: key,
          title: String(item.gallery_album_title || item.title || `Gallery ${index + 1}`),
          description: String(item.gallery_album_description ?? item.description ?? ''),
          date,
          createdAt: Number(item.timestamp) || 0,
          images: []
        });
      }
      const album = grouped.get(key);
      album.images.push(item);
      if (!album.description && item.gallery_album_description) album.description = String(item.gallery_album_description);
      if (!album.title && item.gallery_album_title) album.title = String(item.gallery_album_title);
      if (item.gallery_album_date || item.gallery_date) album.date = String(item.gallery_album_date || item.gallery_date);
      album.createdAt = Math.max(album.createdAt, Number(item.timestamp) || 0);
    });

    return Array.from(grouped.values()).map(album => ({
      ...album,
      images: album.images.sort((a, b) => {
        const ao = Number.isFinite(Number(a.gallery_image_order)) ? Number(a.gallery_image_order) : (Number(a.gallery_order) || 0);
        const bo = Number.isFinite(Number(b.gallery_image_order)) ? Number(b.gallery_image_order) : (Number(b.gallery_order) || 0);
        if (ao !== bo) return ao - bo;
        return (Number(a.timestamp) || 0) - (Number(b.timestamp) || 0);
      })
    })).sort((a, b) => {
      const dateDiff = String(b.date || '').localeCompare(String(a.date || ''));
      return dateDiff || b.createdAt - a.createdAt;
    });
  }

  async function loadGalleryItems() {
    try {
      const adminSource = !!(isAdmin && auth?.currentUser);
      const sourceCollection = adminSource ? 'members' : PUBLIC_GALLERY_COLLECTION;
      const snap = await getDocs(collection(db, sourceCollection));
      galleryItems = snap.docs
        .map(d => ({ id: d.data()?.source_id || d.id, ...d.data() }))
        .filter(item => adminSource
          ? item.role === GALLERY_ROLE && item.photo_url && !item.gallery_hidden
          : item.photo_url && item.published !== false)
        .sort((a, b) => {
          const ao = Number.isFinite(Number(a.gallery_order)) ? Number(a.gallery_order) : Number.MAX_SAFE_INTEGER;
          const bo = Number.isFinite(Number(b.gallery_order)) ? Number(b.gallery_order) : Number.MAX_SAFE_INTEGER;
          if (ao !== bo) return ao - bo;
          return (Number(a.timestamp) || 0) - (Number(b.timestamp) || 0);
        });
      galleryItems = galleryItems.map((item, index) => ({
        ...item,
        gallery_order: Number.isFinite(Number(item.gallery_order)) ? Number(item.gallery_order) : index
      }));
      if (adminSource) {
        try { await syncPublicGallery(galleryItems); }
        catch (publishError) { console.warn('Public gallery publishing failed:', publishError?.code || publishError); showToast('Visitors cannot see the gallery yet: publishing failed (' + (publishError?.code || publishError?.message) + ').', 'error'); }
      }
      renderPublicGallery();
      renderAdminGallery();
      try { applySiteSettings(); } catch (_) {}
      resolveInitialGalleryLoad?.(galleryItems);
      resolveInitialGalleryLoad = null;
    } catch (error) {
      console.warn('Gallery load failed:', error);
      galleryItems = [];
      renderPublicGallery();
      renderAdminGallery();
      resolveInitialGalleryLoad?.(galleryItems);
      resolveInitialGalleryLoad = null;
    }
  }


  function renderPublicGallery() {
    const list = $('public-gallery-list');
    const detail = $('public-gallery-detail');
    if (!list) return;
    const albums = getGalleryAlbums();
    if (!albums.length) {
      list.hidden = false;
      if (detail) detail.hidden = true;
      list.innerHTML = `
        <div class="gallery-empty-state">
          <i class="fa-solid fa-images" style="font-size:1.5rem;color:var(--primary);margin-bottom:.65rem;"></i>
          <strong style="display:block;color:var(--text-main);font-size:.95rem;margin-bottom:.3rem;">Gallery is being prepared</strong>
          <span style="font-size:.76rem;">New club moments will appear here as they are added.</span>
        </div>`;
      return;
    }

    list.innerHTML = albums.map(album => {
      const cover = album.images[0];
      const count = album.images.length;
      return `
        <article class="gallery-album-card">
          <button type="button" class="gallery-album-cover" data-gallery-open="${escapeHTML(album.id)}" aria-label="Explore ${escapeHTML(album.title)}">
            <img src="${escapeHTML(cover?.photo_url || '')}" alt="${escapeHTML(album.title)}" loading="lazy" decoding="async" onerror="this.style.opacity='.25'">
            <span class="gallery-photo-count"><i class="fa-regular fa-images"></i> ${count} ${count === 1 ? 'photo' : 'photos'}</span>
          </button>
          <div class="gallery-album-content">
            <div class="gallery-album-date"><i class="fa-regular fa-calendar"></i> ${formatGalleryDate(album.date)}</div>
            <h3>${escapeHTML(album.title)}</h3>
            <p>${escapeHTML(album.description || 'A collection of memorable moments from Debating Club of BUBT.')}</p>
            <button type="button" class="gallery-explore-link" data-gallery-open="${escapeHTML(album.id)}">Explore gallery <i class="fa-solid fa-arrow-up-right-from-square"></i></button>
          </div>
        </article>`;
    }).join('');
  }

  function openPublicGalleryDetail(albumId, fromRoute = false) {
    const album = getGalleryAlbums().find(item => String(item.id) === String(albumId));
    const list = $('public-gallery-list');
    const detail = $('public-gallery-detail');
    if (!album || !list || !detail) return;
    if (fromRoute !== true && window.BUBTDCRouter) {
      const slug = String(album.slug || album.title || album.id).normalize('NFKD').toLowerCase()
        .replace(/[\u0300-\u036f]/g, '').replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '').slice(0, 90) || String(album.id);
      window.navigate(`/gallery/${encodeURIComponent(slug)}?id=${encodeURIComponent(album.id)}`);
      return;
    }
    $('public-gallery-detail-date').innerHTML = `<i class="fa-regular fa-calendar"></i> ${formatGalleryDate(album.date)} <span>•</span> ${album.images.length} ${album.images.length === 1 ? 'photo' : 'photos'}`;
    $('public-gallery-detail-title').textContent = album.title;
    $('public-gallery-detail-description').textContent = album.description || '';
    $('public-gallery-detail-images').innerHTML = album.images.map((image, index) => `
      <figure class="gallery-detail-image">
        <img src="${escapeHTML(image.photo_url)}" alt="${escapeHTML(album.title)} — photo ${index + 1}" loading="lazy" decoding="async">
      </figure>`).join('');
    list.hidden = true;
    detail.hidden = false;
    detail.scrollIntoView({ behavior: 'smooth', block: 'start' });
  }

  function closePublicGalleryDetail(fromRoute = false) {
    const list = $('public-gallery-list');
    const detail = $('public-gallery-detail');
    if (detail) detail.hidden = true;
    if (list) list.hidden = false;
    if (fromRoute !== true && !window.__bubtdcRouteApplying && /^\/gallery\/[^/]+$/.test(window.location.pathname)) {
      window.BUBTDCRouter?.closeDetail('/gallery');
    }
    $('view-gallery')?.scrollIntoView({ behavior: 'smooth', block: 'start' });
  }
  window.bubtdcGetGalleryAlbums = () => getGalleryAlbums();
  window.bubtdcOpenGalleryById = (id, fromRoute = false) => openPublicGalleryDetail(id, fromRoute);
  window.bubtdcCloseGalleryDetail = (fromRoute = false) => closePublicGalleryDetail(fromRoute === true);

  function renderAdminGallery() {
    const list = $('admin-gallery-list');
    if (!list) return;
    const albums = getGalleryAlbums();
    const totalImages = albums.reduce((total, album) => total + album.images.length, 0);
    const latest = albums[0]?.date || '';
    if ($('admin-gallery-total-images')) $('admin-gallery-total-images').textContent = String(totalImages);
    if ($('admin-gallery-total-albums')) $('admin-gallery-total-albums').textContent = String(albums.length);
    if ($('admin-gallery-latest-date')) $('admin-gallery-latest-date').textContent = latest ? formatGalleryDate(latest) : '—';

    if (!albums.length) {
      list.innerHTML = `<div class="gallery-empty-state"><i class="fa-solid fa-images" style="font-size:1.5rem;color:var(--primary);margin-bottom:.55rem;"></i><strong style="display:block;color:var(--text-main);margin-bottom:.25rem;">No galleries yet</strong><span style="font-size:.76rem;">Create a gallery and upload multiple photos together.</span></div>`;
      return;
    }

    list.innerHTML = albums.map(album => {
      const cover = album.images[0];
      const count = album.images.length;
      return `
        <article class="gallery-admin-album-card" data-gallery-card="${escapeHTML(album.id)}">
          <div class="gallery-admin-album-cover">
            <img src="${escapeHTML(cover?.photo_url || '')}" alt="${escapeHTML(album.title)}" loading="lazy" decoding="async">
            <span><i class="fa-regular fa-images"></i> ${count} ${count === 1 ? 'image' : 'images'}</span>
          </div>
          <div class="gallery-admin-album-body">
            <div class="gallery-admin-album-date"><i class="fa-regular fa-calendar"></i> ${formatGalleryDate(album.date)}</div>
            <h4>${escapeHTML(album.title)}</h4>
            <p>${escapeHTML(album.description || 'No description added yet.')}</p>
            <div class="gallery-admin-album-actions">
              <button type="button" class="gallery-admin-action gallery-admin-view" data-gallery-view="${escapeHTML(album.id)}"><i class="fa-regular fa-eye"></i> View</button>
              <button type="button" class="gallery-admin-action gallery-admin-edit" data-gallery-edit="${escapeHTML(album.id)}"><i class="fa-solid fa-pen"></i> Edit</button>
              <button type="button" class="gallery-admin-action gallery-admin-delete" data-gallery-delete-album="${escapeHTML(album.id)}"><i class="fa-regular fa-trash-can"></i> Delete</button>
            </div>
          </div>
        </article>`;
    }).join('');
  }

  function openGalleryModal(modalId) {
    const modal = $(modalId);
    if (!modal) return;
    modal.classList.add('active');
    modal.setAttribute('aria-hidden', 'false');
    document.body.classList.add('modal-open');
  }

  function closeGalleryModal(modalId) {
    const modal = $(modalId);
    if (!modal) return;
    modal.classList.remove('active');
    modal.setAttribute('aria-hidden', 'true');
    if (!document.querySelector('.gallery-modal-overlay.active')) document.body.classList.remove('modal-open');
  }

  function openAdminGalleryView(albumId) {
    const album = getGalleryAlbums().find(item => item.id === albumId);
    if (!album) return;
    $('admin-gallery-view-title').textContent = album.title;
    $('admin-gallery-view-meta').innerHTML = `<span><i class="fa-regular fa-calendar"></i> ${formatGalleryDate(album.date)}</span><span><i class="fa-regular fa-images"></i> ${album.images.length} ${album.images.length === 1 ? 'photo' : 'photos'}</span>`;
    $('admin-gallery-view-images').innerHTML = album.images.map((image, index) => `
      <figure class="gallery-view-image">
        <img src="${escapeHTML(image.photo_url)}" alt="${escapeHTML(album.title)} — photo ${index + 1}" loading="lazy" decoding="async">
      </figure>`).join('');
    openGalleryModal('admin-gallery-view-modal');
  }

  function openAdminGalleryEditor(albumId = null) {
    const album = albumId ? getGalleryAlbums().find(item => item.id === albumId) : null;
    if (albumId && !album) return;
    galleryEditorState = {
      albumId: album?.id || null,
      images: album ? [...album.images] : [],
      removedIds: new Set(),
      newFiles: []
    };
    $('admin-gallery-edit-kicker').textContent = album ? 'UPDATE GALLERY' : 'CREATE GALLERY';
    $('admin-gallery-edit-title').textContent = album ? 'Edit Gallery' : 'New Gallery';
    $('gallery-editor-name').value = album?.title || '';
    $('gallery-editor-description').value = album?.description || '';
    $('gallery-editor-date').value = album?.date || new Date().toISOString().slice(0, 10);
    $('gallery-editor-files').value = '';
    $('gallery-editor-file-status').textContent = album ? 'Add more images to this gallery, or remove selected photos below.' : 'You can select many photos together. New photos will be added to this gallery.';
    renderGalleryEditorPreview();
    openGalleryModal('admin-gallery-edit-modal');
  }

  function renderGalleryEditorPreview() {
    if (!galleryEditorState) return;
    const title = $('gallery-editor-name').value.trim() || 'New Gallery';
    const date = $('gallery-editor-date').value;
    const activeImages = galleryEditorState.images.filter(image => !galleryEditorState.removedIds.has(image.id));
    const newFiles = galleryEditorState.newFiles;
    const cover = activeImages[0]?.photo_url || newFiles[0]?.previewUrl || '';
    $('gallery-editor-preview-title').textContent = title;
    $('gallery-editor-preview-date').textContent = date ? formatGalleryDate(date) : 'Date not set';
    $('gallery-editor-cover').innerHTML = cover
      ? `<img src="${escapeHTML(cover)}" alt="Gallery cover preview">`
      : '<i class="fa-regular fa-image"></i><span>Gallery preview</span>';

    const existingThumbs = activeImages.map(image => `
      <div class="gallery-editor-thumb">
        <img src="${escapeHTML(image.photo_url)}" alt="Existing gallery photo">
        <button type="button" data-gallery-remove-existing="${escapeHTML(image.id)}" aria-label="Remove this photo"><i class="fa-solid fa-xmark"></i></button>
      </div>`).join('');
    const newThumbs = newFiles.map((entry, index) => `
      <div class="gallery-editor-thumb is-new">
        <img src="${escapeHTML(entry.previewUrl)}" alt="New selected photo">
        <span>NEW</span>
        <button type="button" data-gallery-remove-new="${index}" aria-label="Remove selected photo"><i class="fa-solid fa-xmark"></i></button>
      </div>`).join('');
    $('gallery-editor-thumbnails').innerHTML = existingThumbs + newThumbs || '<p class="gallery-editor-no-images">No images added yet.</p>';
    $('gallery-editor-file-status').textContent = `${activeImages.length} existing photo${activeImages.length === 1 ? '' : 's'} · ${newFiles.length} new photo${newFiles.length === 1 ? '' : 's'} selected`;
  }

  function cleanupGalleryEditorFiles() {
    if (!galleryEditorState) return;
    galleryEditorState.newFiles.forEach(entry => {
      try { URL.revokeObjectURL(entry.previewUrl); } catch (_) {}
    });
  }

  async function saveAdminGalleryEditor() {
    if (!isAdmin || !auth.currentUser || !galleryEditorState) {
      showToast('Please login as admin first.', 'error');
      return;
    }
    const title = $('gallery-editor-name').value.trim();
    const description = $('gallery-editor-description').value.trim();
    const date = $('gallery-editor-date').value;
    const activeImages = galleryEditorState.images.filter(image => !galleryEditorState.removedIds.has(image.id));
    const newFiles = [...galleryEditorState.newFiles];
    if (!title) { showToast('Please enter a gallery title.', 'error'); $('gallery-editor-name').focus(); return; }
    if (!date) { showToast('Please select the gallery date.', 'error'); $('gallery-editor-date').focus(); return; }
    if (!activeImages.length && !newFiles.length) { showToast('Add at least one photo to this gallery.', 'error'); return; }

    const wasEditing = !!galleryEditorState.albumId;
    const saveButton = $('gallery-editor-save');
    const original = saveButton.innerHTML;
    saveButton.disabled = true;
    try {
      const albumId = galleryEditorState.albumId || `gallery-${Date.now()}-${Math.random().toString(36).slice(2, 9)}`;
      galleryEditorState.albumId = albumId;
      const metadata = {
        gallery_album_id: albumId,
        gallery_album_title: title,
        gallery_album_description: description,
        gallery_album_date: date,
        gallery_updated_at: Date.now(),
        title,
        description
      };

      saveButton.innerHTML = '<i class="fa-solid fa-circle-notch fa-spin"></i> Saving details…';
      for (let index = 0; index < activeImages.length; index++) {
        await updateDoc(doc(db, 'members', activeImages[index].id), { ...metadata, gallery_image_order: index });
      }
      for (const id of galleryEditorState.removedIds) {
        await deleteDoc(doc(db, 'members', id));
      }

      for (let index = 0; index < newFiles.length; index++) {
        const entry = newFiles[index];
        saveButton.innerHTML = `<i class="fa-solid fa-circle-notch fa-spin"></i> Adding ${index + 1}/${newFiles.length}…`;
        const photoUrl = await optimizeHeroImage(entry.file);
        const imageOrder = activeImages.length + index;
        const savedRef = await addDoc(collection(db, 'members'), {
          role: GALLERY_ROLE,
          title,
          description,
          photo_url: photoUrl,
          gallery_album_id: albumId,
          gallery_album_title: title,
          gallery_album_description: description,
          gallery_album_date: date,
          gallery_image_order: imageOrder,
          gallery_order: galleryItems.length + index,
          gallery_hidden: false,
          status: 'System',
          timestamp: Date.now() + index,
          uploaded_by: auth.currentUser.uid
        });
        galleryEditorState.images.push({ id: savedRef.id, role: GALLERY_ROLE, title, description, photo_url: photoUrl, gallery_album_id: albumId, gallery_album_title: title, gallery_album_description: description, gallery_album_date: date, gallery_image_order: imageOrder });
        try { URL.revokeObjectURL(entry.previewUrl); } catch (_) {}
        galleryEditorState.newFiles = galleryEditorState.newFiles.filter(candidate => candidate !== entry);
      }

      cleanupGalleryEditorFiles();
      galleryEditorState = null;
      closeGalleryModal('admin-gallery-edit-modal');
      await loadGalleryItems();
      showToast(`Gallery ${wasEditing ? 'updated' : 'created'} successfully!`);
    } catch (error) {
      console.error('Gallery save failed:', error);
      if (galleryEditorState) renderGalleryEditorPreview();
      showToast(error?.message || 'Could not save this gallery. Saved photos are kept; retry to continue.', 'error');
    } finally {
      saveButton.disabled = false;
      saveButton.innerHTML = original;
    }
  }

  async function deleteGalleryAlbum(albumId) {
    if (!isAdmin || !albumId) return;
    const album = getGalleryAlbums().find(item => item.id === albumId);
    if (!album) return;
    if (!confirm(`Delete "${album.title}" and all ${album.images.length} photo${album.images.length === 1 ? '' : 's'} in this gallery? This cannot be undone.`)) return;
    try {
      await Promise.all(album.images.map(image => deleteDoc(doc(db, 'members', image.id))));
      galleryItems = galleryItems.filter(item => !album.images.some(image => image.id === item.id));
      renderPublicGallery();
      renderAdminGallery();
      showToast('Gallery and its photos deleted successfully.');
    } catch (error) {
      console.error('Gallery album delete failed:', error);
      showToast(error?.message || 'Could not delete this gallery.', 'error');
    }
  }

  $('admin-gallery-add')?.addEventListener('click', () => openAdminGalleryEditor());
  $('admin-gallery-list')?.addEventListener('click', event => {
    const viewButton = event.target.closest('[data-gallery-view]');
    if (viewButton) { openAdminGalleryView(viewButton.dataset.galleryView); return; }
    const editButton = event.target.closest('[data-gallery-edit]');
    if (editButton) { openAdminGalleryEditor(editButton.dataset.galleryEdit); return; }
    const deleteButton = event.target.closest('[data-gallery-delete-album]');
    if (deleteButton) deleteGalleryAlbum(deleteButton.dataset.galleryDeleteAlbum);
  });

  $('public-gallery-list')?.addEventListener('click', event => {
    const openButton = event.target.closest('[data-gallery-open]');
    if (openButton) openPublicGalleryDetail(openButton.dataset.galleryOpen);
  });
  $('public-gallery-back')?.addEventListener('click', closePublicGalleryDetail);

  $('gallery-editor-name')?.addEventListener('input', renderGalleryEditorPreview);
  $('gallery-editor-date')?.addEventListener('change', renderGalleryEditorPreview);
  $('gallery-editor-files')?.addEventListener('change', event => {
    if (!galleryEditorState) return;
    const chosen = Array.from(event.target.files || []);
    const valid = chosen.filter(file => {
      const allowed = ['image/jpeg', 'image/png', 'image/webp'];
      if (!allowed.includes(file.type)) { showToast(`${file.name}: only JPG, PNG or WEBP images are supported.`, 'error'); return false; }
      if (file.size > 30 * 1024 * 1024) { showToast(`${file.name}: each image must be 30 MB or smaller.`, 'error'); return false; }
      return true;
    });
    valid.forEach(file => galleryEditorState.newFiles.push({ file, previewUrl: URL.createObjectURL(file) }));
    event.target.value = '';
    renderGalleryEditorPreview();
  });

  $('gallery-editor-thumbnails')?.addEventListener('click', event => {
    const removeExisting = event.target.closest('[data-gallery-remove-existing]');
    if (removeExisting && galleryEditorState) {
      galleryEditorState.removedIds.add(removeExisting.dataset.galleryRemoveExisting);
      renderGalleryEditorPreview();
      return;
    }
    const removeNew = event.target.closest('[data-gallery-remove-new]');
    if (removeNew && galleryEditorState) {
      const index = Number(removeNew.dataset.galleryRemoveNew);
      const [removed] = galleryEditorState.newFiles.splice(index, 1);
      if (removed) URL.revokeObjectURL(removed.previewUrl);
      renderGalleryEditorPreview();
    }
  });

  $('gallery-editor-save')?.addEventListener('click', saveAdminGalleryEditor);
  $('admin-gallery-view-modal')?.addEventListener('click', event => {
    if (event.target.id === 'admin-gallery-view-modal' || event.target.closest('[data-gallery-modal-close="view"]')) closeGalleryModal('admin-gallery-view-modal');
  });
  $('admin-gallery-edit-modal')?.addEventListener('click', event => {
    if (event.target.id === 'admin-gallery-edit-modal' || event.target.closest('[data-gallery-modal-close="edit"]')) {
      cleanupGalleryEditorFiles();
      galleryEditorState = null;
      closeGalleryModal('admin-gallery-edit-modal');
    }
  });
  document.addEventListener('keydown', event => {
    if (event.key !== 'Escape') return;
    closeGalleryModal('admin-gallery-view-modal');
    if ($('admin-gallery-edit-modal')?.classList.contains('active')) {
      cleanupGalleryEditorFiles();
      galleryEditorState = null;
      closeGalleryModal('admin-gallery-edit-modal');
    }
  });

  document.querySelectorAll('[data-committee-term]').forEach(button=>{
    button.addEventListener('click',()=>{
      const term=button.dataset.committeeTerm;
      document.querySelectorAll('.committee-term-card').forEach(b=>b.classList.remove('active'));
      button.classList.add('active');
      document.querySelectorAll('.committee-term-panel').forEach(panel=>panel.classList.remove('active'));
      const target=$(`committee-${term}`);
      if (target) target.classList.add('active');
    });
  });

  let publicMemberCountUnsubscribe = null;

  function watchPublicMemberCount() {
    if (publicMemberCountUnsubscribe) return;
    publicMemberCountUnsubscribe = onSnapshot(
      doc(db, PUBLIC_SITE_DATA_COLLECTION, 'stats'),
      snapshot => {
        if (!snapshot.exists()) return;
        const count = Number(snapshot.data()?.approved_member_count);
        if (!Number.isFinite(count) || count < 0) return;
        siteSettings.public_active_member_count = count;
        const counter = $('achievement-member-count');
        if (counter) counter.textContent = count.toLocaleString('en-US');
      },
      error => console.warn('Live public member-count listener failed:', error?.code || error)
    );
  }

  async function loadSiteSettings() {
    let generalData = null;
    let memberEditorData = null;

    // Keep the canonical settings document private. Anonymous visitors read only
    // the explicit, allowlisted publicSiteData/home projection below.
    if (isAdmin && auth?.currentUser) {
      try {
        const snap = await getDoc(doc(db, 'siteSettings', 'general'));
        if (snap.exists()) generalData = snap.data() || {};
      } catch (e) {
        console.warn('Private site settings load failed:', e?.code || e);
      }
    }
    watchPublicMemberCount();

    if (isAdmin && auth?.currentUser) {
      try {
        const tickerSnap = await getDocs(query(collection(db, 'members'), where('role', '==', SITE_EDITOR_ROLE)));
        if (!tickerSnap.empty) {
          const docs = [...tickerSnap.docs];
          const selected = docs.sort((a, b) => {
            const aData = a.data() || {};
            const bData = b.data() || {};
            const aTickerTime = Number(aData.ticker_updated_at || 0);
            const bTickerTime = Number(bData.ticker_updated_at || 0);
            if (bTickerTime !== aTickerTime) return bTickerTime - aTickerTime;
            const aTime = Number(aData.updated_at || aData.timestamp || 0);
            const bTime = Number(bData.updated_at || bData.timestamp || 0);
            if (bTime !== aTime) return bTime - aTime;
            if (a.id === SITE_EDITOR_DOC_ID) return -1;
            if (b.id === SITE_EDITOR_DOC_ID) return 1;
            return 0;
          })[0];
          memberEditorData = selected?.data() || null;
        }
      } catch (e) {
        console.warn('Admin Live Radar settings source could not be read:', e?.code || e);
      }
    } else {
      try {
        const publicHomeSnap = await getDoc(doc(db, PUBLIC_SITE_DATA_COLLECTION, 'home'));
        if (publicHomeSnap.exists()) memberEditorData = publicHomeSnap.data() || null;
      } catch (e) {
        console.warn('Public homepage settings projection is unavailable:', e?.code || e);
      }
    }

    siteSettings = { ...SITE_DEFAULTS, ...(memberEditorData || {}), ...(generalData || {}) };

    const hasTickerFields = data => !!data && (
      Object.prototype.hasOwnProperty.call(data, 'ticker_items') ||
      Object.prototype.hasOwnProperty.call(data, 'ticker_message')
    );
    const generalHasTicker = hasTickerFields(generalData);
    const memberHasTicker = hasTickerFields(memberEditorData);
    const generalTickerTime = Number(generalData?.ticker_updated_at || 0);
    const memberTickerTime = Number(memberEditorData?.ticker_updated_at || 0);
    const tickerSource = memberHasTicker && (!generalHasTicker || memberTickerTime > generalTickerTime)
      ? memberEditorData
      : (generalHasTicker ? generalData : (memberHasTicker ? memberEditorData : null));

    if (tickerSource) {
      if (typeof tickerSource.ticker_message === 'string') siteSettings.ticker_message = tickerSource.ticker_message;
      if (Array.isArray(tickerSource.ticker_items)) {
        siteSettings.ticker_items = tickerSource.ticker_items.map(value => String(value ?? '').trim()).filter(Boolean);
      } else if (typeof tickerSource.ticker_message === 'string') {
        siteSettings.ticker_items = tickerSource.ticker_message.split('|').map(value => value.trim()).filter(Boolean);
      }
    }

    if (memberEditorData) {
      const fallbackKeys = [
        'hero_title','hero_subtitle','hero_desc','hero_moment_title','hero_moment_desc','hero_moment_meta',
        'registration_enabled','hero_images','active_membership_cycle'
      ];
      fallbackKeys.forEach(key => {
        if (memberEditorData[key] !== undefined && memberEditorData[key] !== null && (generalData?.[key] === undefined || generalData?.[key] === null)) {
          siteSettings[key] = memberEditorData[key];
        }
      });
    }

    if (!Array.isArray(siteSettings.hero_images) || !siteSettings.hero_images.length) {
      siteSettings.hero_images = [...SITE_DEFAULTS.hero_images];
    }

    applySiteSettings();
    await loadHeroSlidesFromMembers();
    await loadGalleryItems();

    if (isAdmin && auth?.currentUser) {
      try { await syncPublicHomeSettings(); }
      catch (publishError) { console.warn('Public homepage settings publishing failed:', publishError?.code || publishError); }
    }
  }


  async function saveLiveRadarMessage(message) {
    const cleanMessage = String(message || '').trim();
    if (!cleanMessage) throw new Error('Announcement message cannot be empty.');

    const payload = {
      role: SITE_EDITOR_ROLE,
      ticker_message: cleanMessage,
      status: 'System',
      updated_by: auth.currentUser?.uid || '',
      updated_at: Date.now()
    };

    const existing = await getDocs(
      query(collection(db, 'members'), where('role', '==', SITE_EDITOR_ROLE))
    );

    if (!existing.empty) {
      await updateDoc(existing.docs[0].ref, payload);
      return existing.docs[0].id;
    }

    const created = await addDoc(collection(db, 'members'), {
      ...payload,
      timestamp: Date.now()
    });
    return created.id;
  }

  let lastPublishedPublicMemberCount = null;
  let publicMemberCountPublishPromise = null;
  let queuedPublicMemberCount = null;

  async function flushPublicMemberCountCache() {
    if (publicMemberCountPublishPromise || queuedPublicMemberCount === null || !isAdmin || !auth?.currentUser) return;
    publicMemberCountPublishPromise = (async () => {
      while (queuedPublicMemberCount !== null && isAdmin && auth?.currentUser) {
        const countToSave = queuedPublicMemberCount;
        queuedPublicMemberCount = null;
        try {
          await setDoc(doc(db, PUBLIC_SITE_DATA_COLLECTION, 'stats'), {
            approved_member_count: countToSave,
            updated_at: Date.now(),
            published_by: 'BUBTDC Admin'
          }, { merge: true });
          siteSettings.public_active_member_count = countToSave;
          lastPublishedPublicMemberCount = countToSave;
        } catch (error) {
          console.warn('Public member count cache update failed:', error?.code || error);
          lastPublishedPublicMemberCount = null;
          break;
        }
      }
    })().finally(() => {
      publicMemberCountPublishPromise = null;
      if (queuedPublicMemberCount !== null && queuedPublicMemberCount !== lastPublishedPublicMemberCount) void flushPublicMemberCountCache();
    });
    return publicMemberCountPublishPromise;
  }


  function publishPublicMemberCountFromAnalytics(approvedCount) {
    const safeCount = Math.max(0, Number(approvedCount) || 0);
    const el = $('achievement-member-count');
    if (el) el.textContent = safeCount.toLocaleString('en-US');
    if (!isAdmin || !auth?.currentUser || (safeCount === lastPublishedPublicMemberCount && queuedPublicMemberCount === null)) return;
    queuedPublicMemberCount = safeCount;
    void flushPublicMemberCountCache();
  }

  function renderAnalytics() {
    const allMembers = [...membersList, ...existingMembersList];
    const total = allMembers.length;
    const approved = allMembers.filter(m => String(m.status || '').toLowerCase() === 'approved').length;
    publishPublicMemberCountFromAnalytics(approved);
    const pending = allMembers.filter(m => ['pending', 'pending verification'].includes(String(m.status || m.claim_status || '').toLowerCase()) || String(m.status || '').toLowerCase().includes('pending')).length;
    const rejected = allMembers.filter(m => String(m.status || '').toLowerCase() === 'rejected').length;
    const departments = {};
    const payments = {};
    const genders = { Male:0, Female:0, Other:0, Unknown:0 };

    allMembers.forEach(m => {
      const dept = (m.department || 'Unknown').trim() || 'Unknown';
      departments[dept] = (departments[dept] || 0) + 1;
      const pm = (m.payment_method || 'Unknown').trim() || 'Unknown';
      payments[pm] = (payments[pm] || 0) + 1;
      const g = (m.gender || 'Unknown').trim();
      if (g === 'Male' || g === 'Female' || g === 'Other') genders[g]++; else genders.Unknown++;
    });

    const analyticsTimestamp = value => {
      if (value && typeof value.toMillis === 'function') return value.toMillis();
      if (value && typeof value.toDate === 'function') return value.toDate().getTime();
      if (value && typeof value.seconds === 'number') return value.seconds * 1000;
      if (value instanceof Date) return value.getTime();
      if (typeof value === 'number' && Number.isFinite(value)) return value;
      if (typeof value === 'string' && value.trim()) {
        const numeric = Number(value);
        if (Number.isFinite(numeric) && numeric > 0) return numeric;
        const parsed = Date.parse(value);
        return Number.isFinite(parsed) ? parsed : 0;
      }
      return 0;
    };
    const todayKey = new Date().toLocaleDateString('en-CA');
    const today = allMembers.filter(m => {
      const timestamp = analyticsTimestamp(m.timestamp || m.claim_submitted_at || m.created_at || m.updated_at);
      return timestamp > 0 && new Date(timestamp).toLocaleDateString('en-CA') === todayKey;
    }).length;

    $('analytics-total').textContent = total;
    $('analytics-approved').textContent = approved;
    $('analytics-pending').textContent = pending;
    $('analytics-rejected').textContent = rejected;
    $('analytics-existing').textContent = existingMembersList.length;
    $('analytics-new').textContent = membersList.length;
    $('analytics-departments').textContent = Object.keys(departments).filter(k => k !== 'Unknown').length;
    $('analytics-today').textContent = today;

    const departmentEntries = Object.entries(departments).sort((a,b)=>b[1]-a[1]);
    const maxDept = Math.max(1, ...departmentEntries.map(x=>x[1]));
    $('department-bars').innerHTML = departmentEntries.length ? departmentEntries.slice(0,10).map(([name,count]) => `
      <div class="bar-row"><div class="bar-meta"><span>${escapeHTML(name)}</span><strong>${count}</strong></div><div class="bar-track"><div class="bar-fill" style="width:${(count/maxDept)*100}%"></div></div></div>`).join('') : '<div style="font-size:.75rem;color:var(--text-muted);">No data yet.</div>';

    const statusData = [['Approved',approved,'#10b981'],['Pending',pending,'#f59e0b'],['Rejected',rejected,'#ef4444']];
    const maxStatus = Math.max(1, ...statusData.map(x=>x[1]));
    $('status-bars').innerHTML = statusData.map(([name,count,color])=>`<div class="bar-row"><div class="bar-meta"><span>${name}</span><strong>${count}</strong></div><div class="bar-track"><div class="bar-fill" style="width:${(count/maxStatus)*100}%;background:${color};"></div></div></div>`).join('');

    const paymentEntries = Object.entries(payments).sort((a,b)=>b[1]-a[1]);
    const maxPay = Math.max(1, ...paymentEntries.map(x=>x[1]));
    $('payment-bars').innerHTML = paymentEntries.length ? paymentEntries.map(([name,count])=>`<div class="bar-row"><div class="bar-meta"><span>${escapeHTML(name)}</span><strong>${count}</strong></div><div class="bar-track"><div class="bar-fill" style="width:${(count/maxPay)*100}%;background:#64748b;"></div></div></div>`).join('') : '<div style="font-size:.75rem;color:var(--text-muted);">No payment data yet.</div>';

    const genderTotal = Object.values(genders).reduce((a,b)=>a+b,0);
    $('gender-total').textContent = genderTotal;
    const maleDeg = genderTotal ? genders.Male/genderTotal*360 : 0;
    const femaleDeg = genderTotal ? genders.Female/genderTotal*360 : 0;
    const otherDeg = genderTotal ? genders.Other/genderTotal*360 : 0;
    $('gender-donut').style.background = `conic-gradient(#0a7ab8 0deg ${maleDeg}deg,#ec4899 ${maleDeg}deg ${maleDeg+femaleDeg}deg,#6366f1 ${maleDeg+femaleDeg}deg ${maleDeg+femaleDeg+otherDeg}deg,#64748b ${maleDeg+femaleDeg+otherDeg}deg 360deg)`;
    $('gender-legend').innerHTML = [['Male',genders.Male,'#0a7ab8'],['Female',genders.Female,'#ec4899'],['Other',genders.Other,'#6366f1'],['Unknown',genders.Unknown,'#64748b']].map(([n,c,col])=>`<div class="legend-row"><span class="legend-dot" style="background:${col};"></span><span>${n}</span><strong style="margin-left:auto;color:var(--text-main);">${c}</strong></div>`).join('');

    const recent = [...allMembers].sort((a,b)=>(Number(b.timestamp)||0)-(Number(a.timestamp)||0)).slice(0,5);
    $('recent-registrations').innerHTML = recent.length ? recent.map(m=>`<div class="recent-item"><div><div class="recent-name">${escapeHTML(m.name||'Unnamed')}</div><div class="recent-meta">${escapeHTML(m.department||'—')} • ${escapeHTML(m.status||'—')} • ${isExistingMemberRecord(m) ? 'Old Member' : 'New Member'}</div></div><div style="text-align:right;"><div style="font-size:.7rem;font-weight:700;color:var(--text-muted);">${fmtDate(m.timestamp)}</div><div style="font-size:.65rem;color:var(--text-muted);">${fmtTime(m.timestamp)}</div></div></div>`).join('') : '<div style="font-size:.75rem;color:var(--text-muted);">No registrations yet.</div>';
  }

  // Try the deployed asset path variants before falling back to a small club mark.
  window.handleLogoError = function (img) {
    const paths = [
      "./assets/Logo/logo.png",
      "./assets/logo/logo.png"
    ];

    const tried = Number(img.dataset.logoTry || 0);
    img.style.visibility = "hidden";

    if (tried < paths.length - 1) {
      img.dataset.logoTry = String(tried + 1);
      img.src = paths[tried + 1];
      img.onload = () => { img.style.visibility = "visible"; img.style.display = "block"; };
      return;
    }

    img.style.display = "none";
    const box = img.parentElement;
    if (box) {
      box.classList.add("logo-fallback");
      box.innerHTML = '<span class="logo-fallback-mark">DC</span>';
    }
  };

  let studentMember = null;
  let committeeMember = null;
  let committeeList = [];
  let unsubCommittee = null;
  const COMMITTEE_SESSION_KEY = "bubtdc_committee_session";
  window.__bubtdcSessionKeys = {
    committee: COMMITTEE_SESSION_KEY,
    student: "bubtdc_student_session"
  };


  // ==========================================
  // HEADER PROFILE / ACCOUNT MENU
  // ==========================================
  function closeHeaderProfileMenu() {

    $("header-profile-menu")
      ?.classList.remove("active");

    $("header-profile")
      ?.classList.remove("active");

  }


  function setHeaderAvatar(photoUrl) {

    const iconIds = [
      "header-profile-icon",
      "header-profile-menu-icon"
    ];

    const imageIds = [
      "header-profile-photo",
      "header-profile-menu-photo"
    ];

    const safeUrl = String(photoUrl || "").trim();

    iconIds.forEach(id => {
      const icon = $(id);
      if (icon) icon.style.display = safeUrl ? "none" : "inline-block";
    });

    imageIds.forEach(id => {
      const img = $(id);
      if (!img) return;

      img.onload = () => {
        img.style.display = "block";
        const iconId = id === "header-profile-photo" ? "header-profile-icon" : "header-profile-menu-icon";
        const icon = $(iconId);
        if (icon) icon.style.display = "none";
      };

      img.onerror = () => {
        img.removeAttribute("src");
        img.style.display = "none";
        const iconId = id === "header-profile-photo" ? "header-profile-icon" : "header-profile-menu-icon";
        const icon = $(iconId);
        if (icon) icon.style.display = "inline-block";
      };

      if (safeUrl) {
        img.loading = "eager";
        img.decoding = "async";
        img.src = safeUrl;
      } else {
        img.removeAttribute("src");
        img.style.display = "none";
      }
    });
  }


  function updateHeaderProfile() {
    const profile = $("header-profile");
    const loginBtn = null;
    const committeeLoginBtn = null;
    const portalLoginBtn = $("portal-login-btn");
    const setPortalLoginVisible = visible => {
      if (!portalLoginBtn) return;
      portalLoginBtn.style.setProperty("display", visible ? "inline-flex" : "none", "important");
    };
    if (!profile) return;
    closeHeaderProfileMenu();

    if (isAdmin && auth.currentUser) {
      const email = auth.currentUser.email || "Firebase Administrator";
      const linkedMember = window.__bubtdcAdminMemberRecord || null;
      const displayName = linkedMember?.name || auth.currentUser.displayName || "Administrator";
      const displayRole = linkedMember?.position || (linkedMember?.role && !String(linkedMember.role).startsWith("__") ? linkedMember.role : "Admin");
      const memberPhoto = linkedMember?.photo_url || linkedMember?.profile_photo || linkedMember?.member_photo_url || "";
      profile.classList.add("visible");
      if (loginBtn) loginBtn.style.display = "none";
      if (committeeLoginBtn) committeeLoginBtn.style.display = "none";
      setPortalLoginVisible(false);
      $("header-profile-name").textContent = displayName;
      $("header-profile-role").textContent = displayRole;
      $("header-profile-menu-name").textContent = displayName;
      $("header-profile-menu-meta").textContent = `${displayRole} • ${email}`;
      setHeaderAvatar(memberPhoto || getAdminPhotoUrl());
      return;
    }

    if (committeeMember) {
      const name = decodeHTMLText(committeeMember.name || "Committee Member");
      const position = decodeHTMLText(committeeMember.position || "Committee");
      const committeePhoto = committeeMember.photo_url || committeeMember.committee_photo_url || committeeMember.profile_photo || "";
      const meta = [committeeMember.department, committeeMember.intake].filter(Boolean).map(decodeHTMLText).join(" • ") || "Verified Committee";
      profile.classList.add("visible");
      if (loginBtn) loginBtn.style.display = "none";
      if (committeeLoginBtn) committeeLoginBtn.style.display = "none";
      setPortalLoginVisible(false);
      $("header-profile-name").textContent = name;
      $("header-profile-role").textContent = position;
      $("header-profile-menu-name").textContent = name;
      $("header-profile-menu-meta").textContent = `${position} • ${meta}`;
      setHeaderAvatar(committeePhoto);
      return;
    }

    if (studentMember) {
      const name = decodeHTMLText(studentMember.name || "Member");
      const meta = studentMember.student_id ? `Student ID: ${decodeHTMLText(studentMember.student_id)}` : (decodeHTMLText(studentMember.department) || "Approved Member");
      profile.classList.add("visible");
      if (loginBtn) loginBtn.style.display = "none";
      if (committeeLoginBtn) committeeLoginBtn.style.display = "";
      setPortalLoginVisible(false);
      $("header-profile-name").textContent = name;
      $("header-profile-role").textContent = "Member";
      $("header-profile-menu-name").textContent = name;
      $("header-profile-menu-meta").textContent = meta;
      setHeaderAvatar(studentMember.photo_url || "");
      return;
    }

    profile.classList.remove("visible");
    if (loginBtn) loginBtn.style.display = "";
    if (committeeLoginBtn) committeeLoginBtn.style.display = "";
    setPortalLoginVisible(true);
    setHeaderAvatar("");
  }

  function bindHeaderProfileMenu() {

    const profile =
      $("header-profile");

    const menu =
      $("header-profile-menu");

    if (!profile || !menu)
      return;


    profile.addEventListener(
      "click",
      (event) => {

        if (
          event.target.closest("button")
        )
          return;

        const opening =
          !menu.classList.contains("active");

        menu.classList.toggle(
          "active",
          opening
        );

        profile.classList.toggle(
          "active",
          opening
        );

      }
    );


    profile.addEventListener(
      "keydown",
      (event) => {

        if (
          event.key === "Enter" ||
          event.key === " "
        ) {

          event.preventDefault();

          menu.classList.toggle(
            "active"
          );

          profile.classList.toggle(
            "active"
          );

        }

      }
    );


    $("header-profile-dashboard-btn")
      .onclick =
      (event) => {

        event.stopPropagation();

        closeHeaderProfileMenu();

        navigate(
          isAdmin
            ? "admin"
            : (committeeMember ? "committee-portal" : "student")
        );

      };


    $("header-profile-logout-btn")
      .onclick =
      async (event) => {

        event.stopPropagation();

        closeHeaderProfileMenu();


        if (
          isAdmin &&
          auth.currentUser
        ) {

          signOut(auth).then(() => {
            navigate("student");
            showToast("Logged out successfully");
          });

          return;

        }


        if (committeeMember) {
          localStorage.removeItem(COMMITTEE_SESSION_KEY);
          committeeMember = null;
          try { await signOut(memberAuth); } catch (_) {}
          showCommitteeLogin();
          navigate("student");
          updateHeaderProfile();
          showToast("Logged out. You can sign in with another account.");
          return;
        }

        localStorage.removeItem(STUDENT_SESSION_KEY);
        try { await signOut(memberAuth); } catch (_) {}
        if ($("student-login-form")) $("student-login-form").reset();
        showStudentLogin();
        navigate("student");
        updateHeaderProfile();
        showToast("Logged out. You can login with another account.");

      };


    document.addEventListener(
      "click",
      (event) => {

        if (
          !profile.contains(
            event.target
          )
        )
          closeHeaderProfileMenu();

      }
    );


    updateHeaderProfile();

  }


  // ==========================================
  // STUDENT SESSION STORAGE KEY
  // ==========================================
  const STUDENT_SESSION_KEY =
    "bubtdc_student_session";


  // ==========================================
  // TOAST
  // ==========================================
  // Visitors see short plain messages, never database or sign-in service wording.
  const PLAIN_MESSAGES = [
    [/^Logged out/i, 'Signed out successfully.'],
    [/^Login successful/i, 'Welcome back! You are signed in.'],
    [/save-timeout/i, 'The server did not confirm the save. Refresh the page and check before trying again.'],
    [/exceeds the maximum|longer than|too large/i, 'This record is too large. Please use a smaller photo.'],
    [/quota|resource-exhausted/i, 'The daily database limit has been reached. Please try again tomorrow.'],
    [/email-already-in-use/i, 'This email is already registered. Please sign in.'],
    [/invalid-credential|wrong-password|user-not-found|invalid-login/i, 'Incorrect email or password.'],
    [/invalid-email/i, 'Please enter a valid email address.'],
    [/weak-password/i, 'Use a password with at least 6 characters.'],
    [/too-many-requests/i, 'Too many attempts. Please try again later.'],
    [/network|unavailable|offline|connection/i, 'Network problem. Please check your connection and try again.'],
    [/permission|Security Rules|denied/i, 'This action is not permitted. Please contact the club admin.']
  ];
  function plainMessage(value) {
    const text = String(value?.message ?? value ?? '');
    const technical = /save-timeout|exceeds the maximum|resource-exhausted|Firebase|Firestore|auth\/|permission-denied|insufficient permissions/i.test(text);
    if (!technical && !/^(Logged out|Login successful)/i.test(text)) return text;
    const match = PLAIN_MESSAGES.find(([pattern]) => pattern.test(text));
    return match ? match[1] : 'Something went wrong. Please try again.';
  }

  function showToast(
    msg,
    type = "success"
  ) {
    msg = plainMessage(msg);

    const t =
      document.createElement("div");


    t.className =
      `toast ${
        type === 'success'
          ? 'bg-green-600'
          : 'bg-red-600'
      }`;


    t.style.backgroundColor =
      type === 'success'
        ? '#10b981'
        : '#ef4444';


    t.innerHTML = `
      <i class="fa-solid ${
        type === 'success'
          ? 'fa-check'
          : 'fa-xmark'
      }"></i>

      <span>
        ${escapeHTML(msg)}
      </span>
    `;


    $("toast-container")
      .appendChild(t);


    setTimeout(() => {

      t.style.opacity = '0';

      setTimeout(
        () => t.remove(),
        300
      );

    }, 3000);

  }
  window.showToast = showToast;
  window.__bubtdcData = () => isAdmin ? { members: membersList, existing: existingMembersList, events: eventItems } : null;

  // Account safety: nothing stays typed in the sign-in form, and an idle session ends.
  const IDLE_LIMIT = 30 * 60 * 1000, ACTIVE_KEY = 'bubtdc_last_active';
  const loginFields = () => [$('student-login-email'), $('student-login-password')].filter(Boolean);
  function clearLoginFields() {
    loginFields().forEach(field => { field.value = ''; field.readOnly = true; });
    const password = $('student-login-password'); if (password) password.type = 'password';
  }
  loginFields().forEach(field => ['focus', 'pointerdown'].forEach(type => field.addEventListener(type, () => { field.readOnly = false; })));
  clearLoginFields();
  window.addEventListener('pageshow', clearLoginFields);
  function sessionExpired(user) {
    const last = Math.max(Number(localStorage.getItem(ACTIVE_KEY)) || 0, Date.parse(user.metadata?.lastSignInTime) || 0);
    return last > 0 && Date.now() - last > IDLE_LIMIT;
  }
  async function endIdleSession() {
    if (!auth.currentUser || !sessionExpired(auth.currentUser)) return false;
    await signOut(auth);
    showToast('For your security, you were signed out after 30 minutes of inactivity.', 'error');
    return true;
  }
  let lastTouch = 0;
  async function touchSession() {
    if (!auth.currentUser || Date.now() - lastTouch < 5000) return;
    lastTouch = Date.now();
    if (!(await endIdleSession())) localStorage.setItem(ACTIVE_KEY, String(Date.now()));
  }
  ['pointerdown', 'keydown', 'scroll', 'mousemove'].forEach(type => document.addEventListener(type, touchSession, { passive: true }));
  setInterval(endIdleSession, 30000);
  onAuthStateChanged(auth, user => { clearLoginFields(); if (user) endIdleSession(); });


  // ==========================================
  // PHONE NORMALIZER
  // ==========================================
  function normalizePhone(phone) {

    return String(phone || "")
      .replace(/\s+/g, "")
      .replace(/-/g, "")
      .trim();

  }


  // ==========================================
  // MEMBER PASSWORD AUTHENTICATION
  // ==========================================
  function getMemberAuthEmail(memberOrId, role = "student") {
    const member = memberOrId && typeof memberOrId === "object" ? memberOrId : null;

    // Existing accounts keep their stored Firebase email so older passwords
    // continue working. New accounts use the Gmail supplied during registration.
    const savedAuth = String(member?.auth_email || "").trim().toLowerCase();
    if (savedAuth) return savedAuth;

    const registeredEmail = String(member?.email || "").trim().toLowerCase();
    if (registeredEmail) return registeredEmail;

    // Legacy fallback for records created before registered-email login.
    const rawId = String(member?.student_id || member?.id || memberOrId || "account").trim();
    const clean = rawId.replace(/[^a-zA-Z0-9._-]/g, "").slice(0, 60) || "account";
    const roleKey = String(member?.role || role || "student").toLowerCase() === "committee" ? "committee" : "student";
    return `member.${roleKey}.${clean}@bubtdc-member.firebaseapp.com`;
  }

  function getLegacyMemberAuthEmail(memberOrId, role = "student") {
    const rawId = String(memberOrId?.student_id || memberOrId?.id || memberOrId || "account")
      .trim();
    const clean = rawId.replace(/[^a-zA-Z0-9._-]/g, "").slice(0, 60) || "account";
    const roleKey = String(role || memberOrId?.role || "student").toLowerCase() === "committee"
      ? "committee"
      : "student";
    return `member.${roleKey}.${clean}@bubtdc-member.firebaseapp.com`;
  }

  function validateMemberPassword(password, confirmPassword = password) {
    const value = String(password || "");
    if (value.length < 8) {
      showToast("Password must be at least 8 characters long.", "error");
      return false;
    }
    if (value !== String(confirmPassword || "")) {
      showToast("Passwords do not match.", "error");
      return false;
    }
    return true;
  }

  function closeMemberPasswordModal() {
    const modal = $("member-password-modal");
    if (!modal) return;
    modal.classList.remove("active");
    modal.setAttribute("aria-hidden", "true");
    $("member-password-form")?.reset();
  }

  function openMemberPasswordModal(role = "student") {
    const modal = $("member-password-modal");
    if (!modal) return;
    $("member-password-role").value = role;
    $("member-password-modal-title").textContent = "Set Up Your Member Account";
    modal.classList.add("active");
    modal.setAttribute("aria-hidden", "false");
    setTimeout(() => {
      $("member-password-student-id")?.focus();
      bindPasswordToggles();
    }, 80);
  }

  async function findMemberRecord(studentId, role) {
    const cleanId = String(studentId || "").trim();
    const snap = await getDocs(
      query(collection(db, "members"), where("student_id", "==", cleanId))
    );
    const records = snap.docs.map(d => ({ id: d.id, ...d.data() }));
    if (role === "committee") {
      return records.find(m => m.role === "Committee") || null;
    }
    return records.find(m => m.role !== "Committee" && m.role !== HERO_SLIDE_ROLE) || null;
  }

  async function activateExistingMemberPassword(studentId, phone, password, role) {
    const cleanId = String(studentId || "").trim();
    const cleanPhone = normalizePhone(phone);
    if (!cleanId || !cleanPhone) {
      showToast("Please enter Student ID and registered phone number.", "error");
      return false;
    }
    if (!validateMemberPassword(password, password)) return false;

    try {
      const snap = await getDocs(
        query(collection(db, "members"), where("student_id", "==", cleanId))
      );
      const records = snap.docs.map(d => ({ id: d.id, ...d.data() }));
      const candidates = role === "committee"
        ? records.filter(m => m.role === "Committee" && !m.committee_archive && !m.committee_term_placeholder)
        : role === "all"
          ? records.filter(m => ![HERO_SLIDE_ROLE, ADMIN_PROFILE_ROLE, GALLERY_ROLE, SITE_EDITOR_ROLE, EVENT_ROLE].includes(String(m.role || "")) && !String(m.role || "").startsWith("__") && !m.committee_archive && !m.committee_term_placeholder)
          : records.filter(m => m.role !== "Committee" && m.role !== HERO_SLIDE_ROLE && m.role !== ADMIN_PROFILE_ROLE && m.role !== GALLERY_ROLE && m.role !== SITE_EDITOR_ROLE && m.role !== EVENT_ROLE && !String(m.role || "").startsWith("__"));
      const member = candidates.find(m => normalizePhone(m.phone) === cleanPhone);

      if (!member) {
        showToast("Student ID or registered phone number is incorrect.", "error");
        return false;
      }

      const authEmail = getMemberAuthEmail(member, role);
      try {
        const credential = await createUserWithEmailAndPassword(memberAuth, authEmail, password);
        try {
          await updateDoc(doc(db, "members", member.id), {
            auth_uid: credential.user.uid,
            auth_email: authEmail,
            password_enabled: true,
            password_updated_at: Date.now()
          });
        } catch (dbError) {
          console.warn("Member auth created but Firestore auth metadata could not be updated:", dbError);
        }
        await signOut(memberAuth);
        showToast("Password created successfully. You can now sign in with your registered email address.");
        closeMemberPasswordModal();
        return true;
      } catch (createError) {
        if (createError?.code === "auth/email-already-in-use") {
          // A previous interrupted activation may have created the Firebase
          // account but failed to save its Firestore metadata. Try the newly
          // entered password once so the member can finish activation cleanly.
          try {
            const credential = await signInWithEmailAndPassword(memberAuth, authEmail, password);
            await updateDoc(doc(db, "members", member.id), {
              auth_uid: credential.user.uid,
              auth_email: authEmail,
              password_enabled: true,
              password_updated_at: Date.now()
            });
            await signOut(memberAuth);
            showToast("Password activated successfully. You can now sign in with your registered email address.");
            closeMemberPasswordModal();
            return true;
          } catch (existingAuthError) {
            if (existingAuthError?.code === "auth/invalid-credential" || existingAuthError?.code === "auth/wrong-password") {
              showToast("This account is already activated. Please use its existing password to sign in.", "error");
              return false;
            }
            throw existingAuthError;
          }
        } else {
          throw createError;
        }
      }
    } catch (error) {
      console.error("Member password activation error:", error);
      if (error?.code === "auth/operation-not-allowed") {
        showToast("Firebase Email/Password sign-in is disabled. Enable Email/Password in Firebase Authentication.", "error");
      } else if (error?.code === "auth/invalid-email") {
        showToast("The registered email address is invalid. Please update the member's email first.", "error");
      } else {
        showToast(error?.message || "Could not create the password. Please try again.", "error");
      }
      return false;
    }
    return false;
  }

  async function createOrAttachMemberAuth(memberDocId, password, role = "student", studentId = "", registeredEmail = "") {
    const loginEmail = String(registeredEmail || "").trim().toLowerCase() ||
      getMemberAuthEmail({ id: memberDocId, student_id: studentId, role }, role);
    if (memberAuth.currentUser) await signOut(memberAuth);
    try {
      const credential = await createUserWithEmailAndPassword(memberAuth, loginEmail, password);
      return { user: credential.user, email: loginEmail, created: true };
    } catch (createError) {
      if (createError?.code !== "auth/email-already-in-use") throw createError;
      // Firebase Auth accounts are shared by both app instances. If this Gmail
      // already belongs to the administrator or an existing member, attach the
      // membership record only when the supplied password verifies that account.
      try {
        const credential = await signInWithEmailAndPassword(memberAuth, loginEmail, password);
        return { user: credential.user, email: loginEmail, created: false };
      } catch (signInError) {
        if (["auth/invalid-credential", "auth/wrong-password", "auth/user-not-found"].includes(signInError?.code)) {
          throw new Error("This Gmail already has a BUBTDC account. Use the existing account password for this registration.");
        }
        throw signInError;
      }
    }
  }

  function bindPasswordToggles() {
    document.querySelectorAll(".password-toggle").forEach(button => {
      if (button.dataset.bound === "1") return;
      button.dataset.bound = "1";
      button.addEventListener("click", () => {
        const input = $(button.dataset.passwordTarget);
        if (!input) return;
        const isPassword = input.type === "password";
        input.type = isPassword ? "text" : "password";
        button.setAttribute("aria-label", isPassword ? "Hide password" : "Show password");
        const icon = button.querySelector("i");
        if (icon) icon.className = isPassword ? "fa-solid fa-eye-slash" : "fa-solid fa-eye";
      });
    });
  }

  // ==========================================
  // PHOTO HELPERS
  // ==========================================
  function validatePhotoFile(file) {

    if (!file)
      return false;

    const allowed = [
      "image/jpeg",
      "image/png",
      "image/webp"
    ];

    if (!allowed.includes(file.type)) {
      showToast(
        "Please choose a JPG, PNG or WEBP image.",
        "error"
      );
      return false;
    }

    if (file.size > 5 * 1024 * 1024) {
      showToast(
        "Photo must be 5 MB or smaller.",
        "error"
      );
      return false;
    }

    return true;
  }


  function previewPhoto(file, imgId, placeholderId) {

    if (!file || !validatePhotoFile(file))
      return;

    const img = $(imgId);
    const placeholder = $(placeholderId);

    if (!img)
      return;

    const reader = new FileReader();

    reader.onload = () => {
      img.src = reader.result;
      img.style.display = "block";
      if (placeholder)
        placeholder.style.display = "none";
    };

    reader.readAsDataURL(file);
  }


  // ==========================================
  // FAST PHOTO OPTIMIZER
  // Compresses the photo in the browser and returns
  // a small data URL that can be stored directly in
  // the student's Firestore profile. This avoids the
  // slower Firebase Storage upload/download step.
  // ==========================================
  async function optimizeStudentPhoto(file) {

    if (!validatePhotoFile(file))
      return null;

    const objectUrl = URL.createObjectURL(file);

    try {
      const img = new Image();
      img.decoding = "async";
      img.src = objectUrl;

      await new Promise((resolve, reject) => {
        img.onload = resolve;
        img.onerror = () => reject(new Error("Could not read the selected photo."));
      });

      // Keep profile photos comfortably small so the entire Firestore member
      // document stays well below the 1 MiB document limit.
      let maxWidth = 360;
      let maxHeight = 480;
      const targetChars = 150000;
      let dataUrl = "";

      for (let pass = 0; pass < 5; pass++) {
        const scale = Math.min(1, maxWidth / img.naturalWidth, maxHeight / img.naturalHeight);
        const canvas = document.createElement("canvas");
        canvas.width = Math.max(1, Math.round(img.naturalWidth * scale));
        canvas.height = Math.max(1, Math.round(img.naturalHeight * scale));

        const ctx = canvas.getContext("2d", { alpha: false });
        if (!ctx) throw new Error("Canvas is not supported by this browser.");
        ctx.fillStyle = "#ffffff";
        ctx.fillRect(0, 0, canvas.width, canvas.height);
        ctx.drawImage(img, 0, 0, canvas.width, canvas.height);

        for (const quality of [0.66, 0.58, 0.50, 0.42, 0.34]) {
          dataUrl = canvas.toDataURL("image/jpeg", quality);
          if (dataUrl.length <= targetChars) return dataUrl;
        }

        maxWidth = Math.max(220, Math.round(maxWidth * 0.78));
        maxHeight = Math.max(300, Math.round(maxHeight * 0.78));
      }

      if (!dataUrl || dataUrl.length > 200000) {
        throw new Error("The photo could not be compressed to a safe profile size.");
      }

      return dataUrl;

    } finally {
      URL.revokeObjectURL(objectUrl);
    }
  }

  // Expose the existing optimized photo helper to the standalone activation-form UI script.
  window.bubtdcOptimizeStudentPhoto = optimizeStudentPhoto;

  async function uploadStudentPhoto(file, memberId) {

    // Kept with the old function name so registration/committee flows
    // continue using the same optimized data-URL behavior.
    if (!memberId)
      throw new Error("Invalid student profile.");

    return await optimizeStudentPhoto(file);
  }

  function getStudentPhotoStoragePath(studentId) {
    const cleanId = String(studentId || "").trim().replace(/[^a-zA-Z0-9._-]/g, "");
    if (!cleanId) return "";
    return `member_photos/${cleanId}.jpg`;
  }

  async function uploadStudentProfilePhoto(file, member) {
    if (!member?.id || !member?.student_id) throw new Error("Invalid student profile.");

    // Student self-service uses the same compact image format as registration.
    // We intentionally do NOT wait for Firebase Storage here because a blocked
    // Storage rule/network request can leave the UI stuck on “Uploading…”.
    const optimizedDataUrl = await optimizeStudentPhoto(file);
    if (!optimizedDataUrl) throw new Error("Could not prepare the selected photo.");

    return {
      url: optimizedDataUrl,
      dataUrl: optimizedDataUrl,
      storagePath: ""
    };
  }

  async function getStudentPhotoFromStorage(studentId) {
    const storagePath = getStudentPhotoStoragePath(studentId);
    if (!storagePath) return "";
    try {
      return await getDownloadURL(storageRef(storage, storagePath));
    } catch (_) {
      return "";
    }
  }

  function applyStudentPhoto(
    photoUrl,
    imgId = "student-card-photo",
    placeholderId = "student-card-photo-placeholder"
  ) {

    const img = $(imgId);
    const placeholder = $(placeholderId);

    if (!img)
      return;

    if (photoUrl) {
      img.loading = "eager";
      img.decoding = "async";
      img.fetchPriority = "high";

      // Preload first, then swap the image. This prevents a slow/broken
      // photo from leaving the dashboard in a blank state.
      const loader = new Image();
      loader.decoding = "async";
      loader.onload = () => {
        img.src = photoUrl;
        img.style.display = "block";
        if (placeholder)
          placeholder.style.display = "none";
      };
      loader.onerror = () => {
        img.removeAttribute("src");
        img.style.display = "none";
        if (placeholder)
          placeholder.style.display = "flex";
      };
      loader.src = photoUrl;

    } else {
      img.removeAttribute("src");
      img.style.display = "none";
      if (placeholder)
        placeholder.style.display = "flex";
    }
  }


  // ==========================================
  // COMMITTEE PORTAL
  // ==========================================
  function showCommitteeLogin() {
    committeeMember = null;
    updateHeaderProfile();
    $("committee-login-panel")?.classList.add("hidden-section");
    $("committee-registration-panel")?.classList.add("hidden-section");
    $("committee-dashboard-panel")?.classList.add("hidden-section");
    // Committee accounts also use the one shared Gmail/password login screen.
    if (document.getElementById("view-committee-portal")?.classList.contains("active-view")) {
      window.navigate("student");
    }
  }

  window.committeeShowLogin = showCommitteeLogin;

  function showCommitteeRegistration() {
    $("committee-login-panel")?.classList.add("hidden-section");
    $("committee-registration-panel")?.classList.remove("hidden-section");
    $("committee-dashboard-panel")?.classList.add("hidden-section");
  }

  function showCommitteeDashboard(member) {
    committeeMember = member;
    studentMember = null;
    updateHeaderProfile();
    $("committee-login-panel")?.classList.add("hidden-section");
    $("committee-registration-panel")?.classList.add("hidden-section");
    $("committee-dashboard-panel")?.classList.remove("hidden-section");

    const committeePhotoUrl = member.photo_url || member.committee_photo_url || member.profile_photo || "";
    const photo = $("committee-dashboard-photo");
    if (photo) {
      if (committeePhotoUrl) { photo.src = committeePhotoUrl; photo.style.display = "block"; }
      else { photo.removeAttribute("src"); photo.style.display = "none"; }
    }
    $("committee-welcome-name").textContent = member.name || "Committee Member";
    $("committee-dashboard-name").textContent = member.name || "Committee Member";
    $("committee-dashboard-position").textContent = member.position || "Committee Member";
    $("committee-dashboard-position-2").textContent = member.position || "Committee Member";
    $("committee-dashboard-student-id").textContent = member.student_id || "—";
    $("committee-dashboard-dept").textContent = member.department || "—";
    $("committee-dashboard-intake").textContent = member.intake || "—";
    $("committee-dashboard-term").textContent = member.term || "—";
    $("committee-dashboard-phone").textContent = member.phone || "—";
    $("committee-dashboard-email").textContent = member.email || "—";
    $("committee-dashboard-gender").textContent = member.gender || "—";
    $("committee-dashboard-dob").textContent = member.dob || "—";
    $("committee-dashboard-bio").textContent = member.bio || "Official committee member of Debating Club of BUBT.";
    [["committee-dashboard-linkedin",member.linkedin],["committee-dashboard-facebook",member.facebook]].forEach(([id,url])=>{
      const el=$(id); if(!el)return;
      if(url){el.href=url;el.classList.remove("hidden-section");} else {el.removeAttribute("href");el.classList.add("hidden-section");}
    });
  }

  function normalizeCommitteePhoto(member) {
    if (!member) return member;
    const photo = member.photo_url || member.committee_photo_url || member.profile_photo || "";
    return photo ? { ...member, photo_url: photo, committee_photo_url: photo } : member;
  }

  async function loginCommittee(studentId, password) {
    const cleanId = String(studentId || "").trim();
    const cleanPassword = String(password || "");
    if (!cleanId || !cleanPassword) {
      showToast("Please enter Student ID and password.", "error");
      return;
    }
    if (cleanPassword.length < 8) {
      showToast("Password must be at least 8 characters long.", "error");
      return;
    }
    try {
      const matched = await findMemberRecord(cleanId, "committee");
      if (!matched) {
        showToast("Committee profile not found.", "error");
        return;
      }
      const normalized = normalizeCommitteePhoto(matched);
      if (normalized.status !== "Approved") {
        showToast(
          normalized.status === "Rejected"
            ? "Your committee registration was rejected."
            : "Your committee profile is still awaiting admin approval.",
          "error"
        );
        return;
      }
      let credential = null;
      const emailsToTry = Array.from(new Set([
        getMemberAuthEmail(normalized, "committee"),
        normalized.auth_email ? String(normalized.auth_email).trim().toLowerCase() : "",
        normalized.email ? String(normalized.email).trim().toLowerCase() : "",
        getLegacyMemberAuthEmail(normalized, "committee")
      ].filter(Boolean)));

      let lastAuthError = null;
      for (const email of emailsToTry) {
        try {
          credential = await signInWithEmailAndPassword(memberAuth, email, cleanPassword);
          break;
        } catch (authError) {
          lastAuthError = authError;
          if (authError?.code !== "auth/invalid-credential" && authError?.code !== "auth/wrong-password" && authError?.code !== "auth/user-not-found") {
            throw authError;
          }
        }
      }
      if (!credential) throw lastAuthError || new Error("Authentication failed");
      if (normalized.auth_uid && credential.user.uid !== normalized.auth_uid && normalized.auth_email) {
        await signOut(memberAuth);
        showToast("This password does not belong to this committee account.", "error");
        return;
      }

      localStorage.removeItem(STUDENT_SESSION_KEY);
      studentMember = null;
      localStorage.setItem(COMMITTEE_SESSION_KEY, normalized.id);
      showCommitteeDashboard(normalized);
      if (window.BUBTDCRouter?.completeLogin) {
        await window.BUBTDCRouter.completeLogin("committee");
      } else {
        window.navigate("committee-portal");
      }
      showToast("Committee login successful!");
    } catch (e) {
      console.error("Committee login error:", e);
      const msg = (e?.code === "auth/invalid-credential" || e?.code === "auth/wrong-password" || e?.code === "auth/user-not-found")
        ? "Incorrect Student ID or password."
        : e?.code === "auth/operation-not-allowed"
          ? "Firebase Email/Password sign-in is disabled. Enable Email/Password in Firebase Authentication."
          : e?.code === "auth/network-request-failed"
            ? "Network error. Please check your internet connection."
            : (e?.message || "Unable to login as committee member. Please try again.");
      showToast(msg, "error");
    }
  }

  async function restoreCommitteeSession() {
    const savedId = localStorage.getItem(COMMITTEE_SESSION_KEY);
    if (!savedId) { showCommitteeLogin(); return; }
    try {
      const snap = await getDoc(doc(memberDb, "members", savedId));
      if (!snap.exists()) {
        localStorage.removeItem(COMMITTEE_SESSION_KEY);
        showCommitteeLogin();
        return;
      }
      let member = normalizeCommitteePhoto({ id: snap.id, ...snap.data() });
      if (member.status !== "Approved" || !memberAuth.currentUser || (member.auth_uid && memberAuth.currentUser.uid !== member.auth_uid)) {
        localStorage.removeItem(COMMITTEE_SESSION_KEY);
        if (memberAuth.currentUser) await signOut(memberAuth);
        showCommitteeLogin();
        return;
      }
      showCommitteeDashboard(member);
    } catch (e) {
      console.error("Committee session restore error:", e);
      localStorage.removeItem(COMMITTEE_SESSION_KEY);
      showCommitteeLogin();
    }
  }
  window.committeeRestoreSession = restoreCommitteeSession;
  window.committeeShowRegistration = showCommitteeRegistration;

  $("open-committee-registration").onclick = () => showCommitteeRegistration();
  $("committee-registration-cancel").onclick = () => { $("committee-registration-form")?.reset(); showCommitteeLogin(); };
  $("committee-login-form").onsubmit = async (e) => {
    e.preventDefault();
    const b = $("committee-login-btn"), o = b.innerHTML;
    b.disabled = true;
    b.innerHTML = '<i class="fa-solid fa-circle-notch fa-spin"></i> Signing In...';
    try {
      await loginCommittee($("committee-login-id").value, $("committee-login-password").value);
    } finally {
      b.disabled = false;
      b.innerHTML = o;
    }
  };
  $("committee-setup-password").onclick = () => openMemberPasswordModal("committee");

  $("committee-registration-form").onsubmit = async (e) => {
    e.preventDefault();
    const b = $("committee-registration-submit"), o = b.innerHTML;
    b.disabled = true;
    b.innerHTML = '<i class="fa-solid fa-circle-notch fa-spin"></i> Submitting...';
    let memberRef = null;
    let authCreated = false;
    try {
      const studentId = $("committee-reg-student-id").value.trim();
      const phone = $("committee-reg-phone").value.trim();
      const password = $("committee-reg-password").value;
      const passwordConfirm = $("committee-reg-password-confirm").value;

      if (!validateMemberPassword(password, passwordConfirm)) return;

      const dup = await getDocs(query(collection(db, "members"), where("student_id", "==", studentId)));
      if (dup.docs.some(d => d.data()?.role === "Committee")) {
        showToast("A committee profile for this Student ID already exists.", "error");
        return;
      }

      const data = {
        name: escapeHTML($("committee-reg-name").value.trim()),
        student_id: escapeHTML(studentId),
        department: escapeHTML($("committee-reg-dept").value.trim()),
        intake: escapeHTML($("committee-reg-intake").value.trim()),
        position: escapeHTML($("committee-reg-position").value),
        term: escapeHTML($("committee-reg-term").value.trim()),
        dob: escapeHTML($("committee-reg-dob").value),
        gender: escapeHTML($("committee-reg-gender").value),
        phone: escapeHTML(phone),
        email: escapeHTML($("committee-reg-email").value.trim().toLowerCase()),
        bio: escapeHTML($("committee-reg-bio").value.trim()),
        linkedin: escapeHTML($("committee-reg-linkedin").value.trim()),
        facebook: escapeHTML($("committee-reg-facebook").value.trim()),
        skills: [],
        experience: "Committee Leadership",
        format: "Committee",
        payment_method: "Committee",
        payment_ref: "N/A",
        tracking_id: Math.floor(100000 + Math.random() * 900000),
        status: "Pending",
        role: "Committee",
        password_enabled: false,
        auth_email: "",
        timestamp: Date.now()
      };

      memberRef = await addDoc(collection(db, "members"), data);

      try {
        const authResult = await createOrAttachMemberAuth(memberRef.id, password, "committee", data.student_id, data.email);
        authCreated = true;
        await updateDoc(memberRef, { auth_uid: authResult.user.uid, auth_email: authResult.email, password_enabled: true, password_updated_at: Date.now() });
        await signOut(memberAuth);
      } catch (authError) {
        console.error("Committee member auth setup error:", authError);
        showToast("Committee profile was saved, but the password account could not be created. Use First-time password setup after approval.", "error");
      }

      const file = $("committee-reg-photo")?.files?.[0];
      if (file) {
        const photoUrl = await uploadStudentPhoto(file, "committee-registration");
        if (photoUrl) {
          await updateDoc(memberRef, { photo_url: photoUrl, committee_photo_url: photoUrl, profile_photo: photoUrl, photo_updated_at: Date.now() });
        }
      }

      $("committee-registration-form").reset();
      showCommitteeLogin();
      showToast(authCreated ? "Committee registration submitted. Your password is ready for login." : "Committee registration submitted. Please complete first-time password setup after approval.");
    } catch (error) {
      console.error("Committee registration error:", error);
      showToast("Committee registration failed. Please try again.", "error");
    } finally {
      if (memberAuth.currentUser) { try { await signOut(memberAuth); } catch (_) {} }
      b.disabled = false;
      b.innerHTML = o;
    }
  };

  $("committee-logout-btn").onclick = async () => {
    localStorage.removeItem(COMMITTEE_SESSION_KEY);
    committeeMember = null;
    try { await signOut(memberAuth); } catch (_) {}
    showCommitteeLogin();
    updateHeaderProfile();
    navigate("student");
    showToast("Committee account logged out. Sign in using your registered Gmail address.");
  };

  // ==========================================
  // STUDENT DATE FORMAT
  // ==========================================
  function formatStudentDate(
    timestamp
  ) {

    if (!timestamp)
      return "N/A";


    return new Date(
      timestamp
    ).toLocaleDateString(
      'en-GB',
      {
        day: '2-digit',
        month: 'short',
        year: 'numeric'
      }
    );

  }


  // ==========================================
  // STUDENT TIME FORMAT
  // ==========================================
  function formatStudentTime(
    timestamp
  ) {

    if (!timestamp)
      return "";


    return new Date(
      timestamp
    ).toLocaleTimeString(
      'en-US',
      {
        hour: '2-digit',
        minute: '2-digit'
      }
    );

  }


  // ==========================================
  // STUDENT PHOTO LOCAL FALLBACK
  // ==========================================
  function getLocalStudentPhoto(studentId) {
    const key = `bubtdc_student_photo_${String(studentId || "").trim()}`;
    if (!studentId) return "";
    try { return localStorage.getItem(key) || ""; } catch (_) { return ""; }
  }

  function getLocalStudentPhotoUpdatedAt(studentId) {
    const key = `bubtdc_student_photo_ts_${String(studentId || "").trim()}`;
    if (!studentId) return 0;
    try { return Number(localStorage.getItem(key) || 0); } catch (_) { return 0; }
  }

  function cacheLocalStudentPhoto(studentId, photoUrl, updatedAt = Date.now()) {
    if (!studentId || !photoUrl) return;
    try {
      const cleanId = String(studentId).trim();
      localStorage.setItem(`bubtdc_student_photo_${cleanId}`, photoUrl);
      localStorage.setItem(`bubtdc_student_photo_ts_${cleanId}`, String(updatedAt || Date.now()));
    } catch (_) {}
  }

  // ==========================================
  // SHOW STUDENT LOGIN
  // ==========================================
  function showStudentLogin() {

    studentMember = null;

    updateHeaderProfile();


    $("student-login-panel")
      .classList.remove(
        "hidden-section"
      );


    $("student-dashboard-panel")
      .classList.add(
        "hidden-section"
      );

  }


  // ==========================================
  // SHOW STUDENT DASHBOARD
  // ==========================================
  function showStudentDashboard(
    member
  ) {

    studentMember = member;

    updateHeaderProfile();


    $("student-login-panel")
      .classList.add(
        "hidden-section"
      );


    $("student-dashboard-panel")
      .classList.remove(
        "hidden-section"
      );


    // Welcome
    $("student-welcome-name")
      .innerText =
      member.name || "Student";


    // Profile photo
    const localPhoto = getLocalStudentPhoto(member.student_id);
    const localPhotoUpdatedAt = getLocalStudentPhotoUpdatedAt(member.student_id);
    const memberPhotoUpdatedAt = Number(member.photo_updated_at || 0);
    const serverPhoto = member.photo_url || member.profile_photo || member.member_photo_url || "";
    const memberPhotoUrl = (localPhoto && localPhotoUpdatedAt > memberPhotoUpdatedAt)
      ? localPhoto
      : (serverPhoto || localPhoto || "");
    if (memberPhotoUrl && (!member.photo_url || localPhotoUpdatedAt > memberPhotoUpdatedAt)) member.photo_url = memberPhotoUrl;
    if (memberPhotoUrl && !localPhoto) cacheLocalStudentPhoto(member.student_id, memberPhotoUrl, memberPhotoUpdatedAt || Date.now());
    applyStudentPhoto(memberPhotoUrl, "student-card-photo", "student-card-photo-placeholder");
    applyStudentPhoto(memberPhotoUrl, "student-photo-panel-img", "student-photo-panel-placeholder");

    // When the member record cannot be updated by the member-auth session,
    // recover the self-uploaded photo from Firebase Storage automatically.
    if (!memberPhotoUrl && member.student_id) {
      getStudentPhotoFromStorage(member.student_id).then((storagePhoto) => {
        if (!storagePhoto) return;
        member.photo_url = storagePhoto;
        member.profile_photo = storagePhoto;
        member.member_photo_url = storagePhoto;
        cacheLocalStudentPhoto(member.student_id, storagePhoto);
        applyStudentPhoto(storagePhoto, "student-card-photo", "student-card-photo-placeholder");
        applyStudentPhoto(storagePhoto, "student-photo-panel-img", "student-photo-panel-placeholder");
        updateHeaderProfile();
      }).catch(() => {});
    }


    // Digital ID Card
    $("student-card-name")
      .innerText =
      member.name || "N/A";


    $("student-card-id")
      .innerText =
      member.student_id || "N/A";


    $("student-card-dept")
      .innerText =
      member.department || "N/A";


    $("student-card-intake")
      .innerText =
      member.intake || "N/A";
// Personal Information
    $("student-name")
      .innerText =
      member.name || "N/A";


    $("student-id")
      .innerText =
      member.student_id || "N/A";


    $("student-dob")
      .innerText =
      member.dob || "N/A";


    $("student-gender")
      .innerText =
      member.gender || "N/A";


    $("student-phone")
      .innerText =
      member.phone || "N/A";


    $("student-email")
      .innerText =
      member.email || "N/A";


    // Academic Information
    $("student-department")
      .innerText =
      member.department || "N/A";


    $("student-intake")
      .innerText =
      member.intake || "N/A";


    $("student-experience")
      .innerText =
      member.experience || "N/A";


    $("student-format")
      .innerText =
      member.format || "N/A";


    $("student-tracking")
      .innerText =
      member.tracking_id
        ? "#" + member.tracking_id
        : "N/A";
// Skills
    const skills =
      Array.isArray(member.skills)
        ? member.skills
        : [];


    if (skills.length) {

      $("student-skills")
        .innerHTML =
        skills.map(skill => `

          <span
            style="
              background:rgba(10,122,184,0.08);
              color:var(--primary);
              border:1px solid rgba(10,122,184,0.25);
              padding:0.35rem 0.65rem;
              border-radius:999px;
              font-size:0.72rem;
              font-weight:600;
            "
          >
            ${escapeHTML(skill)}
          </span>

        `).join("");

    } else {

      $("student-skills")
        .innerHTML = `
          <span
            style="color:var(--text-muted);"
          >
            No skills listed.
          </span>
        `;

    }


    // Payment
    $("student-payment-method")
      .innerText =
      member.payment_method ||
      "N/A";


    $("student-payment-ref")
      .innerText =
      member.payment_ref ||
      "N/A";


    $("student-registration-date")
      .innerText =
      formatStudentDate(
        member.timestamp
      ) +
      " " +
      formatStudentTime(
        member.timestamp
      );


    // Status
    $("student-status-badge")
      .innerText =
      member.status === "Approved"
        ? "✓ APPROVED MEMBER"
        : member.status || "MEMBER";

  }


  // ==========================================
  // UNIFIED LOGIN: administrators and members
  // ==========================================
  async function findMemberRecordByAuthUid(uid) {
    const cleanUid = String(uid || "").trim();
    if (!cleanUid) return null;
    const snap = await getDocs(query(collection(memberDb, "members"), where("auth_uid", "==", cleanUid)));
    const hiddenRoles = new Set([
      HERO_SLIDE_ROLE, ADMIN_PROFILE_ROLE, GALLERY_ROLE, SITE_EDITOR_ROLE, EVENT_ROLE,
      "__existing_member_claim__", "__existing_member_claim_rejected__",
      "__committee_archive_settings__", "__system_member_serial_counter__", "__bubtdc_member_serial_counter__"
    ]);
    const matches = snap.docs.map(d => ({ id: d.id, ...d.data() })).filter(member => {
      const role = String(member.role || "").trim();
      const roleLower = role.toLowerCase();
      if (member.auth_uid !== cleanUid) return false;
      if (hiddenRoles.has(role) || role.startsWith("__")) return false;
      if (member.committee_archive === true || member.committee_term_placeholder === true) return false;
      return !role || ["member", "general member", "existing member", "committee"].includes(roleLower);
    });
    matches.sort((a, b) => {
      const approvedA = String(a.status || "").toLowerCase() === "approved" ? 1 : 0;
      const approvedB = String(b.status || "").toLowerCase() === "approved" ? 1 : 0;
      return approvedB - approvedA || (Number(b.timestamp) || 0) - (Number(a.timestamp) || 0);
    });
    return matches[0] || null;
  }

  async function loginStudent(email, password) {
    const cleanEmail = String(email || "").trim().toLowerCase();
    const cleanPassword = String(password || "");
    if (!cleanEmail || !cleanPassword) {
      showToast("Please enter your registered Gmail address and password.", "error");
      return;
    }
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(cleanEmail)) {
      showToast("Enter a valid Gmail/email address.", "error");
      return;
    }

    try {
      if (memberAuth.currentUser) await signOut(memberAuth);
      if (auth.currentUser) await signOut(auth);

      // Admin accounts authenticate against the primary Auth app and must pass
      // the Firestore admins/{uid} allowlist before the dashboard can open.
      let adminAuthError = null;
      try {
        try { sessionStorage.setItem(ADMIN_FRESH_LOGIN_KEY, '1'); } catch (_) {}
        const adminCredential = await signInWithEmailAndPassword(auth, cleanEmail, cleanPassword);
        const authorizedAdmin = typeof window.__bubtdcAdminStateSync === "function"
          ? await window.__bubtdcAdminStateSync(adminCredential.user)
          : false;
        if (authorizedAdmin) {
          localStorage.removeItem(STUDENT_SESSION_KEY);
          localStorage.removeItem(COMMITTEE_SESSION_KEY);
          studentMember = null;
          committeeMember = null;
          if (window.BUBTDCRouter?.completeLogin) {
            await window.BUBTDCRouter.completeLogin("admin");
          } else {
            window.navigate("admin");
          }
          showToast("Administrator login successful!");
          return;
        }
        try { sessionStorage.removeItem(ADMIN_FRESH_LOGIN_KEY); } catch (_) {}
        await signOut(auth);
        adminAuthError = Object.assign(new Error("This account is not an administrator."), { code: "app/not-admin" });
      } catch (error) {
        try { sessionStorage.removeItem(ADMIN_FRESH_LOGIN_KEY); } catch (_) {}
        adminAuthError = error;
        if (auth.currentUser) { try { await signOut(auth); } catch (_) {} }
        const retryable = ["auth/invalid-credential", "auth/wrong-password", "auth/user-not-found", "auth/invalid-email"].includes(error?.code);
        if (!retryable && error?.code !== "app/not-admin") throw error;
      }

      // Member authentication uses its own Firebase app + Firestore instance.
      // The lookup is by the authenticated UID, never by publicly listing emails.
      const credential = await signInWithEmailAndPassword(memberAuth, cleanEmail, cleanPassword);
      const member = await findMemberRecordByAuthUid(credential.user.uid);
      if (!member) {
        await signOut(memberAuth);
        if (adminAuthError?.code === "app/not-admin") {
          const check = window.__bubtdcAdminLastCheck || {};
          const project = check.projectId || "the configured Firebase project";
          const path = check.documentPath || `admins/${credential.user.uid}`;
          if (check.reason === "registry-document-not-found") {
            throw new Error(`Firebase accepted your Gmail and password, but ${path} was not found in project ${project}. Create the document using this exact Firebase Auth UID as its Document ID.`);
          }
          if (check.reason === "email-mismatch") {
            throw new Error(`The Admin document ${path} exists, but its email field does not match the signed-in Firebase Authentication email (${credential.user.email}). Update the email field to the exact Auth email.`);
          }
          if (check.reason === "role-mismatch") {
            throw new Error(`The Admin document ${path} exists, but role is "${check.role || "missing"}". Set role to the string admin.`);
          }
          if (check.reason === "inactive-admin-record") {
            throw new Error(`The Admin document ${path} exists, but active is not Boolean true. Set active to true using the Boolean type.`);
          }
          if (check.reason === "registry-read-permission-denied") {
            throw new Error(`Firestore denied reading ${path} in project ${project}. Publish the rule allowing a signed-in user to get only admins/{their own UID}.`);
          }
          if (check.reason === "admin-session-epoch-mismatch") {
            throw new Error("Firebase verified your administrator access, but an old Logout from All Devices session marker blocked this browser. The updated build fixes fresh-login handling. Deploy it, then sign in again.");
          }
          throw new Error(`Firebase accepted your Gmail and password, but Admin verification failed (${check.reason || "unknown reason"}) for ${path} in project ${project}. Check the document ID, email, role and Boolean active field.`);
        }
        throw new Error("No membership profile is linked to this Gmail. Use the registered Gmail or contact the club administration.");
      }

      const role = String(member.role || "").trim().toLowerCase() === "committee" ? "committee" : "student";
      if (member.auth_uid !== credential.user.uid) {
        await signOut(memberAuth);
        throw new Error("This account is not linked to the selected membership profile. Please contact the club administration.");
      }

      const status = String(member.status || "").trim().toLowerCase();
      if (status !== "approved") {
        await signOut(memberAuth);
        throw new Error(status === "rejected"
          ? "This membership application was not approved. Please contact the club administration."
          : "Your membership is awaiting administrator approval. You can sign in after it is approved.");
      }

      localStorage.removeItem(STUDENT_SESSION_KEY);
      localStorage.removeItem(COMMITTEE_SESSION_KEY);
      if (role === "committee") {
        committeeMember = member;
        studentMember = null;
        localStorage.setItem(COMMITTEE_SESSION_KEY, member.id);
        showCommitteeDashboard(member);
        if (window.BUBTDCRouter?.completeLogin) {
          await window.BUBTDCRouter.completeLogin("committee");
        } else {
          window.navigate("committee-portal");
        }
      } else {
        committeeMember = null;
        localStorage.setItem(STUDENT_SESSION_KEY, member.id);
        showStudentDashboard(member);
        if (window.BUBTDCRouter?.completeLogin) {
          await window.BUBTDCRouter.completeLogin("student");
        } else {
          window.navigate("student");
        }
      }
      showToast("Login successful!");
    } catch (error) {
      console.error("Unified login error:", error);
      const code = String(error?.code || "");
      const message = code === "auth/invalid-email"
        ? "Enter a valid Gmail/email address."
        : code === "auth/operation-not-allowed"
          ? "Email/password sign-in is not enabled in Firebase Authentication."
          : code === "auth/unauthorized-domain"
            ? "This Vercel domain is not authorized in Firebase Authentication settings."
            : code === "auth/too-many-requests"
              ? "Too many login attempts. Please wait a moment and try again."
              : code === "auth/network-request-failed"
                ? "Network error. Check your internet connection and try again."
                : code.includes("permission-denied")
                  ? "Firebase blocked access to this member profile. Check the member-owner Firestore Rules."
                  : (error?.message || "Unable to sign in. Please check your details and try again.");
      showToast(message, "error");
      if (memberAuth.currentUser) { try { await signOut(memberAuth); } catch (_) {} }
      if (auth.currentUser && !isAdmin) { try { await signOut(auth); } catch (_) {} }
    }
  }

  // ==========================================
  // RESTORE STUDENT SESSION
  // ==========================================
  async function restoreStudentSession() {
    if (localStorage.getItem(COMMITTEE_SESSION_KEY)) {
      await restoreCommitteeSession();
      if (committeeMember) {
        window.navigate("committee-portal");
        return;
      }
    }
    const savedDocId = localStorage.getItem(STUDENT_SESSION_KEY);
    if (!savedDocId) { showStudentLogin(); return; }
    try {
      const memberSnap = await getDoc(doc(memberDb, "members", savedDocId));
      if (!memberSnap.exists()) {
        localStorage.removeItem(STUDENT_SESSION_KEY);
        showStudentLogin();
        return;
      }
      const member = { id: memberSnap.id, ...memberSnap.data() };
      if (member.status !== "Approved" || !memberAuth.currentUser || (member.auth_uid && memberAuth.currentUser.uid !== member.auth_uid)) {
        localStorage.removeItem(STUDENT_SESSION_KEY);
        if (memberAuth.currentUser) await signOut(memberAuth);
        showStudentLogin();
        return;
      }
      showStudentDashboard(member);
    } catch (error) {
      console.error("Session restore error:", error);
      localStorage.removeItem(STUDENT_SESSION_KEY);
      showStudentLogin();
    }
  }

  window.studentRestoreSession = restoreStudentSession;
  window.studentShowLogin = showStudentLogin;

  $("student-login-form").onsubmit = async (e) => {
    e.preventDefault();
    const btn = $("student-login-btn");
    const originalText = btn.innerHTML;
    btn.disabled = true;
    btn.innerHTML = '<span class="btn-spinner" aria-hidden="true"></span> Signing in...';
    try {
      await loginStudent($("student-login-email").value, $("student-login-password").value);
    } finally {
      btn.disabled = false;
      btn.innerHTML = originalText;
    }
  };

  $("student-setup-password").onclick = () => openMemberPasswordModal("all");

  // ==========================================
  // STUDENT PHOTO UPDATE
  // ==========================================
  $("student-photo-input")
    .addEventListener(
      "change",
      (e) => {
        const file = e.target.files?.[0];

        if (file) {
          previewPhoto(
            file,
            "student-photo-panel-img",
            "student-photo-panel-placeholder"
          );
        }
      }
    );


  $("student-photo-save-btn")
    .onclick = async () => {

      if (!studentMember?.id) {
        showToast(
          "Please login again before updating your photo.",
          "error"
        );
        return;
      }

      const file =
        $("student-photo-input")?.files?.[0];

      if (!file || !validatePhotoFile(file))
        return;

      const btn =
        $("student-photo-save-btn");

      const originalText =
        btn.innerHTML;

      btn.disabled = true;
      btn.innerHTML = `
        <i class="fa-solid fa-circle-notch fa-spin" style="margin-right:6px;"></i>
        Uploading...
      `;

      try {

        const uploadResult = await uploadStudentProfilePhoto(file, studentMember);
        const photoUrl = uploadResult?.url || uploadResult?.dataUrl || "";
        if (!photoUrl) throw new Error("Photo could not be prepared.");

        const now = Date.now();
        let documentSaved = false;

        // Try the smallest possible Firestore updates first. This works with
        // field-level security rules that allow members to change only their
        // own photo field. A timeout prevents the button from staying stuck.
        const memberRef = doc(memberDb, "members", studentMember.id);
        const photoFields = ["photo_url", "profile_photo", "member_photo_url"];
        for (const field of photoFields) {
          if (documentSaved) break;
          try {
            await Promise.race([
              updateDoc(memberRef, { [field]: photoUrl, photo_updated_at: now }),
              new Promise((_, reject) => setTimeout(() => reject(new Error("Photo save timed out")), 10000))
            ]);
            documentSaved = true;
          } catch (dbError) {
            console.warn(`Student self photo update failed for ${field}:`, dbError);
          }
        }

        studentMember = {
          ...studentMember,
          photo_url: photoUrl,
          profile_photo: photoUrl,
          member_photo_url: photoUrl,
          photo_updated_at: now,
          photo_storage_path: uploadResult?.storagePath || ""
        };

        cacheLocalStudentPhoto(studentMember.student_id, photoUrl, now);
        updateHeaderProfile();
        applyStudentPhoto(photoUrl, "student-card-photo", "student-card-photo-placeholder");
        applyStudentPhoto(photoUrl, "student-photo-panel-img", "student-photo-panel-placeholder");

        $("student-photo-input").value = "";

        showToast(documentSaved
          ? "Profile photo updated successfully!"
          : "Profile photo updated successfully on this device. Cloud sync is unavailable for this account right now.",
          "success");

      } catch (error) {

        console.error("Student photo update error:", error);
        showToast(error?.message || "Photo upload failed. Please try again.", "error");

      } finally {

        btn.disabled = false;
        btn.innerHTML = originalText;

      }

    };


  // ==========================================
  // STUDENT LOGOUT / SWITCH ACCOUNT
  // ==========================================
  $("student-switch-account")
    .onclick = () => {

      localStorage.removeItem(
        STUDENT_SESSION_KEY
      );


      $("student-login-form")
        .reset();


      showStudentLogin();


      showToast(
        "Logged out. You can login with another account."
      );

    };


  // Load editable website settings for all visitors.
  loadSiteSettings();

  // Admin website editor
  $('admin-profile-photo-input')?.addEventListener('change', () => {
    const file = $('admin-profile-photo-input')?.files?.[0];
    const saveBtn = $('save-admin-profile-photo');
    const status = $('admin-profile-photo-status');
    if (file) {
      if (!['image/jpeg','image/png','image/webp'].includes(file.type) || file.size > 5 * 1024 * 1024) {
        showToast('Choose a JPG, PNG or WEBP photo up to 5 MB.', 'error');
        $('admin-profile-photo-input').value = '';
        if (saveBtn) saveBtn.style.display = 'none';
        return;
      }
      const preview = URL.createObjectURL(file);
      const img = $('admin-profile-photo-preview');
      const placeholder = $('admin-profile-photo-placeholder');
      if (img) {
        img.onload = () => URL.revokeObjectURL(preview);
        img.src = preview;
        img.style.display = 'block';
        if (placeholder) placeholder.style.display = 'none';
      }
      if (saveBtn) saveBtn.style.display = 'inline-flex';
      if (status) status.textContent = 'Ready to save this profile photo.';
    }
  });

  $('save-admin-profile-photo')?.addEventListener('click', async () => {
    if (!isAdmin || !auth.currentUser) {
      showToast('Please sign in as admin first.', 'error');
      return;
    }
    const file = $('admin-profile-photo-input')?.files?.[0];
    if (!file) return;
    const btn = $('save-admin-profile-photo');
    const original = btn.innerHTML;
    try {
      btn.disabled = true;
      btn.innerHTML = '<i class="fa-solid fa-spinner fa-spin"></i> Saving...';
      const photoUrl = await optimizeAdminProfilePhoto(file);
      const uid = auth.currentUser.uid;
      const now = Date.now();
      const adminProfileDoc = doc(db, 'members', `${ADMIN_PROFILE_DOC_PREFIX}${uid}`);
      const adminProfileData = {
        role: ADMIN_PROFILE_ROLE,
        admin_uid: uid,
        email: auth.currentUser.email || '',
        photo_url: photoUrl,
        timestamp: now,
        updated_at: now
      };

      let saved = false;

      // Preferred path: keep the admin profile in the existing members collection,
      // which is already used by the admin-controlled member system.
      try {
        await setDoc(adminProfileDoc, adminProfileData, { merge: true });
        saved = true;
      } catch (memberSaveError) {
        console.warn('Admin profile member-document save failed:', memberSaveError);
      }

      // Backward-compatible fallback for projects whose rules allow siteSettings.
      if (!saved) {
        try {
          const profileMap = { ...(siteSettings.admin_profile_photos || {}), [uid]: photoUrl };
          await setDoc(doc(db, 'siteSettings', 'general'), {
            admin_profile_photos: profileMap,
            updated_at: now
          }, { merge: true });
          siteSettings = { ...siteSettings, admin_profile_photos: profileMap };
          saved = true;
        } catch (settingsSaveError) {
          console.warn('Admin profile siteSettings save failed:', settingsSaveError);
        }
      }

      if (!saved) throw new Error('Admin profile photo could not be saved. Please check Firestore permissions for the admin profile document.');

      adminProfileCache[uid] = photoUrl;
      try { localStorage.setItem(`bubtdc_admin_photo_${uid}`, photoUrl); } catch (_) {}
      $('admin-profile-photo-input').value = '';
      applyAdminProfilePhoto(photoUrl);
      updateHeaderProfile();
      showToast('Admin profile photo updated successfully!');
    } catch (e) {
      console.error('Admin profile photo save failed:', e);
      showToast(e?.message || 'Unable to save admin profile photo.', 'error');
    } finally {
      btn.disabled = false;
      btn.innerHTML = original;
    }
  });

  $('remove-admin-profile-photo')?.addEventListener('click', async () => {
    if (!isAdmin || !auth.currentUser) return;
    if (!confirm('Remove your administrator profile photo?')) return;
    const btn = $('remove-admin-profile-photo');
    const original = btn.innerHTML;
    try {
      btn.disabled = true;
      btn.innerHTML = '<i class="fa-solid fa-spinner fa-spin"></i> Removing...';
      const uid = auth.currentUser.uid;
      const now = Date.now();
      let removed = false;

      try {
        await setDoc(doc(db, 'members', `${ADMIN_PROFILE_DOC_PREFIX}${uid}`), {
          role: ADMIN_PROFILE_ROLE,
          admin_uid: uid,
          email: auth.currentUser.email || '',
          photo_url: '',
          updated_at: now
        }, { merge: true });
        removed = true;
      } catch (memberRemoveError) {
        console.warn('Admin profile member-document removal failed:', memberRemoveError);
      }

      if (!removed) {
        try {
          const profileMap = { ...(siteSettings.admin_profile_photos || {}) };
          delete profileMap[uid];
          await setDoc(doc(db, 'siteSettings', 'general'), {
            admin_profile_photos: profileMap,
            updated_at: now
          }, { merge: true });
          siteSettings = { ...siteSettings, admin_profile_photos: profileMap };
          removed = true;
        } catch (settingsRemoveError) {
          console.warn('Admin profile siteSettings removal failed:', settingsRemoveError);
        }
      }

      if (!removed) throw new Error('Admin profile photo could not be removed.');

      delete adminProfileCache[uid];
      try { localStorage.removeItem(`bubtdc_admin_photo_${uid}`); } catch (_) {}
      $('admin-profile-photo-input').value = '';
      applyAdminProfilePhoto('');
      updateHeaderProfile();
      showToast('Admin profile photo removed.');
    } catch (e) {
      console.error('Admin profile photo removal failed:', e);
      showToast('Unable to remove admin profile photo.', 'error');
    } finally {
      btn.disabled = false;
      btn.innerHTML = original;
    }
  });

  // Website Settings save actions are bound with the announcement manager below.

  $('admin-registration-open').addEventListener('change', () => {
    $('registration-state-label').textContent = $('admin-registration-open').checked ? 'Open — students can register' : 'Closed — new registrations are blocked';
  });


  $('admin-hero-images')?.addEventListener('change', (e) => {
    const files = Array.from(e.target.files || []);
    const counter = $('admin-hero-image-count');
    const uploader = $('upload-hero-images');

    if (counter) {
      counter.textContent = files.length
        ? `${files.length} photo${files.length > 1 ? 's' : ''} selected`
        : 'No new photos selected';
    }

    if (uploader) {
      uploader.style.display = files.length ? 'inline-flex' : 'none';
    }
  });


  $('upload-hero-images')?.addEventListener('click', () => {
    uploadHeroImages($('admin-hero-images')?.files || []);
  });

  // ==========================================
  // PAYMENT METHOD TOGGLE
  // ==========================================
  function syncPaymentSelectionUI() {
    document.querySelectorAll(".pay-card").forEach(card => {
      const input=card.querySelector('input[name="payment_method"]');
      if(input) card.classList.toggle("selected", !!input.checked);
    });
  }

  document
    .querySelectorAll(
      'input[name="payment_method"]'
    )
    .forEach(r => {

      r.addEventListener(
        'change',
        (e) => {

          const refInput =
            $("reg-payment-ref");


          const bkashInst =
            $("bkash-instruction");


          $("payment-label")
            .innerText =
            e.target.value === "Cash"
              ? "Reference Code"
              : "Transaction ID (TrxID)";


          if (
            e.target.value ===
            "Cash"
          ) {

            refInput.placeholder =
              "Enter your reference code";


            refInput.removeAttribute(
              "pattern"
            );

            refInput.removeAttribute(
              "title"
            );

            refInput.removeAttribute(
              "minlength"
            );

            refInput.removeAttribute(
              "maxlength"
            );


            bkashInst.style.display =
              "none";

          } else {

            refInput.placeholder =
              "e.g. 8J5KL2MN0";


            refInput.setAttribute(
              "pattern",
              "^[A-Za-z0-9]{8,15}$"
            );


            refInput.setAttribute(
              "title",
              "Invalid Transaction ID! Please enter a valid 8-15 character alphanumeric TrxID without spaces."
            );


            refInput.setAttribute(
              "minlength",
              "8"
            );


            refInput.setAttribute(
              "maxlength",
              "15"
            );


            bkashInst.style.display = e.target.value === "bKash" ? "block" : "none";

          }

        }
      );

    });


  // ==========================================
  // COMMITTEE ADMIN DATA
  // ==========================================
  function renderCommitteeApplications(){
    const approved=committeeList.filter(m=>m.status==="Approved").length;
    const pending=committeeList.filter(m=>m.status==="Pending").length;
    if ($("committee-approved-count")) $("committee-approved-count").textContent=approved;
    if ($("committee-pending-count")) $("committee-pending-count").textContent=pending;
    const body=$("committee-table-body"); if(!body)return;
    if(!committeeList.length){body.innerHTML='<tr><td colspan="6" style="padding:2rem;text-align:center;color:var(--text-muted);">No committee registrations yet.</td></tr>';return;}
    body.innerHTML=[...committeeList].sort((a,b)=>(Number(b.timestamp)||0)-(Number(a.timestamp)||0)).map(m=>{
      const st=m.status||"Pending"; const cls=st==="Approved"?"committee-status-approved":(st==="Rejected"?"committee-status-rejected":"committee-status-pending");
      const actions=st==="Approved"?`<div class="committee-action-row"><button class="committee-action reject committee-action-btn" data-id="${escapeHTML(m.id)}" data-action="reject"><i class="fa-solid fa-ban"></i> Revoke</button><button class="committee-action delete committee-action-btn" data-id="${escapeHTML(m.id)}" data-action="delete"><i class="fa-solid fa-trash"></i></button></div>`:`<div class="committee-action-row"><button class="committee-action approve committee-action-btn" data-id="${escapeHTML(m.id)}" data-action="approve"><i class="fa-solid fa-check"></i> Approve</button><button class="committee-action reject committee-action-btn" data-id="${escapeHTML(m.id)}" data-action="reject"><i class="fa-solid fa-xmark"></i> Reject</button><button class="committee-action delete committee-action-btn" data-id="${escapeHTML(m.id)}" data-action="delete"><i class="fa-solid fa-trash"></i></button></div>`;
      return `<tr><td><div style="font-weight:700;color:var(--text-main);">${escapeHTML(m.name||"Unnamed")}</div><div style="font-size:.68rem;color:var(--text-muted);font-family:Inter,sans-serif;font-variant-numeric:tabular-nums;">ID: ${escapeHTML(m.student_id||"—")}</div></td><td><div style="font-weight:700;color:var(--primary);font-size:.78rem;">${escapeHTML(m.position||"Committee")}</div><div style="font-size:.68rem;color:var(--text-muted);">${escapeHTML(m.term||"—")}</div></td><td><div style="font-size:.78rem;color:var(--text-main);">${escapeHTML(m.department||"—")}</div><div style="font-size:.68rem;color:var(--text-muted);">Intake ${escapeHTML(m.intake||"—")}</div></td><td><div style="font-size:.75rem;color:var(--text-main);">${escapeHTML(m.phone||"—")}</div><div style="font-size:.68rem;color:var(--text-muted);word-break:break-word;">${escapeHTML(m.email||"—")}</div></td><td><span class="committee-table-status ${cls}"><i class="fa-solid ${st==="Approved"?"fa-circle-check":(st==="Rejected"?"fa-circle-xmark":"fa-hourglass-half")}"></i> ${escapeHTML(st)}</span></td><td style="text-align:center;">${actions}</td></tr>`;
    }).join("");
  }
  async function committeeAction(id,action){
    if(!isAdmin||!id)return; const ref=doc(db,"members",id);
    try{
      if(action==="delete"){if(!confirm("Delete this committee registration permanently?"))return;await deleteDoc(ref);showToast("Committee registration deleted.");}
      else if(action==="approve"){await updateDoc(ref,{status:"Approved",approved_at:Date.now(),approved_by:auth.currentUser?.email||"Admin"});showToast("Committee profile approved successfully!");}
      else if(action==="reject"){await updateDoc(ref,{status:"Rejected",rejected_at:Date.now(),rejected_by:auth.currentUser?.email||"Admin"});showToast("Committee profile marked as rejected.");}
    }catch(e){console.error("Committee action failed:",e);showToast("Unable to update committee application.","error");}
  }
  function bindCommitteeAdminActions(){ $("committee-table-body")?.addEventListener("click",e=>{const b=e.target.closest(".committee-action-btn");if(b)committeeAction(b.dataset.id,b.dataset.action);}); }
  function loadCommitteeData(){
    if(unsubCommittee)unsubCommittee();
    unsubCommittee=onSnapshot(query(collection(db,"members"),orderBy("timestamp","desc")),snap=>{
      committeeList=snap.docs.map(d=>({id:d.id,...d.data()})).filter(m=>m.role==="Committee");
      renderCommitteeApplications();
      if(committeeMember?.id){
        const fresh=committeeList.find(m=>m.id===committeeMember.id);
        if(fresh) showCommitteeDashboard(fresh);
      }
    });
  }

  $("committee-reg-photo")
    .addEventListener("change", (e) => {
      const file = e.target.files?.[0];
      if (file) {
        previewPhoto(file, "committee-registration-photo-preview-img", "committee-registration-photo-placeholder");
      }
    });

  // ==========================================
  // MEMBER PASSWORD MODAL / TOGGLES
  // ==========================================
  bindPasswordToggles();

  document.addEventListener("click", (event) => {
    const toggle = event.target.closest?.(".password-toggle");
    if (!toggle || toggle.dataset.bound === "1") return;
    toggle.dataset.bound = "1";
    const input = $(toggle.dataset.passwordTarget);
    if (!input) return;
    const makeVisible = input.type === "password";
    input.type = makeVisible ? "text" : "password";
    toggle.setAttribute("aria-label", makeVisible ? "Hide password" : "Show password");
    const icon = toggle.querySelector("i");
    if (icon) icon.className = makeVisible ? "fa-solid fa-eye-slash" : "fa-solid fa-eye";
  });

  $("close-member-password-modal")?.addEventListener("click", closeMemberPasswordModal);
  $("member-password-modal")?.addEventListener("click", (e) => {
    if (e.target === $("member-password-modal")) closeMemberPasswordModal();
  });
  $("member-password-form")?.addEventListener("submit", async (e) => {
    e.preventDefault();
    const btn = $("member-password-submit");
    const original = btn.innerHTML;
    const role = $("member-password-role").value || "student";
    const id = $("member-password-student-id").value;
    const phone = $("member-password-phone").value;
    const pass = $("member-password-new").value;
    const confirmPass = $("member-password-confirm").value;
    if (!validateMemberPassword(pass, confirmPass)) return;
    btn.disabled = true;
    btn.innerHTML = '<i class="fa-solid fa-circle-notch fa-spin"></i> Creating...';
    try {
      await activateExistingMemberPassword(id, phone, pass, role);
    } finally {
      btn.disabled = false;
      btn.innerHTML = original;
    }
  });

  // Ensure every password field in the page has a professional show/hide control.
  document.querySelectorAll('input[type="password"]').forEach((input) => {
    if (!input.id || input.dataset.passwordPrepared === "1") return;
    input.dataset.passwordPrepared = "1";
    if (input.closest('.admin-public-password-input-wrap')) return;
    if (input.closest('.password-field-wrap')) return;
    const wrap = document.createElement('div');
    wrap.className = 'password-field-wrap';
    input.parentNode.insertBefore(wrap, input);
    wrap.appendChild(input);
    const toggle = document.createElement('button');
    toggle.type = 'button';
    toggle.className = 'password-toggle';
    toggle.dataset.passwordTarget = input.id;
    toggle.setAttribute('aria-label', 'Show password');
    toggle.innerHTML = '<i class="fa-solid fa-eye"></i>';
    wrap.appendChild(toggle);
  });
  bindPasswordToggles();

  // Member accounts use a separate Firebase Auth app, so member logins
  // never open the admin dashboard.

  // ==========================================
  // ADMIN AUTH STATE
  // ==========================================
  let resolveInitialAdminAuth = null;
  let initialAdminAuthResolved = false;
  window.__bubtdcAdminAuthReady = new Promise(resolve => {
    resolveInitialAdminAuth = resolve;
  });
  window.__bubtdcAdminAuthReadyFlag = false;
  onAuthStateChanged(
    auth,
    async (user) => {
      try {
      let authorizedAdmin = false;
      try {
        authorizedAdmin = typeof window.__bubtdcAdminStateSync === 'function'
          ? await window.__bubtdcAdminStateSync(user)
          : false;
      } catch (authzError) {
        console.error('Administrator database authorization could not be completed:', authzError?.code || authzError);
        const status = $('admin-auth-status');
        if (status) {
          status.textContent = authzError?.message || 'Could not verify administrator access in Firestore. Check the BUBTDC Admin Rules setup.';
          status.style.display = 'block';
          status.style.borderColor = 'rgba(239,68,68,.22)';
          status.style.background = 'rgba(239,68,68,.08)';
          status.style.color = '#fca5a5';
        }
        $('admin-login')?.classList.remove('hidden-section');
        $('admin-dashboard')?.classList.add('hidden-section');
        return;
      }

      if (user && !authorizedAdmin) {
        // Fail closed: do not initialize or render private administrator data.
        $("admin-login")?.classList.remove("hidden-section");
        $("admin-dashboard")?.classList.add("hidden-section");
        return;
      }

      if (user && authorizedAdmin) {
        void seedStudentIdRegistryFromExistingMembers();
        // One authorized administrator session publishes safe public projections
        // from existing private source records. Anonymous visitors read only these
        // allowlisted projections, never the private members collection.
        void Promise.allSettled([
          loadSiteSettings(),
          loadEvents(),
          (async () => {
            await ensureCommitteeArchiveSeeded();
            await loadCommitteeArchiveData();
          })()
        ]).then(results => {
          results.forEach((result, index) => {
            if (result.status === 'rejected') console.warn('Public content refresh task failed:', index, result.reason?.code || result.reason);
          });
        });

        // Only an authorized database-registered administrator may open the dashboard.
        $("admin-login")?.classList.add("hidden-section");
        $("admin-dashboard")?.classList.remove("hidden-section");

        // Event records may finish loading before the Firebase admin session is
        // verified. Re-render now that the authorized dashboard is available so
        // the Events table cannot remain stuck on its initial Loading row.
        renderAdminEvents();

        try {
          const adminEmailEl = $("current-admin-email");
          if (adminEmailEl) adminEmailEl.textContent = user.email || user.uid || 'Firebase Admin';
          const aTicker = $("admin-site-ticker");
          const aTitle = $("admin-site-hero-title");
          const aSub = $("admin-site-hero-subtitle");
          const aDesc = $("admin-site-hero-desc");
          const aReg = $("admin-registration-open");
          if (aTicker) aTicker.value = siteSettings.ticker_message || '';
          if (aTitle) aTitle.value = siteSettings.hero_title || '';
          if (aSub) aSub.value = siteSettings.hero_subtitle || '';
          if (aDesc) aDesc.value = siteSettings.hero_desc || '';
          if (aReg) aReg.checked = !!siteSettings.registration_enabled;
          applySiteSettings();
          updateHeaderProfile();
        } catch (uiError) {
          console.warn('Admin dashboard UI initialization warning:', uiError);
        }

        Promise.resolve().then(async () => {
          try {
            const [adminPhoto, linkedMember] = await Promise.all([
              Promise.race([
                loadAdminProfilePhoto(user.uid),
                new Promise(resolve => setTimeout(() => resolve(''), 3500))
              ]),
              findAdminMembershipRecord(user)
            ]);
            applyAdminProfilePhoto(adminPhoto || getAdminPhotoUrl());
            window.__bubtdcAdminMemberRecord = linkedMember || null;
            const profileData = {
              admin: {
                name: linkedMember?.name || user.displayName || 'Administrator',
                email: user.email || 'Not available',
                phone: user.phoneNumber || '',
                uid: user.uid || '',
                emailVerified: !!user.emailVerified,
                provider: (user.providerData || []).map(provider => provider.providerId === 'password' ? 'Email & Password' : provider.providerId).join(', ') || 'Firebase Auth',
                created: adminSessionFormatDate(user.metadata?.creationTime ? Date.parse(user.metadata.creationTime) : 0),
                lastSignIn: adminSessionFormatDate(user.metadata?.lastSignInTime ? Date.parse(user.metadata.lastSignInTime) : 0),
                website: window.location.host || window.location.origin || 'This website'
              },
              member: linkedMember || null,
              adminPhoto: adminPhoto || getAdminPhotoUrl()
            };
            window.__bubtdcAdminWebsiteProfileData = profileData;
            window.bubtdcAdminWebsiteProfile?.renderProfile?.(profileData);
            updateHeaderProfile();
          } catch (profileError) {
            console.warn('Admin website profile load skipped:', profileError);
            const profileData = { admin: { name: user.displayName || 'Administrator', email: user.email || 'Not available', phone: user.phoneNumber || '', uid: user.uid || '', emailVerified: !!user.emailVerified, provider: (user.providerData || []).map(provider => provider.providerId === 'password' ? 'Email & Password' : provider.providerId).join(', ') || 'Firebase Auth', created: adminSessionFormatDate(user.metadata?.creationTime ? Date.parse(user.metadata.creationTime) : 0), lastSignIn: adminSessionFormatDate(user.metadata?.lastSignInTime ? Date.parse(user.metadata.lastSignInTime) : 0), website: window.location.host || window.location.origin || 'This website' }, member: null, adminPhoto: getAdminPhotoUrl() };
            window.__bubtdcAdminWebsiteProfileData = profileData;
            window.bubtdcAdminWebsiteProfile?.renderProfile?.(profileData);
          }
          try { ensureHeroDefaultsAreEditable(); } catch (heroError) { console.warn('Hero defaults setup skipped:', heroError); }
        });
try { loadAdminData(); } catch (e) { console.error('Admin member data load failed:', e); showToast(e?.message || 'Could not load member records.', 'error'); }
        try { loadCommitteeData(); } catch (e) { console.warn('Committee data load skipped:', e); }

      } else {

        window.__bubtdcAdminMemberRecord = null;
        window.__bubtdcAdminWebsiteProfileData = null;
        if (document.getElementById('view-admin-profile')?.classList.contains('active-view')) {
          window.navigate?.('admin');
        }
        updateHeaderProfile();

        $("admin-login")
          .classList.remove(
            "hidden-section"
          );


        $("admin-dashboard")
          .classList.add(
            "hidden-section"
          );

      }
      } catch (adminAuthInitError) {
        console.error('Administrator authentication state initialization failed:', adminAuthInitError);
        window.__bubtdcAdminAuthenticated = false;
      } finally {
        window.__bubtdcAdminAuthReadyFlag = true;
        if (!initialAdminAuthResolved) {
          initialAdminAuthResolved = true;
          try { resolveInitialAdminAuth?.(!!window.__bubtdcAdminAuthenticated); } catch (_) {}
        }
        window.dispatchEvent(new CustomEvent('bubtdc:admin-auth-ready', {
          detail: { authorized: !!window.__bubtdcAdminAuthenticated }
        }));
      }
    }
  );


  // ==========================================
  // ADMIN LOGOUT
  // ==========================================
  // ==========================================
  // BIND HEADER PROFILE
  // ==========================================
  bindHeaderProfileMenu();
  bindCommitteeAdminActions();


  $("btn-logout")
    .onclick = () => {

      (window.bubtdcAdminSignOutCurrent ? window.bubtdcAdminSignOutCurrent() : signOut(auth))
        .then(() => {

          showToast(
            "Logged out successfully"
          );


          $("admin-pass")
            .value = "";

        });

    };


  // ==========================================
  // REGISTRATION PHOTO PREVIEW
  // ==========================================
  $("reg-photo")
    .addEventListener(
      "change",
      (e) => {
        const file = e.target.files?.[0];
        if (file) {
          previewPhoto(
            file,
            "registration-photo-preview-img",
            "registration-photo-placeholder"
          );
        }
      }
    );


  // ==========================================
  // REGISTRATION
  // ==========================================
  $("registration-form")
    .onsubmit = async (e) => {

      e.preventDefault();


      const btn =
        $("btn-submit");


      const origText =
        btn.innerHTML;


      btn.innerHTML = `
        <i class="fa-solid fa-circle-notch fa-spin"></i>
        Processing...
      `;


      btn.disabled = true;


      const skills =
        Array.from(
          document.querySelectorAll(
            'input[name="skills"]:checked'
          )
        )
        .map(
          c => c.value
        );


      if (!skills.length) {

        showToast(
          "Please select at least one skill",
          "error"
        );


        btn.disabled = false;

        btn.innerHTML =
          origText;

        return;

      }


      let pMethod =
        "Cash";


      document
        .querySelectorAll(
          'input[name="payment_method"]'
        )
        .forEach(r => {

          if (r.checked)
            pMethod =
              r.value;

        });


      let paymentRef =
        $("reg-payment-ref")
          .value
          .trim();

      const accountPassword = $("reg-password").value;
      const accountPasswordConfirm = $("reg-password-confirm").value;
      if (!validateMemberPassword(accountPassword, accountPasswordConfirm)) {
        btn.disabled = false;
        btn.innerHTML = origText;
        return;
      }


      // ======================================
      // STRICT BKASH VALIDATION
      // ======================================
      if (
        pMethod === "bKash" || pMethod === "Nagad"
      ) {

        const trxIdRegex =
          /^[A-Za-z0-9]{8,15}$/;


        if (
          !trxIdRegex.test(
            paymentRef
          )
        ) {

          showToast(
            "Invalid Transaction ID! Name or spaces are not allowed.",
            "error"
          );


          btn.disabled = false;

          btn.innerHTML =
            origText;

          return;

        }


        paymentRef =
          paymentRef.toUpperCase();

      }


      try {

        const rawStudentId = $("reg-studentid").value.trim();
        if (!/^[A-Za-z0-9._-]{3,32}$/.test(rawStudentId)) {
          showToast("Student ID may contain only letters, numbers, dots, underscores or hyphens.", "error");
          btn.disabled = false;
          btn.innerHTML = origText;
          return;
        }
        // Only the non-sensitive student-ID registry is publicly readable.
        // The private members collection is never queried by public visitors.
        const existingIndex = await getDoc(doc(memberDb, "studentIdRegistry", rawStudentId));
        if (existingIndex.exists()) {
          showToast("Student ID already registered!", "error");
          btn.disabled = false;
          btn.innerHTML = origText;
          return;
        }


        const trackingID =
          Math.floor(
            100000 +
            Math.random() *
            900000
          );

        // Compress the registration photo before creating the member document.
        // The photo then becomes part of the initial Firestore create operation,
        // so receipt/admin/student-login all read the same persistent photo field.
        const registrationPhoto = $("reg-photo")?.files?.[0];
        let registrationPhotoData = "";
        if (registrationPhoto) {
          try {
            registrationPhotoData = await optimizeStudentPhoto(registrationPhoto);
            if (registrationPhotoData) {
              cacheLocalStudentPhoto($("reg-studentid").value.trim(), registrationPhotoData);
            }
          } catch (photoPrepError) {
            console.error("Registration photo preparation error:", photoPrepError);
            showToast("The registration photo could not be processed, but you can continue without it.", "error");
          }
        }


        const studentData = {

          name:
            escapeHTML(
              $("reg-name")
                .value
                .trim()
            ),

          student_id:
            escapeHTML(
              $("reg-studentid")
                .value
                .trim()
            ),

          department:
            escapeHTML(
              $("reg-dept")
                .value
                .trim()
            ),

          intake:
            escapeHTML(
              $("reg-intake")
                .value
                .trim()
            ),

          dob:
            escapeHTML(
              $("reg-dob")
                .value
            ),

          gender:
            escapeHTML(
              $("reg-gender")
                .value
            ),

          phone:
            escapeHTML(
              $("reg-phone")
                .value
                .trim()
            ),

          email:
            escapeHTML(
              $("reg-email")
                .value
                .trim()
                .toLowerCase()
            ),

          skills:
            skills.map(
              escapeHTML
            ),

          experience:
            escapeHTML(
              $("reg-experience")
                .value
            ),

          format:
            escapeHTML(
              $("reg-format")
                .value
            ),

          payment_method:
            pMethod,

          payment_ref:
            escapeHTML(
              paymentRef
            ),

          status:
            "Pending",

          membership_cycle: String(siteSettings.active_membership_cycle || SITE_DEFAULTS.active_membership_cycle || 'Fall 2026'),

          tracking_id:
            trackingID,
password_enabled:
            false,

          auth_email:
            "",

          photo_url:
            registrationPhotoData || "",

          profile_photo:
            registrationPhotoData || "",

          member_photo_url:
            registrationPhotoData || "",

          photo_updated_at:
            registrationPhotoData ? Date.now() : null,

          timestamp:
            Date.now()

        };


        // Authenticate first, then atomically create the private member record
        // and its non-sensitive Student ID registry entry.
        const memberRef = doc(collection(memberDb, "members"));
        const memberAuthResult = await createOrAttachMemberAuth(memberRef.id, accountPassword, "student", studentData.student_id, studentData.email);
        studentData.auth_uid = memberAuthResult.user.uid;
        studentData.auth_email = memberAuthResult.email;
        studentData.password_enabled = true;
        studentData.password_updated_at = Date.now();

        const studentRegistryRef = doc(memberDb, "studentIdRegistry", rawStudentId);
        await runTransaction(memberDb, async transaction => {
          const registrySnap = await transaction.get(studentRegistryRef);
          if (registrySnap.exists()) {
            const duplicate = new Error("Student ID already registered!");
            duplicate.code = "app/student-id-already-registered";
            throw duplicate;
          }
          transaction.set(memberRef, studentData);
          transaction.set(studentRegistryRef, {
            student_id: rawStudentId,
            member_id: memberRef.id,
            created_at: Date.now()
          });
        });

        // Fire the registration acknowledgement only after the member record
        // and Student ID registry have both committed successfully. Email failure
        // must never roll back or misreport a successful membership registration.
        let registrationEmailSent = false;
        let registrationEmailError = '';
        try {
          await sendRegistrationConfirmationEmail(studentData);
          registrationEmailSent = true;
        } catch (emailError) {
          registrationEmailError = String(emailError?.text || emailError?.message || 'EmailJS could not send the registration acknowledgement.').slice(0, 260);
          console.error('BUBTDC registration acknowledgement email failed:', emailError);
        }

        try { await signOut(memberAuth); }
        catch (signOutError) { console.warn('Registration succeeded, but the temporary member-auth session could not be signed out:', signOutError); }

        // Registration photo is already included in studentData/memberRef.

        if (registrationEmailSent) {
          showToast('Registration submitted successfully. A confirmation email was sent to your Gmail.');
        } else {
          showToast(`Registration was saved successfully, but the confirmation email was not sent. ${registrationEmailError}`, 'error');
        }


        const amount =
          (pMethod === "bKash" || pMethod === "Nagad")
            ? "155 BDT"
            : "150 BDT";


        const now =
          new Date();


        const dateStr =
          now.toLocaleDateString(
            'en-GB'
          ) +
          " " +
          now.toLocaleTimeString(
            'en-US'
          );


        $("receipt-content").innerHTML = professionalReceiptHTML(studentData, {
          receiptNo: buildReceiptNumber(studentData, trackingID),
          trackingId: trackingID,
          status: "Pending",
          amount,
          dateTime: dateStr,
          title: "Membership Money Receipt"
        });


        await waitForReceiptImages($("receipt-content"));

        window.currentStudentID =
          studentData.student_id;


        $("receipt-modal")
          .classList.add(
            "active"
          );


        $("registration-form")
          .reset();

        const regPhotoImg =
          $("registration-photo-preview-img");

        const regPhotoPlaceholder =
          $("registration-photo-placeholder");

        if (regPhotoImg) {
          regPhotoImg.removeAttribute("src");
          regPhotoImg.style.display = "none";
        }

        if (regPhotoPlaceholder) {
          regPhotoPlaceholder.style.display = "block";
        }


        // Reset payment fields
        $("payment-label")
          .innerText =
          "Reference Code";


        $("reg-payment-ref")
          .placeholder =
          "Enter your reference code";


        $("reg-payment-ref")
          .removeAttribute(
            "pattern"
          );


        $("reg-payment-ref")
          .removeAttribute(
            "title"
          );


        $("reg-payment-ref")
          .removeAttribute(
            "minlength"
          );


        $("reg-payment-ref")
          .removeAttribute(
            "maxlength"
          );


        $("bkash-instruction")
          .style.display =
          "none";


      } catch (err) {

        console.error(
          err
        );


        const code = String(err?.code || "");
        const message = code === "app/student-id-already-registered"
          ? "Student ID already registered!"
          : code.includes("permission-denied")
            ? "Firebase Security Rules blocked the registration. Publish the BUBTDC membership-registration Rules included with this update."
            : code === "auth/email-already-in-use"
              ? "This Gmail already has an account. Use its existing password to complete registration."
              : code === "auth/invalid-credential" || code === "auth/wrong-password"
                ? "This Gmail already exists. Please use the password already connected to that Gmail."
                : code === "auth/operation-not-allowed"
                  ? "Enable Email/Password sign-in in Firebase Authentication."
                  : code === "auth/network-request-failed" || code.includes("unavailable") || code.includes("deadline-exceeded")
                    ? "Firebase could not be reached. Check your internet connection and retry."
                    : (err?.message || "Registration could not be submitted. Please try again.");
        showToast(message, "error");
        try { if (memberAuth.currentUser) await signOut(memberAuth); } catch (_) {}

      }


      btn.disabled = false;

      btn.innerHTML =
        origText;

    };


  // ==========================================
  // RECEIPT IMAGE DOWNLOAD
  // ==========================================
  window.downloadReceipt =
    () => {

      const captureArea =
        document.getElementById(
          "receipt-capture-area"
        );


      const btn =
        document.getElementById(
          "download-receipt-btn"
        );


      if (!captureArea || !btn)
        return;


      const origText =
        btn.innerHTML;


      btn.innerHTML = `
        <i class="fa-solid fa-spinner fa-spin"></i>
        Saving...
      `;


      html2canvas(
        captureArea,
        {
          scale: 2,
          useCORS: true,
          backgroundColor:
            document.documentElement
              .classList
              .contains('dark')
              ? '#18181b'
              : '#ffffff'
        }
      )
      .then(canvas => {

        const link =
          document.createElement(
            'a'
          );


        link.download =
          `Receipt_${
            window.currentStudentID ||
            'BUBT_DC'
          }.png`;


        link.href =
          canvas.toDataURL(
            'image/png'
          );


        link.click();


        btn.innerHTML =
          origText;


        showToast(
          "Receipt Downloaded Successfully!"
        );

      })
      .catch(err => {

        console.error(
          "Receipt save error:",
          err
        );


        btn.innerHTML =
          origText;


        showToast(
          "Error saving receipt",
          "error"
        );

      });

    };


  syncPaymentSelectionUI();

  // ==========================================
  // ADMIN LOGIN
  // ==========================================
  $("login-form")
    .onsubmit = async (e) => {

      e.preventDefault();

      const email = $("admin-email").value.trim().toLowerCase();
      const password = $("admin-pass").value;
      const btn = $("btn-login");

      if (!email || !password) {
        showToast("Please enter your admin email and password.", "error");
        return;
      }

      btn.disabled = true;
      btn.innerHTML = `
        <i class="fa-solid fa-circle-notch fa-spin"></i>
        Verifying...
      `;

      try {
        // Keep the admin and member authentication sessions completely separate.
        if (memberAuth.currentUser) {
          try { await signOut(memberAuth); } catch (_) {}
        }
        const credential = await signInWithEmailAndPassword(auth, email, password);
        const signedInUser = credential?.user || auth.currentUser;

        if (!signedInUser) throw new Error('Firebase signed in, but no administrator session was returned.');
        const authorizedAdmin = typeof window.__bubtdcAdminStateSync === 'function'
          ? await window.__bubtdcAdminStateSync(signedInUser)
          : false;
        if (!authorizedAdmin) {
          try { await signOut(auth); } catch (_) {}
          const accessError = new Error('This Firebase account does not have the required BUBTDC administrator claim. Ask the project owner to assign admin access, then sign in again.');
          accessError.code = 'app/not-admin';
          throw accessError;
        }
        window.navigate('admin');
        document.getElementById('admin-login')?.classList.add('hidden-section');
        document.getElementById('admin-dashboard')?.classList.remove('hidden-section');
        showToast("Admin authentication successful!");
        btn.disabled = false;
        btn.innerText = "Access Dashboard";

        // The explicit state sync above prevents the dashboard from waiting on a later auth-state repaint.
      } catch (error) {
        console.error("Admin login error:", error);

        let message = "Admin login failed.";

        switch (error?.code) {
          case "auth/invalid-credential":
          case "auth/wrong-password":
          case "auth/user-not-found":
            message = "Incorrect admin email or password.";
            break;
          case "auth/invalid-email":
            message = "Please enter a valid Gmail/email address.";
            break;
          case "auth/operation-not-allowed":
            message = "Firebase Email/Password sign-in is not enabled. Enable it in Firebase Authentication > Sign-in method.";
            break;
          case "auth/unauthorized-domain":
            message = "This Vercel domain is not authorized in Firebase Authentication > Settings > Authorized domains.";
            break;
          case "auth/too-many-requests":
            message = "Too many login attempts. Please wait a little and try again.";
            break;
          case "auth/network-request-failed":
            message = "Network error. Check your internet connection and try again.";
            break;
          case "app/admin-registry-permission-denied":
            message = error.message || "Firestore Rules do not allow the administrator Gmail to be checked. Apply the BUBTDC Admin Rules addendum.";
            break;
          default:
            message = error?.message || "Admin login failed.";
        }

        showToast(message, "error");
        btn.disabled = false;
        btn.innerText = "Access Dashboard";
      }
    };


  // ==========================================
  // MODAL CLOSE
  // ==========================================
  $("receipt-modal")
    .addEventListener(
      "click",
      (e) => {

        if (
          e.target ===
          $("receipt-modal")
        ) {

          $("receipt-modal")
            .classList.remove(
              "active"
            );

        }

      }
    );


  $("edit-modal")
    .addEventListener(
      "click",
      (e) => {

        if (
          e.target ===
          $("edit-modal")
        ) {

          $("edit-modal")
            .classList.remove(
              "active"
            );

        }

      }
    );


  $("close-receipt")
    .onclick = () =>
      $("receipt-modal")
        .classList.remove(
          "active"
        );


  $("close-modal")
    .onclick = () =>
      $("edit-modal")
        .classList.remove(
          "active"
        );


  // ==========================================
  // ADMIN DATA LISTENER
  // ==========================================
  let unsub = null;


  function loadAdminData() {
    if (unsub) unsub();

    // Avoid Firestore orderBy(timestamp): historical records missing timestamp are
    // omitted from ordered queries. Sort locally after loading the whole collection.
    unsub = onSnapshot(
      collection(db, 'members'),
      snap => {
        const hiddenMemberRoles = new Set([
          'Committee', HERO_SLIDE_ROLE, ADMIN_PROFILE_ROLE, GALLERY_ROLE,
          SITE_EDITOR_ROLE, EVENT_ROLE, '__committee_archive_settings__',
          '__system_member_serial_counter__', '__bubtdc_member_serial_counter__'
        ]);
        const memberRecords = snap.docs
          .map(d => {
            const data = d.data() || {};
            const rawCycle = String(data.membership_cycle || data.membership_session || '').trim();
            return { ...data, id: d.id, membership_cycle: getMembershipCycle(data), membership_cycle_unassigned: !rawCycle };
          })
          .filter(member => {
            if (['bubtdc-member-serial-counter','__system_member_serial_counter__','__bubtdc_member_serial_counter__'].includes(member.id)) return false;
            if (!member.student_id && !member.name && (member.last_serial_no != null || member.member_serial_counter_last_serial_no != null)) return false;
            const role = String(member.role || '').trim();
            if (hiddenMemberRoles.has(role)) return false;
            if (isExistingMemberRecord(member)) return true;
            return !role || role === 'General Member' || role === 'Member';
          });

        const toTimestamp = value => {
          if (value && typeof value.toMillis === 'function') return value.toMillis();
          if (value && typeof value.seconds === 'number') return value.seconds * 1000;
          const numeric = Number(value);
          if (Number.isFinite(numeric) && numeric > 0) return numeric;
          const parsed = Date.parse(value || '');
          return Number.isFinite(parsed) ? parsed : 0;
        };
        const newestFirst = (a, b) => toTimestamp(b.claim_submitted_at || b.timestamp) - toTimestamp(a.claim_submitted_at || a.timestamp);
        existingMembersList = memberRecords.filter(isExistingMemberRecord).sort(newestFirst);
        membersList = memberRecords
          .filter(member => !isExistingMemberRecord(member) && (!String(member.role || '').trim() || ['General Member', 'Member'].includes(String(member.role || '').trim())))
          .sort(newestFirst);

        refreshMembershipSessionOptions(memberRecords);
        renderTable();
        renderExistingMemberTable();
        renderAnalytics();
      },
      error => {
        console.error('Admin member data listener failed:', error);
        const code = String(error?.code || 'unknown');
        const message = code.includes('permission-denied')
          ? 'Firebase denied access to member records. Check Firestore Rules for the admin account.'
          : `Could not load member records (${code}). Check the Firebase connection and Firestore permissions.`;
        showToast(message, 'error');
        // Do not wipe previously rendered data when a transient listener error occurs.
        if (membersList.length || existingMembersList.length) {
          renderTable();
          renderExistingMemberTable();
          renderAnalytics();
        }
      }
    );
  }

  window.bubtdcRefreshAdminData = () => {
    if (!isAdmin) return;
    loadAdminData();
  };

  // ==========================================
  // DATE FORMATTING
  // ==========================================
  const fmtDate =
    (ts) =>
      ts
        ? new Date(ts)
            .toLocaleDateString(
              'en-GB',
              {
                day: '2-digit',
                month: 'short',
                year: 'numeric'
              }
            )
        : 'N/A';


  const fmtTime =
    (ts) =>
      ts
        ? new Date(ts)
            .toLocaleTimeString(
              'en-US',
              {
                hour: '2-digit',
                minute: '2-digit'
              }
            )
        : '';


  // ==========================================
  // ADMIN VIEW RECEIPT
  // ==========================================
  window.viewReceipt = (id) => {
    const m = findAdminMemberRecord(id);
    if (!m) return;

    const amount = m.receipt_exempt ? "Not applicable — existing member" : ((m.payment_method === "bKash" || m.payment_method === "Nagad") ? "155 BDT" : "150 BDT");
    const receiptNo = buildReceiptNumber(m, m.tracking_id || m.id || "");
    const trackingId = m.tracking_id || m.id || "N/A";
    const isApproved = m.status === "Approved";

    const receiptPhoto = m.photo_url || m.profile_photo || m.member_photo_url || m.photo || m.photoUrl || m.photoURL || "";
    const skillsText = Array.isArray(m.skills) ? m.skills.join(", ") : (m.skills || "N/A");

    const row = (label, value) => `
      <div class="receipt-row">
        <span class="receipt-label">${escapeHTML(label)}</span>
        <span class="receipt-value">${escapeHTML(value === undefined || value === null || value === '' ? "N/A" : value)}</span>
      </div>
    `;

    const photoMarkup = receiptPhoto
      ? `<img src="${escapeHTML(receiptPhoto)}" alt="Member photo" loading="eager" decoding="async" style="width:78px;height:78px;border-radius:16px;object-fit:cover;object-position:center;border:2px solid var(--border-color);background:var(--input-bg);flex:0 0 78px;" onerror="this.style.display='none';this.nextElementSibling.style.display='flex';"><div style="width:78px;height:78px;border-radius:16px;display:none;align-items:center;justify-content:center;background:var(--input-bg);border:2px solid var(--border-color);color:var(--primary);font-size:1.6rem;flex:0 0 78px;"><i class="fa-solid fa-user"></i></div>`
      : `<div style="width:78px;height:78px;border-radius:16px;display:flex;align-items:center;justify-content:center;background:var(--input-bg);border:2px solid var(--border-color);color:var(--primary);font-size:1.6rem;flex:0 0 78px;"><i class="fa-solid fa-user"></i></div>`;

    $("receipt-content").innerHTML = `
      <div style="display:flex;align-items:center;justify-content:space-between;gap:1rem;margin-bottom:1.25rem;padding-bottom:1rem;border-bottom:1px dashed var(--border-color);">
        <div style="min-width:0;">
          <div style="font-size:1.1rem;font-weight:900;color:var(--text-main);">Debating Club of BUBT</div>
          <div style="font-size:.7rem;color:var(--text-muted);margin-top:.2rem;">Membership Money Receipt</div>
          <div style="font-size:.68rem;color:var(--text-muted);margin-top:.2rem;">Receipt No. #${escapeHTML(receiptNo)}</div>
        </div>
        ${photoMarkup}
      </div>

      ${row("Date & Time", fmtDate(m.timestamp) + " " + fmtTime(m.timestamp))}
      ${row("Receipt / Tracking ID", trackingId)}
      ${m.receipt_exempt ? row("Membership Type", "Existing club member — no new payment required") : ""}
      ${row("Applicant Name", m.name)}
      ${row("Student ID", m.student_id)}
      ${row("Department", m.department)}
      ${row("Intake", m.intake)}
      ${row("Date of Birth", m.dob)}
      ${row("Gender", m.gender)}
      ${row("Phone Number", m.phone)}
      ${row("Email Address", m.email)}
      ${row("Skills", skillsText)}
      ${row("Experience", m.experience)}
      ${row("Participation Format", m.format)}
      ${row("Payment Mode", m.payment_method)}
      ${row(m.payment_method === "Cash" ? "Received By" : "Transaction ID", m.payment_ref)}
      ${row("Registration Status", m.status)}

      <div style="display:flex;justify-content:space-between;align-items:center;gap:1rem;margin-top:1rem;padding:1rem;border-radius:.9rem;background:linear-gradient(135deg,rgba(10,122,184,.08),rgba(10,122,184,.02));border:1px solid rgba(10,122,184,.18);">
        <div>
          <div style="font-size:.66rem;color:var(--text-muted);text-transform:uppercase;font-weight:800;letter-spacing:.06em;">Total Amount</div>
          <div style="font-size:.7rem;color:var(--text-muted);margin-top:.2rem;">Membership Registration Fee</div>
        </div>
        <div style="font-size:1.25rem;color:var(--primary);font-weight:900;">${amount}</div>
      </div>

      <div style="text-align:center;font-size:.75rem;font-weight:800;color:${isApproved ? '#10b981' : '#f59e0b'};margin-top:1rem;border-top:1px dashed var(--border-color);padding-top:.8rem;">
        Status: ${isApproved ? "Approved & Verified" : "Pending Verification"}
      </div>
    `;

    window.currentStudentID = m.student_id;
    $("receipt-modal").classList.add("active");
  };


  // ==========================================
  // APPROVE MEMBER
  // ==========================================
  window.approveMember = async (id) => {
    if (!isAdmin) { showToast('Please sign in as an administrator first.', 'error'); return; }
    const recordId = String(id || '');
    if (!recordId) { showToast('Member record ID is missing.', 'error'); return; }
    if (approvalInFlightIds.has(recordId)) { showToast('This approval is already being processed. Please wait.'); return; }
    approvalInFlightIds.add(recordId);
    try {
      const member = findAdminMemberRecord(recordId);
      if (!member) { showToast('Member record could not be found.', 'error'); return; }
      if (String(member.status || '').toLowerCase() === 'approved') { showToast('This member is already approved. No duplicate email was sent.'); return; }
      const memberRef = doc(db, 'members', recordId);
      if (isExistingMemberRecord(member)) {
        if (typeof window.bubtdcReviewLegacyMemberClaim !== 'function') throw new Error('Existing-member approval service is not ready. Reload the page and try again.');
        const result = await window.bubtdcReviewLegacyMemberClaim(recordId, 'approve');
        if (result?.already_approved) showToast('This existing member is already approved. No duplicate email was sent.');
        else if (result?.email_sent) showToast('Existing member approved. Confirmation email sent.');
        else if (result?.status === 'approved') showToast('Existing member approved, but the confirmation email could not be sent. Check EmailJS configuration.', 'error');
        else showToast('Existing-member request was processed.');
        if (typeof renderExistingMemberTable === 'function') renderExistingMemberTable();
        renderAnalytics();
        return;
      }
      const approval = await runTransaction(db, async transaction => {
        const snapshot = await transaction.get(memberRef);
        if (!snapshot.exists()) throw new Error('Member record no longer exists.');
        const current = { id:recordId, ...snapshot.data() };
        if (String(current.status || '').toLowerCase() === 'approved') return { already_approved:true, member:current };
        transaction.update(memberRef, {
          status:'Approved',
          confirmation_email_status: current.email ? 'sending' : 'no-email',
          confirmation_email_attempted_at:Date.now(),
          confirmation_email_sent_at:null,
          confirmation_email_error:null
        });
        return { approved_now:true, member:current };
      });
      if (approval.already_approved) { showToast('This member is already approved. No duplicate email was sent.'); return; }
      const emailSent = await sendApprovalConfirmationOnce(memberRef, approval.member || member);
      if (emailSent) showToast('Member approved successfully. One confirmation email was sent.');
      else if (String((approval.member || member).email || '').trim()) showToast('Member approved, but the confirmation email failed. Check EmailJS configuration and the saved email status.', 'error');
      else showToast('Member approved, but no email address is saved.', 'error');
      renderAnalytics();
    } catch (error) {
      console.error('Approve error:', error);
      showToast(error?.message || 'Error approving member.', 'error');
    } finally { approvalInFlightIds.delete(recordId); }
  };

  window.rejectExistingMember = async (id) => {
    if (!isAdmin) { showToast("Please sign in as an administrator first.", "error"); return; }
    const member = findAdminMemberRecord(id);
    if (!member || !isExistingMemberRecord(member)) { showToast("Existing-member request could not be found.", "error"); return; }
    if (String(member.status || '').toLowerCase() === 'approved') { showToast("An approved member cannot be rejected from this action.", "error"); return; }
    if (!window.confirm(`Reject the existing-member request for ${member.name || 'this member'}?`)) return;
    try {
      if (typeof window.bubtdcReviewLegacyMemberClaim !== 'function') throw new Error("Existing-member review service is not ready. Reload the page and try again.");
      await window.bubtdcReviewLegacyMemberClaim(id, "reject");
      showToast(`${member.name || 'Existing member'}'s request has been rejected.`);
    } catch (error) {
      console.error("Existing-member rejection failed:", error);
      showToast(error?.message || "Could not reject the existing-member request.", "error");
    }
  };

  // ==========================================
  // EDIT MEMBER
  // ==========================================
  window.openEdit =
    (id) => {

      const m = findAdminMemberRecord(id);


      if (m) {

        $("edit-id")
          .value = m.id;


        $("edit-name")
          .value = m.name || "";


        $("edit-studentid")
          .value =
          m.student_id || "";


        $("edit-phone").value = m.phone || "";
        $("edit-department").value = m.department || "";
        $("edit-intake").value = m.intake || "";
        $("edit-dob").value = m.dob || "";
        $("edit-gender").value = m.gender || "";
        $("edit-email").value = m.email || "";
        $("edit-experience").value = m.experience || "";
        $("edit-format").value = m.format || "";
        $("edit-payment-method").value = m.payment_method || "Cash";
        $("edit-payment-ref").value = m.payment_ref || "";
        $("edit-status").value = m.status || "Pending";

        $("edit-modal")
          .classList.add(
            "active"
          );

      }

    };


  $("edit-form")
    .onsubmit =
    async (e) => {

      e.preventDefault();


      if (!isAdmin)
        return;


      try {

        await updateDoc(
          doc(
            db,
            "members",
            $("edit-id").value
          ),
          {
            name: escapeHTML($("edit-name").value.trim()),
            student_id: escapeHTML($("edit-studentid").value.trim()),
            department: escapeHTML($("edit-department").value.trim()),
            intake: escapeHTML($("edit-intake").value.trim()),
            dob: escapeHTML($("edit-dob").value),
            gender: escapeHTML($("edit-gender").value),
            phone: escapeHTML($("edit-phone").value.trim()),
            email: escapeHTML($("edit-email").value.trim()),
            experience: escapeHTML($("edit-experience").value.trim()),
            format: escapeHTML($("edit-format").value.trim()),
            payment_method: $("edit-payment-method").value,
            payment_ref: escapeHTML($("edit-payment-ref").value.trim()),
            status: $("edit-status").value,}
        );


        showToast(
          "Record updated successfully!"
        );


        $("edit-modal")
          .classList.remove(
            "active"
          );

      } catch (e) {

        console.error(
          "Edit error:",
          e
        );


        showToast(
          "Failed to update record.",
          "error"
        );

      }

    };


  // ==========================================
  // DELETE MEMBER
  // ==========================================
  window.deleteMember = async (id) => {
    const key = String(id ?? '').trim();
    if (!isAdmin || !auth.currentUser) {
      showToast('Please sign in to the administrator dashboard before deleting a member.', 'error');
      return;
    }
    const cached = findAdminMemberRecord(key);
    const displayName = String(cached?.name || cached?.student_id || 'this member');
    if (!key) { showToast('Member record ID is missing. Refresh the dashboard and try again.', 'error'); return; }
    if (!window.confirm(`Permanently delete ${displayName}? This cannot be undone.`)) return;
    try {
      const ref = doc(db, 'members', key);
      const before = await getDoc(ref);
      if (!before.exists()) {
        membersList = membersList.filter(item => String(item.id) !== key);
        existingMembersList = existingMembersList.filter(item => String(item.id) !== key);
        renderTable(); renderExistingMemberTable(); renderAnalytics();
        showToast('This record was already removed. The dashboard has been refreshed.');
        return;
      }
      await deleteDoc(ref);
      const verified = await getDoc(ref);
      if (verified.exists()) throw new Error('Firebase returned success, but the record is still present. Refresh and try again.');
      membersList = membersList.filter(item => String(item.id) !== key);
      existingMembersList = existingMembersList.filter(item => String(item.id) !== key);
      renderTable(); renderExistingMemberTable(); renderAnalytics();
      showToast(`${displayName} was deleted successfully.`);
    } catch (error) {
      console.error('Member delete failed:', error);
      showToast(firestoreWriteError(error, 'delete'), 'error');
    }
  };


  // One-time membership session migration requested by the club: assign every current member
  // and Old Member record to Fall 2026. Future registrations use the active session in Website Settings.
  window.bubtdcAssignUnassignedToFall2026 = async () => {
    if (!isAdmin || !auth.currentUser) {
      showToast('Please sign in to the administrator dashboard again.', 'error');
      return;
    }
    const candidates = [...membersList, ...existingMembersList].filter(item => item?.id);
    if (!candidates.length) {
      showToast('There are no member records to assign.', 'error');
      return;
    }
    const confirmed = window.confirm(`Set ALL ${candidates.length} current member and Old Member record(s) to Fall 2026?\n\nThis intentionally replaces any session currently saved on those records. After this one-time update, use Website Settings → Active Membership Session to choose the next intake/session for new registrations.`);
    if (!confirmed) return;
    const buttons = [
      document.getElementById('admin-member-assign-fall'),
      document.getElementById('admin-existing-assign-fall')
    ].filter(Boolean);
    const originalLabels = buttons.map(button => button.innerHTML);
    buttons.forEach(button => {
      button.disabled = true;
      button.innerHTML = '<i class="fa-solid fa-circle-notch fa-spin"></i> Assigning…';
    });
    try {
      const unique = [...new Map(candidates.map(item => [String(item.id), item])).values()];
      for (let offset = 0; offset < unique.length; offset += 8) {
        const batch = writeBatch(db);
        unique.slice(offset, offset + 400).forEach(item => {
          batch.update(doc(db, 'members', String(item.id)), {
            membership_cycle: 'Fall 2026',
            membership_session: 'Fall 2026',
            updated_at: Date.now(),
            updated_by: auth.currentUser.email || auth.currentUser.uid || 'Admin'
          });
        });
        await batch.commit();
      }
      showToast(`${unique.length} member record(s) assigned to Fall 2026.`);
      loadAdminData();
    } catch (error) {
      console.error('Fall 2026 session assignment failed:', error);
      showToast(firestoreWriteError(error, 'assign Fall 2026 to existing members'), 'error');
    } finally {
      buttons.forEach((button, index) => {
        button.disabled = false;
        button.innerHTML = originalLabels[index];
      });
    }
  };

  // ==========================================
  // CSV EXPORT — no member serial number dependency
  // ==========================================
  $("btn-export").onclick = () => {
    if (!membersList.length) { showToast("No data available to export", "error"); return; }
    const headers = ["Name","Student ID","Department","Intake / Batch","Membership Session","DOB","Gender","Contact","Email","Skills","Experience","Format","Payment Method","Payment Ref","Status"];
    const cell = value => {
      let text = value == null ? "" : (Array.isArray(value) ? value.join("; ") : String(value));
      if (/^[=+@]/.test(text)) text = "'" + text;
      return '"' + text.replace(/"/g, '""') + '"';
    };
    const sorted = [...membersList].sort((a,b) => {
      const time = value => value && typeof value.toMillis === 'function' ? value.toMillis() : (Number(value) || Date.parse(value || '') || 0);
      return time(b.timestamp) - time(a.timestamp);
    });
    const rows = [headers, ...sorted.map(m => [m.name,m.student_id,m.department,m.intake,getMembershipCycle(m),m.dob,m.gender,m.phone,m.email,m.skills,m.experience,m.format,m.payment_method,m.payment_ref,m.status || 'Pending'])];
    const blob = new Blob(['\uFEFF' + rows.map(row => row.map(cell).join(',')).join('\r\n')], {type:'text/csv;charset=utf-8;'});
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a'); a.href = url; a.download = 'Debating_Club_BUBT_Fall2026_Members.csv';
    document.body.appendChild(a); a.click(); a.remove(); setTimeout(() => URL.revokeObjectURL(url), 1500);
    showToast('Member list exported successfully.');
  };

  // Member Directory Copy for Sheets: copies the same member fields as TSV.
  const memberSheetsHeaders = ['Name','Student ID','Department','Intake / Batch','Membership Session','DOB','Gender','Contact','Email','Skills','Experience','Format','Payment Method','Payment Ref','Status'];
  function memberSheetsRows() {
    const toTimestamp = value => value && typeof value.toMillis === 'function' ? value.toMillis() : (Number(value) || Date.parse(value || '') || 0);
    return [...membersList].sort((a,b) => toTimestamp(b.timestamp) - toTimestamp(a.timestamp)).map(m => [
      m.name, m.student_id, m.department, m.intake, getMembershipCycle(m), m.dob, m.gender, m.phone, m.email,
      Array.isArray(m.skills) ? m.skills.join('; ') : (m.skills || ''), m.experience, m.format,
      m.payment_method, m.payment_ref, m.status || 'Pending'
    ]);
  }
  window.bubtdcCopyMembersForSheets = async () => {
    if (!membersList.length) { showToast('No Member Directory records available to copy.', 'error'); return; }
    const rows = [memberSheetsHeaders, ...memberSheetsRows()];
    const tsv = rows.map(row => row.map(value => {
      let text = value === null || value === undefined ? '' : (Array.isArray(value) ? value.join('; ') : String(value));
      if (/^[=+@]/.test(text)) text = "'" + text;
      return text.replace(/[\t\r\n]+/g, ' ');
    }).join('\t')).join('\n');
    try { await navigator.clipboard.writeText(tsv); } catch (_) {
      const area=document.createElement('textarea'); area.value=tsv; area.style.position='fixed'; area.style.opacity='0'; document.body.appendChild(area); area.select();
      const copied=document.execCommand('copy'); area.remove();
      if(!copied){showToast('Clipboard access was blocked. Use Export instead.','error');return;}
    }
    showToast('Member Directory data copied. Paste it into Google Sheets cell A1.');
  };

  // Existing Member export: CSV opens cleanly in Google Sheets; TSV can be pasted directly.
  function csvCell(value) {
    let text = value === null || value === undefined ? '' : (Array.isArray(value) ? value.join('; ') : String(value));
    // Prevent spreadsheet formula injection in user-entered values.
    if (/^[=+@]/.test(text)) text = "'" + text;
    return '"' + text.replace(/"/g, '""') + '"';
  }
  function existingMemberExportRows() {
    const toTimestamp = value => value && typeof value.toMillis === 'function' ? value.toMillis() : (Number(value) || Date.parse(value || '') || 0);
    return [...existingMembersList].sort((a,b)=>toTimestamp(b.timestamp)-toTimestamp(a.timestamp)).map(m => [
      m.name, m.student_id, m.department, m.intake, getMembershipCycle(m), m.dob, m.gender, m.phone, m.email,
      Array.isArray(m.skills) ? m.skills.join('; ') : (m.skills || ''), m.experience, m.format, m.payment_method, m.payment_ref,
      m.timestamp ? `${fmtDate(m.timestamp)} ${fmtTime(m.timestamp)}` : '', m.status || m.claim_status || 'Pending'
    ]);
  }
  const existingMemberExportHeaders = ['Applicant Name','Student ID','Department','Intake / Batch','Membership Session','Date of Birth','Gender','Contact','Email','Skills','Debate Experience','Preferred Format','Payment Method','Payment Ref','Registration Time','Status'];
  window.bubtdcExportExistingMembers = () => {
    if (!existingMembersList.length) { showToast('No existing-member records available to export.', 'error'); return; }
    const rows = [existingMemberExportHeaders, ...existingMemberExportRows()];
    const csv = '\uFEFF' + rows.map(row => row.map(csvCell).join(',')).join('\r\n');
    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url; link.download = 'Debating_Club_BUBT_Old_Members.csv';
    document.body.appendChild(link); link.click(); link.remove();
    setTimeout(() => URL.revokeObjectURL(url), 1500);
    showToast('Old Member list exported. Open the CSV in Google Sheets.');
  };
  window.bubtdcCopyExistingMembersForSheets = async () => {
    if (!existingMembersList.length) { showToast('No existing-member records available to copy.', 'error'); return; }
    const rows = [existingMemberExportHeaders, ...existingMemberExportRows()];
    const tsv = rows.map(row => row.map(value => {
      let text = value === null || value === undefined ? '' : (Array.isArray(value) ? value.join('; ') : String(value));
      if (/^[=+@]/.test(text)) text = "'" + text;
      return text.replace(/[\t\r\n]+/g, ' ');
    }).join('\t')).join('\n');
    try {
      await navigator.clipboard.writeText(tsv);
    } catch (_) {
      const area = document.createElement('textarea'); area.value = tsv; area.style.position = 'fixed'; area.style.opacity = '0';
      document.body.appendChild(area); area.select();
      const copied = document.execCommand('copy'); area.remove();
      if (!copied) { showToast('Clipboard access was blocked. Use Export CSV instead.', 'error'); return; }
    }
    showToast('Old Member data copied. Paste it into Google Sheets cell A1.');
  };

  // ==========================================
  // PAYMENT BRANDING — Cash icon and bKash brand logo
  // ==========================================
  function paymentMethodMarkup(method) {
    const label = String(method || "Not Recorded").trim();
    const normalized = label.toLowerCase();
    if (normalized === "cash") {
      return '<span class="payment-method-brand payment-method-brand--cash"><img class="payment-brand-image payment-brand-image--inline" src="assets/Payments/cash-mark.svg" alt="" loading="lazy"><span>Cash</span></span>';
    }
    if (normalized === "bkash" || normalized === "b-kash") {
      return '<span class="payment-method-brand payment-method-brand--bkash"><img class="payment-brand-image payment-brand-image--inline" src="https://raw.githubusercontent.com/mdmubarokhosin/Bd-MFS-Logo/refs/heads/main/logos/png/bkash.png" alt="Original bKash logo" loading="lazy" decoding="async" referrerpolicy="no-referrer" onerror="this.hidden=true"><span class="payment-brand-fallback">bKash</span></span>';
    }
    if (normalized === "nagad") {
      return '<span class="payment-method-brand payment-method-brand--nagad"><img class="payment-brand-image payment-brand-image--inline payment-brand-image--nagad" src="https://raw.githubusercontent.com/mdmubarokhosin/Bd-MFS-Logo/refs/heads/main/logos/png/nagad.png" alt="Original Nagad logo" loading="lazy" decoding="async" referrerpolicy="no-referrer" onerror="this.hidden=true"><span class="payment-brand-fallback payment-brand-fallback--nagad">Nagad</span></span>';
    }
    return `<span class="payment-method-brand payment-method-brand--other"><span class="payment-method-symbol payment-method-symbol--other" aria-hidden="true"><i class="fa-regular fa-circle-minus"></i></span><span>${escapeHTML(label)}</span></span>`;
  }

  // Small modal helper shared by the member profile and password-management tools.
  function getAdminMemberModal(id, title) {
    let modal = document.getElementById(id);
    if (!modal) {
      modal = document.createElement("div");
      modal.id = id;
      modal.className = "admin-member-modal";
      modal.setAttribute("role", "dialog");
      modal.setAttribute("aria-modal", "true");
      modal.setAttribute("aria-label", title);
      document.body.appendChild(modal);
      modal.addEventListener("click", event => {
        if (event.target === modal || event.target.closest("[data-close-admin-member-modal]")) {
          modal.classList.remove("is-open");
          modal.setAttribute("aria-hidden", "true");
        }
      });
    }
    modal.setAttribute("aria-label", title);
    modal.setAttribute("aria-hidden", "false");
    return modal;
  }

  window.viewMemberProfile = (id) => {
    if (!isAdmin) { showToast("Please sign in as an administrator first.", "error"); return; }
    const m = findAdminMemberRecord(id);
    if (!m) { showToast("Member record could not be found.", "error"); return; }
    const modal = getAdminMemberModal("admin-member-profile-modal", "Member profile");
    const photo = safeUrl(m.photo_url || m.profile_photo || m.member_photo_url || m.photo || m.photoUrl || m.photoURL || "");
    const detail = (label, value, full = false) => `<div class="admin-member-profile-field${full ? " is-full" : ""}"><span>${escapeHTML(label)}</span><strong>${escapeHTML(value === 0 ? "0" : (value || "—"))}</strong></div>`;
    const status = String(m.status || "Pending");
    const paymentLabel = String(m.payment_method || "Cash") === "Cash" ? "Reference Code" : "Transaction ID";
    modal.innerHTML = `
      <section class="admin-member-modal-card admin-member-profile-card">
        <header class="admin-member-modal-header">
          <div class="admin-member-modal-heading"><span class="admin-member-modal-eyebrow">MEMBER RECORD</span><h2>Member Profile</h2><p>Verified information from the membership application.</p></div>
          <button type="button" class="admin-member-modal-close" data-close-admin-member-modal aria-label="Close profile"><i class="fa-solid fa-xmark"></i></button>
        </header>
        <div class="admin-member-profile-summary">
          <div class="admin-member-profile-avatar">${photo ? `<img src="${escapeHTML(photo)}" alt="${escapeHTML(m.name || "Member")} profile photo" loading="lazy" onerror="this.remove();this.parentElement.innerHTML='<i class=&quot;fa-solid fa-user&quot;></i>'">` : '<i class="fa-solid fa-user"></i>'}</div>
          <div class="admin-member-profile-primary"><h3>${escapeHTML(m.name || "Unnamed Member")}</h3><p>Student ID: ${escapeHTML(m.student_id || "—")}</p><span class="admin-member-status-pill ${status.toLowerCase() === "approved" ? "is-approved" : "is-pending"}"><i class="fa-solid ${status.toLowerCase() === "approved" ? "fa-circle-check" : "fa-hourglass-half"}"></i>${escapeHTML(status)}</span></div>
        </div>
        <div class="admin-member-profile-grid">
          ${detail("Full name", m.name)}${detail("Student ID", m.student_id)}${detail("Department", m.department)}${detail("Intake / Batch", m.intake)}${detail("Phone", m.phone)}${detail("Contact email", m.email)}${detail("Date of birth", m.dob)}${detail("Gender", m.gender)}${detail("Debate experience", m.experience)}${detail("Preferred format", m.format)}${detail("Payment method", m.payment_method || "Cash")}${detail(paymentLabel, m.payment_ref, true)}${detail("Skills", Array.isArray(m.skills) ? m.skills.join(", ") : m.skills, true)}${detail("Registration date", m.timestamp ? `${fmtDate(m.timestamp)} ${fmtTime(m.timestamp)}` : "—", true)}
        </div>
        <footer class="admin-member-modal-footer"><button type="button" class="admin-member-secondary-btn" data-close-admin-member-modal>Close</button><button type="button" class="admin-member-primary-btn" onclick="openEdit('${escapeHTML(m.id)}');document.getElementById('admin-member-profile-modal')?.classList.remove('is-open')"><i class="fa-solid fa-pen"></i> Edit member</button></footer>
      </section>`;
    modal.classList.add("is-open");
  };

  window.openAdminPasswordChange = (id) => {
    if (!isAdmin || !auth.currentUser) { showToast("Please sign in as an administrator first.", "error"); return; }
    const m = findAdminMemberRecord(id);
    if (!m) { showToast("Member record could not be found.", "error"); return; }
    const modal = getAdminMemberModal("admin-member-password-modal", "Set member password");
    modal.innerHTML = `
      <section class="admin-member-modal-card admin-member-password-card">
        <header class="admin-member-modal-header">
          <div class="admin-member-modal-heading"><span class="admin-member-modal-eyebrow">ACCOUNT SECURITY</span><h2>Set / Change Password</h2><p>Update the selected member's Firebase sign-in password.</p></div>
          <button type="button" class="admin-member-modal-close" data-close-admin-member-modal aria-label="Close password dialog"><i class="fa-solid fa-xmark"></i></button>
        </header>
        <div class="admin-password-member-chip"><span class="admin-password-member-avatar"><i class="fa-solid fa-user-lock"></i></span><span><strong>${escapeHTML(m.name || "Unnamed Member")}</strong><small>Student ID: ${escapeHTML(m.student_id || "—")}</small></span></div>
        <div class="admin-password-security-note"><i class="fa-solid fa-shield-halved"></i><span>Password changes are processed by a protected Firebase Cloud Function. The password is never saved to the member profile.</span></div>
        <form id="admin-member-password-form" novalidate>
          <label class="admin-password-label" for="admin-member-new-password">New password</label>
          <div class="admin-password-input-wrap"><input id="admin-member-new-password" type="password" minlength="8" maxlength="128" autocomplete="new-password" required placeholder="At least 8 characters"><button type="button" data-toggle-password="admin-member-new-password" aria-label="Show password"><i class="fa-solid fa-eye"></i></button></div>
          <label class="admin-password-label" for="admin-member-confirm-password">Confirm new password</label>
          <div class="admin-password-input-wrap"><input id="admin-member-confirm-password" type="password" minlength="8" maxlength="128" autocomplete="new-password" required placeholder="Re-enter the new password"><button type="button" data-toggle-password="admin-member-confirm-password" aria-label="Show password"><i class="fa-solid fa-eye"></i></button></div>
          <p id="admin-member-password-error" class="admin-member-password-error" role="alert" hidden></p>
          <div class="admin-member-modal-footer"><button type="button" class="admin-member-secondary-btn" data-close-admin-member-modal>Cancel</button><button type="submit" class="admin-member-primary-btn" id="admin-member-password-submit"><i class="fa-solid fa-key"></i> Update password</button></div>
        </form>
      </section>`;
    modal.classList.add("is-open");

    modal.querySelectorAll("[data-toggle-password]").forEach(button => {
      button.addEventListener("click", () => {
        const input = document.getElementById(button.dataset.togglePassword);
        if (!input) return;
        const show = input.type === "password";
        input.type = show ? "text" : "password";
        const icon = button.querySelector("i");
        if (icon) icon.className = show ? "fa-solid fa-eye-slash" : "fa-solid fa-eye";
        button.setAttribute("aria-label", show ? "Hide password" : "Show password");
      });
    });

    const form = modal.querySelector("#admin-member-password-form");
    form?.addEventListener("submit", async event => {
      event.preventDefault();
      const passwordInput = modal.querySelector("#admin-member-new-password");
      const confirmInput = modal.querySelector("#admin-member-confirm-password");
      const errorBox = modal.querySelector("#admin-member-password-error");
      const submit = modal.querySelector("#admin-member-password-submit");
      const password = String(passwordInput?.value || "");
      const confirmation = String(confirmInput?.value || "");
      const showError = message => { if (errorBox) { errorBox.textContent = message; errorBox.hidden = false; } };
      if (password.length < 8) { showError("Password must be at least 8 characters long."); passwordInput?.focus(); return; }
      if (password.length > 128) { showError("Password must be 128 characters or fewer."); passwordInput?.focus(); return; }
      if (password !== confirmation) { showError("The passwords do not match."); confirmInput?.focus(); return; }
      if (!auth.currentUser) { showError("Your administrator session has expired. Please sign in again."); return; }
      const originalLabel = submit?.innerHTML || "Update password";
      if (submit) { submit.disabled = true; submit.innerHTML = '<i class="fa-solid fa-circle-notch fa-spin"></i> Updating…'; }
      if (errorBox) { errorBox.hidden = true; errorBox.textContent = ""; }
      try {
        const setPassword = httpsCallable(cloudFunctions, "adminSetMemberPassword");
        await setPassword({ memberId: id, newPassword: password });
        modal.classList.remove("is-open");
        modal.setAttribute("aria-hidden", "true");
        form.reset();
        showToast(`Password updated for ${m.name || "the selected member"}.`);
      } catch (error) {
        console.error("Admin member password update failed:", error);
        const code = String(error?.code || "");
        let message = error?.message || "Could not update the member password.";
        if (code.includes("permission-denied")) message = "This admin account is not authorized for password management. Set the Firebase admin claim, then sign in again.";
        else if (code.includes("not-found") && !message.toLowerCase().includes("member record") && !message.toLowerCase().includes("sign-in account")) message = "Password service is not deployed. Deploy the adminSetMemberPassword Firebase Cloud Function first.";
        else if (code.includes("not-found")) message = "The member record or its sign-in account could not be found.";
        else if (code.includes("unavailable")) message = "Password service is unavailable. Check that the Firebase Cloud Function has been deployed.";
        else if (code.includes("internal") && message.toLowerCase().includes("network")) message = "Unable to connect to the password service. Check your internet connection and Cloud Function deployment.";
        showError(message);
      } finally {
        if (submit) { submit.disabled = false; submit.innerHTML = originalLabel; }
      }
    });
    setTimeout(() => modal.querySelector("#admin-member-new-password")?.focus(), 80);
  };

  // Escape closes the enhancement dialogs without changing the website's existing modals.
  if (!window.__bubtdcAdminModalEscapeBound) {
    window.__bubtdcAdminModalEscapeBound = true;
    document.addEventListener("keydown", event => {
      if (event.key === "Escape") document.querySelectorAll(".admin-member-modal.is-open").forEach(modal => {
        modal.classList.remove("is-open");
        modal.setAttribute("aria-hidden", "true");
      });
    });
  }

  // ==========================================
  // RENDER ADMIN TABLE
  // ==========================================
  function renderMemberRecordsTable(bodyId, records, emptyMessage = "No records found in database.") {
    const body = document.getElementById(bodyId);
    if (!body) return;


    if (
      records.length === 0
    ) {

      body.innerHTML = `

        <tr>

          <td
            colspan="6"
            style="
              padding:2rem;
              text-align:center;
              color:var(--text-muted);
            "
          >
            ${escapeHTML(emptyMessage)}
          </td>

        </tr>

      `;

      return;

    }


    body.innerHTML =

      records
        .map(
          m => `

          <tr
            data-member-search="${escapeHTML([m.name, m.student_id, m.email, m.department, m.intake, m.section, m.phone, m.gender, m.role, m.experience, m.format, ...(Array.isArray(m.skills) ? m.skills : [m.skills]), getMembershipCycle(m)].filter(Boolean).join(' ').toLowerCase())}"
            data-membership-cycle="${escapeHTML(getMembershipCycle(m))}"
            data-member-name="${escapeHTML(m.name || '')}"
            class="
              hover:bg-slate-50
              dark:hover:bg-[#121214]
              transition-colors
              border-b
              border-slate-200
              dark:border-[#27272a]
            "
          >
            <!-- APPLICANT: profile photo + identity, styled like the IT Club directory -->
            <td class="p-4">
              <div class="admin-applicant-info">
                <div class="admin-applicant-photo" aria-label="${escapeHTML(m.name || 'Member')} profile photo">
                  ${(() => {
                    const applicantPhoto = safeUrl(m.photo_url || m.profile_photo || m.member_photo_url || m.photo || m.photoUrl || m.photoURL || m.avatar_url || '');
                    return applicantPhoto
                      ? `<img src="${escapeHTML(applicantPhoto)}" alt="${escapeHTML(m.name || 'Member')} profile photo" loading="lazy" decoding="async" onerror="this.style.display='none';this.nextElementSibling.style.display='flex'"><span class="admin-applicant-photo-fallback" style="display:none"><i class="fa-solid fa-user"></i></span>`
                      : `<span class="admin-applicant-photo-fallback"><i class="fa-solid fa-user"></i></span>`;
                  })()}
                </div>
                <div class="admin-applicant-details">
                  <div class="admin-applicant-name">${escapeHTML(m.name || 'Unnamed Member')}</div>
                  <div class="admin-applicant-meta">ID: ${escapeHTML(m.student_id || '—')} <span aria-hidden="true">•</span> ${escapeHTML(m.phone || '—')}</div>
                  ${m.email ? `<div class="admin-applicant-email"><i class="fa-regular fa-envelope" aria-hidden="true"></i> ${escapeHTML(m.email)}</div>` : ''}
                </div>
              </div>
            </td>


            <!-- ACADEMIC -->

            <td class="p-4">

              <div
                style="
                  font-weight:600;
                  color:var(--text-main);
                  font-size:0.85rem;
                "
              >

                ${escapeHTML(m.department)}

                <span
                  style="
                    font-weight:normal;
                    font-size:0.75rem;
                    color:var(--text-muted);
                  "
                >
                  (
                  ${escapeHTML(m.intake)}
                  )
                  ${m.section ? `<span style="font-size:.72rem;color:var(--text-muted);"> • Section ${escapeHTML(m.section)}</span>` : ''}
                </span>

              </div>


              <div
                style="
                  font-size:0.7rem;
                  color:var(--text-muted);
                  margin-top:0.2rem;
                  display:flex;
                  gap:4px;
                  flex-wrap:wrap;
                "
              >

                <span
                  style="
                    background:var(--input-bg);
                    border:1px solid var(--border-color);
                    padding:1px 4px;
                    border-radius:3px;
                  "
                >
                  Exp:
                  ${escapeHTML(
                    m.experience
                      ?.split(' ')[0]
                  )}
                </span>


                <span
                  style="
                    background:var(--input-bg);
                    border:1px solid var(--border-color);
                    padding:1px 4px;
                    border-radius:3px;
                  "
                >
                  Fmt:
                  ${escapeHTML(
                    m.format
                      ?.split(' ')[0]
                  )}
                </span>

                <span style="background:rgba(10,122,184,.09);border:1px solid rgba(10,143,214,.22);padding:2px 6px;border-radius:999px;color:#38b6ef;font-size:.64rem;font-weight:800;">${escapeHTML(getMembershipCycle(m))}</span>

              </div>

            </td>


            <!-- PAYMENT -->

            <td class="p-4">

              <div
                style="
                  font-size:0.75rem;
                  font-weight:600;
                  color:var(--text-main);
                  margin-bottom:0.35rem;
                "
              >

                ${paymentMethodMarkup(m.payment_method)}

              </div>

              ${(() => {
                const isLegacyRecord = isExistingMemberRecord(m);
                const paymentStatus = isLegacyRecord ? 'Not Applicable' : String(m.payment_status || (m.payment_ref ? 'Paid' : 'Pending')).trim();
                const paid = paymentStatus.toLowerCase() === 'paid';
                return `<div class="admin-payment-status ${paid ? 'is-paid' : (isLegacyRecord ? 'is-na' : 'is-pending')}"><i class="fa-solid ${paid ? 'fa-circle-check' : (isLegacyRecord ? 'fa-circle-minus' : 'fa-clock')}"></i>${escapeHTML(paymentStatus)}</div>`;
              })()}

              <div
                style="
                  font-size:0.7rem;
                  background:var(--input-bg);
                  padding:2px 6px;
                  border-radius:4px;
                  border:1px solid var(--border-color);
                  display:inline-block;
                  font-family:Inter,sans-serif;font-variant-numeric:tabular-nums;
                  color:var(--text-muted);
                "
              >
                ${escapeHTML(
                  m.payment_ref
                )}
              </div>

            </td>


            <!-- REGISTRATION TIME -->

            <td class="p-4">

              <div
                style="
                  font-weight:600;
                  color:var(--text-main);
                  font-size:0.8rem;
                "
              >
                ${escapeHTML(
                  fmtDate(m.timestamp)
                )}
              </div>


              <div
                style="
                  font-size:0.7rem;
                  color:var(--text-muted);
                "
              >
                ${escapeHTML(
                  fmtTime(m.timestamp)
                )}
              </div>

            </td>


            <!-- STATUS -->

            <td class="p-4">

              ${(() => {
                const status = String(m.status || m.claim_status || 'Pending').toLowerCase();
                if (status === 'approved') return `<span style="color:#10b981;font-weight:bold;font-size:.75rem;background:rgba(16,185,129,.1);padding:.2rem .5rem;border-radius:99px;"><i class="fa-solid fa-check"></i> Approved</span>`;
                if (status === 'rejected') return `<span style="color:#ef4444;font-weight:bold;font-size:.75rem;background:rgba(239,68,68,.1);padding:.2rem .5rem;border-radius:99px;"><i class="fa-solid fa-xmark"></i> Rejected</span>`;
                return `<span style="color:#f59e0b;font-weight:bold;font-size:.75rem;background:rgba(245,158,11,.1);padding:.2rem .5rem;border-radius:99px;"><i class="fa-solid fa-hourglass-half"></i> ${escapeHTML(m.status || 'Pending')}</span>`;
              })()}

            </td>


            <!-- ACTIONS -->

            <td class="p-4 text-center admin-member-actions-cell">

              <div class="admin-member-actions">

                ${
                  String(m.status || "").toLowerCase() !== "approved"

                    ? `

                      <button
                        onclick="approveMember('${escapeHTML(m.id)}')"
                        class="action-btn btn-approve"
                        title="Approve"
                        style="
                          background:rgba(16,185,129,0.1);
                          width:28px;
                          height:28px;
                          border-radius:5px;
                        "
                      >
                        <i
                          class="fa-solid fa-check"
                        ></i>
                      </button>

                    `

                    : ''
                }


                ${
                  !['approved', 'rejected'].includes(String(m.status || '').toLowerCase()) && isExistingMemberRecord(m)
                    ? `<button type="button" onclick="rejectExistingMember('${escapeHTML(m.id)}')" class="action-btn btn-delete" title="Reject Old Member Request" aria-label="Reject ${escapeHTML(m.name || 'old member')} request" style="background:rgba(239,68,68,.1);width:28px;height:28px;border-radius:5px;"><i class="fa-solid fa-xmark"></i></button>`
                    : ''
                }
                <button
                  onclick="viewMemberProfile('${escapeHTML(m.id)}')"
                  class="action-btn admin-action-profile"
                  title="View Member Profile"
                  aria-label="View ${escapeHTML(m.name || 'member')} profile"
                  style="background:rgba(14,165,233,0.11);color:#38bdf8;border:1px solid rgba(56,189,248,.22);width:30px;height:30px;border-radius:7px;"
                >
                  <i class="fa-solid fa-user"></i>
                </button>

                <button
                  onclick="openAdminPasswordChange('${escapeHTML(m.id)}')"
                  class="action-btn admin-action-password"
                  title="Set / Change Member Password"
                  aria-label="Set or change password for ${escapeHTML(m.name || 'member')}"
                  style="background:rgba(168,85,247,0.11);color:#c084fc;border:1px solid rgba(192,132,252,.22);width:30px;height:30px;border-radius:7px;"
                >
                  <i class="fa-solid fa-key"></i>
                </button>

                <button
                  onclick="viewReceipt('${escapeHTML(m.id)}')"
                  class="action-btn"
                  title="View Receipt"
                  style="
                    color:var(--text-muted);
                    background:var(--input-bg);
                    border:1px solid var(--border-color);
                    width:28px;
                    height:28px;
                    border-radius:5px;
                  "
                >
                  <i
                    class="fa-solid fa-file-invoice"
                  ></i>
                </button>


                <button
                  onclick="openEdit('${escapeHTML(m.id)}')"
                  class="action-btn btn-edit"
                  title="Edit"
                  style="
                    background:rgba(10,143,214,0.1);
                    width:28px;
                    height:28px;
                    border-radius:5px;
                  "
                >
                  <i
                    class="fa-solid fa-pen"
                  ></i>
                </button>


                <button
                  onclick="deleteMember('${escapeHTML(m.id)}')"
                  class="action-btn btn-delete"
                  title="Delete"
                  style="
                    background:rgba(239,68,68,0.1);
                    width:28px;
                    height:28px;
                    border-radius:5px;
                  "
                >
                  <i
                    class="fa-solid fa-trash"
                  ></i>
                </button>

              </div>

            </td>

          </tr>

        `
        )
        .join('');

  }

  function renderTable() {
    renderAnalytics();
    const totalEl = document.getElementById("total-count");
    if (totalEl) totalEl.innerText = membersList.length + existingMembersList.length;
    renderMemberRecordsTable("members-table-body", membersList, "No new member records found.");
  }

  function renderExistingMemberTable() {
    renderMemberRecordsTable("existing-members-table-body", existingMembersList, "No existing member records found.");
    const count = document.getElementById("existing-member-record-total");
    if (count) count.textContent = String(existingMembersList.length);
  }



  // ==========================================
  // PERSISTENT SESSION RESTORE
  // ==========================================
  async function restorePersistentSession() {
    await memberAuthReadyPromise;
    const committeeId=localStorage.getItem(COMMITTEE_SESSION_KEY);
    const studentId=localStorage.getItem(STUDENT_SESSION_KEY);

    if(committeeId){
      try{
        await restoreCommitteeSession();
        if(committeeMember) return;
      }catch(e){
        console.error("Committee persistent restore failed:",e);
      }
    }

    if(studentId){
      try{
        await restoreStudentSession();
        if(studentMember) return;
      }catch(e){
        console.error("Student persistent restore failed:",e);
      }
    }

    updateHeaderProfile();
  }

  // Restore the logged-in account immediately after refresh.
  restorePersistentSession();



  // =========================================================
  // PROFESSIONAL UPDATE LAYER
  // =========================================================
  const COMMITTEE_ARCHIVE_SETTINGS_ID = "committee_archive_settings";
  const COMMITTEE_ARCHIVE_FLAG = "committee_archive";
  let committeeArchiveTerms = [];
  let committeeArchiveMembers = [];
  // Explicitly persisted current term; not inferred from whichever item is last after every edit.
  let committeeCurrentTermId = "";
  let committeeAdminSelectedTermId = "";
  let committeeArchiveLoaded = false;
  let committeeSeedAttempted = false;
  let memberEditorPhotoUrl = "";
  let memberEditorOriginalPhotoUrl = "";
  let committeeEditorPhotoUrl = "";
  let committeeEditorOriginalPhotoUrl = "";

  function setEnhancedStatus(message, type = "") {
    const box = $("committee-manager-status");
    if (!box) return;
    box.className = `committee-manager-status ${type}`.trim();
    box.innerHTML = `<i class="fa-solid ${type === "error" ? "fa-circle-exclamation" : type === "success" ? "fa-circle-check" : "fa-circle-info"}"></i><span>${escapeHTML(message)}</span>`;
  }

  function safeUrl(value) {
    const raw = String(value || "").trim();
    if (!raw || raw === "#") return "";
    // Member photos are stored as compact data URLs in Firestore.
    // Keep normal http(s) links working while also allowing image/blob URLs.
    if (/^data:image\//i.test(raw) || /^blob:/i.test(raw)) return raw;
    try {
      const url = new URL(raw, window.location.href);
      if (["http:", "https:"].includes(url.protocol)) return url.href;
    } catch (_) {}
    return "";
  }

  function splitDeptIntake(value = "") {
    const raw = String(value || "").trim();
    const parts = raw.split(/\s*[•·|]\s*/);
    return { department: parts[0] || "", intake: parts.slice(1).join(" • ") || "" };
  }

  function committeeTermYearRange(value) {
    const match = String(value || "").match(/(20\d{2})\s*[-–—]\s*(20\d{2})/);
    return match ? `${match[1]}-${match[2]}` : "";
  }

  function committeeTermOrdinal(value) {
    const text = String(value || "");
    const ordinal = text.match(/\b(\d+)\s*(?:st|nd|rd|th)\b/i);
    if (ordinal) return Number(ordinal[1]);
    const termId = text.match(/\bterm[-_\s]*(\d+)\b/i);
    if (termId) return Number(termId[1]);
    return null;
  }

  function normalizeCommitteeTermText(value) {
    return String(value || "")
      .toLowerCase()
      .normalize("NFKD")
      .replace(/[\u0300-\u036f]/g, "")
      .replace(/[-–—]/g, "-")
      .replace(/\b(current|archive|archived|session|the|executive|elected|committee|term)\b/g, " ")
      .replace(/[^a-z0-9]+/g, " ")
      .trim();
  }

  function committeeTermsMatch(a, b) {
    if (!a || !b) return false;
    const idA = String(a.id || a.committee_term_id || a.term_id || "").trim();
    const idB = String(b.id || b.committee_term_id || b.term_id || "").trim();
    const titleA = String(a.title || a.term_title || a.term || a.name || "").trim();
    const titleB = String(b.title || b.term_title || b.term || b.name || "").trim();
    const yearsA = committeeTermYearRange(titleA);
    const yearsB = committeeTermYearRange(titleB);
    const titleOrdinalA = committeeTermOrdinal(titleA);
    const titleOrdinalB = committeeTermOrdinal(titleB);

    // Explicit title/year metadata outranks a stale committee_term_id. This is
    // important when older records were accidentally assigned to the wrong term.
    if (yearsA && yearsB) return yearsA === yearsB;
    if (titleOrdinalA !== null && titleOrdinalB !== null) return titleOrdinalA === titleOrdinalB;

    // When a title includes a term number and the other record only has an ID,
    // use the title on one side and the ID ordinal on the other.
    const ordinalA = titleOrdinalA !== null ? titleOrdinalA : committeeTermOrdinal(idA);
    const ordinalB = titleOrdinalB !== null ? titleOrdinalB : committeeTermOrdinal(idB);
    if (ordinalA !== null && ordinalB !== null) return ordinalA === ordinalB;

    if (idA && idB && idA === idB) return true;
    const normalA = normalizeCommitteeTermText(titleA);
    const normalB = normalizeCommitteeTermText(titleB);
    return Boolean(normalA && normalB && normalA === normalB);
  }

  function readLegacyCommitteeFromDOM() {
    const terms = [];
    const members = [];

    // Read the original static committee panels before the dynamic archive hides them.
    document.querySelectorAll(".committee-term-panel:not([data-committee-term-panel])").forEach((panel, termIndex) => {
      const termId = panel.id?.replace(/^committee-/, "") || `term-${termIndex + 1}`;
      const title = panel.querySelector("h3")?.textContent?.trim()
        || panel.querySelector("strong")?.textContent?.trim()
        || `Committee Term ${termIndex + 1}`;
      const desc = panel.querySelector(".section-header p")?.textContent?.trim()
        || panel.querySelector(".committee-coming-soon")?.textContent?.replace(title, "")?.trim()
        || "Executive Committee archive";
      terms.push({ id: termId, title, description: desc, order: termIndex + 1, is_current: termIndex === 1 });

      panel.querySelectorAll(".committee-card").forEach((card, memberIndex) => {
        const img = card.querySelector("img");
        const name = card.querySelector(".comm-name")?.textContent?.trim() || `Committee Member ${memberIndex + 1}`;
        const position = card.querySelector(".comm-badge")?.textContent?.trim() || "Executive Member";
        const deptRaw = card.querySelector(".comm-dept")?.textContent?.trim() || "";
        const { department, intake } = splitDeptIntake(deptRaw);
        let facebook = "", linkedin = "";
        card.querySelectorAll(".comm-socials a").forEach(a => {
          const href = safeUrl(a.getAttribute("href"));
          const icon = a.querySelector("i");
          if (!href) return;
          if (icon?.className?.includes("facebook")) facebook = href;
          if (icon?.className?.includes("linkedin")) linkedin = href;
        });
        members.push({
          id: `legacy-${termId}-${memberIndex + 1}`,
          name,
          position,
          department,
          intake,
          term: title,
          term_title: title,
          committee_term_id: termId,
          photo_url: img?.getAttribute("src") || "",
          bio: "",
          facebook,
          linkedin,
          committee_order: memberIndex + 1,
          status: "Approved",
          committee_archive: true,
          migrated_from_html: true
        });
      });
    });

    return { terms, members };
  }

  async function loadCommitteeArchiveData() {
    let settingsData = null;
    let archiveDocs = [];

    if (!isAdmin || !auth?.currentUser) {
      try {
        const publicSnap = await getDocs(collection(db, PUBLIC_COMMITTEE_COLLECTION));
        const publicDocs = publicSnap.docs.map(d => ({ id: d.id, ...d.data() }));
        window.__bubtdcCommitteePublicState = {
          ok: true,
          collection: PUBLIC_COMMITTEE_COLLECTION,
          documentCount: publicDocs.length,
          memberCount: publicDocs.filter(item => item && item.id !== PUBLIC_COMMITTEE_SETTINGS_ID && item.published !== false && (item.record_type === 'member' || Boolean(item.name && item.position))).length,
          loadedAt: Date.now()
        };
        const publicSettings = publicDocs.find(item => item.id === PUBLIC_COMMITTEE_SETTINGS_ID && item.record_type === 'settings') || null;
        settingsData = publicSettings || {};
        archiveDocs = publicDocs
          .filter(item => {
            if (!item || item.id === PUBLIC_COMMITTEE_SETTINGS_ID || item.record_type === 'settings' || item.published === false) return false;
            const status = String(item.status || 'Approved').trim().toLowerCase();
            if (['pending', 'rejected', 'hidden', 'draft'].includes(status)) return false;
            // Backward compatibility for already-public, sanitized Committee
            // docs created before record_type='member' was introduced.
            const publicRole = String(item.role || '').trim().toLowerCase();
            return item.record_type === 'member'
              || (item.name && item.position && (
                item.committee_archive === true
                || publicRole.includes('committee')
                || item.committee_term_id || item.term_id || item.term || item.term_title
              ));
          })
          .map(item => ({ ...item, id: item.source_id || item.id, [COMMITTEE_ARCHIVE_FLAG]: true }));
        committeeArchiveMembers = archiveDocs
          .filter(member => member.committee_term_placeholder !== true)
          .sort((a, b) => (Number(a.committee_order) || 9999) - (Number(b.committee_order) || 9999));

        // Public projection compatibility: older publishing runs may have copied
        // the approved committee profiles before the term-settings document was
        // written (or may contain an empty terms array). The Admin loader already
        // derives terms from the same safe committee records in this situation;
        // mirror that behavior here so anonymous visitors can see the published
        // roster without ever reading the private members collection.
        const configuredPublicTerms = Array.isArray(settingsData.terms)
          ? settingsData.terms.map((term, index) => ({
              id: String(term.id || `term-${index + 1}`),
              title: String(term.title || `Committee ${index + 1}`),
              description: String(term.description || ''),
              order: Number(term.order) || index + 1,
              is_current: term.is_current === true
            }))
          : [];

        if (configuredPublicTerms.length) {
          committeeArchiveTerms = configuredPublicTerms;
        } else if (committeeArchiveMembers.length) {
          const derivedTerms = new Map();
          committeeArchiveMembers.forEach(member => {
            const termId = String(member.committee_term_id || member.term_id || `term-${String(member.term || 'committee').toLowerCase().replace(/[^a-z0-9]+/g, '-')}`);
            const title = String(member.term_title || member.term || 'Executive Committee').trim();
            if (!derivedTerms.has(termId)) {
              derivedTerms.set(termId, {
                id: termId,
                title,
                description: String(member.term_description || 'Meet the elected leadership team of Debating Club of BUBT.'),
                order: derivedTerms.size + 1,
                is_current: member.is_current_term === true
              });
            }
          });
          committeeArchiveTerms = [...derivedTerms.values()];
        } else {
          committeeArchiveTerms = [];
        }

        // Preserve the saved current term when it exists; otherwise use the
        // explicitly marked term, falling back to the latest published term.
        const requestedPublicCurrentId = String(settingsData.current_term_id || '');
        committeeCurrentTermId = committeeArchiveTerms.some(term => String(term.id) === requestedPublicCurrentId)
          ? requestedPublicCurrentId
          : String(committeeArchiveTerms.find(term => term.is_current === true)?.id || committeeArchiveTerms.slice(-1)[0]?.id || '');
        committeeArchiveTerms = committeeArchiveTerms.map(term => ({ ...term, is_current: String(term.id) === committeeCurrentTermId }));
        committeeAdminSelectedTermId = committeeCurrentTermId || committeeArchiveTerms[0]?.id || '';
      } catch (error) {
        window.__bubtdcCommitteePublicState = {
          ok: false,
          collection: PUBLIC_COMMITTEE_COLLECTION,
          errorCode: String(error?.code || 'unknown'),
          loadedAt: Date.now()
        };
        console.error('Public Committee could not be loaded from publicCommittee. Check anonymous get/list permission for this exact collection:', error?.code || error);
        committeeArchiveTerms = [];
        committeeArchiveMembers = [];
        committeeCurrentTermId = '';
        committeeAdminSelectedTermId = '';
      }
      committeeArchiveLoaded = true;
      renderPublicCommitteeArchive();
      return true;
    }

    // The public publishing migration is non-destructive: existing committee
    // records are retained and projected with public-safe fields.
    // Read settings and archived executives independently so a rules/index issue can be diagnosed.
    try {
      const settingsSnap = await getDoc(doc(db, "members", COMMITTEE_ARCHIVE_SETTINGS_ID));
      if (settingsSnap.exists()) settingsData = settingsSnap.data() || {};
    } catch (e) {
      console.warn("Committee archive settings load failed; deriving terms from member records:", e?.code || e);
    }

    try {
      // Read source records once under the Admin-only members rule. This avoids
      // missing older committee rows when legacy role casing/flags differ and
      // avoids replacing a valid public roster with an empty projection after a
      // failed filtered query. No source read is performed for anonymous users.
      const sourceSnap = await getDocs(collection(db, "members"));
      const sourceRows = sourceSnap.docs.map(d => ({ id: d.id, ...(d.data() || {}) }));
      window.__bubtdcCommitteeAdminSourceState = {
        ok: true,
        totalMemberDocuments: sourceRows.length,
        loadedAt: Date.now()
      };
      const isCommitteeSource = member => {
        const role = String(member.role || '').trim().toLowerCase();
        if (role.startsWith('__')) return false;
        const archiveFlag = member[COMMITTEE_ARCHIVE_FLAG] === true
          || String(member[COMMITTEE_ARCHIVE_FLAG] || '').trim().toLowerCase() === 'true';
        const roleMatch = role.includes('committee');
        const hasCommitteeMetadata = Boolean(
          (member.committee_term_id || member.term_id || member.committee_order !== undefined)
          && member.position
        );
        return archiveFlag || roleMatch || hasCommitteeMetadata;
      };
      archiveDocs = sourceRows
        .filter(member => isCommitteeSource(member))
        .map(member => {
          const defaultTerm = String(member.term_title || member.term || member.committee_term || 'Current Executive Committee').trim();
          return {
            ...member,
            committee_archive: true,
            term: String(member.term || defaultTerm),
            term_title: String(member.term_title || defaultTerm),
            status: member.status || 'Approved'
          };
        });
    } catch (e) {
      // A failed private source read must never clear the public projection.
      console.error("Committee source records could not be read; public projection was left unchanged:", e?.code || e);
      committeeArchiveLoaded = true;
      renderPublicCommitteeArchive();
      if (isAdmin) setEnhancedStatus(`Committee source read failed (${e?.code || 'unknown'}). Public Committee was not changed.`, 'error');
      return false;
    }

    const placeholders = archiveDocs.filter(m => m.committee_term_placeholder === true);
    window.__bubtdcCommitteeAdminSourceState = {
      ...(window.__bubtdcCommitteeAdminSourceState || {}),
      committeeSourceDocuments: archiveDocs.length,
      publishedEligibleDocuments: archiveDocs.filter(m => {
        if (m.committee_term_placeholder === true) return false;
        const status = String(m.status || 'Approved').trim().toLowerCase();
        return ['approved', 'active', 'published'].includes(status);
      }).length,
      loadedAt: Date.now()
    };
    committeeArchiveMembers = archiveDocs
      .filter(m => m[COMMITTEE_ARCHIVE_FLAG] === true && m.committee_term_placeholder !== true)
      .sort((a, b) => (Number(a.committee_order) || 9999) - (Number(b.committee_order) || 9999));

    // An explicit empty terms array means the administrator intentionally cleared the archive.
    if (settingsData && Array.isArray(settingsData.terms)) {
      committeeArchiveTerms = settingsData.terms.map((t, i) => ({
        id: String(t.id || `term-${i + 1}`),
        title: String(t.title || `Committee ${i + 1}`),
        description: String(t.description || ""),
        order: Number(t.order) || i + 1,
        is_current: t.is_current === true
      }));
    } else if (placeholders.length) {
      committeeArchiveTerms = placeholders
        .map((m, i) => ({
          id: String(m.committee_term_id || m.term_id || `term-${i + 1}`),
          title: String(m.term_title || m.term || `Committee ${i + 1}`),
          description: String(m.term_description || m.description || ""),
          order: Number(m.term_order || m.order) || i + 1,
          is_current: m.is_current_term === true
        }))
        .filter((t, i, arr) => arr.findIndex(x => String(x.id) === String(t.id)) === i);
    } else if (committeeArchiveMembers.length) {
      const derivedTerms = new Map();
      committeeArchiveMembers.forEach(member => {
        const id = String(member.committee_term_id || member.term_id || `term-${publicProjectionId(member.term || 'committee')}`);
        const title = String(member.term_title || member.term || 'Executive Committee').trim();
        if (!derivedTerms.has(id)) {
          derivedTerms.set(id, {
            id,
            title,
            description: String(member.term_description || 'Meet the elected leadership team of Debating Club of BUBT.'),
            order: derivedTerms.size + 1,
            is_current: member.is_current_term === true
          });
        }
      });
      committeeArchiveTerms = [...derivedTerms.values()];
    } else {
      committeeArchiveTerms = [];
    }

    committeeArchiveTerms = [...committeeArchiveTerms]
      .sort((a, b) => (Number(a.order) || 999) - (Number(b.order) || 999))
      .map((term, i) => ({ ...term, order: i + 1 }));

    const requestedCurrentId = String(settingsData?.current_term_id || "");
    const markedCurrent = committeeArchiveTerms.find(t => t.is_current === true);
    committeeCurrentTermId = committeeArchiveTerms.some(t => String(t.id) === requestedCurrentId)
      ? requestedCurrentId
      : String(markedCurrent?.id || committeeArchiveTerms.slice(-1)[0]?.id || "");
    committeeArchiveTerms = committeeArchiveTerms.map(t => ({ ...t, is_current: String(t.id) === String(committeeCurrentTermId) }));
    if (!committeeArchiveTerms.some(t => String(t.id) === String(committeeAdminSelectedTermId))) {
      committeeAdminSelectedTermId = String(committeeCurrentTermId || committeeArchiveTerms[0]?.id || "");
    }

    committeeArchiveLoaded = true;
    renderPublicCommitteeArchive();
    renderCommitteeArchiveManager();
    try {
      const publishResult = await syncPublicCommitteeArchive();
      if (publishResult?.ok && isAdmin) {
        setEnhancedStatus(`Public Committee updated: ${publishResult.publishedCount} approved profile(s) across ${publishResult.termCount} term(s).`, 'success');
      }
    } catch (publishError) {
      console.error('Public committee publishing failed:', publishError?.code || publishError);
      if (isAdmin) setEnhancedStatus(`Committee data loaded, but public publishing failed (${publishError?.code || 'unknown'}). Check the publicCommittee write rule.`, 'error');
    }
    return true;
  }

    function renderPublicCommitteeArchive() {
    const host = $("committee-dynamic-content");
    const selectorHost = $("committee-dynamic-selector");
    if (!host || !committeeArchiveLoaded) return;
    const sourceLegacy = document.querySelector("#committee-archive-selector");
    const legacyPanels = document.querySelectorAll(".committee-term-panel:not([data-committee-term-panel])");

    if (!committeeArchiveTerms.length) {
      host.classList.remove("hidden-section");
      host.innerHTML = `<div class="committee-empty-card committee-public-empty"><i class="fa-solid fa-people-group"></i><strong>Executive committees will appear here</strong><span>The committee roster has not been published yet. Please check back after the club administrator adds the executive team.</span></div>`;
      if (selectorHost) selectorHost.innerHTML = "";
      if (sourceLegacy) sourceLegacy.style.display = "none";
      legacyPanels.forEach(p => p.style.display = "none");
      const browse = document.querySelector("#view-committee .committee-hero-browse");
      if (browse) browse.style.display = "none";
      const hero = document.querySelector("#view-committee .committee-page-hero");
      if (hero) {
        const chip = hero.querySelector(".committee-current-chip");
        const session = hero.querySelector(".committee-session-chip");
        const title = hero.querySelector("h1");
        const description = hero.querySelector(".committee-hero-copy > p");
        const count = hero.querySelector(".committee-hero-count span");
        if (chip) chip.innerHTML = '<i class="fa-solid fa-circle-info"></i> No Committee Published';
        if (session) session.textContent = "Current Session";
        if (title) title.textContent = "Executive Committees";
        if (description) description.textContent = "Meet the elected leaders of the Debating Club of BUBT. Published committee profiles will appear here.";
        if (count) count.textContent = "0 Executive Members";
      }
      return;
    }

    if (sourceLegacy) sourceLegacy.style.display = "none";
    legacyPanels.forEach(p => p.style.display = "none");
    const browse = document.querySelector("#view-committee .committee-hero-browse");
    if (browse) browse.style.display = "";
    host.classList.remove("hidden-section");

    const terms = [...committeeArchiveTerms].sort((a, b) => (Number(a.order) || 999) - (Number(b.order) || 999));
    const selectedOrCurrent = terms.find(t => String(t.id) === String(committeeCurrentTermId))
      || terms.find(t => t.is_current === true)
      || terms[terms.length - 1];
    if (selectedOrCurrent) committeeCurrentTermId = String(selectedOrCurrent.id);
    const selectedTermId = String(selectedOrCurrent?.id || "");
    const shortTermTitle = title => String(title || "Committee")
      .replace(/\bELECTED\b/ig, "Elected")
      .replace(/\s*[-–—]\s*/g, "–");

    const legacy = readLegacyCommitteeFromDOM();
    const findLegacyTerm = (term, index) => {
      const direct = legacy.terms.find(old => committeeTermsMatch(term, old));
      if (direct) return direct;
      return legacy.terms[index] || null;
    };
    const hasStrongTitleMatch = (member, term) => {
      const memberTitle = String(member?.term_title || member?.term || "").trim();
      const targetTitle = String(term?.title || "").trim();
      if (!memberTitle || !targetTitle) return false;
      const memberYears = committeeTermYearRange(memberTitle);
      const targetYears = committeeTermYearRange(targetTitle);
      if (memberYears && targetYears) return memberYears === targetYears;
      const memberOrdinal = committeeTermOrdinal(memberTitle);
      const targetOrdinal = committeeTermOrdinal(targetTitle);
      if (memberOrdinal !== null && targetOrdinal !== null) return memberOrdinal === targetOrdinal;
      const memberNormal = normalizeCommitteeTermText(memberTitle);
      const targetNormal = normalizeCommitteeTermText(targetTitle);
      return Boolean(memberNormal && targetNormal && memberNormal === targetNormal);
    };
    const getTermMembers = (term, index) => {
      const legacyTerm = findLegacyTerm(term, index);
      const staticMembers = legacyTerm
        ? legacy.members
            .filter(m => String(m.committee_term_id || "") === String(legacyTerm.id))
            .sort((a, b) => (Number(a.committee_order) || 9999) - (Number(b.committee_order) || 9999))
        : [];
      const realMembers = committeeArchiveMembers.filter(m => committeeTermsMatch({
        id: m.committee_term_id || m.term_id || "",
        title: m.term_title || m.term || ""
      }, term));

      // The hard-coded roster is the original source of truth for the 2nd/current
      // committee. It prevents profiles from the 1st archive appearing beside it.
      if (staticMembers.length) {
        const used = new Set();
        const roster = staticMembers.map(old => {
          const oldName = normalizeCommitteeTermText(old.name);
          const oldOrder = Number(old.committee_order) || 0;
          const stableId = `committee_archive_${legacyTerm.id}_${String(oldOrder || 1).padStart(2, "0")}`;
          let saved = realMembers.find(m => !used.has(String(m.id)) && oldName && normalizeCommitteeTermText(m.name) === oldName);
          // Allow an edited name from the Admin Dashboard to overlay the original
          // roster slot only when the deterministic seeded document ID matches.
          if (!saved) saved = realMembers.find(m => !used.has(String(m.id)) && String(m.id) === stableId);
          if (saved) used.add(String(saved.id));
          return {
            ...old,
            ...(saved || {}),
            id: saved?.id || old.id,
            name: saved?.name || old.name,
            position: saved?.position || old.position,
            photo_url: saved?.photo_url || old.photo_url,
            department: saved?.department || old.department,
            intake: saved?.intake || old.intake,
            facebook: saved?.facebook || old.facebook,
            linkedin: saved?.linkedin || old.linkedin,
            bio: saved?.bio || old.bio || "",
            // Keep the exact original order; saved order fields must not shuffle cards.
            committee_order: oldOrder,
            committee_term_id: term.id,
            term: term.title,
            term_title: term.title
          };
        });

        // Only show genuinely additional current-roster entries placed after the
        // original roster. This avoids duplicate Presidents/roles caused by old
        // archive records with reused order numbers.
        const extras = realMembers
          .filter(m => !used.has(String(m.id)) && (Number(m.committee_order) || 0) > staticMembers.length)
          .sort((a, b) => (Number(a.committee_order) || 9999) - (Number(b.committee_order) || 9999));
        const seenNames = new Set(roster.map(m => normalizeCommitteeTermText(m.name)).filter(Boolean));
        extras.forEach(m => {
          const n = normalizeCommitteeTermText(m.name);
          if (n && seenNames.has(n)) return;
          if (n) seenNames.add(n);
          roster.push(m);
        });
        return roster;
      }

      // The 1st Committee did not have a hard-coded member list in the source HTML.
      // Show only saved profiles whose term metadata matches this archive.
      const unique = new Map();
      realMembers
        .sort((a, b) => (Number(a.committee_order) || 9999) - (Number(b.committee_order) || 9999))
        .forEach(m => {
          const key = normalizeCommitteeTermText(m.name) || String(m.id);
          if (!unique.has(key)) unique.set(key, { ...m, committee_term_id: term.id, term: term.title, term_title: term.title });
        });
      return [...unique.values()];
    };
    const termMembers = new Map(terms.map((term, index) => [String(term.id), getTermMembers(term, index)]));

    if (selectorHost) {
      selectorHost.innerHTML = `
        <div class="committee-archive-grid dynamic">
          ${terms.map((term, index) => {
            const isCurrent = String(term.id) === String(committeeCurrentTermId);
            const count = (termMembers.get(String(term.id)) || []).length;
            const isSelected = String(term.id) === selectedTermId;
            return `<button type="button" class="committee-term-card ${isSelected ? "active" : ""}" data-enhanced-committee-term="${escapeHTML(term.id)}" title="${escapeHTML(term.title)}" aria-pressed="${isSelected ? "true" : "false"}">
              <div class="committee-term-number">${String(index + 1).padStart(2, "0")} • ${isCurrent ? "Current Committee" : "Archive"}</div>
              <div class="committee-term-title">${escapeHTML(shortTermTitle(term.title))}</div>
              <div class="committee-term-desc">${escapeHTML(term.description || "View the elected committee details.")}</div>
              <div class="committee-dynamic-member-count"><i class="fa-solid fa-users" style="margin-right:.3rem;"></i>${count} member${count === 1 ? "" : "s"}</div>
            </button>`;
          }).join("")}
        </div>`;
    }

    host.innerHTML = terms.map(term => {
      const members = termMembers.get(String(term.id)) || [];
      const isActive = String(term.id) === selectedTermId;
      return `<div data-committee-term-panel="${escapeHTML(term.id)}" class="committee-term-panel ${isActive ? "active" : ""}">
        <div class="section-header committee-term-section-heading" style="margin-bottom:1.25rem;">
          <h3 style="font-family:'Inter',serif;font-size:clamp(1.35rem,2.4vw,1.75rem);color:var(--text-main);">${escapeHTML(shortTermTitle(term.title))}</h3>
          <p>${escapeHTML(term.description || "Meet the elected leadership team of Debating Club of BUBT.")}</p>
        </div>
        ${members.length ? `<div class="grid-cards">${members.map(m => committeePublicCard(m)).join("")}</div>` : `<div class="committee-empty-card"><i class="fa-solid fa-people-group"></i><strong style="display:block;color:var(--text-main);font-size:1rem;margin-bottom:.3rem;">No committee members published yet</strong><span>Administrators can add members for this term from the Committee Archive Manager.</span></div>`}
      </div>`;
    }).join("");

    const updateCommitteeHero = termId => {
      const term = terms.find(t => String(t.id) === String(termId));
      if (!term) return;
      const hero = document.querySelector("#view-committee .committee-page-hero");
      if (!hero) return;
      const isCurrent = String(term.id) === String(committeeCurrentTermId);
      const chip = hero.querySelector(".committee-current-chip");
      const session = hero.querySelector(".committee-session-chip");
      const title = hero.querySelector("h1");
      const description = hero.querySelector(".committee-hero-copy > p");
      const count = hero.querySelector(".committee-hero-count span");
      if (chip) chip.innerHTML = `<i class="fa-solid ${isCurrent ? "fa-circle-check" : "fa-clock-rotate-left"}"></i> ${isCurrent ? "Current Committee" : "Archive"}`;
      const match = String(term.title || "").match(/(20\d{2})\s*[-–—]\s*(20\d{2})/);
      if (session) session.textContent = match ? `Session ${match[1]}–${match[2]}` : (isCurrent ? "Current Session" : "Archived Session");
      if (title) title.textContent = shortTermTitle(term.title);
      if (description) description.textContent = term.description || "Meet the elected leadership team of Debating Club of BUBT.";
      if (count) {
        const numberOfMembers = (termMembers.get(String(term.id)) || []).length;
        count.textContent = `${numberOfMembers} Executive Member${numberOfMembers === 1 ? "" : "s"}`;
      }
    };
    updateCommitteeHero(selectedTermId);

    if (selectorHost) selectorHost.onclick = event => {
      const button = event.target.closest("[data-enhanced-committee-term]");
      if (!button || !selectorHost.contains(button)) return;
      const termId = button.dataset.enhancedCommitteeTerm;
      const targetPanel = [...host.querySelectorAll("[data-committee-term-panel]")]
        .find(panel => panel.dataset.committeeTermPanel === termId);
      if (!targetPanel) return;
      selectorHost.querySelectorAll("[data-enhanced-committee-term]").forEach(btn => {
        const active = btn === button;
        btn.classList.toggle("active", active);
        btn.setAttribute("aria-pressed", active ? "true" : "false");
      });
      host.querySelectorAll("[data-committee-term-panel]").forEach(panel => panel.classList.toggle("active", panel === targetPanel));
      updateCommitteeHero(termId);
    };
  }

  function committeePublicCard(m) {
    const photo = safeUrl(m.photo_url) || String(m.photo_url || "");
    const photoHtml = photo
      ? `<img src="${escapeHTML(photo)}" class="img-cover" alt="${escapeHTML(m.name || "Committee member")}" loading="lazy" decoding="async" onerror="this.onerror=null;this.src='https://via.placeholder.com/400x500?text=Committee';">`
      : `<div class="img-cover" style="display:flex;align-items:center;justify-content:center;background:linear-gradient(135deg,rgba(10,122,184,.12),rgba(10,122,184,.02));color:var(--primary);font-size:2.2rem;"><i class="fa-solid fa-user-tie"></i></div>`;
    const fb = safeUrl(m.facebook), li = safeUrl(m.linkedin);
    const social = `${fb ? `<a href="${escapeHTML(fb)}" target="_blank" rel="noopener noreferrer" aria-label="Facebook"><i class="fa-brands fa-facebook-f"></i></a>` : ""}${li ? `<a href="${escapeHTML(li)}" target="_blank" rel="noopener noreferrer" aria-label="LinkedIn"><i class="fa-brands fa-linkedin-in"></i></a>` : ""}`;
    const deptLine = [m.department, m.intake ? `Intake ${m.intake}` : ""].filter(Boolean).join(" • ");
    const bio = String(m.bio || "").trim();
    return `<div class="committee-card">
      <div class="comm-img-wrap">${photoHtml}<div class="comm-badge">${escapeHTML(m.position || "Executive Member")}</div></div>
      <div class="comm-info"><div class="comm-name">${escapeHTML(m.name || "Unnamed")}</div><div class="comm-dept">${escapeHTML(deptLine || "Debating Club of BUBT")}</div>${bio ? `<div style="font-size:.68rem;color:var(--text-muted);line-height:1.5;margin-top:.5rem;">${escapeHTML(bio)}</div>` : ""}</div>
      ${social ? `<div class="comm-socials">${social}</div>` : ""}
    </div>`;
  }

  function committeeTermForMember(member) {
    const candidate = {
      id: String(member?.committee_term_id || member?.term_id || "").trim(),
      title: String(member?.term_title || member?.term || "").trim()
    };
    const matched = committeeArchiveTerms.find(term => committeeTermsMatch(candidate, term));
    return matched ? String(matched.id) : "";
  }

  function renderCommitteeArchiveManager() {
    const wrap = $("committee-term-manager");
    if (!wrap) return;
    if (!committeeArchiveLoaded) {
      wrap.innerHTML = '<div class="committee-no-members">Committee archive is loading…</div>';
      return;
    }

    const terms = [...committeeArchiveTerms].sort((a, b) => (Number(a.order) || 999) - (Number(b.order) || 999));
    if (!terms.some(t => String(t.id) === String(committeeAdminSelectedTermId))) {
      committeeAdminSelectedTermId = String(committeeCurrentTermId || terms[0]?.id || "");
    }
    const selected = terms.find(t => String(t.id) === String(committeeAdminSelectedTermId)) || null;
    const members = selected
      ? committeeArchiveMembers.filter(m => committeeTermForMember(m) === String(selected.id))
          .sort((a, b) => (Number(a.committee_order) || 9999) - (Number(b.committee_order) || 9999))
      : [];
    const departments = [...new Set(members.map(m => String(m.department || "").trim()).filter(Boolean))]
      .sort((a, b) => a.localeCompare(b));
    const years = title => (String(title || "").match(/20\d{2}\s*[-–—]\s*20\d{2}/)?.[0] || "Session N/A").replace(/\s*[-–—]\s*/, "–");
    const ordinal = n => { const rem100 = n % 100; const suffix = rem100 >= 11 && rem100 <= 13 ? "th" : ({1:"st",2:"nd",3:"rd"}[n % 10] || "th"); return `${n}${suffix}`; };
    const termPills = terms.map(term => {
      const count = committeeArchiveMembers.filter(m => committeeTermForMember(m) === String(term.id)).length;
      const isSelected = String(term.id) === String(selected?.id || "");
      const isCurrent = String(term.id) === String(committeeCurrentTermId);
      return `<button type="button" class="committee-admin-term-pill ${isSelected ? "active" : ""}" data-term-select="${escapeHTML(term.id)}" aria-pressed="${isSelected ? "true" : "false"}">
        <span class="committee-admin-term-name">${escapeHTML(term.title)}</span><span class="committee-admin-term-year">${escapeHTML(years(term.title))}</span>${isCurrent ? '<span class="committee-admin-current-dot" title="Current committee"></span>' : ""}<span class="committee-admin-term-count">${count}</span>
      </button>`;
    }).join("");

    const executiveCards = members.map((m, idx) => {
      const photo = safeUrl(m.photo_url) || String(m.photo_url || "");
      const photoMarkup = photo
        ? `<img src="${escapeHTML(photo)}" alt="${escapeHTML(m.name || "Executive member")}" loading="lazy" onerror="this.onerror=null;this.style.display='none';this.nextElementSibling.style.display='flex';"><div class="committee-executive-no-photo" style="display:none"><i class="fa-regular fa-user"></i><span>No Photo</span></div>`
        : `<div class="committee-executive-no-photo"><i class="fa-regular fa-user"></i><span>No Photo</span></div>`;
      const searchText = [m.name, m.position, m.student_id, m.intake, m.department, m.phone, m.email].filter(Boolean).join(" ");
      return `<article class="committee-executive-card" data-executive-card="${escapeHTML(m.id)}" data-executive-search="${escapeHTML(searchText)}" data-executive-department="${escapeHTML(m.department || "")}">
        <div class="committee-executive-photo">
          <span class="committee-executive-number">#${idx + 1}</span>${photoMarkup}
          <span class="committee-executive-role">${escapeHTML(m.position || "Executive Member")}</span>
        </div>
        <div class="committee-executive-info"><h4 title="${escapeHTML(m.name || "Unnamed")}">${escapeHTML(m.name || "Unnamed")}</h4><p><i class="fa-regular fa-user"></i> ${escapeHTML(m.department || "Department N/A")}${m.intake ? ` • Intake ${escapeHTML(m.intake)}` : " • Intake N/A"}</p><p><i class="fa-solid fa-shield-halved"></i> ID: ${escapeHTML(m.student_id || "N/A")}</p></div>
        <div class="committee-executive-actions"><button type="button" data-member-edit="${escapeHTML(m.id)}"><i class="fa-solid fa-pen"></i> Edit</button><button type="button" class="delete" data-member-delete="${escapeHTML(m.id)}"><i class="fa-solid fa-trash-can"></i> Delete</button></div>
      </article>`;
    }).join("");

    wrap.innerHTML = `
      <section class="committee-dashboard-hero">
        <div class="committee-dashboard-hero-copy">
          <div class="committee-dashboard-eyebrow"><i class="fa-solid fa-shield-halved"></i> BUBT LEADERSHIP MANAGEMENT <span>Admin</span></div>
          <h2>Manage Executive Committees</h2>
          <p>Configure committee sessions, designate leadership roles, manage profile photos and social links, and publish committee listings.</p>
        </div>
        <div class="committee-dashboard-hero-actions">
          <button type="button" class="committee-dashboard-secondary" data-committee-new-term><i class="fa-solid fa-layer-group"></i> New Committee</button>
          <button type="button" class="committee-dashboard-primary" data-committee-add-executive ${selected ? "" : "disabled"}><i class="fa-solid fa-plus"></i> Add Executive</button>
        </div>
      </section>
      <section class="committee-dashboard-term-panel">
        <div class="committee-dashboard-term-label">COMMITTEE:</div>
        <div class="committee-dashboard-term-pills">${termPills || '<div class="committee-dashboard-no-term">No committees yet. Select <strong>New Committee</strong> to create the first one.</div>'}</div>
        <div class="committee-dashboard-term-actions">${selected ? `${String(selected.id) !== String(committeeCurrentTermId) ? `<button type="button" class="set-current" data-term-set-current="${escapeHTML(selected.id)}"><i class="fa-solid fa-check"></i> Set as Current</button>` : `<span class="committee-admin-current-label"><i class="fa-solid fa-circle-check"></i> Current</span>`}<button type="button" data-term-edit-info="${escapeHTML(selected.id)}"><i class="fa-solid fa-pen"></i> Edit Info</button><button type="button" class="danger" data-term-delete="${escapeHTML(selected.id)}"><i class="fa-solid fa-trash-can"></i> Delete</button>` : ""}</div>
      </section>
      <section class="committee-dashboard-filters">
        <label class="committee-dashboard-search"><i class="fa-solid fa-magnifying-glass"></i><input id="committee-admin-search" type="search" placeholder="Search by name, role, student ID, intake..." aria-label="Search executives"></label>
        <i class="fa-solid fa-sliders committee-dashboard-filter-icon" aria-hidden="true"></i>
        <select id="committee-admin-department" aria-label="Filter by department"><option value="all">All Departments</option>${departments.map(d => `<option value="${escapeHTML(d)}">${escapeHTML(d)}</option>`).join("")}</select>
        <span id="committee-admin-visible-count">Showing ${members.length} of ${members.length} executives</span>
      </section>
      <section id="committee-admin-executive-grid" class="committee-dashboard-executive-grid">
        ${executiveCards || `<div class="committee-dashboard-empty"><i class="fa-solid fa-users"></i><strong>${selected ? "No executives added to this committee yet" : "No executive committees created"}</strong><span>${selected ? "Use Add Executive to publish the first leadership profile for this session." : "Create a committee first, then add its executive members."}</span></div>`}
      </section>`;
  }

  function applyCommitteeExecutiveFilters() {
    const wrap = $("committee-term-manager");
    if (!wrap) return;
    const queryText = String($("committee-admin-search")?.value || "").normalize("NFKC").toLowerCase().trim();
    const dept = String($("committee-admin-department")?.value || "all");
    const cards = [...wrap.querySelectorAll("[data-executive-card]")];
    let shown = 0;
    cards.forEach(card => {
      const search = String(card.dataset.executiveSearch || "").toLowerCase();
      const cardDept = String(card.dataset.executiveDepartment || "");
      const match = (!queryText || search.includes(queryText)) && (dept === "all" || cardDept === dept);
      card.hidden = !match;
      if (match) shown++;
    });
    const counter = $("committee-admin-visible-count");
    if (counter) counter.textContent = `Showing ${shown} of ${cards.length} executive${cards.length === 1 ? "" : "s"}`;
  }

  function openCommitteeTermEditor(termId = "") {
    if (!isAdmin) return;
    const term = termId ? committeeArchiveTerms.find(t => String(t.id) === String(termId)) : null;
    const modal = $("committee-term-edit-modal");
    if (!modal) return;
    const year = new Date().getFullYear();
    const count = committeeArchiveTerms.length + 1;
    const ordinal = n => { const rem100 = n % 100; const suffix = rem100 >= 11 && rem100 <= 13 ? "th" : ({1:"st",2:"nd",3:"rd"}[n % 10] || "th"); return `${n}${suffix}`; };
    $("committee-term-modal-title").textContent = term ? "Edit Committee Information" : "New Committee";
    $("committee-term-form-id").value = term?.id || "";
    $("committee-term-form-title").value = term?.title || `${ordinal(count)} Executive Committee ${year}–${year + 1}`;
    $("committee-term-form-description").value = term?.description || "Meet the elected leadership team of Debating Club of BUBT.";
    modal.classList.add("active");
    modal.setAttribute("aria-hidden", "false");
    setTimeout(() => $("committee-term-form-title")?.focus(), 30);
  }

  function closeCommitteeTermEditor() {
    const modal = $("committee-term-edit-modal");
    if (!modal) return;
    modal.classList.remove("active");
    modal.setAttribute("aria-hidden", "true");
    $("committee-term-form")?.reset();
  }

    async function saveCommitteeTerms() {
    const orderedTerms = [...committeeArchiveTerms]
      .sort((a, b) => (Number(a.order) || 999) - (Number(b.order) || 999));
    if (!orderedTerms.some(t => String(t.id) === String(committeeCurrentTermId))) {
      const markedCurrent = orderedTerms.find(t => t.is_current === true);
      committeeCurrentTermId = String(markedCurrent?.id || orderedTerms.slice(-1)[0]?.id || "");
    }
    const cleanTerms = orderedTerms.map((t, i) => ({
      id: String(t.id),
      title: String(t.title || `Committee ${i + 1}`).trim(),
      description: String(t.description || "").trim(),
      order: i + 1,
      is_current: String(t.id) === String(committeeCurrentTermId)
    }));
    committeeArchiveTerms = cleanTerms;

    let settingsSaved = false;
    try {
      await setDoc(doc(db, "members", COMMITTEE_ARCHIVE_SETTINGS_ID), {
        role: "__committee_archive_settings__",
        terms: cleanTerms,
        current_term_id: committeeCurrentTermId,
        updated_at: Date.now(),
        updated_by: auth.currentUser?.email || auth.currentUser?.uid || "Admin"
      }, { merge: true });
      settingsSaved = true;
    } catch (e) {
      console.warn("Committee settings document is not writable; using member fallback records:", e?.code || e);
    }

    // Keep one harmless placeholder per term as a compatibility fallback, and remove placeholders for deleted terms.
    try {
      const existing = await getDocs(query(collection(db, "members"), where("committee_term_placeholder", "==", true)));
      const keepTerms = new Set(cleanTerms.map(t => String(t.id)));
      const existingByTerm = new Map();
      for (const snap of existing.docs) {
        const data = snap.data() || {};
        const existingTermId = String(data.committee_term_id || "");
        if (!keepTerms.has(existingTermId)) {
          await deleteDoc(doc(db, "members", snap.id));
          continue;
        }
        existingByTerm.set(existingTermId, snap.id);
      }
      for (const term of cleanTerms) {
        const placeholderId = existingByTerm.get(String(term.id)) || `committee_term_${term.id}`;
        await setDoc(doc(db, "members", placeholderId), {
          role: "Committee",
          committee_archive: true,
          committee_term_placeholder: true,
          committee_term_id: term.id,
          term: term.title,
          term_title: term.title,
          term_description: term.description,
          term_order: term.order,
          is_current_term: String(term.id) === String(committeeCurrentTermId),
          current_committee_term_id: committeeCurrentTermId,
          status: "Approved",
          timestamp: Date.now(),
          updated_at: Date.now(),
          updated_by: auth.currentUser?.email || auth.currentUser?.uid || "Admin"
        }, { merge: true });
      }
    } catch (e) {
      if (!settingsSaved) throw e;
      console.warn("Committee term placeholder sync skipped:", e?.code || e);
    }

    if (!committeeAdminSelectedTermId || !cleanTerms.some(t => String(t.id) === String(committeeAdminSelectedTermId))) {
      committeeAdminSelectedTermId = String(committeeCurrentTermId || cleanTerms[0]?.id || "");
    }
    renderPublicCommitteeArchive();
    renderCommitteeArchiveManager();
    try { await syncPublicCommitteeArchive(); }
    catch (publishError) { console.warn('Public committee save mirror failed:', publishError?.code || publishError); }
  }

    async function ensureCommitteeArchiveSeeded() {
    if (!isAdmin || committeeSeedAttempted) return;
    committeeSeedAttempted = true;
    try {
      const generalRef = doc(db, "siteSettings", "general");
      const generalSnap = await getDoc(generalRef);
      const resetComplete = generalSnap.exists() && generalSnap.data()?.committee_archive_reset_v1 === true;
      if (!resetComplete) {
        // Mark the migration as checked without deleting any existing committee data.
        await setDoc(generalRef, {
          committee_archive_reset_v1: true,
          committee_archive_migrated_at: Date.now(),
          committee_archive_migrated_by: auth.currentUser?.email || auth.currentUser?.uid || "Admin"
        }, { merge: true });
      }

      // Load and publish the existing saved committee roster. If the collection is
      // empty, the Admin can add the roster manually from the Committee Manager.
      await loadCommitteeArchiveData();
      setEnhancedStatus("Executive Committee Manager is ready. Existing records are preserved and public-safe profiles are published.", "success");
    } catch (e) {
      console.error("Committee archive initialization failed:", e);
      committeeArchiveLoaded = true;
      committeeArchiveTerms = [];
      committeeArchiveMembers = [];
      committeeCurrentTermId = "";
      committeeAdminSelectedTermId = "";
      renderPublicCommitteeArchive();
      renderCommitteeArchiveManager();
      setEnhancedStatus("Could not clear or load committee records. Check administrator Firestore permissions and use Refresh to retry.", "error");
    }
  }

    function openCommitteeEditor(memberId = "", termId = "") {
    const modal = $("committee-edit-modal");
    if (!modal) return;
    const member = memberId ? committeeArchiveMembers.find(m => m.id === memberId) : null;
    const fallbackTerm = termId || committeeArchiveTerms[committeeArchiveTerms.length - 1]?.id || committeeArchiveTerms[0]?.id || "";
    $("committee-edit-title").textContent = member ? "Edit Committee Member" : "Add Committee Member";
    $("committee-edit-id").value = member?.id || "";
    $("committee-edit-original-term").value = member?.committee_term_id || fallbackTerm;
    $("committee-edit-name").value = member?.name || "";
    $("committee-edit-position").value = member?.position || "Executive Member";
    $("committee-edit-student-id").value = member?.student_id || "";
    $("committee-edit-department").value = member?.department || "";
    $("committee-edit-intake").value = member?.intake || "";
    $("committee-edit-dob").value = member?.dob || "";
    $("committee-edit-gender").value = member?.gender || "";
    $("committee-edit-phone").value = member?.phone || "";
    $("committee-edit-email").value = member?.email || "";
    $("committee-edit-order").value = member?.committee_order || (committeeArchiveMembers.filter(m => committeeTermForMember(m) === fallbackTerm).length + 1);
    $("committee-edit-facebook").value = member?.facebook || "";
    $("committee-edit-linkedin").value = member?.linkedin || "";
    $("committee-edit-bio").value = member?.bio || "";
    $("committee-edit-photo-url").value = member?.photo_url || "";
    committeeEditorOriginalPhotoUrl = member?.photo_url || "";
    committeeEditorPhotoUrl = member?.photo_url || "";
    const select = $("committee-edit-term");
    select.innerHTML = committeeArchiveTerms.map(t => `<option value="${escapeHTML(t.id)}">${escapeHTML(t.title)}</option>`).join("");
    select.value = fallbackTerm;
    setCommitteePhotoPreview(committeeEditorPhotoUrl);
    modal.classList.add("active");
    modal.setAttribute("aria-hidden", "false");
  }

  function closeCommitteeEditor() {
    const modal = $("committee-edit-modal");
    if (!modal) return;
    modal.classList.remove("active");
    modal.setAttribute("aria-hidden", "true");
    $("committee-edit-form")?.reset();
    setCommitteePhotoPreview("");
  }

  function setCommitteePhotoPreview(url = "") {
    const img = $("committee-edit-photo-preview"), wrap = $("committee-edit-photo-preview-wrap");
    if (!img || !wrap) return;
    const clean = safeUrl(url) || String(url || "");
    if (clean) {
      img.src = clean;
      img.style.display = "block";
      wrap.querySelector("i")?.style.setProperty("display", "none");
    } else {
      img.removeAttribute("src");
      img.style.display = "none";
      wrap.querySelector("i")?.style.setProperty("display", "block");
    }
  }

  async function moveCommitteeMember(id, direction) {
    if (!isAdmin) return;
    const member = committeeArchiveMembers.find(m => m.id === id);
    if (!member) return;
    const termId = committeeTermForMember(member);
    const group = committeeArchiveMembers.filter(m => committeeTermForMember(m) === termId).sort((a,b)=>(Number(a.committee_order)||9999)-(Number(b.committee_order)||9999));
    const index = group.findIndex(m => m.id === id);
    const targetIndex = direction === "up" ? index - 1 : index + 1;
    if (index < 0 || targetIndex < 0 || targetIndex >= group.length) return;
    const a = group[index], b = group[targetIndex];
    await Promise.all([updateDoc(doc(db,"members",a.id),{committee_order:Number(b.committee_order)||targetIndex+1,updated_at:Date.now(),updated_by:auth.currentUser?.email||"Admin"}), updateDoc(doc(db,"members",b.id),{committee_order:Number(a.committee_order)||index+1,updated_at:Date.now(),updated_by:auth.currentUser?.email||"Admin"})]);
    await loadCommitteeArchiveData();
    setEnhancedStatus("Committee member order updated.", "success");
  }

  async function deleteCommitteeArchiveMember(id) {
    if (!isAdmin || !id) return;
    const member = committeeArchiveMembers.find(m => m.id === id);
    if (!member) return;
    if (!confirm(`Delete ${member.name || "this committee member"} from the public archive?`)) return;
    try {
      await deleteDoc(doc(db, "members", id));
      await loadCommitteeArchiveData();
      setEnhancedStatus("Committee member removed from the public archive.", "success");
    } catch (e) {
      console.error(e);
      setEnhancedStatus("Unable to delete committee member.", "error");
    }
  }

  async function deleteCommitteeTerm(termId) {
    if (!isAdmin || !termId) return;
    const term = committeeArchiveTerms.find(t => String(t.id) === String(termId));
    if (!term) return;
    const members = committeeArchiveMembers.filter(m => committeeTermForMember(m) === String(termId));
    if (!confirm(`Delete "${term.title}" and its ${members.length} executive profile${members.length === 1 ? "" : "s"}? This cannot be undone.`)) return;
    try {
      await Promise.all(members.map(m => deleteDoc(doc(db, "members", m.id))));
      try { await deleteDoc(doc(db, "members", `committee_term_${termId}`)); } catch (_) {}
      committeeArchiveTerms = committeeArchiveTerms.filter(t => String(t.id) !== String(termId)).map((t, i) => ({ ...t, order: i + 1 }));
      if (String(committeeCurrentTermId) === String(termId)) {
        committeeCurrentTermId = String(committeeArchiveTerms.find(t => t.is_current)?.id || committeeArchiveTerms.slice(-1)[0]?.id || "");
      }
      if (String(committeeAdminSelectedTermId) === String(termId)) committeeAdminSelectedTermId = String(committeeCurrentTermId || committeeArchiveTerms[0]?.id || "");
      await saveCommitteeTerms();
      await loadCommitteeArchiveData();
      setEnhancedStatus("Committee and its executive profiles deleted successfully.", "success");
    } catch (e) {
      console.error(e);
      setEnhancedStatus("Unable to delete the committee. Check Firestore permissions and try again.", "error");
    }
  }

    function setupCommitteeAdminManager() {
    $("committee-publish-public-btn")?.addEventListener("click", async () => {
      const button = $("committee-publish-public-btn");
      if (!isAdmin || !auth.currentUser) {
        setEnhancedStatus("Only an authorized administrator can publish the Committee page.", "error");
        return;
      }
      const original = button.innerHTML;
      button.disabled = true;
      button.innerHTML = '<i class="fa-solid fa-spinner fa-spin"></i> Publishing…';
      try {
        const loaded = await loadCommitteeArchiveData();
        if (loaded !== true) throw new Error("Could not read Committee source records. Public data was not changed; check Admin read permission on members.");
        const result = await syncPublicCommitteeArchive();
        if (!result?.ok) throw new Error(result?.reason === 'no-approved-committee-source-records'
          ? 'No approved Committee profiles were found in the private members collection. Check that each executive record is marked role=Committee or committee_archive=true and status=Approved.'
          : "Admin authorization is required to publish the public Committee.");
        if (result.publishedCount === 0) {
          setEnhancedStatus(`Published committee terms, but found 0 approved profiles across ${result.termCount} term(s). Check each executive record status.`, "warning");
        } else {
          setEnhancedStatus(`Published ${result.publishedCount} approved Committee profile(s) across ${result.termCount} term(s). Open the public site in an Incognito window to verify.`, "success");
        }
      } catch (error) {
        console.error("Manual public Committee publish failed:", error);
        setEnhancedStatus(`Public Committee publish failed: ${error?.code || error?.message || "unknown error"}`, "error");
      } finally {
        button.disabled = false;
        button.innerHTML = original;
      }
    });

    $("committee-refresh-btn")?.addEventListener("click", async () => {
      try {
        if (isAdmin) committeeSeedAttempted = false;
        await loadCommitteeArchiveData();
        if (isAdmin) await ensureCommitteeArchiveSeeded();
        setEnhancedStatus("Committee archive refreshed.", "success");
      } catch (e) {
        console.error(e);
        setEnhancedStatus("Unable to refresh the committee archive.", "error");
      }
    });

    const wrap = $("committee-term-manager");
    wrap?.addEventListener("click", async event => {
      const newTerm = event.target.closest("[data-committee-new-term]");
      if (newTerm) { openCommitteeTermEditor(""); return; }

      const selectTerm = event.target.closest("[data-term-select]");
      if (selectTerm) {
        committeeAdminSelectedTermId = String(selectTerm.dataset.termSelect || "");
        renderCommitteeArchiveManager();
        return;
      }

      const editTerm = event.target.closest("[data-term-edit-info]");
      if (editTerm) { openCommitteeTermEditor(editTerm.dataset.termEditInfo); return; }

      const deleteTerm = event.target.closest("[data-term-delete]");
      if (deleteTerm) { await deleteCommitteeTerm(deleteTerm.dataset.termDelete); return; }

      const setCurrent = event.target.closest("[data-term-set-current]");
      if (setCurrent) {
        if (!isAdmin) { setEnhancedStatus("Administrator access is required to set the current committee.", "error"); return; }
        const term = committeeArchiveTerms.find(t => String(t.id) === String(setCurrent.dataset.termSetCurrent));
        if (!term) return;
        try {
          committeeCurrentTermId = String(term.id);
          committeeAdminSelectedTermId = String(term.id);
          await saveCommitteeTerms();
          await loadCommitteeArchiveData();
          setEnhancedStatus(`“${term.title}” is now the current committee and is shown by default on the public website.`, "success");
        } catch (e) {
          console.error(e);
          setEnhancedStatus("Unable to change the current committee. Check Firestore permissions.", "error");
        }
        return;
      }

      const addExecutive = event.target.closest("[data-committee-add-executive]");
      if (addExecutive) {
        if (!committeeArchiveTerms.length) { setEnhancedStatus("Create a committee before adding an executive.", "error"); return; }
        openCommitteeEditor("", committeeAdminSelectedTermId || committeeCurrentTermId || committeeArchiveTerms[0].id);
        return;
      }

      const addMember = event.target.closest("[data-member-add]");
      if (addMember) { openCommitteeEditor("", addMember.dataset.memberAdd); return; }
      const editMember = event.target.closest("[data-member-edit]");
      if (editMember) { openCommitteeEditor(editMember.dataset.memberEdit); return; }
      const deleteMember = event.target.closest("[data-member-delete]");
      if (deleteMember) { await deleteCommitteeArchiveMember(deleteMember.dataset.memberDelete); return; }
      const move = event.target.closest("[data-member-move]");
      if (move) { await moveCommitteeMember(move.dataset.memberId, move.dataset.memberMove); return; }
    });

    wrap?.addEventListener("input", event => {
      if (event.target?.id === "committee-admin-search") applyCommitteeExecutiveFilters();
    });
    wrap?.addEventListener("change", event => {
      if (event.target?.id === "committee-admin-department") applyCommitteeExecutiveFilters();
    });

    $("committee-term-edit-close")?.addEventListener("click", closeCommitteeTermEditor);
    $("committee-term-edit-cancel")?.addEventListener("click", closeCommitteeTermEditor);
    $("committee-term-edit-modal")?.addEventListener("click", event => {
      if (event.target === $("committee-term-edit-modal")) closeCommitteeTermEditor();
    });
    $("committee-term-form")?.addEventListener("submit", async event => {
      event.preventDefault();
      if (!isAdmin) return;
      const button = $("committee-term-save");
      const original = button.innerHTML;
      button.disabled = true;
      button.innerHTML = '<i class="fa-solid fa-circle-notch fa-spin"></i> Saving…';
      try {
        const id = String($("committee-term-form-id").value || "").trim();
        const title = String($("committee-term-form-title").value || "").trim();
        const description = String($("committee-term-form-description").value || "").trim();
        if (!title) throw new Error("Please enter a committee name or session.");
        if (id) {
          const target = committeeArchiveTerms.find(t => String(t.id) === id);
          if (!target) throw new Error("Committee not found. Refresh and try again.");
          target.title = title;
          target.description = description;
          // Keep member term metadata in sync when a committee session/title changes.
          const affectedExecutives = committeeArchiveMembers.filter(member => String(member.committee_term_id || member.term_id || "") === id);
          await Promise.all(affectedExecutives.map(member => updateDoc(doc(db, "members", member.id), {
            term: title, term_title: title, term_description: description,
            updated_at: Date.now(), updated_by: auth.currentUser?.email || "Admin"
          })));
        } else {
          const newTerm = { id: `term-${Date.now()}`, title, description, order: committeeArchiveTerms.length + 1, is_current: committeeArchiveTerms.length === 0 };
          committeeArchiveTerms.push(newTerm);
          if (!committeeCurrentTermId) committeeCurrentTermId = String(newTerm.id);
          committeeAdminSelectedTermId = String(newTerm.id);
        }
        await saveCommitteeTerms();
        closeCommitteeTermEditor();
        await loadCommitteeArchiveData();
        setEnhancedStatus(id ? "Committee information updated. The public website has been refreshed." : "New committee created. Add its executives to publish the leadership roster.", "success");
      } catch (e) {
        console.error("Committee term save failed:", e);
        setEnhancedStatus(e?.message || "Unable to save the committee. Check Firestore permissions.", "error");
      } finally {
        button.disabled = false;
        button.innerHTML = original;
      }
    });

    $("committee-edit-close")?.addEventListener("click", closeCommitteeEditor);
    $("committee-edit-cancel")?.addEventListener("click", closeCommitteeEditor);
    $("committee-edit-modal")?.addEventListener("click", e => { if (e.target === $("committee-edit-modal")) closeCommitteeEditor(); });
    $("committee-edit-remove-photo")?.addEventListener("click", () => { committeeEditorPhotoUrl=""; $("committee-edit-photo-url").value=""; $("committee-edit-photo-file").value=""; setCommitteePhotoPreview(""); });
    $("committee-edit-photo-url")?.addEventListener("input", e => { committeeEditorPhotoUrl = e.target.value.trim(); setCommitteePhotoPreview(committeeEditorPhotoUrl); });
    $("committee-edit-photo-file")?.addEventListener("change", async e => {
      const file = e.target.files?.[0];
      if (!file) return;
      try {
        if (file.size > 5 * 1024 * 1024) throw new Error("Committee photo must be 5 MB or smaller.");
        committeeEditorPhotoUrl = await optimizeStudentPhoto(file);
        $("committee-edit-photo-url").value = committeeEditorPhotoUrl;
        setCommitteePhotoPreview(committeeEditorPhotoUrl);
      } catch (err) { showToast(err.message || "Unable to process committee photo.","error"); }
    });
    $("committee-edit-form")?.addEventListener("submit", async e => {
      e.preventDefault();
      if (!isAdmin) return;
      const btn = $("committee-edit-save"), original = btn.innerHTML;
      btn.disabled = true; btn.innerHTML = '<i class="fa-solid fa-circle-notch fa-spin"></i> Saving…';
      try {
        const id = $("committee-edit-id").value.trim();
        const termId = $("committee-edit-term").value;
        const term = committeeArchiveTerms.find(t=>String(t.id)===String(termId));
        if (!term) throw new Error("Please select a committee term.");
        const photo = $("committee-edit-photo-url").value.trim() || committeeEditorPhotoUrl || "";
        const payload = {
          role:"Committee", committee_archive:true, committee_term_id:termId, term:term.title, term_title:term.title,
          name:escapeHTML($("committee-edit-name").value.trim()), position:escapeHTML($("committee-edit-position").value.trim()),
          student_id:escapeHTML($("committee-edit-student-id").value.trim()),
          department:escapeHTML($("committee-edit-department").value.trim()), intake:escapeHTML($("committee-edit-intake").value.trim()),
          dob:escapeHTML($("committee-edit-dob").value), gender:escapeHTML($("committee-edit-gender").value),
          phone:escapeHTML($("committee-edit-phone").value.trim()), email:escapeHTML($("committee-edit-email").value.trim()),
          bio:escapeHTML($("committee-edit-bio").value.trim()), facebook:safeUrl($("committee-edit-facebook").value), linkedin:safeUrl($("committee-edit-linkedin").value),
          committee_order:Math.max(1, Number($("committee-edit-order").value)||1), photo_url:photo, profile_photo:photo, member_photo_url:photo,
          status:"Approved", updated_at:Date.now(), updated_by:auth.currentUser?.email||"Admin"
        };
        if (id) {
          await updateDoc(doc(db,"members",id), payload);
        } else {
          payload.timestamp = Date.now();
          const newId = `committee_archive_${termId}_${Date.now()}`;
          await setDoc(doc(db, "members", newId), payload, { merge:true });
        }
        closeCommitteeEditor();
        committeeAdminSelectedTermId = String(termId);
        await loadCommitteeArchiveData();
        setEnhancedStatus(id ? "Executive profile updated and published on the public website." : "Executive added and published on the public website.", "success");
      } catch (err) { console.error(err); showToast(err.message || "Unable to save executive profile.","error"); }
      finally { btn.disabled=false; btn.innerHTML=original; }
    });
  }

    // Make committee applications show only real application records, not archived public leaders.
  const legacyRenderCommitteeApplications = renderCommitteeApplications;
  renderCommitteeApplications = function() {
    const appList = committeeList.filter(m => !m[COMMITTEE_ARCHIVE_FLAG] && m.role === "Committee");
    const approved = appList.filter(m=>m.status==="Approved").length;
    const pending = appList.filter(m=>m.status==="Pending").length;
    if ($("committee-approved-count")) $("committee-approved-count").textContent = approved;
    if ($("committee-pending-count")) $("committee-pending-count").textContent = pending;
    const body = $("committee-table-body"); if (!body) return;
    if (!appList.length) { body.innerHTML='<tr><td colspan="6" style="padding:2rem;text-align:center;color:var(--text-muted);">No committee registrations yet.</td></tr>'; return; }
    body.innerHTML = [...appList].sort((a,b)=>(Number(b.timestamp)||0)-(Number(a.timestamp)||0)).map(m=>{
      const st=m.status||"Pending"; const cls=st==="Approved"?"committee-status-approved":(st==="Rejected"?"committee-status-rejected":"committee-status-pending");
      const actions = `<div class="committee-action-row">${st !== "Approved" ? `<button class="committee-action approve committee-action-btn" data-id="${escapeHTML(m.id)}" data-action="approve"><i class="fa-solid fa-check"></i> Approve</button>` : `<button class="committee-action success committee-action-btn" data-id="${escapeHTML(m.id)}" data-action="publish"><i class="fa-solid fa-bullhorn"></i> Publish</button>`}<button class="committee-action committee-action-btn" data-id="${escapeHTML(m.id)}" data-action="edit"><i class="fa-solid fa-pen"></i> Edit Profile</button><button class="committee-action reject committee-action-btn" data-id="${escapeHTML(m.id)}" data-action="reject"><i class="fa-solid fa-xmark"></i> ${st==="Approved"?"Revoke":"Reject"}</button><button class="committee-action delete committee-action-btn" data-id="${escapeHTML(m.id)}" data-action="delete"><i class="fa-solid fa-trash"></i></button></div>`;
      return `<tr><td><div style="font-weight:700;color:var(--text-main);">${escapeHTML(m.name||"Unnamed")}</div><div style="font-size:.68rem;color:var(--text-muted);font-family:Inter,sans-serif;font-variant-numeric:tabular-nums;">ID: ${escapeHTML(m.student_id||"—")}</div></td><td><div style="font-weight:700;color:var(--primary);font-size:.78rem;">${escapeHTML(m.position||"Committee")}</div><div style="font-size:.68rem;color:var(--text-muted);">${escapeHTML(m.term||"—")}</div></td><td><div style="font-size:.78rem;color:var(--text-main);">${escapeHTML(m.department||"—")}</div><div style="font-size:.68rem;color:var(--text-muted);">Intake ${escapeHTML(m.intake||"—")}</div></td><td><div style="font-size:.75rem;color:var(--text-main);">${escapeHTML(m.phone||"—")}</div><div style="font-size:.68rem;color:var(--text-muted);word-break:break-word;">${escapeHTML(m.email||"—")}</div></td><td><span class="committee-table-status ${cls}"><i class="fa-solid ${st==="Approved"?"fa-circle-check":(st==="Rejected"?"fa-circle-xmark":"fa-hourglass-half")}"></i> ${escapeHTML(st)}</span></td><td style="text-align:center;">${actions}</td></tr>`;
    }).join("");
  };

  const legacyCommitteeAction = committeeAction;
  committeeAction = async function(id, action) {
    if (action === "edit") {
      if (!isAdmin || !id) return;
      const application = committeeList.find(m => m.id === id && !m[COMMITTEE_ARCHIVE_FLAG]);
      if (!application) return;
      const archiveMember = committeeArchiveMembers.find(m => m.published_from_application === id);
      if (archiveMember) openCommitteeEditor(archiveMember.id);
      else openCommitteeEditor("", committeeArchiveTerms.find(t => String(t.title||"").trim()===String(application.term||"").trim())?.id || "");
      return;
    }
    if (action !== "publish") return legacyCommitteeAction(id, action);
    if (!isAdmin || !id) return;
    const application = committeeList.find(m=>m.id===id && !m[COMMITTEE_ARCHIVE_FLAG]);
    if (!application) return;
    try {
      const title = String(application.term||"").trim();
      let term = committeeArchiveTerms.find(t=>String(t.title||"").trim()===title);
      if (!term) {
        term = {id:`term-${Date.now()}`,title:title||"Current Executive Committee",description:"Meet the elected leadership team of Debating Club of BUBT.",order:committeeArchiveTerms.length+1};
        committeeArchiveTerms=[...committeeArchiveTerms,term];
        await saveCommitteeTerms();
      }
      const count = committeeArchiveMembers.filter(m=>committeeTermForMember(m)===term.id).length;
      const archiveRef = doc(db, `committee_archive_${term.id}_${Date.now()}`);
      await setDoc(archiveRef, {
        role:"Committee", committee_archive:true, committee_term_id:term.id, term:term.title,
        name:application.name||"", position:application.position||"Executive Member", department:application.department||"", intake:application.intake||"",
        dob:application.dob||"", gender:application.gender||"", phone:application.phone||"", email:application.email||"",
        bio:application.bio||"", facebook:safeUrl(application.facebook), linkedin:safeUrl(application.linkedin),
        photo_url:application.photo_url||application.profile_photo||"", status:"Approved", committee_order:count+1, timestamp:Date.now(),
        published_from_application:id, updated_at:Date.now(), updated_by:auth.currentUser?.email||"Admin"
      }, {merge:true});
      await loadCommitteeArchiveData();
      showToast("Committee application published to the public archive.");
    } catch(e){ console.error("Publish committee failed:",e); showToast("Unable to publish this committee profile.","error"); }
  };

  // =========================================================
  // PROFESSIONAL ANNOUNCEMENT MANAGER — editable drafts + reliable save
  // =========================================================
  let radarDraftItems = null;
  let radarDraftDirty = false;
  let radarSaveInFlight = false;

  function getTickerMessages() {
    if (Array.isArray(siteSettings.ticker_items)) {
      return [...new Set(siteSettings.ticker_items
        .map(value => String(value ?? '').trim().replace(/\s+/g, ' '))
        .filter(Boolean))];
    }
    return [...new Set(String(siteSettings.ticker_message ?? '')
      .split('|').map(value => value.trim().replace(/\s+/g, ' ')).filter(Boolean))];
  }

  function readRadarDraftFromDOM() {
    const list = $('radar-admin-list');
    if (!list) return Array.isArray(radarDraftItems) ? [...radarDraftItems] : getTickerMessages();
    return [...list.querySelectorAll('[data-radar-input]')]
      .map(input => String(input.value || '').trim().replace(/\s+/g, ' '))
      .filter(Boolean);
  }

  function updateRadarSaveStatus(state = 'saved', message = '') {
    const status = $('radar-admin-save-status');
    if (!status) return;
    const presets = {
      saved: { icon: 'fa-circle-check', text: message || 'All announcements are saved to the website.', className: 'success' },
      dirty: { icon: 'fa-circle-exclamation', text: message || 'You have unsaved announcement changes.', className: 'pending' },
      saving: { icon: 'fa-circle-notch fa-spin', text: message || 'Saving announcements…', className: 'saving' },
      error: { icon: 'fa-circle-xmark', text: message || 'Could not save announcements. Please try again.', className: 'error' }
    };
    const item = presets[state] || presets.saved;
    status.className = `radar-admin-save-status ${item.className}`;
    status.innerHTML = `<i class="fa-solid ${item.icon}" aria-hidden="true"></i><span>${escapeHTML(item.text)}</span>`;
  }

  function syncRadarTextareaFromBuilder(markDirty = true) {
    const values = readRadarDraftFromDOM();
    radarDraftItems = values;
    const hidden = $('admin-site-ticker');
    if (hidden) hidden.value = values.join(' | ');
    renderRadarPreview(values);
    const count = $('radar-admin-count');
    const savedDraftCount = values.length;
    if (count) count.textContent = `${savedDraftCount} announcement${savedDraftCount === 1 ? '' : 's'}`;
    if (markDirty) {
      radarDraftDirty = true;
      updateRadarSaveStatus('dirty');
    }
    return values;
  }

  function renderRadarBuilder(values = null) {
    const list = $('radar-admin-list');
    if (!list) return;
    if (Array.isArray(values)) radarDraftItems = [...values];
    else if (radarDraftItems === null || !radarDraftDirty) radarDraftItems = getTickerMessages();

    const current = Array.isArray(radarDraftItems) ? radarDraftItems : [];
    if (!current.length) {
      list.innerHTML = `
        <div class="radar-admin-empty">
          <span class="radar-admin-empty-icon"><i class="fa-regular fa-bell-slash"></i></span>
          <strong>No announcements added yet</strong>
          <span>Add your first announcement to display it in the homepage ticker.</span>
        </div>`;
    } else {
      list.innerHTML = current.map((value, index) => `
        <div class="radar-admin-item" data-radar-row="${index}">
          <div class="radar-admin-number">${index + 1}</div>
          <div class="radar-admin-text">
            <label class="radar-admin-input-label" for="radar-announcement-${index}">Announcement ${index + 1}</label>
            <input id="radar-announcement-${index}" type="text" class="form-input" data-radar-input value="${escapeHTML(value)}" maxlength="240" placeholder="Write your announcement here…" aria-label="Announcement ${index + 1}">
          </div>
          <div class="radar-admin-actions">
            <button type="button" class="radar-action-btn" data-radar-up="${index}" title="Move up" aria-label="Move announcement ${index + 1} up" ${index === 0 ? 'disabled' : ''}><i class="fa-solid fa-arrow-up"></i></button>
            <button type="button" class="radar-action-btn" data-radar-down="${index}" title="Move down" aria-label="Move announcement ${index + 1} down" ${index === current.length - 1 ? 'disabled' : ''}><i class="fa-solid fa-arrow-down"></i></button>
            <button type="button" class="radar-action-btn danger" data-radar-delete="${index}" title="Delete announcement" aria-label="Delete announcement ${index + 1}"><i class="fa-solid fa-trash"></i></button>
          </div>
        </div>`).join('');
    }

    const hidden = $('admin-site-ticker');
    if (hidden) hidden.value = current.join(' | ');
    const count = $('radar-admin-count');
    const visibleCount = current.filter(value => String(value || '').trim()).length;
    if (count) count.textContent = `${visibleCount} announcement${visibleCount === 1 ? '' : 's'}`;
    renderRadarPreview(current.filter(value => String(value || '').trim()));
    if (!radarDraftDirty) updateRadarSaveStatus('saved');
  }

  function updateClubMomentAdminPreview() {}
  function bindClubMomentEditorPreview() {}

  function renderRadarPreview(values = Array.isArray(radarDraftItems) ? radarDraftItems : getTickerMessages()) {
    const preview = $('radar-admin-preview-text');
    if (!preview) return;
    const visibleValues = values.map(value => String(value || '').trim()).filter(Boolean);
    preview.innerHTML = visibleValues.length
      ? visibleValues.map(value => `<div class="radar-preview-item"><strong>ANNOUNCEMENT</strong><span class="radar-preview-separator">•</span><span>${escapeHTML(value)}</span></div>`).join('')
      : '<span class="radar-preview-empty">No announcements will be shown until you add one.</span>';
  }

  function setupRadarBuilder() {
    radarDraftItems = getTickerMessages();
    renderRadarBuilder(radarDraftItems);
    // Load the current announcements each time the admin opens Live Radar.
    document.addEventListener('click', event => {
      if (radarDraftDirty || !event.target.closest?.('[data-admin-panel="notices"]')) return;
      radarDraftItems = getTickerMessages();
      renderRadarBuilder(radarDraftItems);
    });

    const list = $('radar-admin-list');
    if (list && !list.dataset.radarBound) {
      list.dataset.radarBound = 'true';
      list.addEventListener('input', event => {
        if (event.target.matches('[data-radar-input]')) syncRadarTextareaFromBuilder(true);
      });
      list.addEventListener('click', event => {
        const up = event.target.closest('[data-radar-up]');
        const down = event.target.closest('[data-radar-down]');
        const del = event.target.closest('[data-radar-delete]');
        if (!up && !down && !del) return;

        const current = [...list.querySelectorAll('[data-radar-input]')]
          .map(input => String(input.value || '').trim().replace(/\s+/g, ' '));
        if (up) {
          const index = Number(up.dataset.radarUp);
          if (index > 0 && index < current.length) [current[index - 1], current[index]] = [current[index], current[index - 1]];
        } else if (down) {
          const index = Number(down.dataset.radarDown);
          if (index >= 0 && index < current.length - 1) [current[index], current[index + 1]] = [current[index + 1], current[index]];
        } else if (del) {
          const index = Number(del.dataset.radarDelete);
          if (index >= 0 && index < current.length && !window.confirm('Delete this announcement from the website?')) return;
          if (index >= 0 && index < current.length) current.splice(index, 1);
        }
        radarDraftItems = current.filter(Boolean);
        radarDraftDirty = true;
        renderRadarBuilder(radarDraftItems);
        updateRadarSaveStatus('dirty');
        if (del) $('radar-save-announcements')?.click(); // a delete goes live at once
      });
    }

    $('radar-add-item')?.addEventListener('click', () => {
      const current = readRadarDraftFromDOM();
      current.push('');
      radarDraftItems = current;
      radarDraftDirty = true;
      renderRadarBuilder(current);
      updateRadarSaveStatus('dirty');
      const inputs = $('radar-admin-list')?.querySelectorAll('[data-radar-input]');
      inputs?.[inputs.length - 1]?.focus();
    });

    $('radar-preview-toggle')?.addEventListener('click', () => {
      const preview = $('radar-admin-preview');
      preview?.classList.toggle('hidden-section');
      const button = $('radar-preview-toggle');
      if (button) button.innerHTML = preview?.classList.contains('hidden-section')
        ? '<i class="fa-solid fa-eye"></i> Preview'
        : '<i class="fa-solid fa-eye-slash"></i> Hide Preview';
    });

    $('radar-save-announcements')?.addEventListener('click', async () => {
      if (radarSaveInFlight) return;
      if (!isAdmin || !auth.currentUser) {
        showToast('Please sign in as an authorized administrator first.', 'error');
        return;
      }
      const values = readRadarDraftFromDOM();
      await saveWebsiteSettingsFromEditor({ tickerItems: values, includeGeneralFields: false });
    });
  }

  async function saveWebsiteSettingsFromEditor({ tickerItems = null, includeGeneralFields = true } = {}) {
    if (radarSaveInFlight) return false;
    if (!isAdmin || !auth.currentUser) {
      showToast('Please sign in as an authorized administrator first.', 'error');
      return false;
    }

    const items = (Array.isArray(tickerItems) ? tickerItems : readRadarDraftFromDOM())
      .map(value => String(value ?? '').trim().replace(/\s+/g, ' '))
      .filter(Boolean);
    const now = Date.now();
    const nextSettings = {
      ...siteSettings,
      ticker_message: items.join(' | '),
      ticker_items: items,
      ticker_updated_at: now
    };

    if (includeGeneralFields) {
      nextSettings.hero_title = $('admin-site-hero-title')?.value.trim() || SITE_DEFAULTS.hero_title;
      nextSettings.hero_subtitle = $('admin-site-hero-subtitle')?.value.trim() || SITE_DEFAULTS.hero_subtitle;
      nextSettings.hero_desc = $('admin-site-hero-desc')?.value.trim() || SITE_DEFAULTS.hero_desc;
      nextSettings.registration_enabled = !!$('admin-registration-open')?.checked;
      nextSettings.active_membership_cycle = $('admin-active-membership-cycle')?.value || SITE_DEFAULTS.active_membership_cycle;
    }

    const saveButton = includeGeneralFields ? $('save-site-settings') : $('radar-save-announcements');
    const originalButtonHTML = saveButton?.innerHTML || '';
    radarSaveInFlight = true;
    [ $('radar-save-announcements'), $('save-site-settings') ].forEach(button => { if (button) button.disabled = true; });
    if (saveButton) saveButton.innerHTML = '<i class="fa-solid fa-circle-notch fa-spin"></i> Saving…';
    updateRadarSaveStatus('saving');

    try {
      await saveLiveRadarMessage(items, nextSettings);
      siteSettings = nextSettings;
      try { await syncPublicHomeSettings(); }
      catch (publishError) { console.warn('Public homepage settings mirror failed:', publishError?.code || publishError); }
      radarDraftItems = [...items];
      radarDraftDirty = false;
      applySiteSettings();
      renderRadarBuilder(radarDraftItems);
      updateRadarSaveStatus('saved', items.length
        ? `${items.length} announcement${items.length === 1 ? '' : 's'} saved successfully.`
        : 'All announcements were removed from the public ticker.');
      showToast(items.length ? 'Announcements saved successfully!' : 'All announcements deleted successfully!');
      return true;
    } catch (error) {
      console.error('Announcement / website settings save failed:', error);
      radarDraftDirty = true;
      const readableError = error?.cause
        ? firestoreWriteError(error.cause, 'save announcements')
        : (error?.message || 'Could not save announcements. Please check your connection and Firebase permissions.');
      updateRadarSaveStatus('error', readableError);
      showToast(readableError, 'error');
      return false;
    } finally {
      radarSaveInFlight = false;
      [ $('radar-save-announcements'), $('save-site-settings') ].forEach(button => { if (button) button.disabled = false; });
      if (saveButton) saveButton.innerHTML = originalButtonHTML;
    }
  }

  if ($('save-site-settings')) {
    $('save-site-settings').onclick = async () => {
      const values = readRadarDraftFromDOM();
      await saveWebsiteSettingsFromEditor({ tickerItems: values, includeGeneralFields: true });
    };
  }

  // Write the same version to both supported stores when permitted. If one
  // store is blocked by Firestore rules, the other remains a working source.
  saveLiveRadarMessage = async function(message, settingsToSave = {}) {
    const items = Array.isArray(message)
      ? message.map(value => String(value ?? '').trim().replace(/\s+/g, ' ')).filter(Boolean)
      : String(message ?? '').split('|').map(value => value.trim().replace(/\s+/g, ' ')).filter(Boolean);
    const now = Number(settingsToSave.ticker_updated_at) || Date.now();
    const cleanSettings = {
      ...siteSettings,
      ...settingsToSave,
      ticker_message: items.join(' | '),
      ticker_items: items,
      ticker_updated_at: now,
      updated_at: now,
      updated_by: auth.currentUser?.email || auth.currentUser?.uid || 'Admin'
    };
    const memberPayload = {
      ...cleanSettings,
      role: SITE_EDITOR_ROLE,
      status: 'System',
      timestamp: now
    };

    let memberSaved = false;
    let generalSaved = false;
    let memberError = null;
    let generalError = null;

    try {
      await setDoc(doc(db, 'members', SITE_EDITOR_DOC_ID), memberPayload, { merge: true });
      memberSaved = true;
    } catch (fixedDocumentError) {
      memberError = fixedDocumentError;
      // Backward compatibility: older installs may have a randomly-ID'd
      // site-editor document created by the first version of the manager.
      try {
        const existing = await getDocs(query(collection(db, 'members'), where('role', '==', SITE_EDITOR_ROLE)));
        const target = existing.docs.find(item => item.id === SITE_EDITOR_DOC_ID) ||
          [...existing.docs].sort((a, b) => Number(b.data()?.updated_at || b.data()?.timestamp || 0) - Number(a.data()?.updated_at || a.data()?.timestamp || 0))[0];
        if (target) await updateDoc(target.ref, memberPayload);
        else await addDoc(collection(db, 'members'), memberPayload);
        memberSaved = true;
      } catch (legacyMemberError) {
        memberError = legacyMemberError;
        // Last member-store attempt: rules may allow create but not list/query.
        try {
          await addDoc(collection(db, 'members'), memberPayload);
          memberSaved = true;
        } catch (createError) {
          memberError = createError;
        }
      }
    }

    try {
      const { role, status, ...generalPayload } = cleanSettings;
      await setDoc(doc(db, 'siteSettings', 'general'), generalPayload, { merge: true });
      generalSaved = true;
    } catch (error) {
      generalError = error;
    }

    if (!memberSaved && !generalSaved) {
      const causes = [memberError, generalError].filter(Boolean);
      const detail = causes.map(error => error?.message || error?.code || 'Unknown Firebase error').join(' | ');
      const failure = new Error(detail
        ? `Announcements could not be saved. Firebase rejected both available save locations: ${detail}`
        : 'Announcements could not be saved. Check your connection and administrator permissions.');
      failure.cause = memberError || generalError || null;
      failure.code = failure.cause?.code || '';
      throw failure;
    }

    return { memberSaved, generalSaved };
  };

  const legacyApplySiteSettings = applySiteSettings;
  applySiteSettings = function() {
    legacyApplySiteSettings();
    const ticker = $("live-ticker-text");
    const values = getTickerMessages();
    if (ticker) renderLiveTickerMessages(values);
    if (isAdmin && !radarDraftDirty) renderRadarBuilder(values);
  };

  // =========================================================
  // PROFESSIONAL RECEIPT BUILDER + SAVE/SHARE IMAGE
  // =========================================================
  function receiptEsc(value) { return escapeHTML(value === undefined || value === null || value === "" ? "N/A" : String(value)); }
  function receiptPhotoMarkup(url) {
    const clean = safeUrl(url) || String(url || "");
    return clean
      ? `<img class="receipt-member-photo" src="${escapeHTML(clean)}" alt="Member photo" loading="eager" decoding="async" crossorigin="anonymous" referrerpolicy="no-referrer" onerror="this.style.display='none';this.nextElementSibling.style.display='flex';"><div class="receipt-member-photo" style="display:none;align-items:center;justify-content:center;color:#0a7ab8;background:#f8fafc;"><i class="fa-solid fa-user"></i></div>`
      : `<div class="receipt-member-photo" style="display:flex;align-items:center;justify-content:center;color:#0a7ab8;background:#f8fafc;"><i class="fa-solid fa-user"></i></div>`;
  }
  function buildReceiptNumber(data, fallback = '') {
    const raw = String(data?.student_id || fallback || data?.tracking_id || data?.id || 'MEMBER').trim();
    const safe = raw.replace(/[^a-zA-Z0-9-]/g, '').slice(0, 28) || 'MEMBER';
    return `BUBTDC-${safe}`;
  }

  function professionalReceiptHTML(data, { receiptNo='', trackingId="N/A", status="Pending", amount="150 BDT", dateTime="", title="Membership Receipt" } = {}) {
    const statusText = String(status || data?.status || 'Pending');
    const approved = statusText.toLowerCase() === 'approved';
    const existing = !!(data?.receipt_exempt || isExistingMemberRecord(data) || String(data?.payment_method || '').toLowerCase() === 'not applicable');
    const rawMethod = String(data?.payment_method || '').trim();
    const payment = existing ? 'Not Applicable' : (/nagad/i.test(rawMethod) ? 'Nagad' : (/bkash/i.test(rawMethod) ? 'bKash' : (/cash/i.test(rawMethod) ? 'Cash' : (rawMethod || 'Cash'))));
    const paymentRefLabel = payment === 'Cash' ? 'Received By' : (['bKash','Nagad'].includes(payment) ? 'Transaction ID' : 'Payment Reference');
    const paymentRef = existing ? 'No new payment required' : (data?.payment_ref || 'Not provided');
    const photo = data?.photo_url || data?.profile_photo || data?.member_photo_url || data?.photo || data?.photoUrl || data?.photoURL || data?.avatar_url || '';
    const skills = Array.isArray(data?.skills) ? data.skills.join(', ') : (data?.skills || 'Not specified');
    const dept = [data?.department, data?.intake ? `Intake ${data.intake}` : '', data?.section ? `Section ${data.section}` : ''].filter(Boolean).join(' • ');
    const generatedTime = dateTime || `${fmtDate(data?.timestamp || Date.now())} ${fmtTime(data?.timestamp || Date.now())}`;
    const paidStatus = existing ? 'NOT APPLICABLE' : (data?.payment_status ? String(data.payment_status).toUpperCase() : (data?.payment_ref ? 'PAID' : 'PENDING'));
    const item = (label, value, full=false) => `<div class="receipt-a4-item${full ? ' receipt-a4-full' : ''}"><span>${escapeHTML(label)}</span><strong>${receiptEsc(value || '—')}</strong></div>`;
    const fallbackIcon = '<i class="fa-solid fa-user" aria-hidden="true"></i>';
    return `<div class="receipt-paper receipt-a4">
      <div class="receipt-a4-topline"></div>
      <header class="receipt-a4-brand">
        <img class="receipt-a4-logo" src="assets/Logo/logo.png" alt="Debating Club of BUBT" crossorigin="anonymous" onerror="this.style.display='none'">
        <div class="receipt-a4-kicker">BUBT • STUDENT ORGANIZATION</div>
        <div class="receipt-a4-club-name">DEBATING CLUB OF BUBT</div>
        <div class="receipt-a4-document-title">${escapeHTML(title || 'MEMBERSHIP RECEIPT')}</div>
        <div class="receipt-a4-subtitle">Voice of Logic • Inspiring Minds, Empowering Voices</div>
      </header>

      <div class="receipt-a4-summary">
        <div class="receipt-a4-summary-card"><span>RECEIPT NO.</span><strong>${receiptEsc(receiptNo || buildReceiptNumber(data, trackingId))}</strong></div>
        <div class="receipt-a4-summary-card"><span>ISSUED ON</span><strong>${receiptEsc(generatedTime)}</strong></div>
        <div class="receipt-a4-summary-card receipt-a4-payment-status ${paidStatus === 'PAID' ? 'is-paid' : (paidStatus === 'NOT APPLICABLE' ? 'is-na' : 'is-pending')}"><span>PAYMENT STATUS</span><strong>${receiptEsc(paidStatus)}</strong></div>
      </div>

      <section class="receipt-a4-panel receipt-a4-personal-panel">
        <div class="receipt-a4-section-title"><span></span>PERSONAL INFORMATION</div>
        <div class="receipt-a4-personal-layout">
          <div class="receipt-a4-photo-frame">${receiptPhotoMarkup(photo || '')}${photo ? '' : ''}</div>
          <div class="receipt-a4-fields">
            ${item('Full Name', data?.name)}
            ${item('Gender', data?.gender)}
            ${item('Date of Birth', data?.dob)}
            ${item('Mobile Number', data?.phone)}
            ${item('Email Address', data?.email, true)}
            ${item('Student ID', data?.student_id)}
          </div>
        </div>
      </section>

      <section class="receipt-a4-section">
        <div class="receipt-a4-section-title"><span class="academic"></span>ACADEMIC INFORMATION</div>
        <div class="receipt-a4-fields receipt-a4-academic-grid">
          ${item('Department', data?.department)}
          ${item('Intake / Batch', data?.intake)}
          ${item('Section', data?.section)}
          ${item('Student ID', data?.student_id)}
        </div>
      </section>

      <section class="receipt-a4-section">
        <div class="receipt-a4-section-title"><span class="skills"></span>SKILLS &amp; EXPERTISE</div>
        <div class="receipt-a4-skill-box">${receiptEsc(skills)}</div>
        <div class="receipt-a4-fields receipt-a4-academic-grid receipt-a4-extra-fields">
          ${item('Debate Experience', data?.experience || 'Not specified')}
          ${item('Preferred Debate Format', data?.format || 'Not specified')}
        </div>
      </section>

      <section class="receipt-a4-section">
        <div class="receipt-a4-section-title"><span class="payment"></span>PAYMENT INFORMATION</div>
        <div class="receipt-a4-fields receipt-a4-academic-grid">
          ${item('Payment Status', paidStatus)}
          ${item('Payment Method', payment)}
          ${item(paymentRefLabel, paymentRef, true)}
          ${item('Tracking ID', trackingId || data?.tracking_id || data?.id || '—', true)}
        </div>
        <div class="receipt-a4-total-row"><div><span>MEMBERSHIP FEE</span><strong>${existing ? 'No payment required for existing members' : 'Membership registration fee'}</strong></div><div class="receipt-a4-amount">${escapeHTML(amount || (existing ? 'Not applicable' : '150 BDT'))}</div></div>
      </section>

      <div class="receipt-a4-welcome ${existing ? 'is-na' : (paidStatus === 'PAID' ? 'is-paid' : 'is-pending')}">${existing ? 'Existing member record verified for club administration.' : (paidStatus === 'PAID' ? 'Membership fee successfully recorded. Welcome to Debating Club of BUBT.' : 'Your membership registration details have been recorded.')}</div>
      <footer class="receipt-a4-footer"><span>This is a computer-generated receipt. No signature is required.</span><span>Generated ${receiptEsc(generatedTime)}</span></footer>
    </div>`;
  }

  async function waitForReceiptImages(root) {
    const images = Array.from(root.querySelectorAll("img"));
    if (!images.length) return;
    await Promise.all(images.map(img => {
      if (img.complete && img.naturalWidth > 0) return Promise.resolve();
      return new Promise(resolve => {
        const done = () => { img.removeEventListener("load", done); img.removeEventListener("error", done); resolve(); };
        img.addEventListener("load", done, { once:true });
        img.addEventListener("error", done, { once:true });
        setTimeout(done, 8000);
      });
    }));
  }

  window.downloadReceipt = async () => {
    const captureArea = $('receipt-content');
    const btn = $('download-receipt-btn');
    if (!captureArea || !btn) return;
    const sourcePaper = captureArea.querySelector('.receipt-a4');
    if (!sourcePaper) { showToast('Receipt layout is not ready yet. Please reopen the receipt.', 'error'); return; }
    const original = btn.innerHTML;
    btn.disabled = true;
    btn.innerHTML = '<i class="fa-solid fa-circle-notch fa-spin"></i> Preparing A4 receipt…';
    let stage;
    try {
      stage = document.createElement('div');
      stage.className = 'receipt-a4-export-stage';
      stage.style.cssText = 'position:fixed;left:-10000px;top:0;width:794px;height:1123px;overflow:hidden;background:#ffffff;z-index:-1;pointer-events:none;';
      const clone = sourcePaper.cloneNode(true);
      clone.classList.add('receipt-export');
      clone.style.cssText += ';width:794px!important;height:1123px!important;min-height:1123px!important;max-width:none!important;aspect-ratio:auto!important;margin:0!important;box-sizing:border-box!important;overflow:hidden!important;border-radius:0!important;';
      stage.appendChild(clone);
      document.body.appendChild(stage);
      await waitForReceiptImages(clone);
      const canvas = await html2canvas(stage, {
        width:794, height:1123, windowWidth:794, windowHeight:1123, scale:3.125,
        useCORS:true, allowTaint:false, backgroundColor:'#ffffff', imageTimeout:15000, logging:false, scrollX:0, scrollY:0
      });
      const blob = await new Promise(resolve => canvas.toBlob(resolve, 'image/jpeg', 0.95));
      if (!blob) throw new Error('Could not create the A4 receipt image.');
      const safeStudent = String(window.currentStudentID || 'Member').replace(/[^a-zA-Z0-9_-]/g, '_');
      const filename = `Debating_Club_BUBT_Receipt_${safeStudent}_A4.jpg`;
      const file = new File([blob], filename, { type:'image/jpeg' });
      let shared = false;
      if (navigator.share && (!navigator.canShare || navigator.canShare({files:[file]}))) {
        try {
          await navigator.share({title:'Debating Club of BUBT — A4 Membership Receipt', text:'A4-size membership receipt', files:[file]});
          shared = true;
        } catch (shareError) {
          if (shareError?.name === 'AbortError') return;
        }
      }
      if (!shared) {
        const url = URL.createObjectURL(blob);
        const link = document.createElement('a'); link.href = url; link.download = filename; link.rel = 'noopener';
        document.body.appendChild(link); link.click(); link.remove(); setTimeout(() => URL.revokeObjectURL(url), 2500);
      }
      showToast(shared ? 'A4 receipt opened in the share/save sheet.' : 'A4 receipt image saved to your downloads.'); window.bubtdcTrack?.({ type: 'Membership Receipt', recipient: filename.replace(/\.\w+$/, '').replace(/[_-]+/g, ' '), format: 'JPG' });
    } catch (error) {
      console.error('A4 receipt image save error:', error);
      showToast(error?.message || 'Unable to save the A4 receipt image. Please try again.', 'error');
    } finally {
      if (stage) stage.remove();
      btn.disabled = false; btn.innerHTML = original;
    }
  };

  // Override admin receipt rendering with the same official receipt design.
  window.viewReceipt = (id) => {
    const m = findAdminMemberRecord(id); if(!m) return;
    const amount = m.receipt_exempt || isExistingMemberRecord(m) ? "Not applicable — existing member" : ((m.payment_method === "bKash" || m.payment_method === "Nagad") ? "155 BDT" : "150 BDT");
    const receiptNo = buildReceiptNumber(m, m.tracking_id || m.id || "");
    const trackingId = m.tracking_id || m.id || "N/A";
    $("receipt-content").innerHTML = professionalReceiptHTML(m,{receiptNo,trackingId,status:m.status||"Pending",amount,dateTime:`${fmtDate(m.timestamp)} ${fmtTime(m.timestamp)}`});
    window.currentStudentID = m.student_id || "BUBT_DC";
    waitForReceiptImages($("receipt-content")).catch(()=>{});
    $("receipt-modal").classList.add("active");
  };

  // =========================================================
  // MEMBERSHIP SESSION MANAGEMENT
  // =========================================================
  function ensureMembershipSessionOption(select, value, label = value) {
    if (!select) return;
    const normalized = String(value || '').trim();
    if (!normalized || normalized === '__add_custom_session__' || normalized === 'all') return;
    if (![...select.options].some(option => option.value === normalized)) {
      const option = document.createElement('option');
      option.value = normalized;
      option.textContent = label;
      const sentinel = [...select.options].find(item => item.value === '__add_custom_session__');
      const allOption = [...select.options].find(item => item.value === 'all');
      select.insertBefore(option, sentinel || allOption || null);
    }
  }

  function refreshMembershipSessionOptions(records = []) {
    const cycles = new Set([
      'Fall 2026', 'Summer 2026', 'Spring 2027', 'Summer 2027', 'Fall 2027',
      String(siteSettings?.active_membership_cycle || SITE_DEFAULTS.active_membership_cycle || 'Fall 2026').trim(),
      ...records.map(record => String(record?.membership_cycle || record?.membership_session || '').trim())
    ].filter(Boolean));
    ['admin-active-membership-cycle', 'edit-membership-cycle', 'admin-member-cycle', 'admin-existing-cycle'].forEach(id => {
      const select = document.getElementById(id);
      if (!select) return;
      const current = select.value;
      cycles.forEach(cycle => ensureMembershipSessionOption(select, cycle));
      if ([...select.options].some(option => option.value === current)) select.value = current;
    });
  }

  function handleCustomMembershipSession(select) {
    if (!select) return;
    select.dataset.previousValue = select.value || 'Fall 2026';
    select.addEventListener('focus', () => {
      if (select.value !== '__add_custom_session__') select.dataset.previousValue = select.value;
    });
    select.addEventListener('change', () => {
      if (select.value !== '__add_custom_session__') {
        select.dataset.previousValue = select.value;
        return;
      }
      const previous = select.dataset.previousValue || 'Fall 2026';
      const entered = window.prompt('Enter the new membership session (example: Spring 2028):', 'Spring 2028');
      const custom = String(entered || '').replace(/\s+/g, ' ').trim().slice(0, 60);
      if (!custom) { select.value = previous; return; }
      ['admin-active-membership-cycle', 'edit-membership-cycle', 'admin-member-cycle', 'admin-existing-cycle'].forEach(id => {
        ensureMembershipSessionOption(document.getElementById(id), custom);
      });
      select.value = custom;
      select.dataset.previousValue = custom;
    });
  }
  handleCustomMembershipSession(document.getElementById('admin-active-membership-cycle'));
  handleCustomMembershipSession(document.getElementById('edit-membership-cycle'));

  // =========================================================
  // PROFESSIONAL MEMBER EDITOR
  // =========================================================
  function setMemberEditorPhoto(url="") {
    const img=$("edit-photo-preview-img"), wrap=$("member-editor-photo-preview"); if(!img||!wrap)return;
    const clean=safeUrl(url)||String(url||"");
    if(clean){img.src=clean;img.style.display="block";wrap.querySelector("i")?.style.setProperty("display","none");}
    else{img.removeAttribute("src");img.style.display="none";wrap.querySelector("i")?.style.setProperty("display","block");}
  }

  window.openEdit = (id) => {
    const key = String(id ?? '');
    const m = findAdminMemberRecord(key);
    if (!m) { showToast('Member record not found in the current list. Refresh the dashboard and try again.', 'error'); return; }
    $("edit-id").value = String(m.id);
    $("edit-name").value = m.name || "";
    $("edit-studentid").value = m.student_id || "";
    $("edit-department").value = m.department || "";
    $("edit-intake").value = m.intake || "";
    refreshMembershipSessionOptions([...membersList, ...existingMembersList]);
    ensureMembershipSessionOption($("edit-membership-cycle"), getMembershipCycle(m));
    if ($("edit-membership-cycle")) $("edit-membership-cycle").value = getMembershipCycle(m);
    $("edit-dob").value = m.dob || "";
    $("edit-gender").value = m.gender || "";
    $("edit-phone").value = m.phone || "";
    $("edit-email").value = m.email || "";
    $("edit-experience").value = m.experience || "";
    $("edit-format").value = m.format || "";
    $("edit-payment-method").value = m.payment_method || "Cash";
    $("edit-payment-ref").value = m.payment_ref || "";
    $("edit-status").value = m.status || "Pending";
    $("edit-tracking-id").value = m.tracking_id || "";
    const skills = Array.isArray(m.skills) ? m.skills : [];
    document.querySelectorAll('input[name="edit-skills"]').forEach(cb => cb.checked = skills.includes(cb.value));
    memberEditorOriginalPhotoUrl = m.photo_url || m.profile_photo || m.member_photo_url || m.photo || m.photoUrl || m.photoURL || "";
    memberEditorPhotoUrl = memberEditorOriginalPhotoUrl;
    $("edit-photo-url").value = memberEditorOriginalPhotoUrl;
    setMemberEditorPhoto(memberEditorPhotoUrl);
    $("edit-system-id").textContent = m.id || "—";
    $("edit-system-auth-email").textContent = m.auth_email || "Not set / managed separately";
    $("edit-system-timestamp").textContent = m.timestamp ? `${fmtDate(m.timestamp)} ${fmtTime(m.timestamp)}` : "—";
    $("edit-modal").classList.add("active");
  };

  $("edit-remove-photo")?.addEventListener("click", () => { memberEditorPhotoUrl = ""; $("edit-photo-url").value = ""; $("edit-photo-file").value = ""; setMemberEditorPhoto(""); });
  $("edit-photo-url")?.addEventListener("input", e => { memberEditorPhotoUrl = e.target.value.trim(); setMemberEditorPhoto(memberEditorPhotoUrl); });
  $("edit-photo-file")?.addEventListener("change", async e => {
    const file = e.target.files?.[0]; if (!file) return;
    try { if (file.size > 5*1024*1024) throw new Error("Member photo must be 5 MB or smaller."); memberEditorPhotoUrl = await optimizeStudentPhoto(file); $("edit-photo-url").value = memberEditorPhotoUrl; setMemberEditorPhoto(memberEditorPhotoUrl); }
    catch (err) { showToast(err.message || "Unable to process member photo.", "error"); }
  });
  $("close-modal-inline")?.addEventListener("click", () => $("edit-modal")?.classList.remove("active"));

  if ($("edit-form")) $("edit-form").onsubmit = null;
  $("edit-form")?.addEventListener("submit", async e => {
    e.preventDefault();
    const form = e.currentTarget;
    const btn = form.querySelector('button[type="submit"]');
    const original = btn?.innerHTML || '';
    try {
      if (!auth.currentUser) throw new Error('Please sign in to the administrator dashboard again.');
      const id = String($("edit-id").value || '').trim();
      if (!id) throw new Error("Member record ID is missing. Close the editor, refresh the dashboard, and try again.");
      const photo = $("edit-photo-url").value.trim() || memberEditorPhotoUrl || "";
      const skills = [...document.querySelectorAll('input[name="edit-skills"]:checked')].map(cb => cb.value);
      const payload = {
        name: escapeHTML($("edit-name").value.trim()),
        student_id: escapeHTML($("edit-studentid").value.trim()),
        department: escapeHTML($("edit-department").value.trim()),
        intake: escapeHTML($("edit-intake").value.trim()),
        membership_cycle: $("edit-membership-cycle")?.value || 'Fall 2026',
        dob: escapeHTML($("edit-dob").value), gender: escapeHTML($("edit-gender").value),
        phone: escapeHTML($("edit-phone").value.trim()), email: escapeHTML($("edit-email").value.trim()),
        skills, experience: escapeHTML($("edit-experience").value), format: escapeHTML($("edit-format").value),
        payment_method: $("edit-payment-method").value, payment_ref: escapeHTML($("edit-payment-ref").value.trim()),
        status: $("edit-status").value, tracking_id: escapeHTML($("edit-tracking-id").value.trim()),
        photo_url: photo, profile_photo: photo, member_photo_url: photo,
        photo_updated_at: photo !== memberEditorOriginalPhotoUrl ? Date.now() : (findAdminMemberRecord(id)?.photo_updated_at || null),
        updated_at: Date.now(), updated_by: auth.currentUser.email || auth.currentUser.uid || 'Admin'
      };
      const currentRecord = findAdminMemberRecord(id);
      const wasApproved = String(currentRecord?.status || '').toLowerCase() === 'approved';
      const requestedStatus = String(payload.status || 'Pending');
      const shouldApproveAfterSave = !wasApproved && requestedStatus.toLowerCase() === 'approved';
      // Save profile edits first; status changes to Approved go through the existing approval workflow.
      if (shouldApproveAfterSave) payload.status = currentRecord?.status || currentRecord?.claim_status || 'Pending';
      const ref = doc(db, 'members', id);
      const before = await getDoc(ref);
      if (!before.exists()) throw new Error('This member record no longer exists. Refresh the dashboard and try again.');
      if (btn) { btn.disabled = true; btn.innerHTML = '<i class="fa-solid fa-circle-notch fa-spin"></i> Saving and verifying…'; }
      await updateDoc(ref, payload);
      const verified = await getDoc(ref);
      if (!verified.exists()) throw new Error('The record could not be verified after save. Refresh the dashboard and retry.');
      const saved = verified.data() || {};
      if (String(saved.name || '') !== String(payload.name || '') || String(saved.membership_cycle || 'Fall 2026') !== String(payload.membership_cycle || 'Fall 2026')) throw new Error('Firebase did not return the expected saved values. Check Firestore write permissions and refresh.');
      membersList = membersList.map(item => String(item.id) === id ? ({ ...item, ...saved, id }) : item);
      existingMembersList = existingMembersList.map(item => String(item.id) === id ? ({ ...item, ...saved, id }) : item);
      renderTable(); renderExistingMemberTable(); renderAnalytics();
      $("edit-modal").classList.remove("active");
      if (shouldApproveAfterSave) {
        if (typeof window.approveMember !== 'function') {
          showToast('Profile details were saved, but the approval workflow is unavailable. Use the Approve action to finish.', 'error');
          return;
        }
        await window.approveMember(id);
        const finalStatusSnap = await getDoc(ref);
        if (!finalStatusSnap.exists() || String(finalStatusSnap.data()?.status || '').toLowerCase() !== 'approved') {
          showToast('Profile details were saved, but approval did not complete. Check Firestore permissions or the approval error.', 'error');
        }
      } else {
        showToast('Member details saved and verified successfully.');
      }
    } catch (err) {
      console.error('Professional member edit failed:', err);
      showToast(firestoreWriteError(err, 'save these member changes'), 'error');
    } finally {
      if (btn) { btn.disabled = false; btn.innerHTML = original; }
    }
  });

  // =========================================================
  // INITIALIZE ENHANCED UI
  // =========================================================
  setupCommitteeAdminManager();
  $("btn-open-committee-manager")?.addEventListener("click", () => {
    const manager = $("committee-admin-manager");
    if (!manager) return;
    manager.scrollIntoView({ behavior: "smooth", block: "start" });
    manager.style.outline = "2px solid var(--primary)";
    manager.style.outlineOffset = "4px";
    setTimeout(() => { manager.style.outline = ""; manager.style.outlineOffset = ""; }, 1200);
  });
  setupRadarBuilder();
  bindClubMomentEditorPreview();
  loadCommitteeArchiveData();
  onAuthStateChanged(auth, async user => {
    if (user) {
      await ensureCommitteeArchiveSeeded();
      await loadCommitteeArchiveData();
      renderRadarBuilder();
    }
  });



  // =========================================================
  // PROFESSIONAL EVENT REGISTRATION SYSTEM
  // =========================================================
  const EVENT_ROLE = '__event__';
  const EVENT_SETTINGS_KEY = 'events';
  let eventItems = [];
  let eventEditorPhotoUrl = '';

  // Events use the existing siteSettings/general document as the primary
  // persistence path. This keeps event creation independent from any special
  // role restrictions on the members collection. Legacy member-based event
  // records are still supported and loaded for backward compatibility.
  async function readStoredEvents() {
    try {
      const snap = await getDoc(doc(db, 'siteSettings', 'general'));
      if (!snap.exists()) return [];
      const data = snap.data() || {};
      return Array.isArray(data[EVENT_SETTINGS_KEY])
        ? data[EVENT_SETTINGS_KEY].map((item, i) => ({
            id: String(item.id || `settings_event_${i + 1}`),
            ...item,
            storage_source: 'settings'
          }))
        : [];
    } catch (e) {
      console.warn('Stored event settings read failed:', e);
      return [];
    }
  }

  async function writeStoredEvents(items) {
    const clean = (items || []).map((item, i) => ({
      ...item,
      id: String(item.id || `settings_event_${Date.now()}_${i}`),
      title: String(item.title || ''),
      slug: String(item.slug || ''),
      event_date: String(item.event_date || ''),
      event_time: String(item.event_time || ''),
      start_time: String(item.start_time || ''),
      end_time: String(item.end_time || ''),
      venue: String(item.venue || ''),
      organizer: String(item.organizer || 'Debating Club of BUBT'),
      category: String(item.category || 'Club Event'),
      short_description: String(item.short_description || ''),
      description: String(item.description || ''),
      description_paragraphs: Array.isArray(item.description_paragraphs) ? item.description_paragraphs.map(String) : [],
      timeline: Array.isArray(item.timeline) ? item.timeline.map(row => ({ title: String(row?.title || ''), description: String(row?.description || '') })) : [],
      requirements: Array.isArray(item.requirements) ? item.requirements.map(String) : [],
      prizes: Array.isArray(item.prizes) ? item.prizes.map(String) : [],
      event_status: String(item.event_status || 'Upcoming'),
      certificate_available: item.certificate_available === true,
      featured_event: item.featured_event === true,
      registration_url: cleanExternalUrl(item.registration_url || ''),
      registration_label: String(item.registration_label || 'Register Now'),
      registration_open: item.registration_open !== false,
      photo_url: String(item.photo_url || ''),
      event_order: Number.isFinite(Number(item.event_order)) ? Number(item.event_order) : i,
      status: String(item.status || 'Published'),
      timestamp: Number(item.timestamp) || Date.now(),
      updated_at: Number(item.updated_at) || Date.now(),
      created_by: String(item.created_by || auth.currentUser?.uid || '')
    }));

    await setDoc(
      doc(db, 'siteSettings', 'general'),
      {
        [EVENT_SETTINGS_KEY]: clean,
        events_updated_at: Date.now()
      },
      { merge: true }
    );
    return clean;
  }

  // Persist an event in the same place where it already lives.
  // New events use the members collection with a deterministic document ID,
  // and setDoc(..., { merge:true }) is intentional: it can create the record
  // as well as update it, so Registration ON/OFF never fails with NOT_FOUND.
  async function persistEventRecord(item) {
    const normalized = normalizeEvent(item);
    const updated = { ...normalized, updated_at: Date.now() };

    if (item?.storage_source === 'settings') {
      try {
        const stored = await readStoredEvents();
        const next = stored.some(x => String(x.id) === String(normalized.id))
          ? stored.map(x => String(x.id) === String(normalized.id) ? updated : x)
          : [...stored, updated];
        await writeStoredEvents(next);
        return { ...updated, storage_source: 'settings' };
      } catch (settingsError) {
        console.warn('Settings event save failed; using member record fallback:', settingsError);
      }
    }

    try {
      await setDoc(
        doc(db, 'members', normalized.id),
        { role: EVENT_ROLE, ...updated },
        { merge: true }
      );
      return { ...updated, storage_source: 'members' };
    } catch (memberError) {
      console.warn('Member event save failed; trying settings fallback:', memberError);
      try {
        const stored = await readStoredEvents();
        const next = stored.some(x => String(x.id) === String(normalized.id))
          ? stored.map(x => String(x.id) === String(normalized.id) ? updated : x)
          : [...stored, updated];
        await writeStoredEvents(next);
        return { ...updated, storage_source: 'settings' };
      } catch (settingsError) {
        const code = memberError?.code || settingsError?.code || '';
        const message = memberError?.message || settingsError?.message || 'Could not save event.';
        throw new Error(`${message}${code ? ` (${code})` : ''}`);
      }
    }
  }

  async function optimizeEventImage(file) {
    if (!file) return '';
    if (!['image/jpeg','image/png','image/webp'].includes(file.type)) {
      throw new Error('Choose a JPG, PNG or WEBP event photo.');
    }
    if (file.size > 30 * 1024 * 1024) {
      throw new Error('Event photo must be 30 MB or smaller.');
    }

    const objectUrl = URL.createObjectURL(file);
    try {
      const img = new Image();
      img.decoding = 'async';
      img.src = objectUrl;
      await new Promise((resolve, reject) => {
        img.onload = resolve;
        img.onerror = () => reject(new Error('Could not read this event photo.'));
      });

      let maxWidth = 960;
      let maxHeight = 540;
      let best = '';

      for (let pass = 0; pass < 5; pass++) {
        const scale = Math.min(1, maxWidth / img.naturalWidth, maxHeight / img.naturalHeight);
        const canvas = document.createElement('canvas');
        canvas.width = Math.max(1, Math.round(img.naturalWidth * scale));
        canvas.height = Math.max(1, Math.round(img.naturalHeight * scale));
        const ctx = canvas.getContext('2d', { alpha: false });
        if (!ctx) throw new Error('Canvas is not supported by this browser.');
        ctx.fillStyle = '#0b0b0d';
        ctx.fillRect(0, 0, canvas.width, canvas.height);
        ctx.drawImage(img, 0, 0, canvas.width, canvas.height);

        for (const quality of [0.78, 0.68, 0.58, 0.48, 0.38]) {
          best = canvas.toDataURL('image/jpeg', quality);
          if (best.length <= 120000) return best;
        }

        maxWidth = Math.max(520, Math.round(maxWidth * 0.78));
        maxHeight = Math.max(300, Math.round(maxHeight * 0.78));
      }

      if (!best || best.length > 180000) {
        throw new Error('This event photo could not be optimized enough. Please use a smaller image.');
      }
      return best;
    } finally {
      URL.revokeObjectURL(objectUrl);
    }
  }

  function cleanExternalUrl(value) {
    const raw = String(value || '').trim();
    if (!raw) return '';
    try {
      const u = new URL(raw);
      if (u.protocol !== 'http:' && u.protocol !== 'https:') return '';
      return u.href;
    } catch (_) { return ''; }
  }

  function formatEventDate(dateValue) {
    if (!dateValue) return 'Date TBA';
    const d = new Date(`${dateValue}T00:00:00`);
    if (Number.isNaN(d.getTime())) return dateValue;
    return d.toLocaleDateString('en-GB', { day:'2-digit', month:'short', year:'numeric' });
  }

  function eventIsUpcoming(item) {
    if (!item?.event_date) return false;
    const today = new Date(); today.setHours(0,0,0,0);
    const d = new Date(`${item.event_date}T00:00:00`);
    return !Number.isNaN(d.getTime()) && d >= today;
  }

  // Upcoming/Past classification follows the event date and lifecycle status,
  // not the registration toggle. A future event remains in Upcoming Events even
  // when registration has not opened yet or has temporarily been closed.
  function eventIsPast(item) {
    const status = String(item?.event_status || '').trim().toLowerCase();
    if (['completed', 'cancelled', 'past', 'archived'].includes(status)) return true;
    if (item?.event_date) return !eventIsUpcoming(item);
    if (['upcoming', 'scheduled', 'open', 'registration open'].includes(status)) return false;
    return item?.registration_open === false;
  }

  function normalizeEvent(item, index=0) {
    const paragraphs = Array.isArray(item.description_paragraphs)
      ? item.description_paragraphs.map(value => decodeHTMLText(value || '')).filter(Boolean)
      : [];
    const timeline = Array.isArray(item.timeline)
      ? item.timeline.map(row => ({
          title: decodeHTMLText(row?.title || ''),
          description: decodeHTMLText(row?.description || '')
        })).filter(row => row.title || row.description)
      : [];
    return {
      id:item.id || '',
      title:decodeHTMLText(item.title || 'Club Event'),
      slug:decodeHTMLText(item.slug || ''),
      event_date:item.event_date || '',
      event_time:decodeHTMLText(item.event_time || ''),
      start_time:decodeHTMLText(item.start_time || ''),
      end_time:decodeHTMLText(item.end_time || ''),
      venue:decodeHTMLText(item.venue || ''),
      organizer:decodeHTMLText(item.organizer || 'Debating Club of BUBT'),
      category:decodeHTMLText(item.category || 'Club Event'),
      short_description:decodeHTMLText(item.short_description || ''),
      description:decodeHTMLText(item.description || ''),
      description_paragraphs:paragraphs,
      timeline,
      requirements:Array.isArray(item.requirements) ? item.requirements.map(value => decodeHTMLText(value || '')).filter(Boolean) : [],
      prizes:Array.isArray(item.prizes) ? item.prizes.map(value => decodeHTMLText(value || '')).filter(Boolean) : [],
      event_status:decodeHTMLText(item.event_status || (eventIsUpcoming(item) ? 'Upcoming' : 'Completed')),
      certificate_available:item.certificate_available === true,
      featured_event:item.featured_event === true,
      registration_url:cleanExternalUrl(item.registration_url || ''),
      registration_label:decodeHTMLText(item.registration_label || 'Register Now') || 'Register Now',
      registration_open:item.registration_open !== false,
      photo_url:item.photo_url || '',
      event_order:Number.isFinite(Number(item.event_order)) ? Number(item.event_order) : index,
      timestamp:Number(item.timestamp) || 0,
      updated_at:Number(item.updated_at) || 0,
      status:item.status || 'Published',
      created_by:item.created_by || ''
    };
  }

  function renderPublicEvents() {
    const upcomingGrid = $('public-events-grid');
    const pastGrid = $('public-past-events-grid');
    if (!upcomingGrid || !pastGrid) return;

    const visible = [...eventItems]
      .filter(event => !['Hidden', 'Draft', 'System'].includes(String(event.status || 'Published')))
      .map((event, index) => normalizeEvent(event, index));

    // Future events are upcoming regardless of their registration toggle.
    // Completed, cancelled, archived, or past-dated events belong to the archive.
    const upcoming = visible
      .filter(event => !eventIsPast(event))
      .sort((a, b) => {
        const dateCompare = String(a.event_date || '').localeCompare(String(b.event_date || ''));
        return dateCompare || Number(a.event_order || 0) - Number(b.event_order || 0);
      });
    const past = visible
      .filter(event => eventIsPast(event))
      .sort((a, b) => {
        const dateCompare = String(b.event_date || '').localeCompare(String(a.event_date || ''));
        return dateCompare || Number(b.timestamp || 0) - Number(a.timestamp || 0);
      });

    const cardHTML = (event, isUpcoming) => {
      const title = escapeHTML(event.title);
      const category = escapeHTML(event.category || 'Debate & Public Speaking');
      const image = event.photo_url
        ? `<img src="${escapeHTML(event.photo_url)}" alt="${title}" loading="lazy" decoding="async" onerror="this.style.opacity='.35'">`
        : `<div class="event-card-placeholder"><span class="event-placeholder-orbit"></span><i class="fa-solid fa-microphone-lines"></i><span class="event-placeholder-category" title="${category}">${category}</span></div>`;
      const stateLabel = isUpcoming
        ? (event.registration_open ? 'Registration open' : 'Upcoming')
        : 'Past';
      const stateClass = isUpcoming && event.registration_open ? ' is-open' : '';
      const summary = escapeHTML(event.short_description || event.description || 'Open this event to see the full details.');
      const dateText = [event.event_date ? formatEventDate(event.event_date) : '', event.event_time || ''].filter(Boolean).map(escapeHTML).join(', ');
      const dateMeta = dateText ? `<li><i class="fa-regular fa-calendar" aria-hidden="true"></i><span>${dateText}</span></li>` : '';
      const venueMeta = event.venue ? `<li><i class="fa-solid fa-location-dot" aria-hidden="true"></i><span>${escapeHTML(event.venue)}</span></li>` : '';
      return `<article class="club-card" data-event-open="${escapeHTML(event.id)}">
        <div class="club-card-media">
          ${image}
          <span class="club-card-tag${stateClass}">${stateLabel}</span>
        </div>
        <h3 class="club-card-title">${title}</h3>
        <p class="club-card-desc">${summary}</p>
        <ul class="club-card-meta">${dateMeta}${venueMeta}</ul>
        <button type="button" class="club-card-link" aria-label="View details for ${title}">View details <i class="fa-solid fa-arrow-up-right-from-square" aria-hidden="true"></i></button>
      </article>`;
    };

    upcomingGrid.innerHTML = upcoming.map(event => cardHTML(event, true)).join('');
    pastGrid.innerHTML = past.map(event => cardHTML(event, false)).join('');

    const upcomingSection = $('event-registration-open-section');
    const pastSection = $('event-past-section');
    const upcomingEmpty = $('event-open-empty');
    const pastEmpty = $('event-past-empty');
    const upcomingCount = $('event-open-count');
    const pastCount = $('event-past-count');

    if (upcomingCount) upcomingCount.textContent = String(upcoming.length);
    if (pastCount) pastCount.textContent = String(past.length);
    if (upcomingEmpty) upcomingEmpty.style.display = upcoming.length ? 'none' : 'block';
    if (pastEmpty) pastEmpty.style.display = past.length ? 'none' : 'block';
    if (upcomingSection) upcomingSection.style.display = 'block';
    if (pastSection) pastSection.style.display = 'block';

    document.querySelectorAll('[data-event-details]').forEach(button => {
      button.addEventListener('click', event => {
        event.preventDefault();
        event.stopPropagation();
        openEventDetails(button.dataset.eventDetails);
      });
    });
    document.querySelectorAll('[data-event-open]').forEach(card => {
      card.addEventListener('click', event => { if (event.target.closest('.club-card-link')) openEventDetails(card.dataset.eventOpen); });
      
    });
  }

  function getAdminEventStatus(event) {
    const raw = String(event.event_status || '').trim();
    if (raw) return raw;
    return eventIsUpcoming(event) ? 'Upcoming' : 'Completed';
  }

  function renderAdminEvents() {
    const list = $('event-admin-list');
    if (!list) return;

    const total = eventItems.length;
    const upcoming = eventItems.filter(e => getAdminEventStatus(e) === 'Upcoming').length;
    const open = eventItems.filter(e => e.registration_open !== false && e.status !== 'Hidden' && e.status !== 'Draft').length;
    const completed = eventItems.filter(e => getAdminEventStatus(e) === 'Completed').length;
    if ($('event-admin-total-count')) $('event-admin-total-count').textContent = total;
    if ($('event-admin-upcoming-count')) $('event-admin-upcoming-count').textContent = upcoming;
    if ($('event-admin-open-count')) $('event-admin-open-count').textContent = open;
    if ($('event-admin-completed-count')) $('event-admin-completed-count').textContent = completed;

    const queryText = String($('admin-event-search')?.value || '').trim().toLowerCase();
    const selectedStatus = String($('admin-event-status-filter')?.value || 'all').toLowerCase();
    const sorted = [...eventItems].sort((a, b) => {
      const ao = Number(a.event_order), bo = Number(b.event_order);
      if (ao !== bo) return ao - bo;
      return String(a.event_date || '').localeCompare(String(b.event_date || ''));
    });
    const filtered = sorted.filter(event => {
      const searchable = [event.title, event.category, event.venue, event.organizer, event.short_description]
        .join(' ').toLowerCase();
      if (queryText && !searchable.includes(queryText)) return false;
      const visibility = String(event.status || 'Published').toLowerCase();
      const lifecycle = getAdminEventStatus(event).toLowerCase();
      if (selectedStatus === 'draft') return visibility === 'draft';
      if (selectedStatus === 'hidden') return visibility === 'hidden';
      if (selectedStatus !== 'all' && lifecycle !== selectedStatus) return false;
      return true;
    });

    const statusClass = value => String(value || '').toLowerCase().replace(/[^a-z0-9]+/g, '-');
    if (!filtered.length) {
      const message = total
        ? 'No events match your search or selected filter.'
        : 'No events have been created yet. Select “Add Event” to publish your first club event.';
      list.innerHTML = `<tr><td colspan="6"><div class="event-admin-empty"><span><i class="fa-regular fa-calendar-xmark"></i></span><strong>No events found</strong><p>${escapeHTML(message)}</p></div></td></tr>`;
    } else {
      list.innerHTML = filtered.map(event => {
        const id = escapeHTML(event.id);
        const title = escapeHTML(event.title);
        const isOpen = event.registration_open !== false && event.status !== 'Hidden' && event.status !== 'Draft';
        const visibility = String(event.status || 'Published');
        const lifecycle = getAdminEventStatus(event);
        const date = escapeHTML(formatEventDate(event.event_date));
        const times = [event.start_time, event.end_time].filter(Boolean);
        const timeText = times.length ? times.join(' – ') : (event.event_time || 'Time TBA');
        const image = event.photo_url
          ? `<img class="event-admin-row-image" src="${escapeHTML(event.photo_url)}" alt="" loading="lazy" onerror="this.style.display='none'">`
          : `<span class="event-admin-row-image event-admin-row-placeholder"><i class="fa-regular fa-calendar-days"></i></span>`;
        const regLabel = isOpen ? 'Registration open' : 'Registration closed';
        return `<tr class="event-admin-table-row" data-event-admin-id="${id}">
          <td><div class="event-admin-event-cell">${image}<div class="event-admin-event-copy"><strong>${title}</strong><span>${escapeHTML(event.organizer || 'Debating Club of BUBT')}${event.featured_event ? ' · <i class="fa-solid fa-star" aria-label="Featured"></i> Featured' : ''}</span></div></div></td>
          <td><span class="event-admin-category">${escapeHTML(event.category || 'Club Event')}</span></td>
          <td><div class="event-admin-status-cell"><span class="event-admin-status-pill ${statusClass(lifecycle)}">${escapeHTML(lifecycle)}</span><label class="event-admin-registration-switch" title="${regLabel}"><input type="checkbox" data-event-toggle="${id}" ${isOpen ? 'checked' : ''} ${visibility === 'Draft' || visibility === 'Hidden' ? 'disabled' : ''} aria-label="Toggle registration for ${title}"><span></span></label><small>${visibility === 'Draft' ? 'Draft' : visibility === 'Hidden' ? 'Hidden' : regLabel}</small></div></td>
          <td><div class="event-admin-date-cell"><strong>${date}</strong><span><i class="fa-regular fa-clock"></i> ${escapeHTML(timeText)}</span></div></td>
          <td><div class="event-admin-location-cell"><i class="fa-solid fa-location-dot"></i><span>${escapeHTML(event.venue || 'Location TBA')}</span></div></td>
          <td><div class="event-admin-row-actions"><button type="button" class="event-admin-icon-btn edit" data-event-edit="${id}" title="Edit event" aria-label="Edit ${title}"><i class="fa-solid fa-pen"></i></button><button type="button" class="event-admin-icon-btn delete" data-event-delete="${id}" title="Delete event" aria-label="Delete ${title}"><i class="fa-regular fa-trash-can"></i></button></div></td>
        </tr>`;
      }).join('');
    }

    if ($('event-admin-result-count')) {
      $('event-admin-result-count').textContent = `Showing ${filtered.length} of ${total} event${total === 1 ? '' : 's'}`;
    }
  }

  async function loadEvents() {
    const adminSource = !!(isAdmin && auth?.currentUser);
    const memberEvents = [];
    const settingsEvents = [];

    if (adminSource) {
      try {
        const snap = await getDocs(query(collection(db, 'members'), where('role', '==', EVENT_ROLE)));
        snap.docs.forEach((d, index) => {
          const item = normalizeEvent({ id: d.id, ...d.data() }, index);
          if (item.status !== 'System') memberEvents.push({ ...item, storage_source: 'members' });
        });
      } catch (error) {
        console.warn('Admin event records could not be loaded:', error?.code || error);
      }
      try {
        const stored = await readStoredEvents();
        stored.forEach((item, index) => {
          const normalized = normalizeEvent(item, index);
          if (normalized.status !== 'System') settingsEvents.push({ ...normalized, storage_source: 'settings' });
        });
      } catch (error) {
        console.warn('Site-settings event load skipped:', error?.code || error);
      }
    } else {
      try {
        const snap = await getDocs(collection(db, PUBLIC_EVENT_COLLECTION));
        snap.docs.forEach((d, index) => {
          const data = d.data() || {};
          if (data.published === false) return;
          const item = normalizeEvent({ id: data.source_id || d.id, ...data }, index);
          if (item.status !== 'System') settingsEvents.push(item);
        });
      } catch (error) {
        console.warn('Public events could not be loaded:', error?.code || error);
      }
    }

    const byId = new Map();
    [...settingsEvents, ...memberEvents].forEach(item => {
      const id = String(item.id || '');
      if (!id) return;
      const current = byId.get(id);
      if (!current || Number(item.updated_at || item.timestamp || 0) >= Number(current.updated_at || current.timestamp || 0)) byId.set(id, item);
    });
    eventItems = Array.from(byId.values()).sort((a, b) => {
      const ao = Number(a.event_order), bo = Number(b.event_order);
      if (ao !== bo) return ao - bo;
      return String(a.event_date).localeCompare(String(b.event_date));
    });

    if (adminSource) {
      syncPublicEventsProjection(eventItems).catch(publishError => { console.warn('Public events publishing failed:', publishError?.code || publishError); showToast('Saved, but the public events page was not updated: ' + (publishError?.code || 'publish failed'), 'error'); });
    }

    renderPublicEvents();
    if (isAdmin) renderAdminEvents();
  }


  function createEventEditorRow(type, value = {}) {
    const containerId = {
      paragraph: 'event-editor-paragraphs',
      timeline: 'event-editor-timeline',
      requirement: 'event-editor-requirements',
      prize: 'event-editor-prizes'
    }[type];
    const container = $(containerId);
    if (!container) return;

    const row = document.createElement('div');
    row.className = `event-editor-dynamic-row ${type}`;
    if (type === 'paragraph') {
      const area = document.createElement('textarea');
      area.rows = 3;
      area.placeholder = 'Write an event description paragraph...';
      area.value = typeof value === 'string' ? value : (value.text || '');
      area.dataset.eventField = 'paragraph';
      row.appendChild(area);
    } else if (type === 'timeline') {
      const fields = document.createElement('div');
      fields.className = 'event-editor-timeline-fields';
      const title = document.createElement('input');
      title.type = 'text';
      title.placeholder = 'Timeline title (e.g. Registration Begins)';
      title.value = value.title || '';
      title.dataset.eventField = 'title';
      const description = document.createElement('textarea');
      description.rows = 2;
      description.placeholder = 'Add details about this activity or milestone...';
      description.value = value.description || '';
      description.dataset.eventField = 'description';
      fields.append(title, description);
      row.appendChild(fields);
    } else {
      const input = document.createElement('input');
      input.type = 'text';
      input.placeholder = type === 'requirement' ? 'e.g. Valid BUBT Student ID Card' : 'e.g. Champion – Crest and Certificate';
      input.value = typeof value === 'string' ? value : (value.text || '');
      input.dataset.eventField = type;
      row.appendChild(input);
    }

    const remove = document.createElement('button');
    remove.type = 'button';
    remove.className = 'event-editor-remove-row';
    remove.dataset.eventRemoveRow = 'true';
    remove.setAttribute('aria-label', 'Remove item');
    remove.title = 'Remove item';
    remove.innerHTML = '<i class="fa-regular fa-trash-can"></i>';
    row.appendChild(remove);
    container.appendChild(row);
  }

  function setEventEditorRows(type, values) {
    const containerId = {
      paragraph: 'event-editor-paragraphs',
      timeline: 'event-editor-timeline',
      requirement: 'event-editor-requirements',
      prize: 'event-editor-prizes'
    }[type];
    const container = $(containerId);
    if (!container) return;
    container.innerHTML = '';
    (Array.isArray(values) ? values : []).forEach(value => createEventEditorRow(type, value));
    if (type === 'paragraph' && !container.children.length) createEventEditorRow(type, '');
  }

  function getEventEditorRows(type) {
    const containerId = {
      paragraph: 'event-editor-paragraphs',
      timeline: 'event-editor-timeline',
      requirement: 'event-editor-requirements',
      prize: 'event-editor-prizes'
    }[type];
    const rows = Array.from($(containerId)?.querySelectorAll('.event-editor-dynamic-row') || []);
    if (type === 'paragraph') {
      return rows.map(row => row.querySelector('[data-event-field="paragraph"]')?.value.trim() || '').filter(Boolean);
    }
    if (type === 'timeline') {
      return rows.map(row => ({
        title: row.querySelector('[data-event-field="title"]')?.value.trim() || '',
        description: row.querySelector('[data-event-field="description"]')?.value.trim() || ''
      })).filter(row => row.title || row.description);
    }
    return rows.map(row => row.querySelector(`[data-event-field="${type}"]`)?.value.trim() || '').filter(Boolean);
  }

  function showEventEditor(showEditor) {
    const listView = $('event-admin-list-view');
    const editorView = $('event-editor-view');
    if (listView) listView.hidden = !!showEditor;
    if (editorView) editorView.hidden = !showEditor;
    if (showEditor) {
      window.scrollTo({ top: 0, behavior: 'smooth' });
      setTimeout(() => $('event-editor-title')?.focus({ preventScroll: true }), 180);
    }
  }

  function resetEventEditor() {
    $('event-editor-id').value = '';
    $('event-editor-title').value = '';
    $('event-editor-slug').value = '';
    delete $('event-editor-slug').dataset.manual;
    $('event-editor-category').value = '';
    $('event-editor-date').value = '';
    $('event-editor-start-time').value = '';
    $('event-editor-end-time').value = '';
    $('event-editor-venue').value = '';
    $('event-editor-organizer').value = 'Debating Club of BUBT';
    $('event-editor-short-description').value = '';
    $('event-editor-description').value = '';
    $('event-editor-registration-url').value = '';
    $('event-editor-registration-label').value = 'Register Now';
    $('event-editor-registration-open').checked = true;
    $('event-editor-event-status').value = 'Upcoming';
    $('event-editor-visibility').value = 'Published';
    $('event-editor-certificate').checked = false;
    $('event-editor-featured').checked = false;
    $('event-editor-open-label').textContent = 'Visitors can register for this event.';
    $('event-editor-photo').value = '';
    eventEditorPhotoUrl = '';
    const img = $('event-editor-photo-preview-img');
    const placeholder = $('event-editor-photo-preview')?.querySelector('.placeholder');
    if (img) { img.removeAttribute('src'); img.style.display = 'none'; }
    if (placeholder) placeholder.style.display = 'flex';
    $('event-editor-photo-status').textContent = 'No new image selected. Existing image will be kept when editing.';
    setEventEditorRows('paragraph', []);
    setEventEditorRows('timeline', []);
    setEventEditorRows('requirement', []);
    setEventEditorRows('prize', []);
    $('event-editor-heading').textContent = 'Add Event';
    $('event-editor-subheading').textContent = 'Create a new event for the Debating Club of BUBT.';
    $('event-editor-save').innerHTML = '<i class="fa-solid fa-floppy-disk"></i> Save Event';
    showEventEditor(false);
  }

  function editEvent(id) {
    const event = eventItems.find(item => String(item.id) === String(id));
    if (!event) return;
    $('event-editor-id').value = event.id;
    $('event-editor-title').value = event.title || '';
    $('event-editor-slug').value = event.slug || '';
    $('event-editor-category').value = event.category || '';
    $('event-editor-date').value = event.event_date || '';
    $('event-editor-start-time').value = event.start_time || event.event_time || '';
    $('event-editor-end-time').value = event.end_time || '';
    $('event-editor-venue').value = event.venue || '';
    $('event-editor-organizer').value = event.organizer || 'Debating Club of BUBT';
    $('event-editor-short-description').value = event.short_description || '';
    $('event-editor-description').value = event.description || '';
    $('event-editor-registration-url').value = event.registration_url || '';
    $('event-editor-registration-label').value = event.registration_label || 'Register Now';
    $('event-editor-registration-open').checked = event.registration_open !== false;
    $('event-editor-event-status').value = event.event_status || (eventIsUpcoming(event) ? 'Upcoming' : 'Completed');
    $('event-editor-visibility').value = ['Published', 'Draft', 'Hidden'].includes(event.status) ? event.status : 'Published';
    $('event-editor-certificate').checked = event.certificate_available === true;
    $('event-editor-featured').checked = event.featured_event === true;
    $('event-editor-open-label').textContent = event.registration_open !== false ? 'Visitors can register for this event.' : 'Registration is currently closed.';

    eventEditorPhotoUrl = event.photo_url || '';
    const image = $('event-editor-photo-preview-img');
    const placeholder = $('event-editor-photo-preview')?.querySelector('.placeholder');
    if (image && eventEditorPhotoUrl) {
      image.src = eventEditorPhotoUrl;
      image.style.display = 'block';
      if (placeholder) placeholder.style.display = 'none';
      $('event-editor-photo-status').textContent = 'Current event image loaded. Choose a new file to replace it.';
    } else {
      if (image) { image.removeAttribute('src'); image.style.display = 'none'; }
      if (placeholder) placeholder.style.display = 'flex';
      $('event-editor-photo-status').textContent = 'No event image has been added yet.';
    }

    const paragraphRows = event.description_paragraphs?.length
      ? event.description_paragraphs
      : (event.description ? event.description.split(/\n\s*\n/).filter(Boolean) : []);
    setEventEditorRows('paragraph', paragraphRows);
    setEventEditorRows('timeline', event.timeline || []);
    setEventEditorRows('requirement', event.requirements || []);
    setEventEditorRows('prize', event.prizes || []);
    $('event-editor-heading').textContent = 'Edit Event';
    $('event-editor-subheading').textContent = 'Update the information, schedule and settings for this event.';
    $('event-editor-save').innerHTML = '<i class="fa-solid fa-floppy-disk"></i> Save Changes';
    showEventEditor(true);
  }

  async function moveEvent(id,direction){
    const sorted=[...eventItems].sort((a,b)=>Number(a.event_order)-Number(b.event_order));
    const idx=sorted.findIndex(x=>x.id===id); if(idx<0)return;
    const t=direction==='up'?idx-1:idx+1; if(t<0||t>=sorted.length)return;
    [sorted[idx],sorted[t]]=[sorted[t],sorted[idx]];

    try {
      const settingsItems = (await readStoredEvents()).map((item,i)=>normalizeEvent(item,i));
      const settingsById = new Map(settingsItems.map(item=>[item.id,item]));

      for(let i=0;i<sorted.length;i++){
        sorted[i].event_order=i;
        if(sorted[i].storage_source==='settings' || settingsById.has(sorted[i].id)){
          settingsById.set(sorted[i].id,{...sorted[i],event_order:i,storage_source:'settings',updated_at:Date.now()});
        } else {
          await setDoc(doc(db,'members',sorted[i].id),{role:EVENT_ROLE,event_order:i,updated_at:Date.now()},{merge:true});
        }
      }

      if(settingsById.size){
        await writeStoredEvents(Array.from(settingsById.values()));
      }
      await loadEvents();
      showToast('Event order updated.');
    } catch(e) {
      console.error('Event reorder failed:',e);
      showToast(e?.message||'Could not reorder events.','error');
    }
  }

  async function toggleEventRegistration(id, open){
    const e = eventItems.find(x => String(x.id) === String(id));
    if (!e) {
      showToast('Event record not found. Please refresh the Event Manager.', 'error');
      return;
    }

    const nextOpen = !!open;
    const previous = e.registration_open !== false;
    const previousStatus = e.status || 'Published';
    const now = Date.now();

    // Optimistic UI: the event moves immediately between Open and Archive.
    e.registration_open = nextOpen;
    e.status = 'Published';
    e.updated_at = now;
    renderAdminEvents();
    renderPublicEvents();

    try {
      const updated = {
        ...e,
        id: String(e.id),
        registration_open: nextOpen,
        status: 'Published',
        updated_at: now
      };

      let settingsSaved = false;
      let memberSaved = false;

      // 1) If a settings copy exists, update that exact copy.
      try {
        const stored = await readStoredEvents();
        const idx = stored.findIndex(item => String(item.id) === String(id));
        if (idx >= 0) {
          const next = stored.map((item, i) => i === idx ? { ...item, ...updated } : item);
          await writeStoredEvents(next);
          settingsSaved = true;
        }
      } catch (err) {
        console.warn('Event settings toggle write failed:', err);
      }

      // 2) Also update the member-backed copy when it exists. This removes the
      // old duplicate-source problem and makes ON/OFF persistent for legacy events.
      try {
        const memberRef = doc(db, 'members', String(id));
        const memberSnap = await getDoc(memberRef);
        if (memberSnap.exists() && memberSnap.data()?.role === EVENT_ROLE) {
          await setDoc(memberRef, {
            role: EVENT_ROLE,
            registration_open: nextOpen,
            status: 'Published',
            updated_at: now
          }, { merge: true });
          memberSaved = true;
        }
      } catch (err) {
        console.warn('Member event toggle write failed:', err);
      }

      // 3) If there was no existing persistence copy, create one in members.
      // This uses setDoc/merge so NOT_FOUND can never block the switch.
      if (!settingsSaved && !memberSaved) {
        try {
          await setDoc(
            doc(db, 'members', String(id)),
            { role: EVENT_ROLE, ...updated },
            { merge: true }
          );
          memberSaved = true;
        } catch (memberCreateError) {
          console.warn('Member event create fallback failed:', memberCreateError);
        }
      }

      // 4) If a settings copy did not exist, mirror the status there too when
      // allowed. This makes future loads consistent across both storage paths.
      if (!settingsSaved) {
        try {
          const stored = await readStoredEvents();
          const idx = stored.findIndex(item => String(item.id) === String(id));
          const next = idx >= 0
            ? stored.map((item, i) => i === idx ? { ...item, ...updated } : item)
            : [...stored, updated];
          await writeStoredEvents(next);
          settingsSaved = true;
        } catch (err) {
          console.warn('Optional event settings mirror failed:', err);
        }
      }

      if (!settingsSaved && !memberSaved) {
        throw new Error('The registration switch could not be saved. Please check your Firebase admin write permissions.');
      }

      // Reload from Firestore, then verify the saved state before announcing success.
      await loadEvents();
      const savedEvent = eventItems.find(x => String(x.id) === String(id));
      if (!savedEvent || (savedEvent.registration_open !== nextOpen)) {
        throw new Error('Registration status was not confirmed after saving. Please refresh and try again.');
      }

      showToast(nextOpen ? 'Registration is now OPEN.' : 'Registration CLOSED — event moved to Past Events.');
    } catch (err) {
      const current = eventItems.find(x => String(x.id) === String(id));
      if (current) {
        current.registration_open = previous;
        current.status = previousStatus;
      }
      renderAdminEvents();
      renderPublicEvents();
      console.error('Event registration toggle failed:', err);
      showToast(err?.message || 'Could not change registration status.', 'error');
    }
  }

  async function deleteEvent(id){
    const e=eventItems.find(x=>x.id===id); if(!e)return;
    if(!confirm(`Delete "${e.title}" from the website?`))return;
    try {
      if(e.storage_source==='settings'){
        const stored = await readStoredEvents();
        await writeStoredEvents(stored.filter(item=>String(item.id)!==String(id)));
      } else {
        await deleteDoc(doc(db,'members',id));
      }
      eventItems = [...eventItems.filter(item => item.id !== payload.id), saved || payload];
      renderAdminEvents(); renderPublicEvents();
      resetEventEditor();
      loadEvents().catch(error => console.warn('Event reload failed:', error));
      showToast('Event deleted successfully.');
    } catch(err) {
      console.error('Event delete failed:',err);
      showToast(err?.message||'Could not delete event.','error');
    }
  }

  function openEventDetails(id, fromRoute = false){
    const e=eventItems.find(x=>String(x.id)===String(id)); if(!e)return;
    if (fromRoute !== true && window.BUBTDCRouter) {
      const slug = String(e.slug || e.title || e.id).normalize('NFKD').toLowerCase()
        .replace(/[\u0300-\u036f]/g, '').replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '').slice(0, 90) || String(e.id);
      window.navigate(`/events/${encodeURIComponent(slug)}?id=${encodeURIComponent(e.id)}`);
      return;
    }
    const modal=$('event-view-modal'); if(!modal)return;

    $('event-view-title').textContent=e.title;
    const categoryNode = $('event-view-category');
    if (categoryNode) categoryNode.textContent = e.category || 'Club Event';
    const meta=[];
    meta.push(`<span><i class="fa-solid fa-calendar-days"></i>${escapeHTML(formatEventDate(e.event_date))}</span>`);
    if(e.event_time) meta.push(`<span><i class="fa-solid fa-clock"></i>${escapeHTML(e.event_time)}</span>`);
    if(e.venue) meta.push(`<span><i class="fa-solid fa-location-dot"></i>${escapeHTML(e.venue)}</span>`);
    $('event-view-top-meta').innerHTML=meta.join('');

    const descriptionNode = $('event-view-description');
    if (descriptionNode) {
      const paragraphs = Array.isArray(e.description_paragraphs) ? e.description_paragraphs.filter(Boolean) : [];
      const content = paragraphs.length ? paragraphs : [e.description || e.short_description || 'No additional description has been provided for this event.'];
      descriptionNode.innerHTML = content.map(text => `<p>${escapeHTML(text)}</p>`).join('');
    }

    const image=$('event-view-image'), ph=$('event-view-image-placeholder');
    if(image&&e.photo_url){image.src=e.photo_url;image.style.display='block';if(ph)ph.style.display='none';}
    else {
      if(image){image.removeAttribute('src');image.style.display='none';}
      if(ph){
        ph.style.display='flex';
        const fallback=ph.querySelector('.placeholder');
        if(fallback) fallback.innerHTML=`<span class="event-view-placeholder-icon"><i class="fa-solid fa-microphone-lines"></i></span><span class="event-view-placeholder-category">${escapeHTML(e.category||'Club Event')}</span><strong class="event-view-placeholder-title">${escapeHTML(e.title||'Debating Club Event')}</strong><span class="event-view-placeholder-note">Debating Club of BUBT</span>`;
      }
    }

    const details=[];
    details.push(`<div class="event-view-detail"><i class="fa-solid fa-calendar-days"></i><div><strong>Date</strong><span>${escapeHTML(formatEventDate(e.event_date))}</span></div></div>`);
    if(e.event_time) details.push(`<div class="event-view-detail"><i class="fa-solid fa-clock"></i><div><strong>Time</strong><span>${escapeHTML(e.event_time)}</span></div></div>`);
    if(e.venue) details.push(`<div class="event-view-detail"><i class="fa-solid fa-location-dot"></i><div><strong>Venue / Location</strong><span>${escapeHTML(e.venue)}</span></div></div>`);
    details.push(`<div class="event-view-detail"><i class="fa-solid fa-microphone-lines"></i><div><strong>Organizer</strong><span>${escapeHTML(e.organizer || 'Debating Club of BUBT')}</span></div></div>`);
    if(e.certificate_available) details.push(`<div class="event-view-detail"><i class="fa-solid fa-award"></i><div><strong>Certificate</strong><span>Certificate available for participants</span></div></div>`);
    details.push(`<div class="event-view-detail"><i class="fa-solid ${e.registration_open?'fa-door-open':'fa-lock'}"></i><div><strong>Registration</strong><span>${e.registration_open?(e.registration_url?'Open via official Google Form':'Registration link not added yet'):'Closed'}</span></div></div>`);
    $('event-view-details').innerHTML=details.join('');

    const timeline = [];
    if (Array.isArray(e.timeline) && e.timeline.length) {
      e.timeline.forEach(item => {
        timeline.push(`<div class="event-view-timeline-item"><span class="event-view-timeline-dot"></span><div><strong>${escapeHTML(item.title || 'Event update')}</strong><span>${escapeHTML(item.description || '')}</span></div></div>`);
      });
    } else if (e.registration_open && e.registration_url) {
      timeline.push(`<div class="event-view-timeline-item"><span class="event-view-timeline-dot"></span><div><strong>Online Registration</strong><span>Complete the official registration form before participating.</span></div></div>`);
      timeline.push(`<div class="event-view-timeline-item"><span class="event-view-timeline-dot"></span><div><strong>Event Day</strong><span>${escapeHTML(formatEventDate(e.event_date))}${e.event_time?' • '+escapeHTML(e.event_time):''}${e.venue?' • '+escapeHTML(e.venue):''}</span></div></div>`);
    } else {
      timeline.push(`<div class="event-view-timeline-item"><span class="event-view-timeline-dot"></span><div><strong>Event Schedule</strong><span>${escapeHTML(formatEventDate(e.event_date))}${e.event_time?' • '+escapeHTML(e.event_time):''}${e.venue?' • '+escapeHTML(e.venue):''}</span></div></div>`);
      timeline.push(`<div class="event-view-timeline-item"><span class="event-view-timeline-dot"></span><div><strong>Registration</strong><span>${e.registration_open?'The registration link will be updated here.':'Registration is currently closed.'}</span></div></div>`);
    }
    $('event-view-timeline').innerHTML = timeline.join('');

    const defaultRequirements = [
      e.registration_url && e.registration_open ? 'Complete the official registration form to participate.' : 'Check the event information and registration status before participating.',
      'Follow the participation rules, schedule, and instructions provided by the Debating Club of BUBT.'
    ];
    $('event-view-requirements').innerHTML = (e.requirements?.length ? e.requirements : defaultRequirements)
      .map(value => `<li>${escapeHTML(value)}</li>`).join('');
    const prizesPanel = $('event-view-prizes-panel');
    if (prizesPanel) {
      prizesPanel.style.display = e.prizes?.length ? 'block' : 'none';
      $('event-view-prizes').innerHTML = (e.prizes || []).map(value => `<li>${escapeHTML(value)}</li>`).join('');
    }

    const reg=$('event-view-register'), disabled=$('event-view-register-disabled');
    const canRegister=!!e.registration_url && e.registration_open;
    if(canRegister){
      reg.href=e.registration_url;
      reg.style.display='inline-flex';
      if(disabled)disabled.style.display='none';
      reg.querySelector('span').textContent=e.registration_label||'Register Now';
    } else {
      reg.removeAttribute('href');
      reg.style.display='none';
      if(disabled){disabled.style.display='flex';disabled.querySelector('span').textContent=e.registration_open?'Registration link coming soon':'Registration Closed';}
    }
    $('event-view-note').textContent=canRegister?'The registration form opens in a new tab. Submit the official form to complete your registration.':'Registration is not available for this event right now.';
    // Built-in event registration (script-tickets-public.js) may replace the external form link.
    try { if (typeof window.__bubtdcOnEventDetails === 'function') window.__bubtdcOnEventDetails(e); } catch (hookError) { console.warn('Event registration hook failed:', hookError); }
    // Render the detail view as a real page section, not a nested-scroll modal.
    // This gives the page one natural browser scrollbar and lets the right column stay sticky.
    const home=window.__bubtdcEventDetailHome;
    if(!home){
      const placeholder=document.createComment('BUBTDC event details original position');
      modal.parentNode.insertBefore(placeholder,modal);
      window.__bubtdcEventDetailHome={placeholder,scrollY:window.scrollY||0};
    }
    const eventsView=$('view-events');
    if(eventsView && modal.parentElement!==eventsView) eventsView.appendChild(modal);
    modal.classList.add('active');
    modal.setAttribute('aria-hidden','false');
    document.body.classList.remove('modal-open');
    document.body.classList.add('event-details-open');
    window.scrollTo({top:0,behavior:'auto'});
  }

  function closeEventDetails(fromRoute = false){
    const m=$('event-view-modal');
    if(m){m.classList.remove('active');m.setAttribute('aria-hidden','true');}
    const home=window.__bubtdcEventDetailHome;
    if(m && home && home.placeholder && home.placeholder.parentNode){
      home.placeholder.parentNode.insertBefore(m,home.placeholder);
      home.placeholder.remove();
    }
    document.body.classList.remove('event-details-open','modal-open');
    const restoreY=home && Number.isFinite(home.scrollY) ? home.scrollY : 0;
    window.__bubtdcEventDetailHome=null;
    if (fromRoute !== true && !window.__bubtdcRouteApplying && /^\/events\/[^/]+$/.test(window.location.pathname)) {
      window.BUBTDCRouter?.closeDetail('/events');
    }
    window.scrollTo({top:restoreY,behavior:'auto'});
  }
  window.closeEventDetails=closeEventDetails;
  window.bubtdcCloseEventDetails = (fromRoute = false) => closeEventDetails(fromRoute === true);
  window.bubtdcGetPublicEvents = () => eventItems.filter(event => !['Hidden', 'Draft', 'System'].includes(String(event.status || 'Published')));
  window.bubtdcOpenEventById = (id, fromRoute = false) => openEventDetails(id, fromRoute);
  document.addEventListener('keydown',e=>{if(e.key==='Escape'&&$('event-view-modal')?.classList.contains('active'))closeEventDetails();});

  $('event-admin-add')?.addEventListener('click', () => {
    resetEventEditor();
    $('event-editor-heading').textContent = 'Add Event';
    $('event-editor-subheading').textContent = 'Create a new event for the Debating Club of BUBT.';
    showEventEditor(true);
  });
  $('event-editor-back')?.addEventListener('click', resetEventEditor);
  $('event-editor-cancel')?.addEventListener('click', resetEventEditor);
  $('event-admin-refresh')?.addEventListener('click', async () => {
    const button = $('event-admin-refresh');
    if (button) { button.disabled = true; button.innerHTML = '<i class="fa-solid fa-circle-notch fa-spin"></i>'; }
    try { await loadEvents(); }
    finally { if (button) { button.disabled = false; button.innerHTML = '<i class="fa-solid fa-arrows-rotate"></i>'; } }
  });
  $('admin-event-search')?.addEventListener('input', renderAdminEvents);
  $('admin-event-status-filter')?.addEventListener('change', renderAdminEvents);

  $('event-admin-form')?.addEventListener('click', event => {
    const add = event.target.closest('[data-event-add-row]');
    if (add) {
      createEventEditorRow(add.dataset.eventAddRow);
      return;
    }
    const remove = event.target.closest('[data-event-remove-row]');
    if (remove) {
      const row = remove.closest('.event-editor-dynamic-row');
      const type = row?.classList.contains('paragraph') ? 'paragraph' : '';
      row?.remove();
      if (type && !$('event-editor-paragraphs')?.children.length) createEventEditorRow('paragraph');
    }
  });

  $('event-editor-title')?.addEventListener('input', () => {
    const slug = $('event-editor-slug');
    if (slug && !slug.dataset.manual) {
      slug.value = $('event-editor-title').value.toLowerCase().normalize('NFKD')
        .replace(/[\u0300-\u036f]/g, '').replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '');
    }
  });
  $('event-editor-slug')?.addEventListener('input', event => { event.target.dataset.manual = 'true'; });
  $('event-editor-registration-open')?.addEventListener('change', event => {
    $('event-editor-open-label').textContent = event.target.checked
      ? 'Visitors can register for this event.'
      : 'Registration is currently closed.';
  });
  $('event-editor-photo')?.addEventListener('change', event => {
    const file = event.target.files?.[0];
    if (!file) return;
    try {
      if (!['image/jpeg', 'image/png', 'image/webp'].includes(file.type)) throw new Error('Choose JPG, PNG or WEBP.');
      if (file.size > 30 * 1024 * 1024) throw new Error('Event photo must be 30 MB or smaller.');
      const url = URL.createObjectURL(file);
      eventEditorPhotoUrl = '';
      const image = $('event-editor-photo-preview-img');
      const placeholder = $('event-editor-photo-preview')?.querySelector('.placeholder');
      if (image) {
        image.onload = () => URL.revokeObjectURL(url);
        image.src = url;
        image.style.display = 'block';
        if (placeholder) placeholder.style.display = 'none';
      }
      $('event-editor-photo-status').textContent = `Ready to upload: ${file.name}`;
    } catch (error) {
      showToast(error.message || 'Invalid event image.', 'error');
      event.target.value = '';
    }
  });

  $('event-admin-form')?.addEventListener('submit', async event => {
    event.preventDefault();
    if (!isAdmin || !auth.currentUser) { showToast('Please login as admin first.', 'error'); return; }

    const title = $('event-editor-title').value.trim();
    const date = $('event-editor-date').value;
    if (!title || !date) { showToast('Event title and date are required.', 'error'); return; }

    const rawRegUrl = $('event-editor-registration-url').value.trim();
    const regUrl = cleanExternalUrl(rawRegUrl);
    if (rawRegUrl && !regUrl) { showToast('Please enter a valid http/https registration link.', 'error'); return; }

    const btn = $('event-editor-save');
    const original = btn.innerHTML;
    try {
      btn.disabled = true;
      btn.innerHTML = '<i class="fa-solid fa-circle-notch fa-spin"></i> Preparing Event…';

      let photo = eventEditorPhotoUrl;
      const file = $('event-editor-photo').files?.[0];
      if (file) {
        $('event-editor-photo-status').textContent = 'Optimizing event image…';
        photo = await optimizeEventImage(file);
      }

      const id = $('event-editor-id').value.trim();
      const existing = eventItems.find(item => item.id === id);
      const now = Date.now();
      const paragraphs = getEventEditorRows('paragraph');
      const timeline = getEventEditorRows('timeline');
      const requirements = getEventEditorRows('requirement');
      const prizes = getEventEditorRows('prize');
      const startTime = $('event-editor-start-time').value;
      const endTime = $('event-editor-end-time').value;
      const slug = $('event-editor-slug').value.trim() || title.toLowerCase()
        .normalize('NFKD').replace(/[\u0300-\u036f]/g, '').replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '');
      const payload = {
        id: id || `event_${now}_${Math.random().toString(36).slice(2, 8)}`,
        title: escapeHTML(title),
        slug: escapeHTML(slug),
        event_date: date,
        event_time: escapeHTML(startTime && endTime ? `${startTime} - ${endTime}` : (startTime || endTime)),
        start_time: startTime,
        end_time: endTime,
        venue: escapeHTML($('event-editor-venue').value.trim()),
        organizer: escapeHTML($('event-editor-organizer').value.trim() || 'Debating Club of BUBT'),
        category: escapeHTML($('event-editor-category').value.trim() || 'Club Event'),
        short_description: escapeHTML($('event-editor-short-description').value.trim()),
        description: escapeHTML(paragraphs.join('\n\n')),
        description_paragraphs: paragraphs.map(value => escapeHTML(value)),
        timeline: timeline.map(row => ({ title: escapeHTML(row.title), description: escapeHTML(row.description) })),
        requirements: requirements.map(value => escapeHTML(value)),
        prizes: prizes.map(value => escapeHTML(value)),
        event_status: $('event-editor-event-status').value,
        certificate_available: $('event-editor-certificate').checked,
        featured_event: $('event-editor-featured').checked,
        registration_url: regUrl,
        registration_label: escapeHTML($('event-editor-registration-label').value.trim() || 'Register Now'),
        registration_open: $('event-editor-registration-open').checked,
        photo_url: photo || '',
        status: $('event-editor-visibility').value,
        event_order: existing ? Number(existing.event_order) : eventItems.length,
        timestamp: existing?.timestamp || now,
        updated_at: now,
        created_by: existing?.created_by || auth.currentUser.uid
      };

      btn.innerHTML = '<i class="fa-solid fa-circle-notch fa-spin"></i> Saving Event…';
      const saved = await persistEventRecord({
        ...payload,
        id: payload.id,
        storage_source: existing?.storage_source || 'members'
      });
      if (saved?.id && saved.id !== payload.id) payload.id = saved.id;

      await loadEvents();
      resetEventEditor();
      showToast(id ? 'Event updated successfully!' : 'Event published successfully!');
    } catch (error) {
      console.error('Event save failed:', error);
      const code = error?.code ? ` (${error.code})` : '';
      showToast('Event not saved. Reason: ' + (error?.code || String(error?.message || 'unknown').replace(/Firebase(Error)?:?/g, '').trim()), 'error');
    } finally {
      btn.disabled = false;
      btn.innerHTML = original;
      $('event-editor-photo-status').textContent = 'No new image selected. Existing image will be kept when editing.';
    }
  });

  $('event-admin-list')?.addEventListener('click', event => {
    const edit = event.target.closest('[data-event-edit]');
    if (edit) { editEvent(edit.dataset.eventEdit); return; }
    const del = event.target.closest('[data-event-delete]');
    if (del) { deleteEvent(del.dataset.eventDelete); return; }
    const move = event.target.closest('[data-event-move]');
    if (move) moveEvent(move.dataset.eventId, move.dataset.eventMove);
  });
  $('event-admin-list')?.addEventListener('change', event => {
    const toggle = event.target.closest('[data-event-toggle]');
    if (toggle) {
      event.stopPropagation();
      toggleEventRegistration(toggle.dataset.eventToggle, !!toggle.checked);
    }
  });

  function bindEventDetailModal(){
    $('event-view-back')?.addEventListener('click',closeEventDetails);
    $('event-view-close')?.addEventListener('click',closeEventDetails);
    $('event-view-close-bottom')?.addEventListener('click',closeEventDetails);
    // The event detail view is a page, so clicking its background must not dismiss it.
  }
  if(document.readyState==='loading') document.addEventListener('DOMContentLoaded',bindEventDetailModal,{once:true});
  else bindEventDetailModal();
  window.openEventDetails=openEventDetails;

  // =========================================================
  // The separate Live Radar ticker remains managed from Website Settings.

  window.__bubtdcEventsReady = loadEvents();


  // -------------------------------------------------------------------------
  // Existing-member activation window and review queue.
  // No CSV importer is used. Legacy-member claims stay hidden from the public
  // member directory until a signed-in administrator verifies and approves them.
  // -------------------------------------------------------------------------
  const LEGACY_MEMBER_CLAIM_ROLE = "__existing_member_claim__";
  const LEGACY_MEMBER_REJECTED_ROLE = "__existing_member_claim_rejected__";

  async function readLegacyActivationConfigFresh() {
    let cfg = { ...SITE_DEFAULTS, ...siteSettings };
    if (isAdmin && auth?.currentUser) {
      // Administrators can read the private source settings.
      try {
        const legacySnap = await getDoc(doc(db, "members", SITE_EDITOR_DOC_ID));
        if (legacySnap.exists()) cfg = { ...cfg, ...legacySnap.data() };
      } catch (_) {}
      try {
        const settingsSnap = await getDoc(doc(db, "siteSettings", "general"));
        if (settingsSnap.exists()) cfg = { ...cfg, ...settingsSnap.data() };
      } catch (_) {}
    } else {
      // Visitors and applicants only read the public allowlisted projection.
      try {
        const publicHomeSnap = await getDoc(doc(db, PUBLIC_SITE_DATA_COLLECTION, 'home'));
        if (publicHomeSnap.exists()) cfg = { ...cfg, ...publicHomeSnap.data() };
      } catch (_) {}
    }
    return {
      enabled: cfg.legacy_member_activation_enabled === true,
      startMs: Number(cfg.legacy_member_activation_start_ms) || 0,
      endMs: Number(cfg.legacy_member_activation_end_ms) || 0
    };
  }

  function isLegacyActivationOpen(cfg, now = Date.now()) {
    return !!cfg && cfg.enabled && cfg.startMs > 0 && cfg.endMs > cfg.startMs && now >= cfg.startMs && now <= cfg.endMs;
  }

  window.bubtdcGetLegacyActivationConfig = readLegacyActivationConfigFresh;
  window.bubtdcSaveLegacyActivationConfig = async function ({ enabled, startMs, endMs }) {
    if (!isAdmin || !auth.currentUser) throw new Error("Please sign in as an administrator to manage the activation window.");
    const start = Number(startMs) || 0;
    const end = Number(endMs) || 0;
    if (enabled && (!start || !end || end <= start)) throw new Error("Choose a valid start time and an end time later than the start time.");
    const patch = {
      legacy_member_activation_enabled: !!enabled,
      legacy_member_activation_start_ms: start || null,
      legacy_member_activation_end_ms: end || null,
      legacy_member_activation_updated_at: Date.now(),
      legacy_member_activation_updated_by: auth.currentUser.email || auth.currentUser.uid || "Admin"
    };
    let saved = false;
    let firstError = null;
    try {
      await setDoc(doc(db, "siteSettings", "general"), { ...patch, updated_at: Date.now() }, { merge: true });
      saved = true;
    } catch (error) { firstError = error; }
    try {
      await setDoc(doc(db, "members", SITE_EDITOR_DOC_ID), { ...patch, role: SITE_EDITOR_ROLE, updated_at: Date.now(), updated_by: auth.currentUser.email || auth.currentUser.uid || "Admin" }, { merge: true });
      saved = true;
    } catch (error) { if (!firstError) firstError = error; }
    if (!saved) throw new Error(firstError?.message || "Could not save the activation schedule. Check Firestore permissions.");
    siteSettings = { ...siteSettings, ...patch };
    try { applySiteSettings(); } catch (_) {}
    try { await syncPublicHomeSettings(); }
    catch (publishError) { console.warn("Public registration-window settings sync failed:", publishError?.code || publishError); }
    return await readLegacyActivationConfigFresh();
  };

  window.bubtdcSubmitLegacyMemberClaim = async function (rawFields) {
    const cfg = await readLegacyActivationConfigFresh();
    if (!isLegacyActivationOpen(cfg)) throw new Error("The existing-member activation window is currently closed. Please check the announced dates.");
    const allowedSkills = new Set(["Public Speaking", "Critical Thinking", "Research & Analysis", "Leadership", "Content Writing", "Event Mgmt", "Problem Solving", "Media Mgmt"]);
    const allowedGenders = new Set(["Male", "Female", "Other"]);
    const allowedExperiences = new Set(["Beginner (No prior experience)", "School/College Level", "University/National Level"]);
    const allowedFormats = new Set(["Asian Parliamentary (AP)", "British Parliamentary (BP)", "Bangla Traditional", "Not Sure / Open to All"]);
    const skills = Array.isArray(rawFields?.skills) ? [...new Set(rawFields.skills.map(v => String(v || "").trim()).filter(v => allowedSkills.has(v)))] : [];
    const photoData = String(rawFields?.photo_url || "");
    if (photoData && (!/^data:image\/jpeg;base64,/i.test(photoData) || photoData.length > 220000)) throw new Error("The profile photo is invalid or too large. Please choose another JPG, PNG or WEBP image.");
    const fields = {
      name: String(rawFields?.name || "").trim().slice(0, 160),
      student_id: String(rawFields?.student_id || "").trim().slice(0, 100),
      department: String(rawFields?.department || "").trim().slice(0, 120),
      intake: String(rawFields?.intake || "").trim().slice(0, 80),
      dob: String(rawFields?.dob || "").trim().slice(0, 20),
      gender: String(rawFields?.gender || "").trim(),
      phone: String(rawFields?.phone || "").trim().slice(0, 40),
      email: String(rawFields?.email || "").trim().slice(0, 254).toLowerCase(),
      skills,
      experience: String(rawFields?.experience || "").trim(),
      format: String(rawFields?.format || "").trim(),
      membership_details: String(rawFields?.membership_details || "").trim().slice(0, 500),
      photo_url: photoData,
      profile_photo: photoData,
      member_photo_url: photoData,
      photo_updated_at: photoData ? Date.now() : null
    };
    if (!fields.name || !fields.student_id || !fields.department || !fields.intake || !fields.dob || !fields.gender || !fields.phone || !fields.email || !fields.experience || !fields.format) {
      throw new Error("Please complete all required personal, academic and debating-profile fields.");
    }
    if (!/^\d{4}-\d{2}-\d{2}$/.test(fields.dob) || Number.isNaN(new Date(fields.dob).getTime()) || new Date(fields.dob).getTime() > Date.now()) throw new Error("Please enter a valid date of birth.");
    if (!allowedGenders.has(fields.gender)) throw new Error("Please select a valid gender.");
    if (!allowedExperiences.has(fields.experience)) throw new Error("Please select a valid debate-experience level.");
    if (!allowedFormats.has(fields.format)) throw new Error("Please select a valid preferred debate format.");
    if (!skills.length) throw new Error("Please select at least one key skill.");
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(fields.email)) throw new Error("Please enter a valid email address.");

    const idSnap = await getDocs(query(collection(db, "members"), where("student_id", "==", fields.student_id)));
    const records = idSnap.docs.map(d => ({ id: d.id, ...d.data() }));
    const realMember = records.find(m => ![LEGACY_MEMBER_CLAIM_ROLE, LEGACY_MEMBER_REJECTED_ROLE, HERO_SLIDE_ROLE, ADMIN_PROFILE_ROLE, GALLERY_ROLE, SITE_EDITOR_ROLE, EVENT_ROLE].includes(String(m.role || "")) && (m.role === "General Member" || m.role === "Member" || !m.role));
    if (realMember) {
      if (realMember.status === "Approved") {
        const err = new Error("An approved member profile already exists for this Student ID. Use Login → First-time password setup with the registered phone number.");
        err.code = "already-approved-member";
        throw err;
      }
      throw new Error("A member application with this Student ID already exists. Please contact the club administrator instead of creating another record.");
    }
    const previousClaim = records.find(m => [LEGACY_MEMBER_CLAIM_ROLE, LEGACY_MEMBER_REJECTED_ROLE].includes(String(m.role || "")));
    if (previousClaim) {
      if (previousClaim.role === LEGACY_MEMBER_REJECTED_ROLE) throw new Error("A previous activation request for this Student ID was not approved. Please contact the club administrator.");
      throw new Error("An activation request for this Student ID has already been submitted. Please wait for administrator verification.");
    }

    const record = {
      ...fields,
      role: LEGACY_MEMBER_CLAIM_ROLE,
      status: "Pending Verification",
      claim_status: "Pending",
      existing_member_claim: true,
      membership_source: "legacy-member-activation-request",
      receipt_exempt: true,
      payment_method: "Not Applicable",
      payment_ref: "Existing member claim — no payment collected",
      password_enabled: false,
      auth_email: "",
      verified: false,
      timestamp: Date.now(),
      claim_submitted_at: Date.now()
    };
    const ref = await addDoc(collection(db, "members"), record);
    return { requestId: ref.id, message: "Your existing-member activation request has been submitted for verification." };
  };

  window.bubtdcGetLegacyMemberClaims = async function () {
    if (!isAdmin || !auth.currentUser) throw new Error("Please sign in as an administrator to view activation requests.");
    const snap = await getDocs(query(collection(db, "members"), where("role", "==", LEGACY_MEMBER_CLAIM_ROLE)));
    return snap.docs.map(d => ({ id: d.id, ...d.data() })).sort((a, b) => (Number(b.claim_submitted_at || b.timestamp) || 0) - (Number(a.claim_submitted_at || a.timestamp) || 0));
  };

  window.bubtdcReviewLegacyMemberClaim = async function (claimId, decision) {
    if (!isAdmin || !auth.currentUser) throw new Error('Please sign in as an administrator to review existing members.');
    const id = String(claimId || '').trim();
    if (!id) throw new Error('Existing-member record ID is missing.');
    const claimRef = doc(db, 'members', id);
    const isReviewable = record => {
      const role = String(record?.role || '');
      return [LEGACY_MEMBER_CLAIM_ROLE, LEGACY_MEMBER_REJECTED_ROLE].includes(role) ||
        (isExistingMemberRecord(record) && (!role || ['General Member','Member'].includes(role)));
    };
    if (decision === 'reject') {
      const rejected = await runTransaction(db, async transaction => {
        const snap = await transaction.get(claimRef);
        if (!snap.exists()) throw new Error('This existing-member record no longer exists.');
        const record = snap.data() || {};
        if (!isReviewable(record)) throw new Error('This record is not an existing-member request.');
        if (String(record.status || '').toLowerCase() === 'approved') throw new Error('An approved member cannot be rejected from this action.');
        if (String(record.status || '').toLowerCase() === 'rejected') return { already_rejected:true };
        transaction.update(claimRef, { role:LEGACY_MEMBER_REJECTED_ROLE, status:'Rejected', claim_status:'Rejected', existing_member_claim:false, rejected_at:Date.now(), rejected_by:auth.currentUser.email || auth.currentUser.uid || 'Admin' });
        return { status:'rejected' };
      });
      return { status:'rejected', ...rejected };
    }
    if (decision !== 'approve') throw new Error('Unknown review decision.');
    const initialSnap = await getDoc(claimRef);
    if (!initialSnap.exists()) throw new Error('This existing-member record no longer exists.');
    const initialClaim = initialSnap.data() || {};
    if (!isReviewable(initialClaim)) throw new Error('This record is not an existing-member request.');
    if (String(initialClaim.status || '').toLowerCase() === 'approved') return { status:'approved', already_approved:true, email_sent:false };
    if (initialClaim.student_id) {
      const duplicateSnap = await getDocs(query(collection(db, 'members'), where('student_id', '==', String(initialClaim.student_id))));
      const duplicate = duplicateSnap.docs.find(d => {
        if (d.id === id) return false;
        const data = d.data() || {}; const role = String(data.role || '');
        return ![LEGACY_MEMBER_CLAIM_ROLE, LEGACY_MEMBER_REJECTED_ROLE, HERO_SLIDE_ROLE, ADMIN_PROFILE_ROLE, GALLERY_ROLE, SITE_EDITOR_ROLE, EVENT_ROLE, '__system_member_serial_counter__', '__bubtdc_member_serial_counter__'].includes(role) &&
          (role === 'General Member' || role === 'Member' || !role) && String(data.status || '').toLowerCase() === 'approved';
      });
      if (duplicate) throw new Error('Another approved member record already uses this Student ID. Resolve the duplicate before approving.');
    }
    const approval = await runTransaction(db, async transaction => {
      const snap = await transaction.get(claimRef);
      if (!snap.exists()) throw new Error('This existing-member record no longer exists.');
      const claim = snap.data() || {};
      if (!isReviewable(claim)) throw new Error('This record is not an existing-member request.');
      if (String(claim.status || '').toLowerCase() === 'approved') return { already_approved:true, member:claim };
      transaction.update(claimRef, {
        role:'General Member', status:'Approved', claim_status:'Approved', existing_member_claim:false,
        membership_source:'legacy-member-activation', receipt_exempt:true,
        payment_method:'Not Applicable', payment_ref:'Existing club member — no new payment required',
        password_enabled:false, auth_email:'', verified:true, verified_at:Date.now(),
        verified_by:auth.currentUser.email || auth.currentUser.uid || 'Admin',
        confirmation_email_status:claim.email ? 'sending' : 'no-email',
        confirmation_email_attempted_at:Date.now(), confirmation_email_sent_at:null, confirmation_email_error:null
      });
      return { approved_now:true, member:claim };
    });
    if (approval.already_approved) return { status:'approved', already_approved:true, email_sent:false };
    const emailSent = await sendApprovalConfirmationOnce(claimRef, approval.member || initialClaim);
    return { status:'approved', email_sent:emailSent };
  };

  window.bubtdcOpenStudentPasswordSetup = () => openMemberPasswordModal("student");

