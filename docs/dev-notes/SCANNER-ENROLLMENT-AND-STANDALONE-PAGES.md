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
