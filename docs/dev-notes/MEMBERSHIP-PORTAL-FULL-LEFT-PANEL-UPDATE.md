# BUBTDC Membership Portal Layout Update

- Rebuilt the Join the Club page as a full-height split layout, following the supplied IT Club membership page reference.
- Added a full left branding panel using the Debating Club of BUBT logo, membership messaging, and member benefits.
- Replaced the old centered `Membership Portal` header with the right-side `New member` / `Join the club` header.
- Preserved all existing registration form IDs, Firebase registration behavior, EmailJS confirmation flow, password validation, photo upload, payment method values, and bKash/Nagad payment popup behavior.
- Reworked Cash, bKash, and Nagad payment choice cards to use bundled local SVG marks inside consistently sized icon tiles. Mobile uses stacked full-width cards with non-clipping icons.
- Responsive behavior: split columns on wide screens; branding panel stacks above the form on tablet/mobile.

No Firestore rules, authentication code, admin access, or member data permissions were changed.
