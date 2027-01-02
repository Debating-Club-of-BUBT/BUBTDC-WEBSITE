(() => {
  const C = window.bubtdcContent, $ = s => document.querySelector(s);
  const OPEN = { events: 'data-event-open', gallery: 'data-gallery-open', stories: 'data-story-read' };
  const parse = () => { const m = location.pathname.match(/^\/(events|committee|alumni|stories|gallery)\/([^/]+)\/?$/); if (!m) return null; try { return { type: m[1], slug: decodeURIComponent(m[2]) }; } catch (_) { return { type: m[1], slug: '' }; } };
  const q = new URLSearchParams(location.search).get('item'), s = location.pathname.match(/^\/(events|committee|alumni|stories|gallery)\/?$/);
  if (q && s) history.replaceState(null, '', `/${s[1]}/${encodeURIComponent(q)}`);
  const cache = {};
  const load = t => cache[t] || (cache[t] = C.list(t).catch(e => { delete cache[t]; throw e; }));
  let run = 0;
  const el = (tag, text, cls) => { const n = document.createElement(tag); if (text) n.textContent = text; if (cls) n.className = cls; return n; };
  const link = (href, text) => { const a = el('a', text, 'bc-btn'); a.href = href; return a; };
  const copy = el('button', 'Copy link', 'bc-btn bc-copy');
  copy.onclick = () => (navigator.clipboard ? navigator.clipboard.writeText(location.href) : Promise.reject()).then(() => copy.textContent = 'Link copied', () => prompt('Copy this link', location.href));

  function panel(...nodes) {
    let view = $('#view-detail');
    if (!view) { view = el('div', '', 'page-view'); view.id = 'view-detail'; $('#view-stories').after(view); }
    document.querySelectorAll('.page-view').forEach(v => v.classList.toggle('active-view', v === view));
    view.replaceChildren(...nodes); scrollTo(0, 0);
  }
  function profile(type, r) {
    const nodes = [link('/' + type, '← Back to ' + type)];
    const src = r.photo || r.photoUrl || r.photo_url;
    if (/^(https:|data:image\/|\/?assets\/)/.test(src || '')) { const i = el('img'); i.src = src; i.alt = r.title; nodes.push(i); }
    nodes.push(el('h1', r.title));
    for (const k of ['position', 'job_title', 'company', 'department', 'intake', 'passing_year', 'bio']) if (r[k]) nodes.push(el('p', (k === 'intake' ? 'Intake ' : k === 'passing_year' ? 'Passing year ' : '') + r[k]));
    for (const k of ['facebook', 'linkedin']) if (/^https:\/\//.test(r[k] || '')) nodes.push(link(r[k], k));
    return nodes;
  }
  function closeDetails() {
    if (document.body.classList.contains('event-details-open')) window.closeEventDetails?.();
    const d = $('#public-gallery-detail'); if (d && !d.hidden) { d.hidden = true; $('#public-gallery-list').hidden = false; }
    $('.voice-modal-backdrop')?.click();
  }
  function missing(type, message) {
    panel(el('h1', message), link('/' + type, 'Back to ' + type), link('/', 'Home'));
    document.title = message + ' | Debating Club of BUBT';
  }

  async function show() {
    const route = parse(), mine = ++run;
    closeDetails(); copy.remove();
    if (!route) return false;
    const { type, slug } = route;
    window.navigate(type, { fromHistory: true });
    if (!OPEN[type]) panel(el('p', 'Loading…'));
    let item;
    try { item = C.find(await load(type), slug); } catch (e) { console.error(e); if (mine === run) missing(type, 'Could not load this page. Please refresh.'); return true; }
    if (mine !== run) return true;
    if (!item) { missing(type, 'Page not found'); return true; }
    history.replaceState(null, '', `/${type}/${encodeURIComponent(item.slug)}${location.search}`);
    document.title = `${item.title} | ${type === 'stories' ? 'Voices of BUBTDC' : 'Debating Club of BUBT'}`;
    $('link[rel="canonical"]')?.setAttribute('href', 'https://www.bubtdc.com' + location.pathname);
    if (!OPEN[type]) panel(...profile(type, item));
    else {
      // Reuse the existing detail screen so registration, image viewer and styling keep working.
      const selector = `[${OPEN[type]}="${CSS.escape(item.id)}"]`;
      for (let n = 0; n < 60 && !$(selector); n++) await new Promise(r => setTimeout(r, 150));
      if (mine !== run) return true;
      if (!$(selector)) { missing(type, 'Could not open this page. Please refresh.'); return true; }
      $(selector).dataset.bcAuto = '1'; $(selector).click(); delete $(selector)?.dataset.bcAuto;
    }
    document.body.append(copy); copy.textContent = 'Copy link';
    return true;
  }
  const go = (type, slug) => { history.pushState(null, '', `/${type}/${encodeURIComponent(slug)}`); show(); };

  addEventListener('click', async e => {
    const t = e.target;
    for (const [type, attr] of Object.entries(OPEN)) {
      const b = t.closest?.(`[${attr}]`);
      if (b && !b.dataset.bcAuto) { e.preventDefault(); e.stopImmediatePropagation(); const r = (await load(type)).find(x => x.id === b.getAttribute(attr)); if (r) go(type, r.slug); return; }
    }
    const card = t.closest?.('.committee-card, .alumni-profile-card');
    if (card && !t.closest('a, button')) {
      const type = card.matches('.committee-card') ? 'committee' : 'alumni';
      const score = r => card.textContent.includes(r.title) ? r.title.length + (r.position && card.textContent.includes(r.position) ? 1000 : 0) : 0;
      const best = (await load(type)).sort((a, b) => score(b) - score(a))[0];
      if (best && score(best)) go(type, best.slug);
    }
  }, true);

  // Closing an existing popup with its own button returns the URL to the list page.
  addEventListener('click', () => setTimeout(() => {
    const r = parse(); if (!r || !OPEN[r.type] || !copy.isConnected) return;
    const open = { events: () => document.body.classList.contains('event-details-open'), gallery: () => !$('#public-gallery-detail')?.hidden, stories: () => $('.voice-modal-backdrop') }[r.type]();
    if (!open) { copy.remove(); history.pushState(null, '', '/' + r.type); }
  }, 400));
  addEventListener('click', e => { const a = e.target.closest?.('a[href^="#"]'); if (a && !e.defaultPrevented && a.hash.length > 1) { e.preventDefault(); $(a.getAttribute('href'))?.scrollIntoView({ behavior: 'smooth' }); } });

  const style = el('style', '#view-detail{max-width:760px;margin:auto;padding:110px 20px 60px}#view-detail img{display:block;width:min(100%,320px);border-radius:16px;margin:20px 0}#view-detail h1{font-size:2rem;margin:12px 0}#view-detail p{margin:8px 0;white-space:pre-line}.bc-btn{display:inline-block;margin:6px 8px 6px 0;padding:9px 14px;border:1px solid #0a8fd6;border-radius:10px;cursor:pointer}.bc-copy{position:fixed;left:16px;bottom:16px;z-index:100000;background:#0a8fd6;color:#fff}.committee-card,.alumni-profile-card{cursor:pointer}');
  document.head.append(style);
  window.bubtdcDetail = () => parse() ? (show(), true) : (closeDetails(), copy.remove(), false);
})();
