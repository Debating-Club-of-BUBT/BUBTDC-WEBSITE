/* Single URL router. Views are still rendered by the existing code; this file maps URLs onto it.
   Route guards are for UX only: Firebase Auth and firestore.rules remain the security boundary. */
const showView = window.navigate;
const $ = s => document.querySelector(s);
const sleep = ms => new Promise(r => setTimeout(r, ms));

const PANELS = { dashboard:'overview', members:'members', 'members/old':'existing', alumni:'alumni', stories:'voices',
  events:'events', registrations:'tickets', gallery:'media', committee:'committees', settings:'website',
  maintenance:'maintenance', certificates:'certificates', announcements:'notices', profile:'profile' };
const URL_OF = Object.fromEntries(Object.entries(PANELS).map(([url, panel]) => [panel, '/admin/' + url]));
const PUBLIC = { '/':'home', '/events':'events', '/committee':'committee', '/alumni':'alumni', '/stories':'stories',
  '/gallery':'gallery', '/contact':'contact', '/join':'portal' };
const HOME = { admin:'/admin/dashboard', student:'/portal/dashboard', committee:'/committee-portal/dashboard' };
const FILTERS = {
  '/stories': { q:'#voices-search', category:'#voices-category' },
  '/admin/stories': { status:'#voices-admin-status' },
  '/admin/members': { status:'#admin-member-status', session:'#admin-member-cycle' },
  '/admin/members/old': { status:'#admin-existing-status', session:'#admin-existing-cycle' }
};

function match(path) {
  path = path.replace(/\/index\.html$/, '/').replace(/(.)\/+$/, '$1');
  let m;
  if (PUBLIC[path]) return { path, view: PUBLIC[path] };
  if (path === '/login') return { path, view: 'student', login: true };
  if ((m = path.match(/^\/(events|gallery|stories)\/([\w%.~-]+)$/))) return { path, view: m[1], detail: m[2] };
  if (path === '/admin') return match('/admin/dashboard');
  if (path === '/portal') return match('/portal/dashboard');
  if (path === '/committee-portal') return match('/committee-portal/dashboard');
  if (path === '/portal/dashboard') return { path, view: 'student', role: 'student' };
  if (path === '/committee-portal/dashboard') return { path, view: 'committee-portal', role: 'committee' };
  const admin = (panel, extra) => ({ path, view: 'admin', role: 'admin', panel, ...extra });
  if (path.startsWith('/admin/') && PANELS[path.slice(7)]) return admin(PANELS[path.slice(7)]);
  if (path === '/admin/events/create') return admin('events', { click: '#event-admin-add' });
  if ((m = path.match(/^\/admin\/events\/edit\/([\w-]+)$/))) return admin('events', { click: `[data-event-edit="${m[1]}"]` });
  if ((m = path.match(/^\/admin\/registrations\/(registrations|settings|scanners)$/))) return admin('tickets', { click: `.bdt-a-tabs [data-tab="${m[1]}"]` });
  if (path === '/admin/gallery/create') return admin('media', { click: '#admin-gallery-add' });
  if ((m = path.match(/^\/admin\/gallery\/albums\/([\w-]+)(\/edit)?$/))) return admin('media', { click: `[data-gallery-${m[2] ? 'edit' : 'view'}="${m[1]}"]` });
  return null;
}

let seq = 0, busy = false;

function safeRedirect() {
  const raw = new URLSearchParams(location.search).get('redirect');
  if (!raw || !raw.startsWith('/') || /^\/[\/\\]/.test(raw)) return null;
  try {
    const u = new URL(raw, location.origin);
    return u.origin === location.origin && match(u.pathname)?.role ? u.pathname + u.search : null;
  } catch { return null; }
}

function go(url, { replace = false, state = {}, render = true } = {}) {
  if (url !== location.pathname + location.search) history[replace ? 'replaceState' : 'pushState'](state, '', url);
  if (render) apply(); else meta(match(location.pathname));
}

function message(title, text) {
  let box = $('#view-route-message');
  if (!box) {
    box = document.createElement('div');
    box.id = 'view-route-message'; box.className = 'page-view';
    box.innerHTML = '<section class="section-py" style="min-height:60vh;display:grid;place-content:center;text-align:center;padding:24px"><h2></h2><p></p><p><a href="/" style="text-decoration:underline">Back to home</a></p></section>';
    $('#view-home').parentNode.insertBefore(box, $('#view-home'));
  }
  box.querySelector('h2').textContent = title;
  box.querySelector('p').textContent = text;
  showView('route-message');
  document.body.classList.remove('admin-dashboard-active');
}

function meta(route) {
  const name = route ? (route.panel ? route.path.slice(7).split('/')[0] : route.view) : 'Not found';
  document.title = (name === 'home' ? '' : name.replace(/-/g, ' ').replace(/\b\w/g, c => c.toUpperCase()) + ' | ') + 'Debating Club of BUBT';
  const tag = (sel, make) => $(sel) || document.head.appendChild(Object.assign(document.createElement(make[0]), make[1]));
  const hidden = !route || route.role || route.login;
  tag('meta[name="robots"]', ['meta', { name: 'robots' }]).content = hidden ? 'noindex, nofollow' : 'index, follow';
  if (hidden) $('link[rel="canonical"]')?.remove();
  else tag('link[rel="canonical"]', ['link', { rel: 'canonical' }]).href = location.origin + route.path;
}

// Existing data arrives asynchronously, so poll for the element a URL points at.
async function waitFor(get, mine, ms = 12000) {
  for (const end = Date.now() + ms; mine === seq && Date.now() < end; await sleep(200)) {
    const found = get(); if (found) return found;
  }
  return null;
}

function closeOverlays(route) {
  if (!route.detail) {
    const d = $('#public-gallery-detail'); if (d && !d.hidden) { d.hidden = true; $('#public-gallery-list').hidden = false; }
    $('#voices-detail-root .voice-detail-close')?.click();
    window.closeEventDetails && $('#event-view-modal.active') && window.closeEventDetails();
  }
  if (!route.click) {
    const ed = $('#event-editor-view'); if (ed && !ed.hidden) { ed.hidden = true; $('#event-admin-list-view').hidden = false; }
    document.querySelectorAll('.gallery-modal-overlay.active').forEach(m => m.classList.remove('active'));
    if (route.role === 'admin') document.body.classList.remove('modal-open');
  }
}

async function apply() {
  const mine = ++seq, route = match(location.pathname);
  busy = true;
  try {
    meta(route);
    if (!route) return message('Page not found', 'This address does not match any page.');
    if (route.role || route.login) {
      if (route.role) message('Checking your access…', 'Please wait.');
      await waitFor(() => window.__bubtdcRole, mine);
      const role = window.__bubtdcRole ? await window.__bubtdcRole() : null;
      if (mine !== seq) return;
      if (route.login && role) return go(safeRedirect() || HOME[role], { replace: true });
      if (route.role && !role) return go('/login?redirect=' + encodeURIComponent(route.path + location.search), { replace: true });
      if (route.role && role !== route.role) return message('Access denied', 'Your account does not have permission to open this section.');
    }
    closeOverlays(route);
    showView(route.view);
    if (route.panel) {
      const nav = await waitFor(() => $(`[data-admin-panel="${route.panel}"]`), mine);
      nav?.click();
    }
    if (route.click) {
      const el = await waitFor(() => $(route.click), mine);
      if (mine !== seq) return;
      if (!el) return message('Not found', 'This item no longer exists or could not be loaded.');
      el.click();
    }
    if (route.detail) {
      const id = route.detail;
      const ok = await waitFor(() => {
        if (route.view === 'events') {
          const e = window.__bubtdcEventList?.().find(x => encodeURIComponent(x.slug || '') === id || x.id === id);
          if (e) window.openEventDetails(e.id);
          return e;
        }
        const b = $(`[data-${route.view === 'gallery' ? 'gallery-open' : 'story-read'}="${CSS.escape(id)}"]`);
        b?.click(); return b;
      }, mine);
      if (!ok && mine === seq) return message('Not found', 'This item no longer exists or could not be loaded.');
    }
    restoreFilters(route, mine);
  } finally { if (mine === seq) busy = false; }
}

function restoreFilters(route, mine) {
  const params = new URLSearchParams(location.search);
  Object.entries(FILTERS[route.path] || {}).forEach(async ([key, sel]) => {
    const el = await waitFor(() => $(sel), mine); if (!el) return;
    const fallback = el.options ? ([...el.options].find(o => o.defaultSelected) || el.options[0])?.value : '';
    // Wait briefly for options that are filled from data.
    if (params.has(key) && el.options) await waitFor(() => [...el.options].some(o => o.value === params.get(key)), mine, 5000);
    let value = params.get(key) ?? fallback;
    if (el.options && ![...el.options].some(o => o.value === value)) value = fallback;
    if (mine !== seq || el.value === value) return;
    el.value = value;
    el.dispatchEvent(new Event(el.options ? 'change' : 'input', { bubbles: true }));
  });
}

function saveFilter(event) {
  if (!event.isTrusted) return;
  const path = location.pathname, el = event.target;
  const entry = Object.entries(FILTERS[path] || {}).find(([, sel]) => el.matches(sel));
  if (!entry || (el.options ? event.type !== 'change' : event.type !== 'input')) return;
  const params = new URLSearchParams(location.search);
  const fallback = el.options ? ([...el.options].find(o => o.defaultSelected) || el.options[0])?.value : '';
  el.value && el.value !== fallback ? params.set(entry[0], el.value) : params.delete(entry[0]);
  go(path + (params.size ? '?' + params : ''), { replace: !el.options, render: false });
}
document.addEventListener('input', saveFilter);
document.addEventListener('change', saveFilter);

// Keep the address bar in step with clicks handled by the existing code.
document.addEventListener('click', event => {
  const t = event.target, near = s => t.closest?.(s);
  const anchor = near('a[href^="#"]');
  if (anchor) { // <base href="/"> would otherwise turn "#x" into a trip to the homepage
    event.preventDefault();
    const id = anchor.getAttribute('href').slice(1);
    if (id) document.getElementById(id)?.scrollIntoView({ behavior: 'smooth' });
    return;
  }
  let el, url;
  if ((el = near('[data-admin-panel]'))) url = URL_OF[el.dataset.adminPanel];
  else if (near('#btn-open-committee-manager')) url = '/admin/committee';
  else if ((el = near('.bdt-a-tabs [data-tab]'))) url = '/admin/registrations' + (el.dataset.tab === 'overview' ? '' : '/' + el.dataset.tab);
  else if (near('#event-admin-add')) url = '/admin/events/create';
  else if ((el = near('[data-event-edit]'))) url = '/admin/events/edit/' + el.dataset.eventEdit;
  else if (near('#admin-gallery-add')) url = '/admin/gallery/create';
  else if ((el = near('[data-gallery-view]'))) url = '/admin/gallery/albums/' + el.dataset.galleryView;
  else if ((el = near('[data-gallery-edit]'))) url = `/admin/gallery/albums/${el.dataset.galleryEdit}/edit`;
  else if ((el = near('[data-gallery-open]'))) url = '/gallery/' + el.dataset.galleryOpen;
  else if ((el = near('[data-story-read]'))) url = '/stories/' + el.dataset.storyRead;
  else if ((el = near('[data-event-details]') || (near('.club-card-link') && near('[data-event-open]')))) {
    const id = el.dataset.eventDetails || el.dataset.eventOpen;
    const e = window.__bubtdcEventList?.().find(x => x.id === id);
    url = '/events/' + encodeURIComponent(e?.slug || id);
  }
  if (!url) return;
  const target = match(url);
  if (target?.path === location.pathname) return;
  if (!busy) go(url, { render: false, state: { up: !!(target.click || target.detail) } });
}, true);

// When a detail or editor is closed by its own button, return to the parent URL.
function closed() {
  const route = match(location.pathname);
  if (busy || !(route?.detail || route?.click) || route.click?.startsWith('.bdt-a-tabs')) return;
  const open = route.detail
    ? $('#event-view-modal.active') || $('#public-gallery-detail:not([hidden])') || $('#voices-detail-root > *')
    : $('#event-editor-view:not([hidden])') || $('.gallery-modal-overlay.active');
  if (open) return;
  if (history.state?.up) history.back();
  else go(route.panel ? URL_OF[route.panel] : '/' + route.view, { replace: true });
}
const onMutate = (selector, options, fn) => document.querySelectorAll(selector).forEach(el => new MutationObserver(fn).observe(el, options));
function watch() {
  onMutate('#event-view-modal, .gallery-modal-overlay', { attributes: true, attributeFilter: ['class'] }, closed);
  onMutate('#public-gallery-detail, #event-editor-view', { attributes: true, attributeFilter: ['hidden'] }, closed);
  onMutate('#voices-detail-root', { childList: true }, closed);
  // Signing out (or an expired session) leaves the protected URL.
  Object.entries({ admin: '#admin-dashboard', student: '#student-dashboard-panel', committee: '#committee-dashboard-panel' })
    .forEach(([role, sel]) => onMutate(sel, { attributes: true, attributeFilter: ['class'] }, () => {
      if (!busy && match(location.pathname)?.role === role && $(sel).classList.contains('hidden-section')) go('/login', { replace: true });
    }));
}

// Compatibility: every existing navigate('page') call goes through the router.
window.navigate = page => {
  const here = location.pathname;
  let url = Object.keys(PUBLIC).find(k => PUBLIC[k] === page);
  if (page === 'admin') url = here.startsWith('/admin/') && here !== '/admin/profile' ? here : HOME.admin;
  if (page === 'admin-profile') url = '/admin/profile';
  if (page === 'committee-portal') url = HOME.committee;
  if (page === 'student') url = '/login';
  if (!url) return;
  if (here === '/login' && ['admin', 'student', 'committee-portal'].includes(page)) return go(safeRedirect() || '/login', { replace: true });
  if (url === here) return showView(page);
  go(url);
};
window.addEventListener('popstate', apply);

function start() {
  if (location.hash === '#stories') history.replaceState(null, '', '/stories');
  watch();
  apply();
}
document.readyState === 'complete' ? start() : document.addEventListener('DOMContentLoaded', start, { once: true });
