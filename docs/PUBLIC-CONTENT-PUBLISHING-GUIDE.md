# BUBTDC Public Website Access & Publishing

## Public access (no login required)

Visitors do not need an Admin or Member account to view the public website. The Home page, homepage photos, announcement ticker, approved-member aggregate count, published Events, public Committee profiles, and Gallery read from the following Firestore public projection documents/collections:

- `publicSiteData/home` — approved public homepage settings and announcement content
- `publicSiteData/stats` — approved-member count only (no member records)
- `publicHeroSlides/{slideId}` — homepage slide photos and display order
- `publicEvents/{eventId}` — published event details
- `publicCommittee/{recordId}` — public committee terms and approved public profile fields
- `publicGallery/{imageId}` — public gallery image and album metadata

These are live Firestore database records, not static HTML. Public visitors have read-only access. The website subscribes to the public member-count document so the Home counter updates when the Admin-side member listener publishes a new aggregate.

## Admin-only data stays private

The source `members` collection and canonical `siteSettings` documents are not publicly readable. They can contain email, phone, student ID, date of birth, gender, payment details, Admin profile/session data, and private operational settings. Do not add anonymous read permission to either collection. Admin Dashboard access remains controlled by the Firebase Auth identity plus the trusted Admin registry/custom claim and Admin session checks.

The public collections contain only allowlisted website-facing fields. Committee projections intentionally omit member email, phone, student ID, date of birth, and gender. The member-count projection stores only an aggregate number.

## How public content stays current

After this deployment, one authorized Admin sign-in automatically initializes the public projections from the existing database records. No visitor needs to sign in. Afterwards, the existing Admin save flows refresh the corresponding public projection when homepage settings/photos, Events, Committee, or Gallery content is changed. The Admin member-data listener refreshes the approved-member count.

If there is no authorized Admin sign-in after first deployment, the public projection documents cannot be initialized from private source data by an anonymous visitor. This is intentional: visitors must not receive read access to private source collections. No manual per-item publishing is required; the initial sync is automatic on the first authorized Admin session.

## Deployment steps

1. Replace the website source files in GitHub with this ZIP and push to the connected Vercel project.
2. Publish/merge the included `firestore.rules` in Firebase Console → Firestore Database → Rules. Preserve any unrelated project-specific rules that are not represented in this file.
3. Sign in once with the authorized Admin account after deployment. The existing load/save flows automatically generate the public projections.
4. Open the public site in an incognito/private window without signing in. Home photos, live member count, Events, Committee, and Gallery should be visible.
5. Confirm that Admin Dashboard, member directory, payment data, and private settings remain unavailable to anonymous visitors.

## EmailJS identifiers

- Service ID: `service_ozjdhuk`
- Registration submitted template: `template_cq4eysk`
- Membership approved template: `template_5x2lrfh`

## Privacy and security

- Never make `members` publicly readable.
- Never store passwords in Firestore.
- `admins` documents are readable only by the matching signed-in UID; browser-side create/update/delete is denied.
- `public*` collections allow anonymous read only; write/delete still requires `isAdmin()`.
- `siteSettings` canonical documents are Admin-only. Public content is served from the allowlisted `publicSiteData` and `public*` collections.
