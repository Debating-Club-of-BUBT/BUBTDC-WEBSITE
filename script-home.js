// The notice bar is static, so show each announcement once instead of the repeats made for scrolling.
const bar = document.getElementById('live-ticker-text');
function dedupe() {
  const seen = new Set();
  bar.querySelectorAll('.ticker-group:not([aria-hidden]) .ticker-item').forEach(item => {
    const text = item.textContent.trim();
    item.hidden = seen.has(text); seen.add(text);
  });
}
if (bar) { new MutationObserver(dedupe).observe(bar, { childList: true, subtree: true }); dedupe(); }
