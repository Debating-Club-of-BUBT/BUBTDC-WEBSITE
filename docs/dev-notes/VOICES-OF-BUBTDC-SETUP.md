# Voices of BUBTDC — Deployment Notes

This feature adds a public, no-login experience submission page and an administrator-only review workspace to the existing BUBTDC website.

## What is included

- A new `Stories` item in desktop and mobile navigation.
- A responsive `Voices of BUBTDC` public page with search, category filters, featured stories and a full-story reader.
- A public submission form. Visitors do not need an account or login.
- Required-field validation with inline red error messages.
- Optional compressed story image and optional Facebook / LinkedIn links.
- A private submission collection and a separate public-safe collection. Submitter email and phone are never copied into the public story document.
- A new `Voices of BUBTDC` Admin Dashboard panel with search, status filters, pagination, CSV export, Copy for Sheets, review, approve/publish, reject, edit, feature, unpublish and delete actions.
- Firestore rules that permit only constrained anonymous creates; private reads and moderation remain administrator-only.

## Important: deploy Firestore rules

The website code alone is not enough. The included `firestore.rules` file has been extended with the `experienceSubmissions` and `publicExperienceStories` rules.

1. Open Firebase Console and select the Firebase project currently used by the BUBTDC website.
2. Open **Firestore Database → Rules**.
3. Replace the deployed rules with the complete contents of this ZIP's `firestore.rules` file. Do not paste only the Voices section, because the file also contains the website's existing rules.
4. Publish the rules.
5. Deploy the website to Vercel and test a public submission, Admin approval and public story display.

If you maintain the rules with Firebase CLI, deploy the same complete rules file using your existing project configuration.

## Firestore collections

### `experienceSubmissions` — private

Anyone may create a document only when it matches the strict schema and is marked `Pending`. Only an authenticated BUBTDC administrator can read, update or delete these records. This collection may contain an email address and optional phone number for moderation, so it is not publicly readable.

### `publicExperienceStories` — public-safe projection

Only administrators can create or change documents. Public visitors can read this collection. The approved document contains the story, public author details, optional image and social URLs, but excludes the author's email and phone number.

## Testing checklist

- Open `/` and choose **Stories** from the main navigation on desktop and mobile.
- Submit a story without logging in. Test required fields and confirm each invalid field displays a red message below it.
- Confirm a successful submission displays the received/awaiting-review confirmation.
- Sign in to the existing administrator dashboard and open **Voices of BUBTDC**.
- Confirm the submission appears as Pending, then test View, Edit, Reject, Approve / Publish, Feature, Unpublish, CSV export and Copy for Sheets.
- Confirm only Published stories appear publicly.
- Confirm the email and phone number are visible only in the Admin panel and are absent from public story documents/cards.
- Test mobile layouts and image uploads.

## Abuse prevention and production hardening

The form includes a hidden honeypot, a minimum completion time, a same-session submission cooldown, strict field limits, allowed-value checks and server-side Firestore validation. These reduce casual spam but are not a substitute for server-side IP/device rate limiting. For stronger production abuse protection, enable Firebase App Check for the web app and configure a reCAPTCHA Enterprise provider (or route submissions through a rate-limited Cloud Function with CAPTCHA verification). A site-specific App Check key / Cloud Function deployment is not included because those credentials and project settings are not present in the source package.

## Privacy

The public form clearly states that email and phone are collected for review only and are not displayed publicly. The submitter must affirm that the story is their own and that they have permission to share included photos or personal details. Admins should remove submissions that disclose another person's private information without consent.
