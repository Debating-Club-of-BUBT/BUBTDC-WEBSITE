BUBTDC ADMIN DASHBOARD — UI REFINEMENT

This update changes only the administrator layout presentation.

Files to replace in the existing website project:
1. style.css
2. script-admin-pro-layout.js

What changed:
- The right-hand dashboard now uses the browser/page scrollbar at the far right.
- The Analytics/content area no longer has a separate inner vertical scrollbar.
- The left sidebar stays fixed while its Management navigation list scrolls independently, matching the reference layout.
- The Back to Website action has moved from the fixed sidebar footer to a compact button in the workspace page header. It no longer reduces the visible Management navigation area.
- The club logo and VOICE OF LOGIC subtitle were removed from the Admin brand bar. It now uses a blue grid icon and BUBTDC ADMIN text, inspired by the IT Club reference.
- The existing Firebase/admin data hooks, original button IDs, and navigation actions are retained.

How to apply:
1. Extract this ZIP.
2. Copy style.css and script-admin-pro-layout.js from the extracted folder.
3. Paste them into the same root folder where your current index.html is located.
4. Replace the two existing files when Windows asks.
5. Do not delete or replace assets/, Firebase config, functions/, or other website files.
6. Commit both updated files to the GitHub main branch and let Vercel deploy.

Note: The JS file is loaded by index.html as script-admin-pro-layout.js and the stylesheet is loaded as style.css. No index.html edit is needed for this update.
