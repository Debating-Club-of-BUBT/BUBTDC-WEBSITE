# BUBTDC Admin registry login diagnostic

This build improves the Admin login error so it reports which Firestore Admin Registry check failed.

## Expected Firebase setup

Firebase project: `bubt-dc-portal`

Firestore document path: `admins/{Firebase Authentication UID}`

Fields:
- `email`: string; must equal the email shown for the same UID in Firebase Authentication → Users.
- `role`: string; use `admin` (lowercase).
- `active`: boolean; use `true` (Boolean type, not the string `"true"`).

The UID is the document ID, not a field inside the document. Passwords must remain in Firebase Authentication; never store them in Firestore.

## Updated error messages

After deployment, sign in again. The page will distinguish:
- Document not found: wrong project or Document ID.
- Email mismatch: Firestore email differs from Firebase Authentication email.
- Role mismatch: role is missing or not `admin` / `administrator`.
- Inactive record: `active` is not Boolean true (or status is not `active`).
- Permission denied: Firestore rejected reading the signed-in user's own Admin document.

Do not open public read access to the `admins` or `members` collections. The rules should let a signed-in user `get` only `admins/{their own UID}`.

This build cannot inspect or change the user's live Firebase project; use the exact error shown after deploying this diagnostic build to identify the failing condition.


## Fresh device-login fix

The previous code attached its fresh-login marker to a hidden legacy form
(id=login-form), while visitors submit the unified form (id=student-login-form).
After a prior Logout from All Devices, this could make a legitimate new Admin
sign-in fail with a stale session epoch even though Firebase had verified the
Admin custom claim. The updated build marks the actual unified login attempt
before Firebase Authentication and reports a session-epoch failure separately
from the Admin Registry status.

No Firestore Rules change is required for this client-side session-marker fix.
