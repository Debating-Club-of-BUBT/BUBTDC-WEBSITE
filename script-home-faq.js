
(function () {
  const items = document.querySelectorAll('#home-faq .home-faq-item');
  items.forEach(item => item.addEventListener('toggle', function () {
    if (!item.open) return;
    items.forEach(other => { if (other !== item) other.open = false; });
  }));
})();
