/*
 * Dependency-free smoke tests for script-app-router.js.
 * Run: node tests/router-smoke.test.cjs
 * The harness mocks the existing page/Firebase integrations. It tests the
 * router's decisions, not a live Firebase project or a production browser.
 */
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');
const assert = require('node:assert/strict');

const routerSource = fs.readFileSync(path.join(__dirname, '..', 'script-app-router.js'), 'utf8');

function makeElement(id = '', docListeners = {}) {
  const classes = new Set();
  return {
    id, className: '', innerHTML: '', value: '', hidden: false,
    classList: {
      add: value => classes.add(value),
      remove: value => classes.delete(value),
      contains: value => classes.has(value),
      toggle: (value, enabled) => enabled ? classes.add(value) : classes.delete(value)
    },
    appendChild() {}, setAttribute() {}, addEventListener() {}, scrollIntoView() {},
    focus() {}, querySelector() { return null; },
    dispatchEvent(event) {
      for (const listener of docListeners[`doc-${event.type}`] || []) {
        listener({ ...event, target: this });
      }
    }
  };
}

function createApp(startUrl, options = {}) {
  const winListeners = {};
  const docListeners = {};
  const elements = {};
  const panelClickCounts = {};
  const backStack = [];
  const forwardStack = [];
  const start = new URL(startUrl, 'https://www.bubtdc.com');
  const location = { origin: start.origin, pathname: start.pathname, search: start.search, hash: start.hash };
  let pushCount = 0;
  function setUrl(value) {
    const url = new URL(value, location.origin);
    location.pathname = url.pathname;
    location.search = url.search;
    location.hash = url.hash;
  }
  function currentUrl() { return location.pathname + location.search + location.hash; }

  const history = {
    pushState(_state, _title, url) {
      backStack.push(currentUrl());
      forwardStack.length = 0;
      pushCount++;
      setUrl(url);
    },
    replaceState(_state, _title, url) { setUrl(url); },
    back() {
      const prior = backStack.pop();
      if (!prior) return;
      forwardStack.push(currentUrl());
      setUrl(prior);
      for (const listener of winListeners.popstate || []) listener();
    },
    forward() {
      const next = forwardStack.pop();
      if (!next) return;
      backStack.push(currentUrl());
      setUrl(next);
      for (const listener of winListeners.popstate || []) listener();
    },
    get length() { return backStack.length + forwardStack.length + 1; }
  };

  const head = { appendChild(element) { elements[`head-${element.name || element.rel}`] = element; } };
  const body = { appendChild(element) { elements[element.id] = element; } };
  const document = {
    readyState: 'loading', title: '', documentElement: { dataset: {} }, head, body,
    querySelector(selector) {
      const match = String(selector || '').match(/^\[data-admin-panel="([^"]+)"\]$/);
      if (!match) return null;
      return { click() { panelClickCounts[match[1]] = (panelClickCounts[match[1]] || 0) + 1; } };
    }, querySelectorAll() { return []; },
    getElementById(id) { return elements[id] || null; },
    createElement(tag) { const element = makeElement('', docListeners); element.tagName = tag; return element; },
    addEventListener(type, fn) { (docListeners[`doc-${type}`] ||= []).push(fn); }
  };

  const window = {
    location, history, document,
    addEventListener(type, fn) { (winListeners[type] ||= []).push(fn); },
    setTimeout, clearTimeout, scrollTo() {},
    __bubtdcRenderPage(page) { this.rendered = page; },
    __bubtdcAdminAuthReadyFlag: options.adminReady !== false,
    __bubtdcAdminAuthenticated: options.admin !== false,
    __bubtdcAdminAuthReady: Promise.resolve(options.admin !== false),
    __bubtdcActivateAdminPanel(panel) { this.panel = panel; },
    __bubtdcMemberAuthReady: Promise.resolve(null),
    studentShowLogin() { this.studentLoginShown = true; },
    committeeShowLogin() { this.committeeLoginShown = true; },
    __bubtdcSessionKeys: { student: 'student-key', committee: 'committee-key' },
    studentRestoreSession: async () => {
      const panel = document.getElementById('student-dashboard-panel');
      if (panel) panel.classList.remove('hidden-section');
    },
    committeeRestoreSession: async () => {
      const panel = document.getElementById('committee-dashboard-panel');
      if (panel) panel.classList.remove('hidden-section');
    },
    __bubtdcEventsReady: Promise.resolve(),
    bubtdcGetPublicEvents: () => [{ id: 'event-1', title: 'Test Event', status: 'Published' }],
    bubtdcOpenEventById(id, deepLink) { this.openedEvent = [id, deepLink]; },
    __bubtdcStoriesReady: Promise.resolve(),
    bubtdcGetPublicStories: () => [{ id: 'story-1', title: 'Test Story' }],
    bubtdcOpenStoryById(id, deepLink) { this.openedStory = [id, deepLink]; },
    __bubtdcGalleryReady: Promise.resolve(),
    bubtdcGetGalleryAlbums: () => [{ id: 'album-1', title: 'Test Album' }],
    bubtdcOpenGalleryById(id, deepLink) { this.openedAlbum = [id, deepLink]; }
  };
  const localStorage = {
    getItem(key) { return options.storage?.[key] ?? null; }
  };
  const context = { window, document, URL, URLSearchParams, Event, console, localStorage, setTimeout, clearTimeout };
  vm.runInNewContext(routerSource, context, { filename: 'script-app-router.js' });
  elements['student-dashboard-panel'] = makeElement('student-dashboard-panel', docListeners);
  elements['student-dashboard-panel'].classList.add('hidden-section');
  elements['committee-dashboard-panel'] = makeElement('committee-dashboard-panel', docListeners);
  elements['committee-dashboard-panel'].classList.add('hidden-section');
  if (options.filterElements) {
    elements['admin-event-search'] = makeElement('admin-event-search', docListeners);
    elements['admin-event-status-filter'] = makeElement('admin-event-status-filter', docListeners);
    elements['admin-event-status-filter'].value = 'all';
  }
  return { window, location, history, elements, docListeners, panelClickCounts, get pushCount() { return pushCount; }, currentUrl };
}

const tests = [];
function test(name, callback) { tests.push({ name, callback }); }
const tick = () => new Promise(resolve => setTimeout(resolve, 0));

const adminCases = [
  ['/admin/dashboard', 'overview'], ['/admin/members', 'members'], ['/admin/alumni', 'alumni'],
  ['/admin/stories', 'voices'], ['/admin/old-members', 'existing'], ['/admin/events', 'events'],
  ['/admin/registrations', 'tickets'], ['/admin/gallery', 'media'], ['/admin/committee', 'committees'],
  ['/admin/settings', 'website'], ['/admin/maintenance', 'maintenance'], ['/admin/certificates', 'certificates'],
  ['/admin/announcements', 'notices'], ['/admin/profile', 'profile']
];

for (const [route, panel] of adminCases) {
  test(`Admin route ${route} activates ${panel}`, async () => {
    const app = createApp(route);
    await app.window.BUBTDCRouter.applyRoute({ scroll: false });
    assert.equal(app.window.rendered, 'admin');
    assert.equal(app.window.panel, panel);
  });
}

test('Direct Admin routes invoke the existing lazy data-loader click hooks', async () => {
  for (const [route, panel] of [['/admin/alumni', 'alumni'], ['/admin/registrations', 'tickets'], ['/admin/maintenance', 'maintenance'], ['/admin/certificates', 'certificates'], ['/admin/announcements', 'notices']]) {
    const app = createApp(route);
    await app.window.BUBTDCRouter.applyRoute({ scroll: false });
    assert.equal(app.panelClickCounts[panel], 1, `${route} should invoke the existing ${panel} loader hook`);
  }
});

test('A sidebar-originated Admin navigation does not synthesize a second click', async () => {
  const app = createApp('/admin/dashboard');
  app.window.navigate('/admin/events', { fromAdminSidebar: true });
  await tick();
  assert.equal(app.panelClickCounts.events || 0, 0);
});

test('Direct Admin Events deep links retain query filters while activating the existing section', async () => {
  const app = createApp('/admin/events?status=upcoming&search=debate', { filterElements: true });
  await app.window.BUBTDCRouter.applyRoute({ scroll: false });
  assert.equal(app.location.pathname, '/admin/events');
  assert.equal(app.location.search, '?status=upcoming&search=debate');
  assert.equal(app.window.panel, 'events');
});

test('Public route loads without auth', async () => {
  const app = createApp('/events');
  await app.window.BUBTDCRouter.applyRoute({ scroll: false });
  assert.equal(app.window.rendered, 'events');
});

test('The /admin alias normalizes to /admin/dashboard', async () => {
  const app = createApp('/admin');
  await app.window.BUBTDCRouter.applyRoute({ scroll: false });
  await tick();
  assert.equal(app.location.pathname, '/admin/dashboard');
});

test('Protected Admin deep link redirects to login and preserves destination', async () => {
  const app = createApp('/admin/events', { admin: false });
  await app.window.BUBTDCRouter.applyRoute({ scroll: false });
  assert.equal(app.location.pathname, '/login');
  assert.equal(new URLSearchParams(app.location.search).get('redirect'), '/admin/events');
});

test('Admin login restores its requested section', async () => {
  const app = createApp('/login?redirect=%2Fadmin%2Fevents');
  await app.window.BUBTDCRouter.completeLogin('admin');
  assert.equal(app.location.pathname, '/admin/events');
});

test('External and protocol-relative redirects are rejected', () => {
  const app = createApp('/login');
  assert.equal(app.window.BUBTDCRouter.safeRedirect('https://evil.example'), null);
  assert.equal(app.window.BUBTDCRouter.safeRedirect('//evil.example/path'), null);
  assert.equal(app.window.BUBTDCRouter.safeRedirect('javascript:alert(1)'), null);
});

test('Student cannot restore an Admin route', async () => {
  const app = createApp('/login?redirect=%2Fadmin%2Fevents', { admin: false });
  await app.window.BUBTDCRouter.completeLogin('student');
  assert.equal(app.location.pathname, '/access-denied');
});

test('Student protected route restores the existing authenticated panel', async () => {
  const app = createApp('/portal/profile', { storage: { 'student-key': 'member-1' } });
  await app.window.BUBTDCRouter.applyRoute({ scroll: false });
  assert.equal(app.window.rendered, 'student');
});

test('Student route without a session returns to login with its destination', async () => {
  const app = createApp('/portal/profile', { admin: false });
  await app.window.BUBTDCRouter.applyRoute({ scroll: false });
  assert.equal(app.location.pathname, '/login');
  assert.equal(new URLSearchParams(app.location.search).get('redirect'), '/portal/profile');
});

test('Committee protected route restores the existing authenticated panel', async () => {
  const app = createApp('/committee-portal/dashboard', { storage: { 'committee-key': 'committee-1' } });
  await app.window.BUBTDCRouter.applyRoute({ scroll: false });
  assert.equal(app.window.rendered, 'committee-portal');
});

test('Committee account cannot open Student protected routes', async () => {
  const app = createApp('/portal/dashboard', { storage: { 'committee-key': 'committee-1' } });
  await app.window.BUBTDCRouter.applyRoute({ scroll: false });
  assert.equal(app.location.pathname, '/access-denied');
});

test('Event, Story and Gallery record URLs resolve existing public records', async () => {
  const event = createApp('/events/test-event?id=event-1');
  await event.window.BUBTDCRouter.applyRoute({ scroll: false });
  assert.deepEqual(event.window.openedEvent, ['event-1', true]);
  const story = createApp('/stories/test-story?id=story-1');
  await story.window.BUBTDCRouter.applyRoute({ scroll: false });
  assert.deepEqual(story.window.openedStory, ['story-1', true]);
  const album = createApp('/gallery/test-album?id=album-1');
  await album.window.BUBTDCRouter.applyRoute({ scroll: false });
  assert.deepEqual(album.window.openedAlbum, ['album-1', true]);
});

test('Legacy navigate aliases update the URL', async () => {
  const app = createApp('/');
  assert.equal(app.window.navigate('gallery'), true);
  await tick();
  assert.equal(app.location.pathname, '/gallery');
});

test('Back and Forward restore the previous public route', async () => {
  const app = createApp('/');
  app.window.navigate('/events'); await tick();
  app.window.navigate('/gallery'); await tick();
  app.history.back(); await tick();
  assert.equal(app.location.pathname, '/events');
  app.history.forward(); await tick();
  assert.equal(app.location.pathname, '/gallery');
});


test('Opening /login while already signed in restores the Student dashboard', async () => {
  const app = createApp('/login', { admin: false, storage: { 'student-key': 'member-1' } });
  await app.window.BUBTDCRouter.applyRoute({ scroll: false });
  await tick();
  assert.equal(app.location.pathname, '/portal/dashboard');
});

test('Opening /committee-portal while already signed in restores the Committee dashboard', async () => {
  const app = createApp('/committee-portal', { admin: false, storage: { 'committee-key': 'committee-1' } });
  await app.window.BUBTDCRouter.applyRoute({ scroll: false });
  await tick();
  assert.equal(app.location.pathname, '/committee-portal/dashboard');
});

test('Opening /login while an Admin is signed in restores the Admin dashboard', async () => {
  const app = createApp('/login', { admin: true });
  await app.window.BUBTDCRouter.applyRoute({ scroll: false });
  await tick();
  assert.equal(app.location.pathname, '/admin/dashboard');
});

test('A stale Student key cannot override a Committee session', async () => {
  const app = createApp('/portal/dashboard', { storage: { 'student-key': 'stale-member', 'committee-key': 'committee-1' } });
  await app.window.BUBTDCRouter.applyRoute({ scroll: false });
  assert.equal(app.location.pathname, '/access-denied');
});

test('Unknown path resolves to the not-found view', async () => {
  const app = createApp('/admin/does-not-exist', { admin: false });
  await app.window.BUBTDCRouter.applyRoute({ scroll: false });
  assert.equal(app.window.rendered, 'not-found');
});

test('Restoring Admin Events filters does not add a new history entry', async () => {
  const app = createApp('/admin/events?status=upcoming&search=debate', { filterElements: true });
  await app.window.BUBTDCRouter.applyRoute({ scroll: false });
  assert.equal(app.elements['admin-event-search'].value, 'debate');
  assert.equal(app.elements['admin-event-status-filter'].value, 'upcoming');
  assert.equal(app.pushCount, 0);
});

(async () => {
  let failed = 0;
  for (const { name, callback } of tests) {
    try { await callback(); process.stdout.write(`PASS ${name}\n`); }
    catch (error) { failed++; process.stderr.write(`FAIL ${name}\n${error.stack || error}\n`); }
  }
  process.stdout.write(`\n${tests.length - failed}/${tests.length} tests passed\n`);
  if (failed) process.exitCode = 1;
})();
