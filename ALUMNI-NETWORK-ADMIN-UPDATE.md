# BUBTDC Alumni Network & Admin Manager Update

## What changed
- Rebuilt the public Alumni page as a distinct Alumni Network and Directory, separate from the Membership Portal.
- Added a dedicated alumni hero, verified-alumni count, searchable directory, profile cards, batch/year, department, club role, professional details and social links.
- Public directory displays only records published to `publicAlumni` after admin approval.
- Rebuilt the Admin > Alumni Members panel with total/pending/approved counts, search, status filters, refresh and CSV export.
- Admin can approve, reject, restore rejected applications, unpublish an approved profile, edit profile fields/photo, and permanently delete records.
- Editing an approved profile updates both the private application and its public directory projection in one Firestore batch.
- Admin changes are persisted in Firestore; no browser-only/localStorage data is used.
- Profile images are resized/compressed before upload to remain under the existing Firestore rule limit.

## Deployment
1. Replace the existing website files with this updated project and deploy as usual.
2. No Firestore rules change is required for the current `alumniApplications` and `publicAlumni` rules: admin writes are already allowed, and public visitors can read only `publicAlumni`.
3. Test with an Admin account: submit a test alumni profile, approve it, edit it, unpublish/reject it, and verify the public directory after each action.
4. Test the public Alumni page in a signed-out/incognito window. Pending and rejected applications must not appear there.

## Data model
- `alumniApplications/{id}`: canonical application and admin-managed record.
- `publicAlumni/{id}`: public-safe profile projection, created/updated only on approval/edit of approved profiles.
- Email, phone and student ID remain in the private application collection and are not copied to the public projection.
