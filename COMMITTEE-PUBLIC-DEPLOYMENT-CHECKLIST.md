# BUBTDC Committee Public Publishing — Deployment Checklist

## What this build changes
- Anonymous visitors read only `publicCommittee`.
- The private `members` collection remains Admin-only for full-list reads.
- An authenticated Admin reads the private source records, sanitizes approved Committee fields, and publishes them into `publicCommittee`.
- Public fields are limited to name, position, department, intake, photo URL, short bio, public social links, term, order, and publication status. Email, phone, student ID, DOB, gender, payment fields, auth UID, and credentials are not copied.
- Legacy records with `role` containing `Committee` and newer records marked `committee_archive` are recognized. Pending/rejected/hidden/draft records are not published.
- If Admin source read fails, the existing public projection is left unchanged (not emptied).

## Required Firestore Rules block
Keep the existing complete Firestore Rules and ensure this exact match block exists inside `match /databases/{database}/documents`: 

```javascript
match /publicCommittee/{recordId} {
  allow get, list: if true;
  allow create, update, delete: if isAdmin();
}
```

Do not add anonymous read access to `members`, `admins`, or `siteSettings`.

## Publish after deployment
1. Replace repository files with this ZIP and push to GitHub; wait for Vercel deployment.
2. Sign in with the authorized Admin account.
3. Open Admin Dashboard → Committee Management.
4. Click **Publish Public Committee**.
5. The status line will display the exact number of approved profiles and terms published.
6. Open the website in an Incognito window and visit Committee.

## Interpreting the result
- `Published N approved Committee profile(s) across M term(s)` means the projection write succeeded.
- `No approved Committee profiles were found...` means the source `members` collection did not contain records matching the Committee role/archive fields or statuses. Check the source records in Firestore.
- `Committee source read failed (permission-denied)` means the signed-in Admin cannot list the source `members` collection under the published Firestore Rules.
- `Public Committee publish failed (permission-denied)` means the `publicCommittee` create/update/delete rule is missing or the signed-in session is not an Admin according to Rules.
- Incognito `Public Committee could not be loaded` with `permission-denied` means the anonymous `get/list` rule for `publicCommittee` is missing or not published in the same Firebase project.

This avoids granting Public access to the private source collection.


## Invalid-argument fix in this build

Firestore reserves document IDs matching `__.*__`; the previous publisher used `__settings__` and the private committee settings document used `__committee_archive_settings__`. This build replaces them with `committee_settings` and `committee_archive_settings` respectively, and uses the same safe public settings ID in both publisher and visitor reader. This was a document-ID/code issue, not a Rules permission issue. Keep the `publicCommittee` rules block above; no additional public permission on `members` is needed.
