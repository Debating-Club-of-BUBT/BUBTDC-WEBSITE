# Event emails (tickets, approvals, reminders)

Two ways to send. **Use A (Google Apps Script)**: free, sends from the club Gmail, no template limit.
EmailJS Free allows only 2 templates and 200 emails/month, and the membership emails already use both.

## A) Club Gmail via Google Apps Script (recommended) - about 5 minutes
1. Sign in to the **club Gmail account** you want emails to come from. Open https://script.google.com -> **New project**.
2. Delete the sample code. Paste the whole file `docs/apps-script/EventMailer.gs`.
3. At the top change `SITE_URL` to your real website address (keep the final `/`), e.g.
   `https://bubtdc.vercel.app/`. Optional: set `REPLY_TO`. `PROJECT_ID` and `API_KEY` already match your Firebase project.
4. Choose the function **authorize** in the toolbar and press **Run**. Google asks for permission
   (send email + connect to external service). Allow it (Advanced -> Go to project -> Allow).
5. **Deploy -> New deployment -> type: Web app**. Execute as: **Me**. Who has access: **Anyone**. Deploy.
   Copy the **Web app URL** (ends with `/exec`).
6. Website -> Admin Dashboard -> **Registrations** -> **Settings** -> **Email notifications**:
   choose *Club Gmail via Google Apps Script*, paste the URL, **Save email settings**,
   then **Send test email**. The test mail arrives in the club Gmail inbox.
7. Whenever you edit the script later: Deploy -> Manage deployments -> pencil icon -> Version: New version -> Deploy.

What gets sent: ticket email on registration (or "pending" notice), ticket email on approval, a polite
email on rejection, optional event reminder, and Resend from the registrations table.

Safety: the website only sends the secret ticket ID and the message type. The script re-reads the ticket
from Firestore and only mails the address stored on that ticket, once per message type (admin Resend
and reminders are allowed), max 8 mails per ticket.

Limits: a normal Gmail account can send about 100 recipients per day (Google Workspace about 1500).
Bulk approve/reminder for a big event may need two days, or use a Workspace club account.

Troubleshooting (shown in the test result):
- "HTTP 403 ... Firestore": the Firebase API key is restricted. In Google Cloud Console -> APIs & Services ->
  Credentials -> that key -> Application restrictions: None (keep API restrictions as they are), and make sure
  the updated `firestore.rules` are published.
- Test says the browser could not read the reply: open the Web app URL in a browser tab. If it asks you to
  sign in, redeploy with access = Anyone.
- Mail goes to spam: ask people to mark it "Not spam"; keep the club name consistent.

## B) EmailJS (only if you upgrade or free a template slot)
Create ONE template and use its ID in the dashboard. Template settings: To = `{{to_email}}`,
Subject = `{{subject}}`. Body (HTML):

```html
<div style="font-family:Arial,sans-serif;max-width:560px;margin:auto;border:1px solid #e3e9f0;border-radius:14px;overflow:hidden">
  <div style="background:#0a7ab8;color:#fff;padding:22px;text-align:center">
    <div style="font-size:12px;letter-spacing:2px">{{club_name}}</div>
    <div style="font-size:22px;font-weight:bold;margin-top:6px">{{event_title}}</div>
  </div>
  <div style="padding:22px">
    <h2 style="margin:0 0 8px">{{headline}}</h2>
    <p>Hi {{to_name}},<br>{{message}}</p>
    <p><b>Role:</b> {{role}}<br><b>Status:</b> {{status}}<br><b>Date:</b> {{event_date}} {{event_time}}<br><b>Venue:</b> {{venue}}</p>
    <p style="text-align:center"><img src="{{qr_url}}" width="200" alt="" style="border:1px solid #e3e9f0;border-radius:12px"><br>
    <b style="font-family:monospace;font-size:20px">{{short_code}}</b></p>
    <p style="text-align:center"><a href="{{ticket_link}}" style="background:#0a7ab8;color:#fff;padding:12px 22px;border-radius:10px;text-decoration:none">Open my ticket</a></p>
  </div>
</div>
```
Variables sent: to_email, to_name, subject, headline, message, event_title, event_date, event_time, venue,
role, status, short_code, ticket_link, club_name, qr_url (empty when there is no QR yet).
