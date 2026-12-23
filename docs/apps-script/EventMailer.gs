/**
 * BUBTDC Event Mailer  (Google Apps Script web app)
 * --------------------------------------------------------------------------
 * Sends registration / approval / rejection / reminder e-mails from the club Gmail.
 *
 * SECURITY MODEL
 *  - The website only sends  ticket ID (secret, 24 chars)  +  message type.
 *  - This script re-reads that ticket from Firestore itself, checks the ticket
 *    status matches the message type, and e-mails ONLY the address stored on the ticket.
 *  - Each ticket gets each message type once (unless an admin presses Resend) and
 *    at most MAX_EMAILS_PER_TICKET in total, so the URL cannot be used to spam anyone.
 *
 * SETUP: see docs/dev-notes/EMAIL-SETUP.md
 */

var CONFIG = {
  PROJECT_ID: 'bubt-dc-portal',                       // Firebase project ID
  API_KEY: 'AIzaSyBiAFV0_5-aIe6sISALA7S2X0H1i1ChRM0', // Firebase web API key (same as in the website)
  SITE_URL: 'https://YOUR-SITE.vercel.app/',          // <-- CHANGE: your website address, with the final /
  CLUB_NAME: 'Debating Club of BUBT',
  REPLY_TO: '',                                       // optional: e.g. 'debatingclub@bubt.edu.bd'
  MAX_EMAILS_PER_TICKET: 8
};

var ROLE_INFO = {
  participant:             { label: 'Participant',             color: '#0a7ab8' },
  core_adjudicator:        { label: 'Core Adjudicator',        color: '#7c3aed' },
  invited_adjudicator:     { label: 'Invited Adjudicator',     color: '#0d9488' },
  independent_adjudicator: { label: 'Independent Adjudicator', color: '#d97706' },
  volunteer:               { label: 'Volunteer',               color: '#059669' },
  guest:                   { label: 'Guest',                   color: '#db2777' }
};

/** Run this once from the editor (Run button) to grant the permissions the script needs. */
function authorize() {
  MailApp.getRemainingDailyQuota();
  UrlFetchApp.fetch('https://api.qrserver.com/v1/create-qr-code/?size=50x50&data=ok');
  Logger.log('Authorized. You can now deploy the web app.');
}

/* ----------------------------------------------------------------- entry point */
function doGet(e) {
  var p = (e && e.parameter) || {};
  try {
    var kind = String(p.k || '');
    if (kind === 'ping') {
      return json_({ ok: true, message: 'Mailer is running. Sending as ' + Session.getEffectiveUser().getEmail() + '. Emails left today: ' + MailApp.getRemainingDailyQuota() });
    }
    if (kind === 'test') {
      var owner = Session.getEffectiveUser().getEmail();
      var sample = {
        name: 'Sample Person', email: owner, role: 'participant', status: 'confirmed',
        event_title: 'Sample Event 2026', event_date: '2026-12-20', event_time: '9:00 AM', venue: 'BUBT Campus',
        institution: 'BUBT', short_code: 'BDC-TEST-0000'
      };
      sendTicketMail_('received', 'TESTTESTTESTTESTTESTTEST', sample, owner);
      return json_({ ok: true, message: 'Test e-mail sent to ' + owner + '. Check that inbox (and spam).' });
    }

    var id = String(p.t || '');
    if (!/^[A-Z2-7]{24}$/.test(id)) return json_({ ok: false, error: 'Invalid ticket.' });
    if (['received', 'approved', 'rejected', 'reminder'].indexOf(kind) < 0) return json_({ ok: false, error: 'Invalid message type.' });

    var lock = LockService.getScriptLock();
    lock.waitLock(25000);
    try {
      return json_(handleTicket_(id, kind, p.force === '1'));
    } finally {
      lock.releaseLock();
    }
  } catch (err) {
    return json_({ ok: false, error: String((err && err.message) || err) });
  }
}

function handleTicket_(id, kind, force) {
  var ticket = fetchTicket_(id);
  if (!ticket) return { ok: false, error: 'Ticket not found.' };
  if (!ticket.email) return { ok: false, error: 'This ticket has no e-mail address.' };

  var status = ticket.status;
  if (kind === 'received' && status !== 'pending' && status !== 'confirmed') return { ok: false, error: 'Ticket status does not allow this message.' };
  if ((kind === 'approved' || kind === 'reminder') && status !== 'confirmed') return { ok: false, error: 'Ticket is not confirmed.' };
  if (kind === 'rejected' && status !== 'rejected') return { ok: false, error: 'Ticket is not rejected.' };

  var props = PropertiesService.getScriptProperties();
  var sentKey = 's:' + id + ':' + kind;
  var countKey = 'n:' + id;
  var count = Number(props.getProperty(countKey) || 0);
  if (kind !== 'reminder' && !force && props.getProperty(sentKey)) return { ok: true, duplicate: true, message: 'Already sent.' };
  if (count >= CONFIG.MAX_EMAILS_PER_TICKET) return { ok: false, error: 'E-mail limit for this ticket reached.' };
  if (MailApp.getRemainingDailyQuota() < 1) return { ok: false, error: 'The daily e-mail limit of this Gmail account is used up. Try again tomorrow.' };

  sendTicketMail_(kind, id, ticket, ticket.email);
  props.setProperty(sentKey, String(Date.now()));
  props.setProperty(countKey, String(count + 1));
  return { ok: true, message: 'Sent.' };
}

/* ------------------------------------------------------------------ Firestore */
function fetchTicket_(id) {
  var url = 'https://firestore.googleapis.com/v1/projects/' + CONFIG.PROJECT_ID +
    '/databases/(default)/documents/eventTickets/' + id + '?key=' + CONFIG.API_KEY;
  var res = UrlFetchApp.fetch(url, { muteHttpExceptions: true });
  var code = res.getResponseCode();
  if (code === 404) return null;
  if (code !== 200) throw new Error('Could not read the ticket from Firestore (HTTP ' + code + '). Check API_KEY / PROJECT_ID and that the Firestore rules are published.');
  var doc = JSON.parse(res.getContentText());
  return fromFields_(doc.fields || {});
}

function fromValue_(v) {
  if (v.stringValue !== undefined) return v.stringValue;
  if (v.integerValue !== undefined) return Number(v.integerValue);
  if (v.doubleValue !== undefined) return Number(v.doubleValue);
  if (v.booleanValue !== undefined) return v.booleanValue;
  if (v.mapValue !== undefined) return fromFields_(v.mapValue.fields || {});
  if (v.arrayValue !== undefined) return (v.arrayValue.values || []).map(fromValue_);
  return null;
}
function fromFields_(fields) {
  var out = {};
  Object.keys(fields).forEach(function (k) { out[k] = fromValue_(fields[k]); });
  return out;
}

/* --------------------------------------------------------------------- e-mail */
function sendTicketMail_(kind, id, t, to) {
  var mail = buildEmail_(kind, id, t);
  var options = { to: to, subject: mail.subject, htmlBody: mail.html, body: mail.text, name: CONFIG.CLUB_NAME };
  if (CONFIG.REPLY_TO) options.replyTo = CONFIG.REPLY_TO;
  if (mail.qr) options.inlineImages = { qr: mail.qr };
  MailApp.sendEmail(options);
}

function esc_(s) {
  return String(s == null ? '' : s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
}

function formatDate_(iso) {
  var m = String(iso || '').match(/^(\d{4})-(\d{2})-(\d{2})$/);
  if (!m) return String(iso || '');
  var d = new Date(Number(m[1]), Number(m[2]) - 1, Number(m[3]));
  return Utilities.formatDate(d, 'Asia/Dhaka', 'EEEE, d MMMM yyyy');
}

function qrBlob_(link) {
  // Club-branded QR (logo in the middle, error correction Q) from QuickChart; the logo is read from the website.
  try {
    var brand = 'https://quickchart.io/qr?size=480&margin=2&ecLevel=Q&dark=0d4a98&format=png' +
      '&centerImageUrl=' + encodeURIComponent(CONFIG.SITE_URL + 'assets/Logo/qr-mark.png') +
      '&centerImageSizeRatio=0.24&text=' + encodeURIComponent(link);
    var r = UrlFetchApp.fetch(brand, { muteHttpExceptions: true });
    if (r.getResponseCode() === 200 && String(r.getHeaders()['Content-Type'] || '').indexOf('image') === 0) return r.getBlob().setName('qr.png');
  } catch (e) {}
  return plainQrBlob_(link);
}

function plainQrBlob_(link) {
  try {
    var res = UrlFetchApp.fetch('https://api.qrserver.com/v1/create-qr-code/?size=360x360&margin=10&data=' + encodeURIComponent(link), { muteHttpExceptions: true });
    if (res.getResponseCode() === 200) return res.getBlob().setName('qr.png');
  } catch (e) {}
  return null;
}

function buildEmail_(kind, id, t) {
  var role = ROLE_INFO[t.role] || { label: t.role, color: '#0a7ab8' };
  var link = CONFIG.SITE_URL + 'register.html#ticket=' + id;
  var confirmed = t.status === 'confirmed';
  var headline, message, banner, bannerColor, subject;

  if (kind === 'received' && !confirmed) {
    subject = 'We received your registration';
    headline = 'Registration received';
    message = 'Thank you for registering. The organisers will review your registration and you will get another e-mail as soon as it is approved.';
    banner = 'Pending approval'; bannerColor = '#d97706';
  } else if (kind === 'rejected') {
    subject = 'Update on your registration';
    headline = 'Registration update';
    message = 'Thank you for your interest. Unfortunately we are unable to confirm your registration for this event. Please contact the organisers if you have any questions.';
    banner = 'Not approved'; bannerColor = '#dc2626';
  } else if (kind === 'approved') {
    subject = 'Your registration is approved';
    headline = 'You\u2019re in!';
    message = 'Good news \u2014 your registration has been approved. Show the QR code below at the registration desk on the event day.';
    banner = 'Confirmed'; bannerColor = '#059669';
  } else if (kind === 'reminder') {
    subject = 'Reminder';
    headline = 'See you soon!';
    message = 'This is a friendly reminder about the event. Please bring your QR ticket (below) and arrive a little early.';
    banner = 'Confirmed'; bannerColor = '#059669';
  } else {
    subject = 'Your ticket is ready';
    headline = 'You\u2019re registered!';
    message = 'Your registration is confirmed. Show the QR code below at the registration desk on the event day.';
    banner = 'Confirmed'; bannerColor = '#059669';
  }
  subject = subject + ' \u2014 ' + t.event_title;

  var showQr = confirmed && kind !== 'rejected';
  var qr = showQr ? qrBlob_(link) : null;

  var x = t.extra || {};
  var rows = [
    ['Date', formatDate_(t.event_date)], ['Time', t.event_time], ['Venue', t.venue], ['Role', role.label],
    ['Team', t.role === 'participant' ? x.team_name : ''],
    [t.role === 'participant' && x.team_name ? 'Team Leader' : 'Name', t.name],
    ['Debater 1', t.role === 'participant' ? x.debater_1_name : ''],
    ['Debater 2', t.role === 'participant' ? x.debater_2_name : ''],
    ['Representative', t.role === 'participant' ? x.rep_name : '']
  ].filter(function (r) { return r[1]; });
  var rowsHtml = rows.map(function (r) {
    return '<tr><td style="padding:6px 0;color:#6b7a8c;font-size:13px;width:90px">' + esc_(r[0]) + '</td><td style="padding:6px 0;color:#0f1b2d;font-size:14px;font-weight:600">' + esc_(r[1]) + '</td></tr>';
  }).join('');

  var qrHtml = '';
  if (showQr) {
    qrHtml = '<div style="text-align:center;margin:22px 0 6px">' +
      (qr ? '<img src="cid:qr" width="200" height="200" alt="Ticket QR code" style="border:1px solid #e3e9f0;border-radius:14px;padding:6px;background:#fff">' : '') +
      '<div style="margin-top:10px;font-size:11px;letter-spacing:.14em;color:#6b7a8c">TICKET CODE</div>' +
      '<div style="font-family:Consolas,Menlo,monospace;font-size:22px;font-weight:700;color:#0f1b2d;letter-spacing:.08em">' + esc_(t.short_code) + '</div></div>';
  }

  var html =
    '<div style="background:#eef2f7;padding:24px 12px;font-family:Segoe UI,Roboto,Arial,sans-serif">' +
    '<table role="presentation" align="center" width="100%" style="max-width:560px;margin:0 auto;background:#ffffff;border-radius:18px;overflow:hidden;border:1px solid #e3e9f0"><tr><td>' +
    '<div style="background:' + role.color + ';padding:26px 24px;text-align:center">' +
      '<div style="font-size:11px;letter-spacing:.18em;color:rgba(255,255,255,.85);font-weight:700">' + esc_(CONFIG.CLUB_NAME.toUpperCase()) + '</div>' +
      '<div style="font-size:22px;line-height:1.25;color:#ffffff;font-weight:800;margin-top:8px">' + esc_(t.event_title) + '</div></div>' +
    '<div style="padding:26px 24px 8px">' +
      '<div style="font-size:22px;font-weight:800;color:#0f1b2d">' + esc_(headline) + '</div>' +
      '<div style="display:inline-block;margin:12px 0 4px;padding:4px 12px;border-radius:999px;background:' + bannerColor + ';color:#fff;font-size:12px;font-weight:700">' + esc_(banner) + '</div>' +
      '<p style="font-size:15px;line-height:1.6;color:#3b4a5c;margin:12px 0 18px">Hi ' + esc_(t.name) + ',<br>' + esc_(message) + '</p>' +
      '<table role="presentation" width="100%" style="border-top:1px solid #e3e9f0;border-bottom:1px solid #e3e9f0;padding:8px 0;margin-bottom:6px">' + rowsHtml + '</table>' +
      qrHtml +
      '<div style="text-align:center;margin:22px 0 10px"><a href="' + esc_(link) + '" style="display:inline-block;background:#0a7ab8;color:#ffffff;text-decoration:none;font-weight:700;font-size:15px;padding:13px 26px;border-radius:12px">' + (showQr ? 'Open my ticket' : 'Check my registration') + '</a></div>' +
      '<p style="font-size:12px;line-height:1.6;color:#6b7a8c;text-align:center;margin:14px 0 4px">Keep this e-mail private \u2014 anyone with the ticket link can see your ticket.</p>' +
    '</div>' +
    '<div style="background:#f5f8fb;padding:14px 24px;text-align:center;font-size:12px;color:#8696a8">' + esc_(CONFIG.CLUB_NAME) + ' \u00b7 Bangladesh University of Business and Technology</div>' +
    '</td></tr></table></div>';

  var text = headline + '\n\nHi ' + t.name + ',\n' + message + '\n\n' +
    rows.map(function (r) { return r[0] + ': ' + r[1]; }).join('\n') +
    (showQr ? '\nTicket code: ' + t.short_code : '') + '\n\nYour ticket: ' + link + '\n\n' + CONFIG.CLUB_NAME;

  return { subject: subject, html: html, text: text, qr: qr };
}

function json_(obj) {
  return ContentService.createTextOutput(JSON.stringify(obj)).setMimeType(ContentService.MimeType.JSON);
}
