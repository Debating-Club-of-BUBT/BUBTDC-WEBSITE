# BUBTDC Website — Public Content & Email Update

This is the complete website project. It preserves the Admin dashboard, member portal, Gallery, Events, Committee manager, Profile/session management, and existing responsive design.

## Included updates

- EmailJS registration and approval messages both use `service_ozjdhuk`.
- Registration confirmation template: `template_cq4eysk`.
- Membership approval template: `template_5x2lrfh`.
- Public-safe Firestore projections make the approved member count, homepage settings/photos, published Events, Gallery, and Committee pages available without a visitor login. Public visitors read only the allowlisted public collections; private members and canonical settings remain Admin-only.
- Private member records remain protected; the `members` collection is not publicly readable.
- Existing committee records are preserved during the public publishing migration.

## Important deployment steps

1. Replace the website project files in GitHub with this project and push.
2. In Firebase Console → Firestore Database → Rules, publish/merge the included `firestore.rules`.
3. After Vercel deploys, sign in once with the authorized Admin account. The existing load flows automatically initialize safe public projections from the existing private records and publish the aggregate approved-member count. Visitors never need to sign in.
4. Open the public website in an incognito/private browser window (or sign out) to confirm Home, Events, Committee, Gallery, homepage photos, and member count are visible without login.

See `PUBLIC-CONTENT-PUBLISHING-GUIDE.md` for collection details, setup order, and privacy notes.

## Email notes

Registration email is sent only after the Firestore registration transaction succeeds. Admin approval email is sent after the Admin approves the application. Both are sent through the same EmailJS service; Template IDs remain separate. See `EMAIL-UPDATE-NOTES.txt`.

## Validation

JavaScript syntax and archive integrity were checked in the build environment. Live Firebase rules publication and live Gmail delivery must be tested in the project's Firebase/EmailJS dashboards.


Committee public visibility patch: Admin-side projection refresh now includes approved legacy role="Committee" records as well as committee_archive records. Anonymous visitors still read only publicCommittee, never private members. See COMMITTEE-PUBLIC-VISIBILITY-FIX.txt.


Committee public visibility hardening: see `COMMITTEE-PUBLIC-DEPLOYMENT-CHECKLIST.md`. Admin Dashboard now has a `Publish Public Committee` action that reports exact published profile/term counts and preserves existing public docs if Admin source loading fails.


## Committee invalid-argument fix

The Committee publisher and reader now use valid Firestore document IDs (`committee_settings` and `committee_archive_settings`). Firestore rejects reserved document IDs matching `__.*__`; see `COMMITTEE-PUBLIC-DEPLOYMENT-CHECKLIST.md`. The private `members` collection remains Admin-only.


## Events page refresh (23 November 2026)

- Reworked the public Events landing page using the supplied reference layout, with BUBTDC-specific copy and no IT Club branding.
- Upcoming Events now includes all future/published events even when registration is not open yet; past/completed/cancelled events stay in Past Events.
- Event cards show photo, status, category, date, time, venue, short description and a View details action.
- Event details show a Back to Events action, category, date/time/location, cover image, About This Event, optional timeline/requirements/prizes, organizer and registration information.
- Refined the public Login button and reduced the announcement strip height while retaining the continuous per-announcement ticker.
- Existing Admin Event Management and Firestore event publishing workflow are retained.

## Membership Portal Full Branding Panel Update

The membership registration page now follows the supplied split-panel reference: a full-height Debating Club of BUBT branding panel on the left and the complete registration form on the right. At tablet/mobile widths the branding panel stacks above the form. Cash, bKash, and Nagad payment choices use bundled local SVG marks in consistent responsive icon tiles. Existing registration field IDs, Firebase handlers, EmailJS flow, payment values, and payment popups are retained.


## Original Payment Brand Logos
- Replaced the hand-drawn look-alike bKash/Nagad marks with full brand wordmark PNGs.
- Fixed desktop/mobile display sizing to keep the original wide aspect ratio.
- Updated payment selector, instructions modal, and member/admin payment labels.
- If a remote logo cannot load, the text label remains visible.
See `ORIGINAL-PAYMENT-BRAND-ASSETS.md` for image URLs and source details.


## Maintenance Mode (December 2026)

Admin Dashboard -> **Maintenance** tab: ON/OFF switch, editable message, expected return time with
live countdown, member note, contact link, live preview and activity log. No redeploy needed.
Admins can still sign in while it is ON. Details: `docs/dev-notes/MAINTENANCE-MODE.md`.
No Firestore rules change required.


## Event Registration + QR Check-in (December 2026)

Role-based registration (Participant, Core / Invited / Independent Adjudicator, Volunteer, Guest),
personal QR tickets and a phone scanner for the event day. Admin Dashboard -> **Registrations**.
Read `docs/dev-notes/EVENT-TICKETS.md` first, and publish the updated `firestore.rules`.


## Standalone registration page + scanner enrollment codes (7 December 2026)

Event registration and tickets now live on `register.html`, and check-in on `scan.html` (separate light pages, same Firebase project). Volunteers enrol their phone with a code generated in Admin Dashboard -> Registrations -> Scanner access. Read `docs/dev-notes/SCANNER-ENROLLMENT-AND-STANDALONE-PAGES.md` and publish the updated `firestore.rules`.

## Team registration, branded QR, faster opening (8 December 2026)

Participants register as a team (Team Leader, 2 Debaters, Team Representative) with one QR ticket; the QR now carries the club logo; scanner enrollment codes generate instantly; the website opens with a complete logo loader from the first frame. Read `docs/dev-notes/TEAM-REGISTRATION-AND-BRANDED-QR.md` and publish the updated `firestore.rules`.
