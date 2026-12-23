# Event ticket e-mails (EmailJS) — one-time setup

The website now e-mails registrants automatically:

| When | Mail | Sent by |
|---|---|---|
| Someone registers (role needs approval) | "We received your registration" | the visitor's browser, right after saving |
| Someone registers (instant role) | "Your ticket for <event>" with ticket link + code | the visitor's browser |
| Admin approves (one, or "Approve all pending") | "Approved: your ticket" with QR ticket link | Admin dashboard |
| Admin rejects | "Update on your registration" (admin chooses to send or not) | Admin dashboard |
| Admin presses the envelope button on a row, or a registrant presses "Email me this ticket" | resend | either |

All four use **one** EmailJS template and the same service `service_ozjdhuk`.

## 1. Create the template
EmailJS dashboard -> Email Templates -> **Create New Template**

- Template name: `BUBTDC Event Ticket`
- To Email: `{{to_email}}`
- From Name: `{{club_name}}`
- Reply To: your monitored club mailbox
- Subject: `{{subject_line}}`
- Content: switch to the code editor and paste the HTML below.

```html
<div style="font-family:Arial,Helvetica,sans-serif;max-width:560px;margin:0 auto;color:#0b1220">
  <h2 style="margin:0 0 4px">{{headline}}</h2>
  <p style="margin:0 0 16px;color:#5b6b7f">{{club_name}}</p>

  <p>Dear {{to_name}},</p>
  <p>{{message}}</p>

  <table style="width:100%;border-collapse:collapse;margin:16px 0;font-size:14px">
    <tr><td style="padding:6px 0;color:#5b6b7f;width:110px">Event</td><td><strong>{{event_title}}</strong></td></tr>
    <tr><td style="padding:6px 0;color:#5b6b7f">Date</td><td>{{event_date}}</td></tr>
    <tr><td style="padding:6px 0;color:#5b6b7f">Time</td><td>{{event_time}}</td></tr>
    <tr><td style="padding:6px 0;color:#5b6b7f">Venue</td><td>{{venue}}</td></tr>
    <tr><td style="padding:6px 0;color:#5b6b7f">Role</td><td>{{role}}</td></tr>
    <tr><td style="padding:6px 0;color:#5b6b7f">Status</td><td>{{status}}</td></tr>
  </table>

  <p style="margin:20px 0">
    <a href="{{ticket_link}}" style="background:#1d8fd1;color:#ffffff;text-decoration:none;padding:12px 22px;border-radius:8px;font-weight:bold;display:inline-block">{{button_label}}</a>
  </p>
  <p style="font-size:15px"><strong>{{code_line}}</strong></p>
  <p style="font-size:12px;color:#5b6b7f">If the button does not work, copy this link into your browser:<br>{{ticket_link}}</p>
  <p style="font-size:12px;color:#5b6b7f">Keep your ticket link private. Anyone who has it can see your ticket.</p>
  <p>Regards,<br><strong>Debating Club of BUBT</strong><br>Bangladesh University of Business and Technology</p>
</div>
```

Save the template and copy its **Template ID**.

## 2. Put the ID in the website
Open `script-emailjs-init.js` and set:

```js
ticketTemplateId: "template_xxxxxxx"
```

Commit + push so Vercel deploys. Until the ID is set, the Admin -> Registrations -> Overview tab shows a yellow
"Ticket e-mails are switched off" notice, and nothing is sent (tickets still work on screen).

## 3. EmailJS dashboard checks
- Account -> Allowed origins: add the live website domain and the Vercel domain.
- Email Services: `service_ozjdhuk` must show as connected (Gmail needs re-authorising now and then).
- Free plan limit is 200 e-mails/month and a few mails per second. "Approve all" therefore sends one
  mail per ~1 second; if you expect more registrants than the limit, upgrade the plan before the event.

## 4. Test
1. Register with an address you can read (use a role set to "Instant") -> e-mail with ticket link arrives (check Spam).
2. Register with an "After approval" role -> "received" e-mail; press Approve in Admin -> "approved" e-mail.
3. Admin -> Registrations -> envelope icon on a row re-sends the right mail for that status.
4. If a mail fails, the toast shows it; the ticket and approval are still saved. EmailJS -> Email History shows the reason.

## Variables sent to the template
to_email, to_name, club_name, subject_line, headline, message, event_title, event_date, event_time, venue,
role, status, short_code, code_line, button_label, ticket_link
