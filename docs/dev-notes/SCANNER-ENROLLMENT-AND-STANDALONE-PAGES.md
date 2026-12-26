# Standalone registration page + scanner with enrollment codes (December 2026)

## What changed
| Before | Now |
|---|---|
| Event registration opened as a popup *inside* the full website (waited for the whole site, Tailwind, 460 KB script...). | **`register.html`** – its own light page. Event data is read over plain HTTPS first, so the roles show up almost immediately. |
| Ticket page was a popup in the website. | Ticket page is `register.html#ticket=ID` (also light + live status). |
| Scanner was a full-screen layer inside the website (`/#scan`), volunteers needed an email login. | **`scan.html`** – its own page, installable on the home screen. Volunteers enrol their phone with a **code** from the admin. |

All pages use the **same Firebase project, same collections and same rules**, so they are fully connected to the website and the Admin dashboard.

Old links keep working: `/#register=EVENT`, `/#ticket=ID`, `/#scan` redirect (before the site loads) to the new pages. QR codes of tickets that were already issued still scan.

## Deploy checklist (in order)
1. **Publish `firestore.rules`** (Firebase Console -> Firestore -> Rules). New: `enrollCodes` collection, scanner expiry, self-enrolment of scanner phones.
2. Push the whole project to GitHub / Vercel. New files: `register.html`, `register-app.js`, `scan.html`, `scan-app.js`, `style-standalone.css`, `style-scan.css`, `script-tickets-shared.js`, `script-tickets-email.js`, `manifest-scan.webmanifest`, `vercel.json`, `assets/vendor/*`, `assets/Logo/logo-96/192/512.png`. Removed: `script-tickets-scanner.js`.
3. *(Only if you use the Google Apps Script mailer)* open the script, replace `EventMailer.gs` with `docs/apps-script/EventMailer.gs` (ticket link is now `register.html#ticket=`), and **Deploy -> Manage deployments -> edit -> New version**. Old e-mails with the old link still work.
4. Optional: in Firebase Console -> Authentication -> Sign-in method, enable **Anonymous**. Scanner phones then use clean anonymous accounts. If you skip this, the scanner automatically falls back to a hidden throw-away account, so nothing breaks.

## Using enrollment codes
Admin Dashboard -> **Registrations** -> **Scanner access**:
1. (optional) type the volunteer / team name, choose how many phones may use the code (default **1**) and how long it is valid (default 24 hours; the scanner access ends at the same time).
2. **Generate code**. You get a code like `BDS-K7M2-9QXT-4HNP-W3VD-8ZRC`, a QR and buttons *Copy code / Copy link / WhatsApp*.
3. The volunteer scans the QR with the phone camera (it opens `scan.html` with the code filled in) or opens the scanner link and types the code, enters their name, taps **Enrol this phone**. Done: the phone opens straight into the scanner from then on.
4. Manage everything in the same tab: cancel/restore a code, see which phones enrolled, **Revoke** or remove a phone (it stops working immediately).

Security notes
- A code is 20 random characters (~99 bits). Only its SHA-256 hash is the document name, and only an admin can list codes.
- A code can enrol at most the number of phones you chose, and only before it expires. Enrolment and the use-counter update happen in one batch that the rules check together.
- Access ends automatically at the expiry time (checked by the rules on every read/check-in).
- Scanner phones can read the guest list of events (names, phones, emails) — that is how search / counters work. Give codes only to trusted volunteers.
- The scanner uses its own Firebase app instance, so it never signs anyone out of the member/admin login of the main website on the same phone.
- Admins / old "scanner logins" can still sign in on `scan.html` through *Sign in with email instead*.

## Links
- Registration: `https://YOUR-SITE/register.html?event=EVENT_ID` (add `&role=invited_adjudicator` for one role). Admin -> Settings -> Share shows the exact link.
- Scanner: `https://YOUR-SITE/scan.html` (`/scan` and `/register` also work through `vercel.json`).

## Test before the first real event
1. Dummy event -> turn registration on -> open the registration link on a phone, register, check the ticket + QR.
2. Generate a code (1 phone) -> enrol a second phone -> scan the ticket -> try the same code on a third phone (must be refused).
3. Cancel the code / revoke the phone and confirm the scanner stops.
4. Rules were written without access to your live Firebase. Check them once in the Rules Playground.

---

# Update 2 (7 Dec 2026): team registration, branded QR, loader, phone pass

## Participant = team registration
Role **Participant** now registers a **team**: Team name, institution, team experience, **Team Leader** (name, student ID, mobile, email), **Debater 2**, **Debater 3** (name, student ID, mobile) and a **Team Representative** (name, mobile, email, optional role; tick "the team leader is also the representative" to skip). 
- One team = **one ticket and one QR** for the whole team. The ticket and all e-mails go to the representative's address. Capacity counts **teams**.
- Ticket `name` = team name; members are stored in `extra` (`leader`, `debater_2`, `debater_3`, `representative`). No rules change was needed (still 6 entries, limit is 8).
- Duplicate protection for teams: same institution + same team name for the same event. Student IDs inside a team must differ.
- Admin -> ticket details and the CSV export list every member. The scanner shows team name, leader and representative and lets you search by any member name.
- Other roles (adjudicators, volunteers, guests) stay individual.

## Club-branded QR
Tickets (page, downloaded PNG) and enrollment QR now use rounded gradient modules, custom corner squares and the club logo in the centre. Error correction is level H and the logo covers ~5 % of the code; it was decoded successfully down to 130 px in tests. Ticket PNG also carries the logo and the team list.
Note: e-mails sent through EmailJS still use a plain QR image from api.qrserver.com; the Apps Script mailer is unchanged.

## Enrollment code generation is instant
The code and its QR appear immediately; saving to Firebase happens in the background (copy / WhatsApp buttons unlock when it is saved, normally under a second). Lists update locally with no reload.

## Loading screen and speed
- `index.html`: the loading screen is now **inline** (logo is embedded, circular) and is the first thing painted. Before, the page stayed blank until Tailwind, 500 KB of CSS and other libraries finished. In a slow-network test the first paint went from ~4.9 s to ~0.5 s. Logo, name, tagline and bar appear together.
- Tailwind CDN (350 KB JS compiler in every phone) replaced by pre-compiled `style-tailwind.css` (8 KB). See `TAILWIND-BUILD.md`.
- Small logos use `logo-192/512.png` instead of the 127 KB original; the 900 KB favicon is now a 13 KB icon; 3 oversized photos (2560 px) were resized in place to 1600 px (same file names); images below the fold load lazily.
- `style-mobile.css`: 44 px touch targets, readable smallest text, no 300 ms tap delay, no sideways scroll. Desktop is untouched.
- Pixel comparison of the home page before/after the restructure showed no visual difference.
