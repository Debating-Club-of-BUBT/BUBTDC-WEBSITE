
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
