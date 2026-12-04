/* UX layer: account menu (Profile / Dashboard), member page modes, hero "Club moments" controls, theme icon. */
(function () {
  const $ = id => document.getElementById(id);
  const text = id => ((($(id) || {}).textContent) || '').replace(/\s+/g, ' ').trim();

  /* ---------- Member page: Profile mode vs Dashboard mode ---------- */
  function panel() { return $('student-dashboard-panel'); }
  function tagPanelChildren() {
    const p = panel(); if (!p || p.dataset.tagged) return;
    const kids = Array.from(p.children).filter(c => !c.classList.contains('student-profile-only'));
    kids.forEach((c, i) => c.classList.add(i === 0 ? 'sd-header' : i === 1 ? 'sd-card' : 'sd-detail'));
    p.dataset.tagged = '1';
  }
  function setMode(mode) {
    const p = panel(); if (!p) return;
    tagPanelChildren();
    p.dataset.portalMode = mode;
    if (mode === 'profile') syncProfile();
  }
  function syncProfile() {
    const src = $('student-card-photo'), img = $('sp-photo');
    if (img) { const url = src && src.getAttribute('src'); img.style.display = url ? 'block' : 'none'; if (url) img.src = url; }
    const name = text('student-card-name'); if ($('sp-name')) $('sp-name').textContent = name || text('student-name') || 'Member';
    if ($('sp-role')) $('sp-role').textContent = text('student-card-position') || 'Member';
    const sid = text('student-card-id') || text('student-id');
    if ($('sp-id')) $('sp-id').textContent = sid ? (/id/i.test(sid) ? sid : 'Student ID: ' + sid) : '';
    const badge = text('student-status-badge');
    if ($('sp-chips')) $('sp-chips').innerHTML = badge ? '<span class="sp-chip"><i class="fa-regular fa-circle-check"></i> ' + badge.replace(/</g, '&lt;') + '</span>' : '';
    const cells = [['Department', 'student-department'], ['Intake', 'student-intake'], ['Payment', 'student-payment-method'], ['Registered', 'student-registration-date']];
    if ($('sp-summary')) $('sp-summary').innerHTML = cells.map(([k, id]) => '<div class="sp-cell"><span>' + k + '</span><strong>' + (text(id) || '-').replace(/</g, '&lt;') + '</strong></div>').join('');
  }
  function watchProfileSources() {
    const ids = ['student-card-photo', 'student-card-name', 'student-card-position', 'student-card-id', 'student-status-badge', 'student-department', 'student-intake', 'student-payment-method', 'student-registration-date'];
    const mo = new MutationObserver(() => { const p = panel(); if (p && p.dataset.portalMode === 'profile') syncProfile(); });
    ids.forEach(id => { const el = $(id); if (el) mo.observe(el, { childList: true, characterData: true, subtree: true, attributes: true, attributeFilter: ['src'] }); });
  }

  /* ---------- Account menu ---------- */
  function wireMenu() {
    const prof = $('header-profile-profile-btn'), dash = $('header-profile-dashboard-btn');
    if (!prof || !dash) return;
    const isAdmin = () => /admin/i.test(text('header-profile-role'));
    prof.addEventListener('click', e => {
      e.stopPropagation();
      if (isAdmin()) return dash.click();
      setMode('profile');
      if (typeof navigate === 'function') navigate('student');
      document.body.click(); // closes the menu
      window.scrollTo({ top: 0 });
    });
    // Dashboard keeps its original behaviour; we only make sure the member page opens in dashboard mode.
    dash.addEventListener('click', () => { if (!isAdmin()) setMode('dashboard'); window.scrollTo({ top: 0 }); }, true);
  }

  /* ---------- Hero "Club moments" controls ---------- */
  function wireMoments() {
    const prev = $('hero-moments-prev'), next = $('hero-moments-next');
    if (!prev || !next) return;
    prev.addEventListener('click', () => { const b = $('hero-prev'); if (b) b.click(); });
    next.addEventListener('click', () => { const b = $('hero-next'); if (b) b.click(); });
  }

  /* ---------- Theme icon: shows the mode you will switch to ---------- */
  function wireTheme() {
    const icon = $('theme-icon'); if (!icon) return;
    const root = document.documentElement;
    const sync = () => { icon.className = root.classList.contains('dark') ? 'fa-solid fa-sun' : 'fa-solid fa-moon'; };
    new MutationObserver(sync).observe(root, { attributes: true, attributeFilter: ['class'] });
    sync();
  }

  function init() { tagPanelChildren(); setMode('dashboard'); watchProfileSources(); wireMenu(); wireMoments(); wireTheme(); }
  document.readyState === 'loading' ? document.addEventListener('DOMContentLoaded', init) : init();
})();
