/* Announcement ticker: fills the full bar width so text enters from the right edge
   and leaves through the left edge, with no empty gap between loops. */
(function () {
  const host = document.getElementById('live-ticker-text');
  if (!host) return;
  const SPEED = 70; // pixels per second
  let busy = false, raf = 0;

  function build() {
    const wrap = host.parentElement;
    const first = host.querySelector('.ticker-group');
    if (!wrap || !first) return;
    busy = true;
    host.querySelectorAll('.ticker-group[data-clone]').forEach(n => n.remove());
    const groupW = first.getBoundingClientRect().width;
    if (groupW > 0) {
      const need = Math.ceil(wrap.clientWidth / groupW) + 1;
      host.querySelectorAll('.ticker-group:not([data-clone])').forEach((g, i) => { if (i > 0) g.remove(); });
      for (let i = 0; i < need; i++) {
        const c = first.cloneNode(true);
        c.setAttribute('data-clone', '');
        c.setAttribute('aria-hidden', 'true');
        host.appendChild(c);
      }
      host.style.setProperty('--ticker-shift', groupW + 'px');
      host.style.setProperty('--ticker-duration', Math.max(12, groupW / SPEED) + 's');
    }
    requestAnimationFrame(() => { busy = false; });
  }

  const schedule = () => { cancelAnimationFrame(raf); raf = requestAnimationFrame(build); };
  new MutationObserver(() => { if (!busy) schedule(); }).observe(host, { childList: true });
  window.addEventListener('resize', schedule);
  if (document.fonts && document.fonts.ready) document.fonts.ready.then(schedule);
  schedule();
})();
