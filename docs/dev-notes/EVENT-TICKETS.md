# Event Registration + QR Check-in

> **Updated 7 Dec 2026:** registration/ticket moved to `register.html` and the scanner to `scan.html` (volunteers enrol with codes). See `SCANNER-ENROLLMENT-AND-STANDALONE-PAGES.md`. Where this file says `#register=`, `#ticket=` or `#scan`, read `register.html?event=`, `register.html#ticket=` and `scan.html`.

Built-in registration for events with six roles (Participant, Core Adjudicator, Invited
Adjudicator, Independent Adjudicator, Volunteer, Guest). Every registrant gets a personal
ticket page with a QR code. On the event day a volunteer scans the QR with a phone.

## DEPLOY CHECKLIST (do these in order)
1. **Publish `firestore.rules`** (Firebase Console -> Firestore Database -> Rules -> paste -> Publish).
   Without this, registration, tickets and scanning fail with "permission denied".
2. Push the project to GitHub / Vercel (new files below + changed index.html,
   script-admin-pro-layout.js, script-firebase-portal.js, script-emailjs-init.js).
3. Admin Dashboard -> **Registrations** tab -> choose the event -> **Settings** -> choose roles,
   approval mode and seat limits -> turn "Registration is open" on -> Save.
4. Test with a dummy event first (register, approve, scan, then delete the test rows).
5. Volunteers who will scan: **Scanner access** tab. Easiest: **Create a scanner login** (name + email).
   Firebase emails them a link to choose a password. Or grant access to an existing member.
   They sign in at `https://YOUR-SITE/#scan` (separate from the member login).
6. Emails (ticket, approval, rejection, reminder): follow `docs/dev-notes/EMAIL-SETUP.md`
   (Google Apps Script on the club Gmail, about 5 minutes). Then Settings -> Email notifications ->
   save -> **Send test email**.

## How it works
- **Event page**: when built-in registration is on for an event, the old Google Form button is
  replaced by "Register for this event". Share a direct link from the admin tab
  (`#register=EVENT_ID`, or `&role=invited_adjudicator` for one role).
- **Ticket**: secret 24-character random ID (120 bits) in the link `#ticket=ID`, plus a short
  code like `BDC-7K3M-9QX2` for manual entry. The QR contains only the ticket link.
  Pending tickets show "Pending approval" and update live once approved.
- **Scanner** (`#scan`): green VALID / amber ALREADY CHECKED IN or NOT APPROVED / red INVALID or
  WRONG EVENT. Check-in is a Firestore transaction, so a ticket is admitted once even if two
  volunteers scan together. Manual search by code, name, phone or email if the camera fails.
- **Admin**: live counters, approve / reject, manual check-in and undo, delete, CSV export,
  "Copy for Sheets", per-role seat limits and deadline.

## Firestore collections (all covered by the new rules)
| Collection | Purpose | Who can access |
|---|---|---|
| `eventRegConfig/{eventId}` | settings per event | public read, admin write |
| `eventTickets/{ticketId}` | registrations / tickets | read one by ID: anyone with the ID; list: admin + scanner; create: validated form; check-in: scanner; rest: admin |
| `eventRegCounters/{eventId_role}` | seat counters | public read; bumped only together with a new ticket |
| `eventRegDedupe/{hash}` | blocks duplicate e-mail per event | admin only |
| `scannerAccess/{uid}` | volunteers allowed to scan | own doc read; admin manages |

## Known limits
- Duplicates are blocked by e-mail per event. Someone can still register with several e-mails;
  keep non-participant roles on "After approval" and consider Firebase App Check against bots.
- Seat limits are enforced by Firestore rules + counters. Rejecting or deleting frees the seat.
- The QR libraries load from jsDelivr (generator + jsQR fallback for iPhone Safari). If the
  network is blocked, the ticket code and manual search still work.
- Do not schedule Maintenance Mode on an event day: scanners are blocked like any visitor
  unless they are administrators.
- Test the rules in the Firebase Rules Playground / emulator before the first real event.

## Files
script-tickets-core.js, script-tickets-public.js, script-tickets-scanner.js,
script-tickets-admin.js, style-tickets.css, firestore.rules, docs/apps-script/EventMailer.gs, docs/dev-notes/EMAIL-SETUP.md
