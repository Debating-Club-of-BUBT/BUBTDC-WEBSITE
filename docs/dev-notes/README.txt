BUBTDC ADMIN — MEMBER DIRECTORY REDESIGN
BITC ADMIN SCREENSHOT-INSPIRED INTERFACE

Updated files:
1. style.css
2. script-admin-pro-layout.js
3. script-firebase-portal.js
4. index.html

What changed:
- Updated the authenticated admin workspace to a near-black / deep-navy theme with cyan active navigation and accents, inspired by the BITC Admin reference.
- Refined the sidebar, page title hierarchy, Member Directory search toolbar, session/status filters, Search and Reset controls, and green Export CSV action.
- Reused the existing CSV export button and existing Firebase data/action handlers.
- Expanded Member Directory search to include member name, email, Student ID, department, intake, section, phone, gender, role, debating experience, preferred format and skills when those values exist in a member record.
- Improved applicant email visibility while retaining the member photo, Student ID, phone, academic profile, payment reference, registration date, approval status and existing action buttons.
- Updated both New Member and Old Member table headings for a consistent admin interface.
- Preserved the existing member profile, password, receipt, edit, approve/reject and delete functions. The redesign is scoped to the admin dashboard; the public website styling is unchanged.

Data note:
The current member registration model does not contain a Viva/interview-status field. The interface therefore retains the club's actual debating experience and preferred-format fields instead of displaying invented Viva values.

How to apply:
1. Back up the current website files.
2. Replace the four updated files above in the website root, or upload this complete project ZIP to your GitHub repository.
3. Commit and push the changes to the branch connected to Vercel.
4. Wait for the deployment to show Ready, then hard-refresh the admin dashboard (Ctrl + Shift + R).

Validation completed:
- JavaScript syntax checks passed for script-admin-pro-layout.js and script-firebase-portal.js.
- CSS parser reported zero stylesheet parse errors.
- Member Directory and Old Member table headers were checked for structural consistency.
- Live Firebase actions and authenticated browser deployment were not tested in this offline build environment.

ADMIN PROFILE & SESSION MANAGEMENT UPDATE

Additional updated files:
- script-admin-pro-layout.js
- script-firebase-portal.js
- script-admin-auth-recovery.js
- style.css
- index.html

Added:
- Clicking Profile in the authenticated administrator sidebar now opens a dedicated member-profile page inside the normal public website layout. The public header, Home, Events, Committee, Gallery and Contact navigation, and the live announcement ticker remain available.
- A member-profile layout inspired by the supplied IT Club reference: identity card, quick summary, personal information, academic information, payment information, account/security details, skills and password controls.
- Account details including name, email, phone, UID, provider, creation date, last sign-in, email verification and current website.
- Member information is loaded from the actual membership document matching the authenticated administrator by exact email or linked auth UID. When no matching record exists, membership fields are not fabricated.
- Separate Mobile Session and Desktop Session sections, with Current Session / Active / Inactive states.
- Session cards showing device type, browser, platform, IP address, last activity and expiry, with the current device marked clearly.
- Session heartbeat and a shared session epoch so connected website sessions are signed out when Logout from All Devices is used. Devices that are offline are invalidated by the epoch check when they next load the admin dashboard.
- The existing administrator profile photo record is preserved when the photo is removed, because that document also stores device-session data.

Deployment/security notes:
- The administrator must be allowed by Firestore Security Rules to read and write their own members/admin_profile_<uid> profile document. This is the same profile document used by the existing administrator photo feature.
- Public IP lookup uses api.ipify.org; if the service is unavailable, the IP field displays Not available.
- The included cross-device logout invalidates BUBTDC website sessions through Firestore session records. Immediate Firebase refresh-token revocation for arbitrary Firebase API use requires a trusted Admin SDK Cloud Function; no backend Functions source or deployment configuration was included in the uploaded ZIP.

Validation:
- JavaScript syntax checks passed for the edited JavaScript files.
- CSS parser reported zero parse errors.
- HTML structure and the new Profile/Session Management elements were checked.
- Live Firebase permissions and real multi-device behavior could not be exercised in this offline build environment.

PROFILE PAGE NAVIGATION
- The sidebar Profile item opens the new public-style profile page rather than the old embedded dashboard panel.
- Use the normal website navigation at the top to return to Home or visit Events, Committee, Gallery and Contact.
- The public profile page intentionally contains no Back to Website button.


DATABASE-DRIVEN ADMIN ACCESS UPDATE

- Admin sign-in now verifies the entered password with Firebase Authentication, then checks the signed-in user's own Firestore `admins/{uid}` record.
- The Admin record must have email matching the Firebase Auth email, role `admin` (or `administrator`), and active=true.
- A member registration with the same Gmail is looked up separately so the Admin Profile can show that real membership record.
- Passwords are never stored in Firestore.
- IMPORTANT: see ADMIN-ACCESS-SETUP.md and FIRESTORE-ADMIN-ACCESS-ADDENDUM.txt. Create the Admin registry document in Firebase Console and merge/publish the Rules addendum into your existing Firestore Rules. The ZIP cannot modify your live Firebase project.

MEMBERSHIP REGISTRATION / FIREBASE RULES FIX
See `REGISTRATION-FIX-README.txt` for the reason the old form displayed a false internet error.
The complete code-only Firestore Rules file is `firestore.rules`.
Copy the contents of `firestore.rules` into Firebase Console → Firestore Database → Rules, Publish, then deploy this project. Do not make the `members` collection publicly readable.


PUBLIC CONTENT / ADMIN SECURITY UPDATE
- Anonymous visitors can view Home photos, the approved-member aggregate count, published Events, Committee profiles, and Gallery from read-only public Firestore projection collections. No Admin or Member login is required to view these public pages.
- Private source documents in members and canonical siteSettings remain restricted. Do not make the members collection public.
- The complete code-only Firestore Rules file is firestore.rules. Do not paste the explanatory FIRESTORE-ADMIN-ACCESS-ADDENDUM.txt into Firebase Rules.
- After a fresh deployment, the authorized Admin signs in once to automatically initialize the safe public projections. Visitors do not sign in. Later Admin saves refresh the public projections automatically.
- See PUBLIC-CONTENT-PUBLISHING-GUIDE.md for details.
