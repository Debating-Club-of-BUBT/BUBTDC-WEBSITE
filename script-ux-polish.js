/* Account menu shortcuts and the hero "Club moments" counter. */
(function () {
  const $ = id => document.getElementById(id);
  const go = (page, then) => {
    if (typeof navigate === 'function') navigate(page);
    if (then) setTimeout(then, 450);
    document.body.click(); // closes the account menu
  };
  function wireMenu() {
    const prof = $('header-profile-profile-btn'), card = $('header-profile-card-btn'), dash = $('header-profile-dashboard-btn');
    if (!prof || !card || !dash) return;
    const isAdmin = () => /admin/i.test(($('header-profile-role') || {}).textContent || '');
    card.hidden = false;
    prof.addEventListener('click', e => { e.stopPropagation(); isAdmin() ? dash.click() : go('student'); });
    card.addEventListener('click', e => {
      e.stopPropagation();
      if (isAdmin()) return dash.click();
      go('student', () => { const el = $('student-card-photo') || $('student-card-name'); if (el) el.scrollIntoView({ behavior: 'smooth', block: 'center' }); });
    });
    new MutationObserver(() => { card.hidden = isAdmin(); }).observe($('header-profile-role'), { childList: true, characterData: true, subtree: true });
  }
  function wireMoments() {
    const count = $('hero-moments-count'), prev = $('hero-moments-prev'), next = $('hero-moments-next');
    if (!count) return;
    let bound = null;
    const update = () => {
      const sw = window.heroSwiperInstance; if (!sw || !sw.slides) return;
      const total = sw.slides.filter(s => !s.classList.contains('swiper-slide-duplicate') && !s.classList.contains('hero-loading-slide')).length || 1;
      count.textContent = (((sw.realIndex || 0) % total) + 1) + ' / ' + total;
      if (bound !== sw) { bound = sw; sw.on('slideChange', update); }
    };
    prev.addEventListener('click', () => window.heroSwiperInstance && window.heroSwiperInstance.slidePrev());
    next.addEventListener('click', () => window.heroSwiperInstance && window.heroSwiperInstance.slideNext());
    setInterval(update, 800);
  }
  const init = () => { wireMenu(); wireMoments(); };
  document.readyState === 'loading' ? document.addEventListener('DOMContentLoaded', init) : init();
})();

/* Theme button: icon shows the mode you will switch to (sun in dark mode, moon in light mode). */
(function () {
  const icon = document.getElementById('theme-icon'); if (!icon) return;
  const root = document.documentElement;
  const sync = () => { icon.className = root.classList.contains('dark') ? 'fa-solid fa-sun' : 'fa-solid fa-moon'; };
  new MutationObserver(sync).observe(root, { attributes: true, attributeFilter: ['class'] });
  sync();
})();
