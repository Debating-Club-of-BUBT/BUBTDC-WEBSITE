# BUBTDC database-driven Admin access

The latest login code verifies Gmail/password through Firebase Authentication, then checks the administrator's Firestore record. It does not store passwords in Firestore.

## Create the Admin record

1. Firebase Console → Authentication → Users.
2. Find the Admin account and copy its Firebase UID.
3. Firestore Database → Data → create collection `admins`.
4. Use the Firebase UID as the document ID.
5. Add:
   - `email`: the exact Gmail used by that Firebase Auth account (string)
   - `role`: `admin` (string)
   - `active`: `true` (boolean)

## Publish Firestore Rules

Open `FIRESTORE-ADMIN-ACCESS-ADDENDUM.txt` in this ZIP. Merge its `isBubtdcAdmin()` function, `/admins/{adminUid}` read rule, and Admin `read, write` allowance into your current Firestore Rules. Do not replace your existing registration/member/public website rules with only this addendum. Publish the merged rules in Firebase Console.

## Same Gmail membership profile

When an Admin Gmail also exists in the `members` collection, the Admin Profile looks up the registered member record by `email` / `auth_email` and uses those real saved details. A member record is not required for an Admin login, but without one the profile shows only Firebase account details.

## Password and access safety

Firebase Authentication owns and verifies the password. Firestore must contain only role/access metadata. Never place a plaintext password in `admins`.

## Limitation

The web project cannot directly modify the live Firebase project. The Admin document and merged Firestore Rules must be created/published in Firebase Console. The live Firebase sign-in and Firestore permissions were not available for testing in this local build.
