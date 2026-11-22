# BUBTDC Public Website Content Publishing

## What is public after this update

The website now publishes a carefully limited public projection of content that was previously stored in private Firestore collections. Anonymous visitors can read:

- Approved member count (a number only; no member names, emails, phones, IDs, or payment details).
- Homepage settings and announcement ticker content.
- Homepage hero/slider photos.
- Public Gallery albums and photos.
- Published Events.
- Published committee terms and executive profiles (name, position, department/intake, photo, public bio, and public social links only).

Private `members` records remain protected. Do not add public read access to `members`.

## Public projection collections

- `publicSiteData/home`
- `publicSiteData/stats`
- `publicHeroSlides/{slideId}`
- `publicGallery/{imageId}`
- `publicEvents/{eventId}`
- `publicCommittee/{recordId}`

Anonymous visitors have read-only access. Only an authenticated administrator can create, update, or delete these projection documents.

## Required deployment steps

1. Replace the website source files in GitHub with this ZIP and push the changes to the connected Vercel project.
2. In Firebase Console → Firestore Database → Rules, publish the `firestore.rules` included in this project. If you have custom rules beyond this project's current rules, merge carefully; do not delete unrelated rules.
3. After deployment and Rules publish, sign in once using the authorized Admin account. This first Admin visit publishes the current safe projections from the existing private records and refreshes the approved-member count.
4. Open the website in a private/incognito browser window or sign out. Home, Events, Committee, Gallery, homepage photos, and the member count should now be visible without login.
5. When an Admin edits homepage settings/photos, events, gallery, or committee data, the public projections are refreshed by the corresponding save/load flow.

## EmailJS identifiers

- Service ID: `service_ozjdhuk`
- Registration submitted template: `template_cq4eysk`
- Membership approved template: `template_5x2lrfh`

Both email flows use the same configured EmailJS service ID. Registration confirmation is attempted only after the Firestore registration transaction succeeds. Membership approval email remains tied to the Admin approval action.

## Privacy and security

- Do not make the `members` collection publicly readable.
- Do not store passwords in Firestore.
- `admins` documents remain readable only by the matching signed-in UID; creation and changes remain manual/controlled.
- The `publicCommittee` projection intentionally omits phone, email, student ID, date of birth, and gender.
- The `publicSiteData/stats` document contains only an aggregate approved-member count and update metadata.

## First publish note

The first public projection sync occurs when an authorized Admin signs in after the new code and Firestore Rules are deployed. If a public section is still empty, check the browser Console and Firestore for write errors in the matching `public*` collection. Existing public data will be shown from the last successful projection until the next Admin save/sync.
