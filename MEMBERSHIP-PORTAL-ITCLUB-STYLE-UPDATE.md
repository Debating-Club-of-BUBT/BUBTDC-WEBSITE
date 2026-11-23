# BUBTDC Membership Join Page Refresh

The Membership/Join page has been redesigned with an IT Club-inspired split layout while retaining BUBTDC branding and the existing registration workflow.

## Layout
- Left branded introduction panel with the BUBTDC logo, membership cycle, club-focused headline, and benefit list.
- Right registration panel with a `New member` badge and the heading `Join the club`.
- Responsive layout: split two-column desktop layout and a stacked mobile/tablet layout.

## Registration flow preserved
All existing registration controls and IDs remain unchanged, including:
- Full name, Student ID, Department, Intake/Batch, Date of Birth, Gender, Contact Number, Email
- Account password and confirmation
- Profile photo upload and preview
- Multiple skills, debate experience, and preferred format
- Cash, bKash, and Nagad payment choices
- Existing bKash/Nagad payment popup, number-copy action, and TrxID validation
- Existing Firebase registration transaction, duplicate Student ID check, and email notification flow

## Small UX refinements
- Removed the `Membership Portal` heading and replaced it with `Join the club`.
- Registration button label is `Register` (or `Registration Closed` when disabled in Website Settings).
- Added the current fee summary: ৳150 cash / ৳155 digital payment, matching the existing registration and payment flow.
- Added an `Already a member? Log in to your account` link to the existing unified login page.

No Firebase schema, Firestore Rules, EmailJS IDs, payment numbers, authentication, or registration data fields were changed in this layout update.
