# BUBTDC URL Routing Implementation Report

## Scope

The routing changes were applied to the existing BUBTDC static HTML/JavaScript application. Existing Firebase Authentication, Firestore-backed authorization and membership restoration functions were retained. No new dashboard sections were created to satisfy example URLs, and `firestore.rules` was not changed.

## Implemented public and standalone routes

| URL | Existing destination |
|---|---|
| `/` | Home |
| `/events` | Public event listing |
| `/committee` | Public committee page |
| `/alumni` | Public alumni page |
| `/stories` | Public Voices of BUBTDC listing |
| `/gallery` | Public gallery listing |
| `/contact` | Contact page |
| `/portal` | Existing membership portal entry |
| `/login` | Existing unified sign-in page |
| `/committee-portal` | Existing Committee Portal entry/login |
| `/committee-portal/register` | Existing Committee Portal registration form |
| `/register` | Existing standalone event registration app (`register.html`) |
| `/scan` | Existing standalone check-in scanner (`scan.html`) |
| `/verify` | Existing standalone certificate verification page (`verify.html`) |

## Implemented protected routes

### Admin

The existing Admin sidebar contains 14 real panels. Each has a stable URL:

| URL | Existing panel |
|---|---|
| `/admin/dashboard` | Analytics / overview |
| `/admin/members` | Membership Applications |
| `/admin/alumni` | Alumni Network Management |
| `/admin/stories` | Stories Management |
| `/admin/old-members` | Old Members |
| `/admin/events` | Event Management |
| `/admin/registrations` | Event Registrations |
| `/admin/gallery` | Gallery Management |
| `/admin/committee` | Committee Management |
| `/admin/settings` | Website Settings |
| `/admin/maintenance` | Maintenance |
| `/admin/certificates` | Certificate Generator |
| `/admin/announcements` | Live Radar |
| `/admin/profile` | Administrator Profile and Sessions |

`/admin` normalizes to `/admin/dashboard`. The pre-existing `/admin/account` alias remains supported for compatibility and uses the existing Admin Account view.

### Student / Member Portal

- `/portal/dashboard`
- `/portal/profile`

These URLs resolve to the existing Student dashboard/profile screen; no unsupported extra settings page was fabricated.

### Committee Portal

- `/committee-portal/dashboard`
- `/committee-portal/profile`

These resolve to the existing Committee dashboard/profile screen. The separate registration route remains `/committee-portal/register`.

## Public record detail routes

- `/events/:slug?id=:recordId`
- `/stories/:slug?id=:recordId`
- `/gallery/:slug?id=:recordId`

Opening an existing event, story or gallery album updates the URL. Direct navigation waits for the corresponding existing public data load, resolves the record, and opens the existing detail modal/overlay. Back/Forward and closing the detail view return to the parent listing route. Unknown record IDs resolve to a not-found view.

## Authentication and authorization behavior

- Direct access to Admin, Student and Committee protected routes is gated before the protected view is rendered.
- Unauthenticated users are sent to `/login?redirect=...`; the intended internal destination is restored only after the existing login flow succeeds.
- Redirect destinations are validated as recognized same-origin application routes. External, protocol-relative and script-scheme targets are rejected.
- The login completion path checks that the authenticated role matches the requested protected route. A Student cannot complete an Admin redirect, and a Committee account cannot complete a Student route.
- Admin access continues to depend on the existing Firebase Admin authorization check; the router does not replace it with a client-side menu or local flag.
- Student and Committee sessions continue through the existing Firebase Auth / Firestore member restoration functions. Local session IDs alone are not treated as proof of authorization. Visiting `/login` or `/committee-portal` with a valid existing session restores the matching dashboard instead of needlessly showing the login form.
- Firestore rules were left unchanged.

## History, filters and SEO

- One central `BUBTDCRouter` now owns application navigation, direct route resolution, `pushState`, `replaceState` and `popstate` handling.
- Legacy `window.navigate('page-name')` calls remain supported and now update the URL.
- Admin Events `search` and `status` filters are restored from query parameters. User-driven changes create history entries; programmatic restoration does not create duplicate entries.
- Admin and protected portal routes receive client-side `noindex` metadata. Vercel sends `X-Robots-Tag: noindex, nofollow, noarchive` for protected paths.
- `sitemap.xml` contains public URLs only; authenticated routes are excluded.
- The Vercel rewrites serve `index.html` for supported SPA paths while retaining `/register`, `/scan` and `/verify` as standalone pages. There is no broad asset-catching rewrite.
- Existing security headers were retained.

## Files changed or added

- `script-app-router.js` — new central router.
- `script-site-interactions.js` — exposes the existing page renderer without a competing hash router.
- `script-firebase-portal.js` — exposes existing auth readiness/session restoration and route-aware public detail handlers; successful login returns to the validated destination.
- `script-admin-pro-layout.js` — maps existing Admin sidebar items to route URLs and exposes panel activation to the router.
- `script-ux-polish.js` — points the Admin profile shortcut to the real Profile panel.
- `index.html` — canonical/robots defaults, public navigation URLs, route-aware stories and router integration.
- `vercel.json` — SPA rewrites and protected-route indexing headers.
- `sitemap.xml` and `robots.txt` — public-only canonical sitemap reference.
- `tests/router-smoke.test.cjs` — dependency-free routing smoke suite.

## Verification performed

| Check | Result |
|---|---|
| `node --check` on project JavaScript files | PASS |
| `node --check` on extracted inline Stories module | PASS |
| `python -m json.tool vercel.json` | PASS |
| XML parse of `sitemap.xml` | PASS |
| `node tests/router-smoke.test.cjs` | PASS — 36/36 tests |
| All 14 existing Admin routes activate their mapped panel in the router test harness | PASS |
| Existing lazy data-loader hooks run for Admin Alumni, Registrations, Maintenance, Certificates and Live Radar direct routes | PASS (mocked) |
| Direct Admin Events URLs retain search/status query parameters while restoring the section | PASS (mocked) |
| Mocked Admin/Student/Committee authorization and redirect decisions | PASS |
| Mocked public event/story/gallery deep-link resolution | PASS |
| Mocked Back/Forward, Admin filter history and signed-in entry restoration | PASS |

The smoke suite uses a Node VM with mocked page/Firebase integrations. It verifies router decisions and mappings; it is not a live Firebase or end-to-end browser test.

## Pending external verification

These checks were **not** performed and must not be treated as passed:

1. Real Firebase Admin, Student and Committee sign-in tests using active accounts.
2. Real Firestore permission-denied / inactive-role tests against the deployed Firebase project.
3. Production HTTP checks for direct nested routes after deploying the updated `vercel.json`.
4. Real desktop and mobile browser checks, including refresh, shared links, modal history and responsive dashboard navigation. A local headless Chromium attempt was blocked by the execution environment's local-network policy.
5. Confirmation that the updated project has been deployed from the GitHub `main` branch and that Vercel has applied the rewrites.

## Deployment note

After reviewing the ZIP, commit the updated project to the repository's deployment branch and allow Vercel to deploy it. Then run the pending production and authenticated-account matrix above. Do not publish modified Firestore rules as part of this routing change.
