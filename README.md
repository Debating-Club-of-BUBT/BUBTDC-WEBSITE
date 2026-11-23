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
