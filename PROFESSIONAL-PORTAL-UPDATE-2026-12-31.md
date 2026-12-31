# BUBTDC Professional Portal UI Update

## Updated areas
- Membership registration Department field is now a dropdown with common BUBT departments and an Other option. Existing short department values (CSE, EEE, BBA) are retained in stored records.
- Membership, committee, and Alumni Network registration/edit forms use the current official BUBT department list, including the new Data Science & Engineering department.
- Membership form fields and primary actions use a refined rectangular control style rather than pill-shaped fields/buttons.
- Digital membership card has a premium BUBTDC-branded dark layout, improved photo treatment, clearer academic information blocks and a restrained official footer.
- Alumni public page now uses a committee-style hero banner without the old logo-led header; the admin Alumni Network panel uses a clean professional icon treatment instead of the club logo. Profile/table styling, controls and responsive spacing are retained.
- Admin navigation uses clearer section names: Membership Applications and Alumni Network. Alumni page title and description are more descriptive.

## Functionality
- Existing element IDs, registration field names, Firebase workflows, alumni collections, approval actions and CSV export remain in place.
- Membership registration fields have clearer section hierarchy and spacing.
- The official department list was checked against BUBT’s published Head of Departments page; legacy alumni department values remain editable as legacy records.
- No Firestore schema or security rules were changed.

## Deployment
Deploy the updated project files together. After deployment, test membership registration, committee registration, alumni profile submission/editing, admin approval/unpublish/delete, and public alumni directory visibility.
