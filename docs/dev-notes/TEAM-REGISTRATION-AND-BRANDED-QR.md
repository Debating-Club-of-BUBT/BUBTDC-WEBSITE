# Team registration, club-branded QR, faster opening (8 December 2026)

## 1. Participants register as a TEAM
Role **Participant** now opens a team form (one team = one ticket = one QR):

| Card | Fields | Stored in |
|---|---|---|
| Your team | Team name*, University/Institution*, Team debating experience* | `extra.team_name`, `institution`, `extra.experience` |
| 1 Team Leader (main contact) | Full name*, Student ID, Mobile*, Email* | the ticket's own `name`, `student_id`, `phone`, `email` (ticket + all e-mails go here) |
| 2 Debater 1 | Full name*, Student ID, Mobile, Email | `extra.debater_1_*` |
| 3 Debater 2 | Full name*, Student ID, Mobile, Email | `extra.debater_2_*` |
| 4 Team Representative | Full name*, Relation to team* (Coach, Faculty advisor, Club representative, Team member, Other), Mobile*, Email | `extra.rep_*` |

`* required`. A tick-box "The Team Leader is also the Team Representative" copies the leader's details.
The form checks that the three team members do not share a Student ID or e-mail.
Seat limits for Participant now count **teams**.

Where the team shows up: ticket page and downloaded ticket (all four people), Admin registrations table
(team name + leader), details sheet, search (team / member names), CSV (new "Team" column), scanner
result and search (team name, "4 people"), and the ticket e-mail sent by `EventMailer.gs`.
Old single-person participant tickets keep working and display as before.

## 2. Club-branded QR
Same payload as before (the ticket link), so old tickets and scanners are unaffected. New look: blue-to-purple
gradient modules, purple eye dots and the club logo (`assets/Logo/qr-mark.png`) in a round badge.
Error correction is Q and the logo hides only ~6 % of the modules.
Safe by test: decoded 100 % by jsQR (sizes 180-720 px, 1100+ renders, blur/tilt/dim) and by OpenCV
(blur, noise, rotation, perspective). Strongly rounded finder corners were removed because some scanners
failed on them. The downloaded ticket image re-reads its own QR and falls back to a smaller logo if needed.
Used on: ticket page, downloaded ticket, scanner enrollment-code QR, and e-mails (via QuickChart, see 5).

## 3. Scanner enrollment code: no more reloading
Generating a code used to re-read all codes and phones from Firestore and redraw the whole tab. Now the code
is written once and the lists update from memory (instant, no extra reads, the code card stays open).
Cancel / delete / revoke / grant also update instantly; the tab only reads Firestore when you open it.
The Generate button shows "Generating...", ignores double taps, and recovers after an error.

## 4. Website opening + phones
- `index.html` shows the full loader (logo badge, colour ring, club name, tagline, progress bar) from the very
  first frame. The logo is embedded in the page, so there is no "logo alone, then loader" step and no blank flash.
  Measured with slow CDNs: before = blank page at 120 ms; now = complete loader at 120 ms.
- Nothing in `<head>` blocks the first paint any more: html2canvas, EmailJS and Tailwind load with `defer`;
  big stylesheets load without blocking (the loader covers the page until everything is ready).
- 1 MB favicon replaced by the 96 px logo; three 0.6-1.6 MB home photos recompressed to 1800 px (about 70 % smaller).
- Checked at phone width (360-390 px): registration roles, team form, errors, ticket, scanner page - no sideways
  scrolling, scanner controls at least 40 px tall.

## 5. Deploy checklist
1. **Publish `firestore.rules`** (only change: `extra` may now hold up to 24 entries instead of 8). Without it team
   registrations are refused as "permission denied".
2. Push everything to GitHub / Vercel.
3. If you use the Google Apps Script mailer: paste the new `docs/apps-script/EventMailer.gs`, then
   Deploy -> Manage deployments -> New version. E-mails then show team members and the branded QR.
   (The QR comes from quickchart.io with the logo read from your site; if it is unreachable the plain QR is used.
   The optional EmailJS route still sends the plain QR.)
4. Test once: register a team on a phone, open the ticket, scan it with `scan.html`, generate an enrollment code.

Not tested here (no live Firebase / internet in the build environment): the actual Firestore write, e-mail
delivery, the QuickChart image, and the Admin dashboard screens. Syntax of every changed script was checked.
