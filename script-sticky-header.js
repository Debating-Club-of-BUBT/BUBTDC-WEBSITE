
(function(){
  function updateHeaderScrollState(){
    if (!document.body) return;
    document.body.classList.toggle('site-scrolling', window.scrollY > 8);
  }
  window.addEventListener('scroll', updateHeaderScrollState, {passive:true});
  window.addEventListener('pageshow', updateHeaderScrollState, {passive:true});
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', updateHeaderScrollState, {once:true});
  else updateHeaderScrollState();
})();

/* The radar bar sticks directly below the header, whatever the header's height. */
(function(){
  const header = document.querySelector('.flat-header');
  if (!header) return;
  const sync = () => { if (header.offsetHeight) document.documentElement.style.setProperty('--site-header-h', header.offsetHeight + 'px'); };
  sync();
  window.addEventListener('resize', sync, {passive:true});
  if ('ResizeObserver' in window) new ResizeObserver(sync).observe(header);
})();
