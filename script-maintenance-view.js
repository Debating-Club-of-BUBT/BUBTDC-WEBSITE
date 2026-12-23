/* ==========================================================================
   BUBTDC Maintenance Mode — visitor view
   --------------------------------------------------------------------------
   Renders the full-screen "we are updating" page, the live countdown, the
   admin preview and the small admin pill. It has no Firebase dependency:
   script-maintenance.js (module) feeds it the state stored in
   Firestore -> publicSiteData/maintenance and registers the admin hooks.
   ========================================================================== */
(function () {
  'use strict';

  var CACHE_KEY = 'bubtdc_maintenance_cache_v1';
  var CACHE_TTL_MS = 10 * 60 * 1000;
  var TZ = 'Asia/Dhaka';

  var DEFAULTS = {
    enabled: false,
    badge: 'Scheduled upgrade',
    title: 'We\u2019re upgrading our website',
    message: 'The Debating Club of BUBT website is being updated to serve you better. Please check back shortly.',
    member_note: 'Your membership details, registrations and payments are safe. Nothing has been lost.',
    expected_back_ms: null,
    show_expected: true,
    show_countdown: true,
    auto_reopen: false,
    contact_label: '',
    contact_url: '',
    updated_at: 0
  };

  var hooks = {};
  var state = normalize(null);
  var overlay = null;
  var cardHost = null;
  var adminArea = null;
  var previewOverlay = null;
  var pill = null;
  var inertNodes = [];
  var visitorSawOverlay = false;
  var welcomeTimer = null;
  var lastSignature = '';

  /* ------------------------------------------------------------------ utils */
  function str(value, max) {
    return String(value == null ? '' : value).slice(0, max);
  }

  function normalize(raw) {
    var r = raw && typeof raw === 'object' ? raw : {};
    var expected = Number(r.expected_back_ms);
    return {
      enabled: r.enabled === true,
      badge: str(r.badge != null ? r.badge : DEFAULTS.badge, 40),
      title: str(r.title || DEFAULTS.title, 90),
      message: str(r.message || DEFAULTS.message, 500),
      member_note: str(r.member_note != null ? r.member_note : DEFAULTS.member_note, 240),
      expected_back_ms: isFinite(expected) && expected > 0 ? expected : null,
      show_expected: r.show_expected !== false,
      show_countdown: r.show_countdown !== false,
      auto_reopen: r.auto_reopen === true,
      contact_label: str(r.contact_label, 80),
      contact_url: safeUrl(r.contact_url),
      updated_at: Number(r.updated_at) || 0
    };
  }

  function safeUrl(value) {
    var u = String(value || '').trim();
    return /^(https?:\/\/|mailto:|tel:)/i.test(u) ? u.slice(0, 300) : '';
  }

  function isActive(s) {
    if (!s || !s.enabled) return false;
    if (s.auto_reopen && s.expected_back_ms && Date.now() >= s.expected_back_ms) return false;
    return true;
  }

  function dayKey(date) {
    return date.toLocaleDateString('en-CA', { timeZone: TZ });
  }

  function formatExpected(ms) {
    var d = new Date(ms);
    var time = d.toLocaleTimeString('en-US', { timeZone: TZ, hour: 'numeric', minute: '2-digit', hour12: true });
    if (dayKey(d) === dayKey(new Date())) return 'Today, ' + time;
    if (dayKey(d) === dayKey(new Date(Date.now() + 864e5))) return 'Tomorrow, ' + time;
    return d.toLocaleDateString('en-US', { timeZone: TZ, weekday: 'short', day: 'numeric', month: 'short' }) + ', ' + time;
  }

  function el(tag, className, text) {
    var node = document.createElement(tag);
    if (className) node.className = className;
    if (text != null) node.textContent = text;
    return node;
  }

  function icon(classes) {
    var i = document.createElement('i');
    i.className = classes;
    i.setAttribute('aria-hidden', 'true');
    return i;
  }

  function gearPath(cx, cy, outer, inner, teeth) {
    var pts = [];
    var step = (Math.PI * 2) / teeth;
    for (var i = 0; i < teeth; i++) {
      var a = i * step;
      var seq = [
        [a - step * 0.28, inner], [a - step * 0.16, outer],
        [a + step * 0.16, outer], [a + step * 0.28, inner]
      ];
      for (var j = 0; j < seq.length; j++) {
        pts.push((cx + Math.cos(seq[j][0]) * seq[j][1]).toFixed(1) + ',' + (cy + Math.sin(seq[j][0]) * seq[j][1]).toFixed(1));
      }
    }
    return 'M' + pts.join('L') + 'Z';
  }

  function gearsSvg() {
    var big = gearPath(0, 0, 46, 38, 10);
    var small = gearPath(0, 0, 30, 24, 8);
    return '<svg class="bdc-mt-gears" viewBox="0 0 150 110" width="150" height="110" aria-hidden="true" focusable="false">' +
      '<g transform="translate(52 56)"><g class="bdc-mt-gear bdc-mt-gear-a"><path d="' + big + '" fill="rgba(10,122,184,.22)" stroke="#38a9e0" stroke-width="2" stroke-linejoin="round"/><circle r="14" fill="#07111d" stroke="#38a9e0" stroke-width="2"/><circle r="4.5" fill="#38a9e0"/></g></g>' +
      '<g transform="translate(111 36)"><g class="bdc-mt-gear bdc-mt-gear-b"><path d="' + small + '" fill="rgba(245,158,11,.18)" stroke="#f5b542" stroke-width="2" stroke-linejoin="round"/><circle r="9" fill="#07111d" stroke="#f5b542" stroke-width="2"/><circle r="3" fill="#f5b542"/></g></g>' +
      '</svg>';
  }

  /* ------------------------------------------------------------- card build */
  function buildCard(s, opts) {
    opts = opts || {};
    var card = el('div', 'bdc-mt-card');
    card.setAttribute('role', 'document');

    var logoWrap = el('div', 'bdc-mt-logo');
    var img = document.createElement('img');
    img.src = './assets/Logo/logo.png';
    img.alt = 'Debating Club of BUBT';
    img.decoding = 'async';
    img.onerror = function () { img.style.display = 'none'; };
    logoWrap.appendChild(img);
    card.appendChild(logoWrap);

    var gearHost = el('div', 'bdc-mt-gears-wrap');
    gearHost.innerHTML = gearsSvg();
    card.appendChild(gearHost);

    if (s.badge) {
      var badge = el('span', 'bdc-mt-badge');
      badge.appendChild(el('span', 'bdc-mt-dot'));
      badge.appendChild(document.createTextNode(s.badge));
      card.appendChild(badge);
    }

    card.appendChild(el('h1', 'bdc-mt-title', s.title));
    card.appendChild(el('p', 'bdc-mt-message', s.message));

    var bar = el('div', 'bdc-mt-progress');
    bar.setAttribute('role', 'progressbar');
    bar.setAttribute('aria-label', 'Update in progress');
    bar.appendChild(el('span'));
    card.appendChild(bar);

    if (s.expected_back_ms && (s.show_expected || s.show_countdown)) {
      var eta = el('div', 'bdc-mt-eta');
      if (s.show_expected) {
        var row = el('div', 'bdc-mt-eta-row');
        row.appendChild(icon('fa-regular fa-clock'));
        var col = el('div', 'bdc-mt-eta-text');
        col.appendChild(el('span', 'bdc-mt-eta-label', 'Expected back'));
        col.appendChild(el('strong', 'bdc-mt-eta-value', formatExpected(s.expected_back_ms)));
        col.appendChild(el('span', 'bdc-mt-eta-zone', 'Bangladesh time'));
        row.appendChild(col);
        eta.appendChild(row);
      }
      if (s.show_countdown) {
        var units = el('div', 'bdc-mt-units');
        units.setAttribute('data-bdc-countdown', String(s.expected_back_ms));
        units.setAttribute('role', 'timer');
        eta.appendChild(units);
      }
      card.appendChild(eta);
    }

    if (s.member_note) {
      var note = el('div', 'bdc-mt-note');
      note.appendChild(icon('fa-solid fa-shield-heart'));
      note.appendChild(el('span', null, s.member_note));
      card.appendChild(note);
    }

    if (s.contact_url) {
      var a = el('a', 'bdc-mt-contact');
      a.href = s.contact_url;
      a.rel = 'noopener noreferrer';
      if (/^https?:/i.test(s.contact_url)) a.target = '_blank';
      a.appendChild(icon('fa-solid fa-circle-info'));
      a.appendChild(document.createTextNode(s.contact_label || 'Get live updates'));
      card.appendChild(a);
    }

    return card;
  }

  function buildWelcomeBack() {
    var card = el('div', 'bdc-mt-card bdc-mt-back');
    var ok = el('div', 'bdc-mt-back-icon');
    ok.appendChild(icon('fa-solid fa-check'));
    card.appendChild(ok);
    card.appendChild(el('h1', 'bdc-mt-title', 'We\u2019re back!'));
    card.appendChild(el('p', 'bdc-mt-message', 'The update is complete. Welcome back to the Debating Club of BUBT website.'));
    return card;
  }

  function buildBackground() {
    var bg = el('div', 'bdc-mt-bg');
    bg.setAttribute('aria-hidden', 'true');
    bg.appendChild(el('span', 'bdc-mt-orb bdc-mt-orb-1'));
    bg.appendChild(el('span', 'bdc-mt-orb bdc-mt-orb-2'));
    bg.appendChild(el('span', 'bdc-mt-grid'));
    return bg;
  }

  /* -------------------------------------------------------------- countdown */
  function pad(n) { return n < 10 ? '0' + n : String(n); }

  function unitNode(value, label) {
    var u = el('div', 'bdc-mt-unit');
    u.appendChild(el('b', null, value));
    u.appendChild(el('span', null, label));
    return u;
  }

  function tick() {
    var nodes = document.querySelectorAll('[data-bdc-countdown]');
    var expiredLive = false;
    for (var i = 0; i < nodes.length; i++) {
      var node = nodes[i];
      var target = Number(node.getAttribute('data-bdc-countdown'));
      var diff = target - Date.now();
      node.textContent = '';
      if (diff <= 0) {
        node.appendChild(el('div', 'bdc-mt-soon', 'Any moment now\u2026'));
        if (overlay && overlay.contains(node)) expiredLive = true;
        continue;
      }
      var total = Math.floor(diff / 1000);
      var days = Math.floor(total / 86400);
      var hours = Math.floor((total % 86400) / 3600);
      var mins = Math.floor((total % 3600) / 60);
      var secs = total % 60;
      if (days > 0) node.appendChild(unitNode(String(days), days === 1 ? 'Day' : 'Days'));
      node.appendChild(unitNode(pad(hours), 'Hours'));
      node.appendChild(unitNode(pad(mins), 'Minutes'));
      node.appendChild(unitNode(pad(secs), 'Seconds'));
    }
    if (expiredLive && state.auto_reopen) apply();
  }
  setInterval(tick, 1000);

  /* ------------------------------------------------------------- inert lock */
  function lockPage() {
    document.documentElement.classList.add('bdc-mt-lock');
    if (inertNodes.length) return;
    Array.prototype.forEach.call(document.body.children, function (node) {
      if (node === overlay || node === previewOverlay || node === pill) return;
      if (node.tagName === 'SCRIPT' || node.tagName === 'STYLE' || node.tagName === 'LINK') return;
      if (node.id === 'site-loader') return;
      if (node.hasAttribute('inert')) return;
      node.setAttribute('inert', '');
      node.setAttribute('data-bdc-mt-inert', '1');
      inertNodes.push(node);
    });
  }

  function unlockPage() {
    inertNodes.forEach(function (node) {
      node.removeAttribute('inert');
      node.removeAttribute('data-bdc-mt-inert');
    });
    inertNodes = [];
    document.documentElement.classList.remove('bdc-mt-lock');
  }

  /* ---------------------------------------------------------- overlay (live) */
  function ensureOverlay() {
    if (overlay) return overlay;
    overlay = el('div');
    overlay.id = 'bubtdc-maintenance';
    overlay.setAttribute('role', 'alertdialog');
    overlay.setAttribute('aria-modal', 'true');
    overlay.setAttribute('aria-live', 'polite');
    overlay.setAttribute('aria-label', 'Website under maintenance');

    var stage = el('div', 'bdc-mt-stage');
    stage.appendChild(buildBackground());
    cardHost = el('div', 'bdc-mt-card-host');
    stage.appendChild(cardHost);

    adminArea = el('div', 'bdc-mt-admin');
    buildAdminArea(adminArea);
    stage.appendChild(adminArea);

    var foot = el('p', 'bdc-mt-foot', '\u00A9 Debating Club of BUBT \u00B7 Bangladesh University of Business and Technology');
    stage.appendChild(foot);

    overlay.appendChild(stage);
    document.body.appendChild(overlay);
    return overlay;
  }

  function buildAdminArea(host) {
    var toggle = el('button', 'bdc-mt-admin-link');
    toggle.type = 'button';
    toggle.appendChild(icon('fa-solid fa-lock'));
    toggle.appendChild(document.createTextNode(' Administrator sign-in'));
    toggle.setAttribute('aria-expanded', 'false');

    var form = el('form', 'bdc-mt-admin-form');
    form.hidden = true;
    form.setAttribute('novalidate', '');
    var email = document.createElement('input');
    email.type = 'email'; email.placeholder = 'Admin email'; email.autocomplete = 'username';
    email.setAttribute('aria-label', 'Administrator email');
    var pass = document.createElement('input');
    pass.type = 'password'; pass.placeholder = 'Password'; pass.autocomplete = 'current-password';
    pass.setAttribute('aria-label', 'Administrator password');
    var submit = el('button', 'bdc-mt-admin-submit', 'Sign in');
    submit.type = 'submit';
    var msg = el('p', 'bdc-mt-admin-msg');
    msg.setAttribute('role', 'status');
    form.appendChild(email); form.appendChild(pass); form.appendChild(submit); form.appendChild(msg);

    toggle.addEventListener('click', function () {
      var open = form.hidden;
      form.hidden = !open;
      toggle.setAttribute('aria-expanded', open ? 'true' : 'false');
      if (open) email.focus();
    });

    form.addEventListener('submit', function (event) {
      event.preventDefault();
      if (typeof hooks.adminSignIn !== 'function') {
        msg.textContent = 'Sign-in is still loading. Please try again in a moment.';
        return;
      }
      var e = email.value.trim();
      var p = pass.value;
      if (!e || !p) { msg.textContent = 'Enter your administrator email and password.'; return; }
      submit.disabled = true;
      submit.textContent = 'Verifying\u2026';
      msg.textContent = '';
      Promise.resolve(hooks.adminSignIn(e, p)).then(function (result) {
        if (result && result.ok) { pass.value = ''; msg.textContent = ''; apply(); }
        else msg.textContent = (result && result.message) || 'Sign-in failed.';
      }).catch(function () {
        msg.textContent = 'Sign-in failed. Check your connection and try again.';
      }).then(function () {
        submit.disabled = false;
        submit.textContent = 'Sign in';
      });
    });

    host.appendChild(toggle);
    host.appendChild(form);
  }

  function renderLiveCard() {
    var signature = JSON.stringify(state);
    if (signature === lastSignature && cardHost.firstChild) return;
    lastSignature = signature;
    cardHost.textContent = '';
    cardHost.appendChild(buildCard(state));
    tick();
  }

  function showOverlay() {
    ensureOverlay();
    if (welcomeTimer) { clearTimeout(welcomeTimer); welcomeTimer = null; }
    renderLiveCard();
    lockPage();
    overlay.setAttribute('data-open', '1');
    visitorSawOverlay = true;
    document.documentElement.classList.remove('bdc-mt-boot');
  }

  function hideOverlay() {
    if (overlay) overlay.removeAttribute('data-open');
    unlockPage();
    lastSignature = '';
    visitorSawOverlay = false;
    document.documentElement.classList.remove('bdc-mt-boot');
  }

  function welcomeBack() {
    if (!overlay) return hideOverlay();
    cardHost.textContent = '';
    cardHost.appendChild(buildWelcomeBack());
    lastSignature = '';
    welcomeTimer = setTimeout(function () { welcomeTimer = null; hideOverlay(); }, 2200);
    visitorSawOverlay = false;
  }

  /* --------------------------------------------------------------- admin pill */
  function updatePill(show) {
    if (!show) {
      if (pill) { pill.remove(); pill = null; }
      return;
    }
    if (pill) return;
    pill = el('div', 'bdc-mt-pill');
    pill.setAttribute('role', 'status');
    var dot = el('span', 'bdc-mt-pill-dot');
    var text = el('span', 'bdc-mt-pill-text', 'Maintenance mode is ON \u2014 visitors see the update page');
    var manage = el('button', 'bdc-mt-pill-btn', 'Manage');
    manage.type = 'button';
    manage.addEventListener('click', function () {
      if (typeof window.navigate === 'function') window.navigate('admin');
      var nav = document.querySelector('[data-admin-panel="maintenance"]');
      if (nav) nav.click();
    });
    var off = el('button', 'bdc-mt-pill-btn bdc-mt-pill-off', 'Turn off');
    off.type = 'button';
    off.addEventListener('click', function () {
      if (typeof hooks.adminTurnOff !== 'function') return;
      off.disabled = true;
      Promise.resolve(hooks.adminTurnOff()).catch(function () {
        if (window.showToast) window.showToast('Could not turn maintenance off. Open the Maintenance tab and try again.', 'error');
      }).then(function () { off.disabled = false; });
    });
    pill.appendChild(dot); pill.appendChild(text); pill.appendChild(manage); pill.appendChild(off);
    document.body.appendChild(pill);
  }

  /* ------------------------------------------------------------------ apply */
  function apply() {
    if (!document.body) return;
    var admin = window.__bubtdcAdminAuthenticated === true;
    var active = isActive(state);

    if (active && !admin) {
      showOverlay();
    } else if (overlay && overlay.getAttribute('data-open') === '1') {
      if (!admin && visitorSawOverlay && !active) welcomeBack();
      else if (!welcomeTimer) hideOverlay();
    } else {
      document.documentElement.classList.remove('bdc-mt-boot');
    }
    updatePill(active && admin);
  }

  /* ---------------------------------------------------------------- preview */
  function renderPreview(container, s) {
    if (!container) return;
    var data = normalize(s);
    container.textContent = '';
    var stage = el('div', 'bdc-mt-stage is-embedded');
    stage.appendChild(buildBackground());
    var host = el('div', 'bdc-mt-card-host');
    host.appendChild(buildCard(data));
    stage.appendChild(host);
    container.appendChild(stage);
    tick();
  }

  function closePreview() {
    if (!previewOverlay) return;
    previewOverlay.remove();
    previewOverlay = null;
    document.removeEventListener('keydown', previewKey, true);
  }

  function previewKey(event) {
    if (event.key === 'Escape') { event.stopPropagation(); closePreview(); }
  }

  function openPreview(s) {
    closePreview();
    previewOverlay = el('div');
    previewOverlay.id = 'bubtdc-maintenance-preview';
    previewOverlay.setAttribute('data-open', '1');
    previewOverlay.setAttribute('role', 'dialog');
    previewOverlay.setAttribute('aria-modal', 'true');
    previewOverlay.setAttribute('aria-label', 'Maintenance page preview');

    var bar = el('div', 'bdc-mt-preview-bar');
    bar.appendChild(icon('fa-solid fa-eye'));
    bar.appendChild(el('span', null, 'Preview only \u2014 visitors do not see this until maintenance mode is switched on'));
    var close = el('button', 'bdc-mt-preview-close', 'Close preview');
    close.type = 'button';
    close.addEventListener('click', closePreview);
    bar.appendChild(close);
    previewOverlay.appendChild(bar);

    var stage = el('div', 'bdc-mt-stage');
    stage.appendChild(buildBackground());
    var host = el('div', 'bdc-mt-card-host');
    host.appendChild(buildCard(normalize(s)));
    stage.appendChild(host);
    previewOverlay.appendChild(stage);
    document.body.appendChild(previewOverlay);
    document.addEventListener('keydown', previewKey, true);
    close.focus();
    tick();
  }

  /* ----------------------------------------------------------------- public */
  function setState(raw, fromServer) {
    state = normalize(raw);
    if (fromServer) {
      try { localStorage.setItem(CACHE_KEY, JSON.stringify({ state: state, at: Date.now() })); } catch (e) {}
    }
    apply();
  }

  window.BUBTDCMaintenance = {
    hooks: hooks,
    defaults: DEFAULTS,
    normalize: normalize,
    safeUrl: safeUrl,
    isActive: isActive,
    setState: setState,
    getState: function () { return state; },
    renderPreview: renderPreview,
    openPreview: openPreview,
    closePreview: closePreview,
    formatExpected: formatExpected,
    refresh: apply
  };

  /* ------------------------------------------------------------------- boot */
  try {
    var cached = JSON.parse(localStorage.getItem(CACHE_KEY) || 'null');
    if (cached && cached.state && Date.now() - cached.at < CACHE_TTL_MS) state = normalize(cached.state);
  } catch (e) {}

  function start() {
    apply();
    // The administrator flag is set asynchronously by the existing admin login flow.
    setInterval(apply, 700);
  }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', start);
  else start();
})();
