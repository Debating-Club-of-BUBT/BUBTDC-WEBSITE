BUBTDC MEMBERSHIP REGISTRATION FIX

The old registration form queried the private members collection to check duplicate Student IDs before saving. The Firestore Rules correctly denied public reads of that collection, but the form mislabeled permission-denied as an internet failure.

This update changes the process:
- Authenticate the registrant with Firebase Email/Password first.
- Create the member record and a minimal Student ID registry record atomically through the authenticated member Firestore instance.
- Keep the full members collection private; members can query only their own auth_uid-linked record.
- The Admin Dashboard backfills the Student ID registry for existing members after an authorized Admin signs in.
- Registration errors now distinguish permission-denied, duplicate Student ID, existing Gmail, and genuine network failure.

Required Firebase action: publish FIRESTORE-MEMBERSHIP-REGISTRATION-RULES.txt (copy only the rules code, not the explanatory text) before testing. Then deploy this ZIP from GitHub/Vercel.
