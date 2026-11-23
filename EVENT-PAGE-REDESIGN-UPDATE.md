# BUBTDC Events Page Redesign

This update adapts the supplied IT Club Events-page layout for Debating Club of BUBT without carrying over IT Club names or sample content.

## Public Events landing page
- Open hero with BUBTDC-specific copy.
- Separate Upcoming Events and Past Events sections.
- Future events stay in Upcoming even if registration is not open.
- Completed, cancelled, archived, and past-dated events appear in Past Events.
- Responsive 3/2/1-column event cards with photo, category, description, date, time, venue and View details.

## Event details
- Back to Events navigation.
- Category pill, title and date/time/location metadata.
- Event photo, About This Event, optional timeline, requirements and prizes.
- Right-side Event Details card with organizer and registration information.
- Registration button appears only when a valid registration link is available and registration is open.

## Header refinements
- Compact Login button aligned with the theme control.
- Slimmer edge-to-edge announcement strip; per-announcement ANNOUNCEMENT labels remain part of the moving ticker.

## Data and security
- Existing event data fields and Admin Event Management are retained.
- Public visitors continue to read only the `publicEvents` projection.
- Private `members` and `siteSettings` collections are not made public.
- Admin event changes continue to refresh the public event projection through the existing Admin flow.
