# Debating Club of BUBT Website — separated source files

This package separates the supplied single-file website into HTML, CSS, and JavaScript files.

## Files
- `index.html` — original page markup and existing external CDN references.
- `style.css` — all 23 original `<style>` blocks, combined in their original order.
- `script-*.js` — each original inline JavaScript block extracted separately.

## Important
- The JavaScript files are kept in the project root intentionally. This preserves the original relative URL behavior for references such as `assets/Logo/logo.png`.
- Keep the existing `assets/` directory and any Firebase/hosting configuration files in the same project as before. They were not present in the uploaded HTML file, so they are not included in this package.
- Existing inline `style="..."` attributes and inline HTML event attributes remain in `index.html`; they are left as-is to avoid changing dynamically controlled styles or behavior.
- No page content, labels, layout rules, CSS declarations, or JavaScript logic were intentionally edited. The original CSS block order and JavaScript execution positions/types are preserved.

## GitHub
Upload the extracted files to the same directory where the old `index.html` lived. Replace the old `index.html` with this one, and add `style.css` plus all `script-*.js` files. Keep your existing asset and backend folders unchanged.
