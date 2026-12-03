BUBTDC — TWO-STAGE MEMBERSHIP EMAIL SETUP

WHAT THE WEBSITE NOW DOES
1. After a membership application is successfully saved in Firestore, it sends a Registration Submitted acknowledgement email.
2. When an administrator approves the application, the existing Approval Confirmation email is sent using the existing EmailJS template.
3. An email failure does not undo a successfully saved application or a completed approval. The page shows an email-specific error instead of pretending that the email was sent.

REGISTRATION TEMPLATE CONFIGURATION
The new Registration Submitted template is now configured in script-emailjs-init.js with ID template_cq4eysk. The project already has the approval template configured:
- EmailJS Service ID: service_ozjdhuk
- Existing Approval Template ID: template_5x2lrfh

A separate template is required for the pending-registration acknowledgement, so it does not send an approval message before the member is approved.

CREATE THE REGISTRATION TEMPLATE
1. Open https://dashboard.emailjs.com/admin/templates
2. Choose Create New Template.
3. Template name: BUBTDC Registration Submitted
4. To Email: {{to_email}}
5. Subject: We received your BUBTDC membership application
6. From Name: Debating Club of BUBT
7. Reply-To: debatingclub@bubt.edu.bd (or the club's monitored official mailbox).
8. Use the following HTML content (the same placeholders are passed by the website):

<h2>Application received</h2>
<p>Dear {{to_name}},</p>
<p>Thank you for applying to become a member of the <strong>{{club_name}}</strong>.</p>
<p>We have successfully received your membership application. Your application is currently <strong>{{application_status}}</strong>. This email confirms receipt only; it does not mean that your membership has been approved.</p>
<h3>Application details</h3>
<ul>
  <li><strong>Student ID:</strong> {{student_id}}</li>
  <li><strong>Department:</strong> {{department}}</li>
  <li><strong>Intake:</strong> {{intake}}</li>
  <li><strong>Membership cycle:</strong> {{membership_cycle}}</li>
  <li><strong>Tracking ID:</strong> {{tracking_id}}</li>
  <li><strong>Submitted:</strong> {{submitted_at}}</li>
  <li><strong>Membership fee:</strong> {{membership_fee}}</li>
</ul>
<p>We will notify you by email when the club administration reviews your application.</p>
<p>Regards,<br><strong>Debating Club of BUBT</strong><br>Bangladesh University of Business and Technology</p>

9. Save the template. Its configured Template ID is template_cq4eysk. No further code edit is needed unless you later replace this EmailJS template.
10. Commit and push the updated project to GitHub so Vercel deploys it.

TESTING
- Confirm the EmailJS registration template ID is template_cq4eysk in script-emailjs-init.js.
- Submit one test application using an email address you can access. After Firestore saves the registration, the page should confirm that the email was sent. Check Inbox, Spam and Promotions.
- Approve that same test application from the Admin Dashboard. The existing approval template should send the approval email.
- If the registration email is not sent, the page will display the EmailJS error; inspect the browser console and EmailJS dashboard Email History.

SECURITY NOTES
- EmailJS public keys and template IDs are browser-visible by design. Restrict allowed origins/domains in EmailJS to the official website and deployed Vercel domain, configure EmailJS rate limits/CAPTCHA where available, and do not put SMTP passwords or private API keys in this website.
- The website sends registration email only after the Firestore registration transaction succeeds.
- The approval email remains tied to the existing Admin approval action and is not sent on registration.
