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
