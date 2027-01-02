/*
 * BUBTDC application-wide router
 * - One route resolver for public pages and the existing authenticated portals.
 * - Preserves the legacy window.navigate('page-name') API.
 * - Uses the existing Firebase authentication and Firestore authorization flow.
 */
(function () {
  'use strict';

  const BRAND = 'Debating Club of BUBTDC';
  const ROUTE_TIMEOUT_MS = 12000;
  const ADMIN_ROUTES = {
    '/admin/dashboard': { panel: 'overview', title: 'Admin Dashboard' },
    '/admin/members': { panel: 'members', title: 'Membership Applications' },
    '/admin/alumni': { panel: 'alumni', title: 'Alumni Network Management' },
    '/admin/stories': { panel: 'voices', title: 'Voices of BUBTDC' },
    '/admin/old-members': { panel: 'existing', title: 'Old Members' },
    '/admin/events': { panel: 'events', title: 'Event Management' },
    '/admin/registrations': { panel: 'tickets', title: 'Event Registrations' },
    '/admin/gallery': { panel: 'media', title: 'Gallery Management' },
    '/admin/committee': { panel: 'committees', title: 'Committee Management' },
    '/admin/settings': { panel: 'website', title: 'Website Settings' },
    '/admin/maintenance': { panel: 'maintenance', title: 'Maintenance Mode' },
    '/admin/certificates': { panel: 'certificates', title: 'Certificate Generator' },
    '/admin/announcements': { panel: 'notices', title: 'Live Radar' },
    '/admin/profile': { panel: 'profile', title: 'Administrator Profile' }
  };

  const PUBLIC_ROUTES = {
    '/': { page: 'home', title: 'Home' },
    '/events': { page: 'events', title: 'Events' },
    '/committee': { page: 'committee', title: 'Committee' },
    '/alumni': { page: 'alumni', title: 'Alumni' },
    '/stories': { page: 'stories', title: 'Stories' },
    '/gallery': { page: 'gallery', title: 'Gallery' },
    '/contact': { page: 'contact', title: 'Contact' },
    '/portal': { page: 'portal', title: 'Membership Portal' },
    '/login': { page: 'student', title: 'Sign In', noindex: true },
    '/committee-portal': { page: 'committee-portal', title: 'Committee Portal' },
    '/access-denied': { page: 'access-denied', title: 'Access Denied', noindex: true }
  };

  const LEGACY_PATHS = {
    home: '/', events: '/events', committee: '/committee', alumni: '/alumni',
    stories: '/stories', gallery: '/gallery', contact: '/contact', portal: '/portal',
    student: '/login', login: '/login', admin: '/admin/dashboard',
    'admin-profile': '/admin/account', 'committee-portal': '/committee-portal'
  };

  let navigationSequence = 0;
  let initialRouteComplete = false;
  let applyingRoute = false;
  let filterWriteTimer = null;

  function normalizePath(pathname) {
    let path = String(pathname || '/').replace(/\\/g, '/');
    if (!path.startsWith('/')) path = '/' + path;
    if (path.length > 1) path = path.replace(/\/+$/, '');
    return path || '/';
  }

  function getCurrentRouteUrl() {
    return normalizePath(window.location.pathname) + window.location.search + window.location.hash;
  }

  function routeDefinition(path) {
    if (path === '/admin') return { kind: 'redirect', to: '/admin/dashboard' };
    if (ADMIN_ROUTES[path]) return { kind: 'admin', ...ADMIN_ROUTES[path] };
    if (path === '/admin/account') return { kind: 'admin-account', page: 'admin-profile', title: 'Administrator Account' };
    if (path === '/portal/dashboard' || path === '/portal/profile') {
      return { kind: 'student', page: 'student', title: path.endsWith('/profile') ? 'Member Profile' : 'Member Dashboard' };
    }
    if (path === '/committee-portal/register') return { kind: 'committee-register', page: 'committee-portal', title: 'Committee Registration' };
    if (path === '/committee-portal/dashboard' || path === '/committee-portal/profile') {
      return { kind: 'committee', page: 'committee-portal', title: path.endsWith('/profile') ? 'Committee Profile' : 'Committee Dashboard' };
    }
    if (/^\/events\/[^/]+$/.test(path)) return { kind: 'event-detail', page: 'events', title: 'Event Details' };
    if (/^\/stories\/[^/]+$/.test(path)) return { kind: 'story-detail', page: 'stories', title: 'Story Details' };
    if (/^\/gallery\/[^/]+$/.test(path)) return { kind: 'gallery-detail', page: 'gallery', title: 'Gallery Album' };
    if (PUBLIC_ROUTES[path]) return { kind: 'public', ...PUBLIC_ROUTES[path] };
    return null;
  }

  function isRecognizedInternalUrl(value) {
    try {
      const url = new URL(String(value || ''), window.location.origin);
      if (url.origin !== window.location.origin) return false;
      if (!url.pathname.startsWith('/') || url.pathname.startsWith('//') || url.pathname.includes('\\')) return false;
      const path = normalizePath(url.pathname);
      const def = routeDefinition(path);
      return !!def && def.kind !== 'redirect' && path !== '/login' && path !== '/access-denied';
    } catch (_) {
      return false;
    }
  }

  function safeRedirect(value) {
    if (!value || !isRecognizedInternalUrl(value)) return null;
    try {
      const url = new URL(String(value), window.location.origin);
      return normalizePath(url.pathname) + url.search;
    } catch (_) {
      return null;
    }
  }

  function loginUrlFor(target) {
    const safeTarget = safeRedirect(target) || '/';
    return '/login?redirect=' + encodeURIComponent(safeTarget);
  }

  function waitFor(promise, timeoutMs) {
    if (!promise || typeof promise.then !== 'function') return Promise.resolve(null);
    return Promise.race([
      promise,
      new Promise(resolve => window.setTimeout(() => resolve(null), timeoutMs))
    ]);
  }

  function ensurePageView(page) {
    const id = 'view-' + page;
    let view = document.getElementById(id);
    if (view) return view;
    if (page !== 'not-found' && page !== 'access-denied') return null;
    view = document.createElement('section');
    view.id = id;
    view.className = 'page-view';
    view.innerHTML = page === 'access-denied'
      ? '<div class="container-custom" style="max-width:760px;padding:clamp(5rem,12vw,9rem) 1.25rem;text-align:center"><div class="form-card"><i class="fa-solid fa-shield-halved" style="font-size:2.5rem;color:var(--primary);margin-bottom:1rem"></i><h1 style="font-size:clamp(1.8rem,4vw,2.5rem);color:var(--text-main)">Access denied</h1><p style="color:var(--text-muted);margin:1rem 0 1.5rem">Your signed-in account does not have permission to open this area. Contact the club administration if you believe this is a mistake.</p><button type="button" class="btn-primary" data-router-home>Return to website</button></div></div>'
      : '<div class="container-custom" style="max-width:760px;padding:clamp(5rem,12vw,9rem) 1.25rem;text-align:center"><div class="form-card"><i class="fa-solid fa-compass" style="font-size:2.5rem;color:var(--primary);margin-bottom:1rem"></i><h1 style="font-size:clamp(1.8rem,4vw,2.5rem);color:var(--text-main)">Page not found</h1><p style="color:var(--text-muted);margin:1rem 0 1.5rem">The page you requested does not exist or may have moved.</p><button type="button" class="btn-primary" data-router-home>Return to homepage</button></div></div>';
    const footer = document.querySelector('footer');
    if (footer?.parentNode) footer.parentNode.insertBefore(view, footer);
    else document.body.appendChild(view);
    view.querySelector('[data-router-home]')?.addEventListener('click', () => navigate('/', { replace: false }));
    return view;
  }

  function updateSeo(path, definition) {
    const protectedRoute = definition?.kind === 'admin' || definition?.kind === 'admin-account' || definition?.kind === 'student' || definition?.kind === 'committee';
    const noindex = !!definition?.noindex || protectedRoute || path === '/access-denied' || path === '/committee-portal' || path === '/committee-portal/register' || path.startsWith('/admin');
    document.title = (definition?.title || 'Page Not Found') + ' | ' + BRAND;
    let robots = document.querySelector('meta[name="robots"]');
    if (!robots) {
      robots = document.createElement('meta');
      robots.name = 'robots';
      document.head.appendChild(robots);
    }
    robots.content = noindex ? 'noindex, nofollow, noarchive' : 'index, follow';
    let canonical = document.querySelector('link[rel="canonical"]');
    if (!canonical) {
      canonical = document.createElement('link');
      canonical.rel = 'canonical';
      document.head.appendChild(canonical);
    }
    canonical.href = window.location.origin + path;
  }

  function renderPage(page) {
    if (typeof window.__bubtdcRenderPage === 'function') {
      window.__bubtdcRenderPage(page);
    } else {
      document.querySelectorAll('.page-view').forEach(view => view.classList.remove('active-view'));
      const view = document.getElementById('view-' + page);
      if (view) view.classList.add('active-view');
    }
  }

  function showLoginFor(target) {
    const loginPath = loginUrlFor(target);
    navigate(loginPath, { replace: true });
  }

  async function requireAdmin(target, sequence) {
    if (!window.__bubtdcAdminAuthReadyFlag) {
      await waitFor(window.__bubtdcAdminAuthReady, ROUTE_TIMEOUT_MS);
    }
    if (sequence !== navigationSequence) return false;
    if (!window.__bubtdcAdminAuthReadyFlag || !window.__bubtdcAdminAuthenticated) {
      showLoginFor(target);
      return false;
    }
    return true;
  }

  async function requireStudent(target, sequence) {
    await waitFor(window.__bubtdcMemberAuthReady, ROUTE_TIMEOUT_MS);
    if (sequence !== navigationSequence) return false;
    const keys = window.__bubtdcSessionKeys || { student: 'bubtdc_student_session', committee: 'bubtdc_committee_session' };
    if (localStorage.getItem(keys.committee)) {
      navigate('/access-denied', { replace: true });
      return false;
    }
    if (!localStorage.getItem(keys.student)) {
      showLoginFor(target);
      return false;
    }
    if (typeof window.studentRestoreSession !== 'function') {
      showLoginFor(target);
      return false;
    }
    await window.studentRestoreSession();
    if (sequence !== navigationSequence) return false;
    const dashboard = document.getElementById('student-dashboard-panel');
    if (!window.__bubtdcSessionKeys || !localStorage.getItem(keys.student) || !dashboard || dashboard.classList.contains('hidden-section')) {
      showLoginFor(target);
      return false;
    }
    return true;
  }

  async function requireCommittee(target, sequence) {
    await waitFor(window.__bubtdcMemberAuthReady, ROUTE_TIMEOUT_MS);
    if (sequence !== navigationSequence) return false;
    const keys = window.__bubtdcSessionKeys || { student: 'bubtdc_student_session', committee: 'bubtdc_committee_session' };
    if (!localStorage.getItem(keys.committee)) {
      if (localStorage.getItem(keys.student)) navigate('/access-denied', { replace: true });
      else showLoginFor(target);
      return false;
    }
    if (typeof window.committeeRestoreSession !== 'function') {
      showLoginFor(target);
      return false;
    }
    await window.committeeRestoreSession();
    if (sequence !== navigationSequence) return false;
    const dashboard = document.getElementById('committee-dashboard-panel');
    if (!localStorage.getItem(keys.committee) || !dashboard || dashboard.classList.contains('hidden-section')) {
      showLoginFor(target);
      return false;
    }
    return true;
  }

  async function restoreSignedInEntry(path, search, sequence) {
    // Preserve the old portal-entry behavior: visiting the sign-in entry while
    // already authenticated should restore the existing profile/dashboard.
    if (path === '/login' && window.__bubtdcAdminAuthReady) {
      if (!window.__bubtdcAdminAuthReadyFlag) {
        await waitFor(window.__bubtdcAdminAuthReady, ROUTE_TIMEOUT_MS);
      }
      if (sequence !== navigationSequence) return;
      if (window.__bubtdcAdminAuthReadyFlag && window.__bubtdcAdminAuthenticated) {
        await completeLogin('admin');
        return;
      }
    }

    const keys = window.__bubtdcSessionKeys || {
      student: 'bubtdc_student_session',
      committee: 'bubtdc_committee_session'
    };
    const committeeSession = !!localStorage.getItem(keys.committee);
    const studentSession = !!localStorage.getItem(keys.student);
    const shouldRestoreCommittee = committeeSession && (path === '/login' || path === '/committee-portal');
    const shouldRestoreStudent = path === '/login' && studentSession && !committeeSession;

    if ((shouldRestoreCommittee || shouldRestoreStudent) && window.__bubtdcMemberAuthReady) {
      await waitFor(window.__bubtdcMemberAuthReady, ROUTE_TIMEOUT_MS);
      if (sequence !== navigationSequence) return;
    }

    if (shouldRestoreCommittee && typeof window.committeeRestoreSession === 'function') {
      await window.committeeRestoreSession();
      if (sequence !== navigationSequence) return;
      const dashboard = document.getElementById('committee-dashboard-panel');
      if (localStorage.getItem(keys.committee) && dashboard && !dashboard.classList.contains('hidden-section')) {
        await completeLogin('committee');
        return;
      }
    }

    if (shouldRestoreStudent && typeof window.studentRestoreSession === 'function') {
      await window.studentRestoreSession();
      if (sequence !== navigationSequence) return;
      const dashboard = document.getElementById('student-dashboard-panel');
      if (localStorage.getItem(keys.student) && dashboard && !dashboard.classList.contains('hidden-section')) {
        await completeLogin('student');
        return;
      }
    }

    if (sequence !== navigationSequence) return;
    if (path === '/login') window.studentShowLogin?.();
    else if (path === '/committee-portal' && !committeeSession) window.committeeShowLogin?.();
  }

  function restoreAdminEventFilters(search) {
    const searchField = document.getElementById('admin-event-search');
    const statusField = document.getElementById('admin-event-status-filter');
    if (!searchField || !statusField) return;
    const params = new URLSearchParams(search || '');
    const validStatuses = new Set(['all', 'upcoming', 'ongoing', 'completed', 'cancelled', 'draft', 'hidden']);
    const query = (params.get('search') || '').slice(0, 80);
    const status = (params.get('status') || 'all').toLowerCase();
    searchField.value = query;
    statusField.value = validStatuses.has(status) ? status : 'all';
    searchField.dispatchEvent(new Event('input', { bubbles: true }));
    statusField.dispatchEvent(new Event('change', { bubbles: true }));
  }

  function finishRoute(sequence) {
    if (sequence === navigationSequence) {
      applyingRoute = false;
      window.__bubtdcRouteApplying = false;
    }
  }

  function decodePathSegment(value) {
    try { return decodeURIComponent(value); } catch (_) { return String(value || ''); }
  }

  async function applyRoute(options) {
    const opts = options || {};
    const sequence = ++navigationSequence;
    applyingRoute = true;
    window.__bubtdcRouteApplying = sequence;
    const path = normalizePath(window.location.pathname);
    const search = window.location.search;
    let definition = routeDefinition(path);

    if (definition?.kind === 'redirect') {
      finishRoute(sequence);
      navigate(definition.to, { replace: true });
      return;
    }

    if (!definition) {
      definition = { kind: 'not-found', page: 'not-found', title: 'Page Not Found', noindex: true };
    }

    if (definition.kind === 'admin' || definition.kind === 'admin-account') {
      if (!await requireAdmin(path + search, sequence)) { finishRoute(sequence); return; }
      if (sequence !== navigationSequence) { finishRoute(sequence); return; }
      renderPage(definition.kind === 'admin-account' ? 'admin-profile' : 'admin');
      if (definition.kind === 'admin' && typeof window.__bubtdcActivateAdminPanel === 'function') {
        window.__bubtdcActivateAdminPanel(definition.panel, false);
        // Several existing Admin sections lazy-load data from their sidebar
        // click listeners (Alumni, Registrations, Maintenance, Certificates,
        // and Live Radar). Reuse that established loader path on direct URLs;
        // actual sidebar clicks already dispatched their event before routing.
        if (!opts.fromAdminSidebar) {
          const panelButton = document.querySelector(`[data-admin-panel="${definition.panel}"]`);
          if (panelButton?.click) {
            window.__bubtdcRouterSyntheticAdminClick = definition.panel;
            try { panelButton.click(); }
            finally { window.__bubtdcRouterSyntheticAdminClick = null; }
          }
        }
        if (definition.panel === 'profile' && window.__bubtdcAdminWebsiteProfileData) {
          window.bubtdcAdminWebsiteProfile?.renderProfile?.(window.__bubtdcAdminWebsiteProfileData);
          window.bubtdcAdminWebsiteProfile?.renderSessions?.(window.__bubtdcAdminSessionState || {});
        }
        if (definition.panel === 'events') restoreAdminEventFilters(search);
      }
    } else if (definition.kind === 'student') {
      if (!await requireStudent(path + search, sequence)) { finishRoute(sequence); return; }
      if (sequence !== navigationSequence) { finishRoute(sequence); return; }
      renderPage('student');
    } else if (definition.kind === 'committee') {
      if (!await requireCommittee(path + search, sequence)) { finishRoute(sequence); return; }
      if (sequence !== navigationSequence) { finishRoute(sequence); return; }
      renderPage('committee-portal');
    } else if (definition.kind === 'committee-register') {
      renderPage('committee-portal');
      window.committeeShowRegistration?.();
    } else if (definition.kind === 'event-detail') {
      renderPage('events');
      await waitFor(window.__bubtdcEventsReady, ROUTE_TIMEOUT_MS);
      if (sequence !== navigationSequence) { finishRoute(sequence); return; }
      const params = new URLSearchParams(search);
      const eventId = params.get('id');
      const slug = decodePathSegment(path.split('/').pop() || '').toLowerCase();
      const events = (window.bubtdcGetPublicEvents?.() || []).filter(item => !['hidden', 'draft', 'system'].includes(String(item.status || 'published').toLowerCase()));
      const record = events.find(item => eventId && String(item.id) === eventId)
        || events.find(item => slugify(item.slug || item.title) === slug || String(item.id) === slug);
      if (record) window.bubtdcOpenEventById?.(record.id, true);
      else { definition = { kind: 'not-found', page: 'not-found', title: 'Event Not Found', noindex: true }; ensurePageView('not-found'); renderPage('not-found'); }
    } else if (definition.kind === 'story-detail') {
      renderPage('stories');
      await waitFor(window.__bubtdcStoriesReady, ROUTE_TIMEOUT_MS);
      if (sequence !== navigationSequence) { finishRoute(sequence); return; }
      const params = new URLSearchParams(search);
      const storyId = params.get('id');
      const slug = decodePathSegment(path.split('/').pop() || '').toLowerCase();
      const stories = window.bubtdcGetPublicStories?.() || [];
      const record = stories.find(item => storyId && String(item.id) === storyId)
        || stories.find(item => slugify(item.slug || item.title) === slug || String(item.id) === slug);
      if (record) window.bubtdcOpenStoryById?.(record.id, true);
      else { definition = { kind: 'not-found', page: 'not-found', title: 'Story Not Found', noindex: true }; ensurePageView('not-found'); renderPage('not-found'); }
    } else if (definition.kind === 'gallery-detail') {
      renderPage('gallery');
      await waitFor(window.__bubtdcGalleryReady, ROUTE_TIMEOUT_MS);
      if (sequence !== navigationSequence) { finishRoute(sequence); return; }
      const params = new URLSearchParams(search);
      const albumId = params.get('id');
      const slug = decodePathSegment(path.split('/').pop() || '').toLowerCase();
      const albums = window.bubtdcGetGalleryAlbums?.() || [];
      const record = albums.find(item => albumId && String(item.id) === albumId)
        || albums.find(item => slugify(item.slug || item.title) === slug || String(item.id) === slug);
      if (record) window.bubtdcOpenGalleryById?.(record.id, true);
      else { definition = { kind: 'not-found', page: 'not-found', title: 'Gallery Not Found', noindex: true }; ensurePageView('not-found'); renderPage('not-found'); }
    } else if (definition.kind === 'public') {
      if (definition.page === 'access-denied') ensurePageView('access-denied');
      renderPage(definition.page);
      if (path === '/login' || path === '/committee-portal') {
        await restoreSignedInEntry(path, search, sequence);
        if (sequence !== navigationSequence) { finishRoute(sequence); return; }
      }
      if (path === '/events') window.bubtdcCloseEventDetails?.(true);
      if (path === '/gallery') window.bubtdcCloseGalleryDetail?.(true);
      if (path === '/stories') window.bubtdcCloseStoryDetail?.();
    } else {
      ensurePageView(definition.page);
      renderPage(definition.page);
    }

    updateSeo(path, definition);
    document.documentElement.dataset.route = path;
    if (opts.scroll !== false) window.scrollTo({ top: 0, behavior: opts.popstate ? 'auto' : 'smooth' });
    finishRoute(sequence);
    initialRouteComplete = true;
  }

  function navigate(destination, options) {
    const opts = options || {};
    let target = String(destination || '/').trim();
    if (Object.prototype.hasOwnProperty.call(LEGACY_PATHS, target)) target = LEGACY_PATHS[target];
    if (!target.startsWith('/')) target = '/' + target;
    let url;
    try { url = new URL(target, window.location.origin); }
    catch (_) { return false; }
    if (url.origin !== window.location.origin) return false;
    const normalized = normalizePath(url.pathname) + url.search + url.hash;
    const current = getCurrentRouteUrl();
    if (normalized === current && !opts.force) return true;
    if (opts.replace) window.history.replaceState({ bubtdc: true }, '', normalized);
    else window.history.pushState({ bubtdc: true }, '', normalized);
    void applyRoute({ scroll: opts.scroll !== false, fromAdminSidebar: opts.fromAdminSidebar === true });
    return true;
  }

  async function completeLogin(role) {
    const params = new URLSearchParams(window.location.search);
    const requested = safeRedirect(params.get('redirect'));
    const defaults = {
      admin: '/admin/dashboard',
      committee: '/committee-portal/dashboard',
      student: '/portal/dashboard'
    };
    const target = requested || defaults[role] || '/';
    const targetDefinition = routeDefinition(normalizePath(new URL(target, window.location.origin).pathname));
    const requiredRole = targetDefinition?.kind === 'admin' || targetDefinition?.kind === 'admin-account' ? 'admin'
      : targetDefinition?.kind === 'student' ? 'student'
      : targetDefinition?.kind === 'committee' ? 'committee' : null;
    if (requiredRole && requiredRole !== role) {
      navigate('/access-denied', { replace: true });
      return false;
    }
    navigate(target, { replace: true });
    return true;
  }

  function slugify(value) {
    return String(value || '').normalize('NFKD').toLowerCase().replace(/[\u0300-\u036f]/g, '')
      .replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '').slice(0, 90);
  }

  function closeDetail(parentPath) {
    const target = parentPath || '/';
    if (normalizePath(window.location.pathname) !== normalizePath(target)) navigate(target, { replace: true });
  }

  function syncEventFiltersToUrl(eventType) {
    // Restoring filter controls from a direct URL must not append a duplicate
    // history entry; only user-driven changes should be recorded.
    if (applyingRoute || window.__bubtdcRouteApplying) return;
    const path = normalizePath(window.location.pathname);
    if (path !== '/admin/events') return;
    const searchField = document.getElementById('admin-event-search');
    const statusField = document.getElementById('admin-event-status-filter');
    if (!searchField || !statusField) return;
    window.clearTimeout(filterWriteTimer);
    // Search is committed after a short pause; status changes are committed quickly.
    // pushState gives Back/Forward a real filter-state history to restore.
    filterWriteTimer = window.setTimeout(() => {
      const params = new URLSearchParams(window.location.search);
      const query = String(searchField.value || '').trim().slice(0, 80);
      const status = String(statusField.value || 'all').toLowerCase();
      if (query) params.set('search', query); else params.delete('search');
      if (status && status !== 'all') params.set('status', status); else params.delete('status');
      const queryString = params.toString();
      const next = path + (queryString ? '?' + queryString : '');
      const current = normalizePath(window.location.pathname) + window.location.search;
      if (next !== current) window.history.pushState({ bubtdc: true, filterState: true }, '', next);
    }, eventType === 'change' ? 100 : 650);
  }

  window.BUBTDCRouter = {
    navigate,
    applyRoute,
    completeLogin,
    closeDetail,
    routeDefinition,
    safeRedirect,
    adminRoutes: ADMIN_ROUTES
  };
  // Backwards-compatible API: old code may keep calling navigate('home'), navigate('admin'), etc.
  window.navigate = navigate;
  window.navigateToAdminPanel = panel => navigate(window.__bubtdcAdminPanelRoutes?.[panel] || '/admin/dashboard');

  window.addEventListener('popstate', () => { void applyRoute({ popstate: true, scroll: true }); });
  document.addEventListener('input', event => {
    if (event.target?.id === 'admin-event-search') syncEventFiltersToUrl('input');
  });
  document.addEventListener('change', event => {
    if (event.target?.id === 'admin-event-status-filter') syncEventFiltersToUrl('change');
  });

  // If the current Admin changes authentication state after the initial load,
  // re-check the protected route. The Firebase authorization function remains
  // the sole source of truth for Admin access.
  window.addEventListener('bubtdc:admin-auth-ready', () => {
    if (initialRouteComplete && !applyingRoute && normalizePath(window.location.pathname).startsWith('/admin')) {
      void applyRoute({ scroll: false });
    }
  });

  // Resolve the URL on first load, after all DOMContentLoaded initializers have
  // had an opportunity to create the existing dynamic Alumni/Admin sections.
  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', () => { window.setTimeout(() => { void applyRoute({ scroll: false }); }, 0); }, { once: true });
  } else {
    void applyRoute({ scroll: false });
  }
})();
