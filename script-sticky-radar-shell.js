/* Keeps the fixed public navigation/ticker stack from covering the first page section. */
(() => {
  'use strict';
  const shell = document.getElementById('site-top-shell');
  const spacer = document.getElementById('site-top-shell-spacer');
  if (!shell || !spacer) return;

  let frame = 0;
  const sync = () => {
    frame = 0;
    const adminMode = document.body.classList.contains('admin-dashboard-active');
    const hidden = adminMode || getComputedStyle(shell).display === 'none';
    const height = hidden ? 0 : Math.ceil(shell.getBoundingClientRect().height);
    spacer.style.height = `${height}px`;
    document.documentElement.style.setProperty('--site-top-shell-height', `${height}px`);
    spacer.setAttribute('aria-hidden', 'true');
  };
  const schedule = () => {
    if (frame) return;
    frame = requestAnimationFrame(sync);
  };

  window.addEventListener('resize', schedule, { passive: true });
  window.addEventListener('orientationchange', schedule, { passive: true });
  window.addEventListener('load', schedule, { once: true });
  if ('ResizeObserver' in window) new ResizeObserver(schedule).observe(shell);
  if ('MutationObserver' in window) {
    new MutationObserver(schedule).observe(document.body, { attributes: true, attributeFilter: ['class'] });
  }
  if (document.fonts?.ready) document.fonts.ready.then(schedule).catch(() => {});
  schedule();
})();
