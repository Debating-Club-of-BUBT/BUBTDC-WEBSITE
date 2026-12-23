# Maintenance Mode (Admin Dashboard)

An ON/OFF switch in the Admin Dashboard that replaces the public website with a
full-screen "we are updating" page for every visitor and member.

## How an admin uses it
1. Sign in -> Admin Dashboard -> **Maintenance** (sidebar, below Website Settings).
2. Pick a quick template or write your own: status label, headline, message, member note.
3. Optional: expected return time (Bangladesh time), live countdown, automatic reopening,
   and a contact / Facebook link button.
4. Check the live preview or **Full-screen preview**.
5. Flip the switch -> confirm. Visitors see the update page immediately (no redeploy).
6. When finished flip it OFF (or use **Turn off** in the amber bar shown to admins).
   Visitors who still have the page open are reopened automatically with a "We're back!" screen.

## Admin access during maintenance
The update page has a small **Administrator sign-in** link. Only accounts that pass the
existing admin check can pass it. Non-admin accounts are signed out again.

## Files
- `script-maintenance-view.js`  visitor overlay, countdown, preview, admin pill (no Firebase)
- `script-maintenance.js`       Firestore sync + the dashboard panel + admin hooks (module)
- `style-maintenance.css`       overlay, pill and panel styles
- `index.html`                  loads the 3 files and holds `<section id="admin-maintenance-manager">`
- `script-admin-pro-layout.js`  adds the sidebar tab and panel

## Firestore
- `publicSiteData/maintenance`      public read, admin write (already allowed by firestore.rules)
- `siteSettings/maintenance_log`    admin only (already allowed by firestore.rules)
No rules change is required. The public document contains no admin email or private data.

## Limits (by design)
- It hides the public pages. It does not lock Firestore/Storage. Someone with developer tools
  could still bypass the screen.
- The last state is cached in the visitor's browser for 10 minutes so the overlay appears
  instantly; Firestore is always the source of truth.
