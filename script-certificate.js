// BUBTDC Certificate Generator (admin panel). A4 landscape, 300 DPI.
import { getApp } from "https://www.gstatic.com/firebasejs/10.8.0/firebase-app.js";
import { getFirestore, doc, setDoc } from "https://www.gstatic.com/firebasejs/10.8.0/firebase-firestore.js";

const root = document.getElementById('admin-certificate-manager');
const W = 3508, H = 2480, BLUE = '#1F5FA8', PURPLE = '#87449A', GREEN = '#8DC63F', INK = '#14213D';
const KEY = 'bubtdc_cert_assets_v1';
const toast = (m, t = 'success') => window.showToast?.(m, t);
const today = new Date().toLocaleDateString('en-CA', { timeZone: 'Asia/Dhaka' });
let store = {};
try { store = JSON.parse(localStorage.getItem(KEY)) || {}; } catch (_) {}
const signers = store.signers || [{ name: '', title: 'Moderator' }, { name: '', title: 'President' }];
const images = {};
const save = () => { try { localStorage.setItem(KEY, JSON.stringify({ ...store, signers })); } catch (_) {} };

const field = (id, label, value = '', type = 'text') => `<label>${label}<input id="cg-${id}" type="${type}" value="${value}"></label>`;
const select = (id, label, list) => `<label>${label}<select id="cg-${id}">${list.map(v => `<option>${v}</option>`).join('')}</select></label>`;
const file = (id, label) => `<label>${label}<input id="cg-${id}" type="file" accept="image/png,image/jpeg,image/webp"></label>`;

root.innerHTML = `<style>
#admin-certificate-manager [hidden]{display:none!important}
#admin-certificate-manager .cg{display:grid;grid-template-columns:minmax(0,1fr) minmax(0,1.1fr);gap:1.25rem;align-items:start}
#admin-certificate-manager .form-card{margin-bottom:1rem;display:grid;gap:.7rem}
#admin-certificate-manager label{display:grid;gap:.3rem;font-size:.75rem;color:var(--text-muted)}
#admin-certificate-manager :is(input,select,textarea){width:100%;padding:.6rem;border-radius:.5rem;border:1px solid rgba(128,128,128,.35);background:transparent;color:inherit;font:inherit}
#admin-certificate-manager option{color:#111}
#admin-certificate-manager .r{display:grid;grid-template-columns:repeat(auto-fit,minmax(130px,1fr));gap:.6rem}
#admin-certificate-manager button{padding:.65rem 1rem;border-radius:.5rem;border:1px solid ${BLUE};background:${BLUE};color:#fff;font-weight:600;cursor:pointer}
#admin-certificate-manager canvas{width:100%;height:auto;background:#fff}
#admin-certificate-manager .side{position:sticky;top:6rem}
@media(max-width:1000px){#admin-certificate-manager .cg{grid-template-columns:1fr}#admin-certificate-manager .side{position:static}}
</style>
<div class="cg"><div>
<div class="form-card"><h3>Event details</h3>
 ${field('event', 'Event name', 'BUBT Intra-University Debate Championship 2026')}
 <div class="r">${select('type', 'Certificate of', ['Appreciation', 'Achievement', 'Participation', 'Excellence'])}
 ${select('role', 'Role', ['Participant', 'Champion', 'Runner-up', 'Best Speaker', 'Adjudicator', 'Organizer', 'Volunteer'])}
 ${field('date', 'Issue date', today, 'date')}</div>
 <label>Custom statement (optional)<textarea id="cg-custom" rows="2"></textarea></label></div>
<div class="form-card"><h3>Recipients</h3>
 <div class="r">${select('mode', 'Mode', ['Single', 'Bulk'])}</div>
 <div id="cg-single" class="r">${field('name', 'Full name', 'Recipient Name')}${field('sid', 'Student ID')}${field('dept', 'Department')}${field('intake', 'Intake')}${field('section', 'Section')}</div>
 <label id="cg-bulkbox" hidden>One person per line: Name, ID, Department, Intake, Section (Excel theke paste kora jabe)<textarea id="cg-bulk" rows="6"></textarea></label></div>
<div class="form-card"><h3>Logos & signatures</h3>
 <div class="r">${file('bubt', 'BUBT logo')}${file('elogo', 'Event logo (optional)')}</div>
 ${signers.map((s, i) => `<div class="r">${field('sn' + i, 'Signatory name', '')}${field('st' + i, 'Designation', '')}${file('sig' + i, 'Signature PNG')}</div>`).join('')}
 <label><span><input id="cg-qr" type="checkbox" checked style="width:auto"> QR verification</span></label></div>
</div>
<div class="side form-card"><canvas id="cg-canvas" width="${W}" height="${H}"></canvas>
 <div class="r"><button type="button" id="cg-jpg">Download JPG</button><button type="button" id="cg-pdf">Download PDF</button></div>
 <small id="cg-status" role="status"></small></div></div>`;

const $ = id => root.querySelector('#cg-' + id);
signers.forEach((s, i) => { $('sn' + i).value = s.name; $('st' + i).value = s.title; });

const load = (key, src) => { if (!src) return; const im = new Image(); im.onload = () => { images[key] = im; draw(); }; im.src = src; };
load('club', 'assets/Logo/logo-512.png');
['bubt', 'sig0', 'sig1'].forEach(k => load(k, store[k]));

function people() {
  if ($('mode').value === 'Single') return [['name', 'sid', 'dept', 'intake', 'section'].map(k => $(k).value.trim())];
  return $('bulk').value.split('\n').filter(l => l.trim()).map(l => l.split(l.includes('\t') ? '\t' : ',').map(v => v.trim()));
}

async function certId(p) {
  const raw = [$('event').value, $('type').value, $('role').value, $('date').value, ...p].join('|');
  const hash = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(raw));
  return 'BUBTDC-' + [...new Uint8Array(hash)].slice(0, 6).map(b => b.toString(16).padStart(2, '0')).join('').toUpperCase();
}

function text(c, str, x, y, size, { color = INK, weight = 400, font = 'Inter, sans-serif', max = 2900 } = {}) {
  c.font = `${weight} ${size}px ${font}`;
  while (c.measureText(str).width > max && size > 20) c.font = `${weight} ${size -= 4}px ${font}`;
  c.fillStyle = color; c.textAlign = 'center'; c.fillText(str, x, y);
}
function image(c, im, x, y, w, h) {
  if (!im) return;
  const s = Math.min(w / im.width, h / im.height);
  c.drawImage(im, x + (w - im.width * s) / 2, y + (h - im.height * s) / 2, im.width * s, im.height * s);
}
// The open book from the club logo, spread across the foot of the page.
function pages(c) {
  [[PURPLE, 0, 1754], [BLUE, 80, 1250], [GREEN, 150, 640]].forEach(([color, lift, reach]) => {
    c.fillStyle = color;
    [-1, 1].forEach(side => {
      const X = d => W / 2 + side * d;
      c.beginPath(); c.moveTo(X(14), H - 40 - lift);
      c.bezierCurveTo(X(reach * .3), H - 190 - lift * 1.5, X(reach * .65), H - 90 - lift, X(reach), H - 230 - lift);
      c.lineTo(X(reach), H - 150 - lift);
      c.bezierCurveTo(X(reach * .65), H - 20 - lift, X(reach * .3), H - 110 - lift * 1.3, X(14), H + 20 - lift);
      c.fill();
    });
  });
}

async function draw(p = people()[0] || ['Recipient Name'], canvas = $('canvas')) {
  const id = await certId(p);
  const c = canvas.getContext('2d');
  const [name, sid, dept, intake, section] = p;
  const type = $('type').value, role = $('role').value, event = $('event').value;
  const serif = '"Cormorant Garamond", Georgia, serif';
  c.fillStyle = '#fff'; c.fillRect(0, 0, W, H);
  pages(c);
  c.strokeStyle = BLUE; c.lineWidth = 6; c.strokeRect(80, 80, W - 160, H - 160);
  image(c, images.bubt, 180, 170, 420, 300);
  image(c, images.elogo, W - 600, 170, 420, 300);
  image(c, images.club, W / 2 - 230, 90, 460, 440);
  text(c, 'Bangladesh University of Business and Technology', W / 2, 590, 62, { weight: 600 });
  text(c, `Certificate of ${type}`, W / 2, 790, 170, { font: serif, weight: 700, color: BLUE });
  text(c, 'This certificate is proudly presented to', W / 2, 915, 52, { color: '#566' });
  text(c, name || 'Recipient Name', W / 2, 1120, 190, { font: serif, weight: 700 });
  c.fillStyle = GREEN; c.fillRect(W / 2 - 350, 1165, 700, 10);
  const meta = [['ID', sid], ['Department', dept], ['Intake', intake], ['Section', section]].filter(m => m[1]).map(m => m.join(': ')).join('     ');
  text(c, meta, W / 2, 1260, 46, { color: PURPLE, weight: 600 });
  const statement = $('custom').value.trim() || `For outstanding contribution as ${role} in “${event}”, organized by the Debating Club of BUBT.`;
  const lines = [''];
  c.font = '54px Inter, sans-serif';
  statement.split(/\s+/).forEach(word => {
    const next = (lines.at(-1) + ' ' + word).trim();
    if (c.measureText(next).width > 2400 && lines.at(-1)) lines.push(word); else lines[lines.length - 1] = next;
  });
  lines.slice(0, 4).forEach((l, i) => text(c, l, W / 2, 1380 + i * 82, 54, { color: '#334' }));
  const date = new Date($('date').value || today).toLocaleDateString('en-GB', { day: 'numeric', month: 'long', year: 'numeric' });
  text(c, `Issued on ${date}`, W / 2, 1720, 42, { color: '#566' });
  if ($('qr').checked && window.qrcode) {
    const q = window.qrcode(0, 'M');
    q.addData(`${location.origin}/verify.html?id=${id}`); q.make();
    const n = q.getModuleCount(), cell = Math.floor(260 / n), x0 = (W - n * cell) / 2;
    c.fillStyle = INK;
    for (let r = 0; r < n; r++) for (let k = 0; k < n; k++) if (q.isDark(r, k)) c.fillRect(x0 + k * cell, 1780 + r * cell, cell, cell);
    text(c, id, W / 2, 2095, 34, { color: '#566' });
  }
  signers.forEach((s, i) => {
    const x = i ? W - 800 : 800;
    image(c, images['sig' + i], x - 300, 1720, 600, 210);
    c.fillStyle = INK; c.fillRect(x - 350, 1940, 700, 4);
    text(c, s.name, x, 2010, 48, { weight: 700, max: 800 });
    text(c, s.title + ', Debating Club of BUBT', x, 2072, 38, { color: '#566', max: 800 });
  });
  return { id, record: { name, studentId: sid || '', event, type, role, date: $('date').value } };
}

// Minimal PDF writer: one full-page A4 JPEG per page.
function makePdf(jpegs) {
  const parts = [], offsets = []; let size = 0;
  const push = d => { const b = typeof d === 'string' ? new TextEncoder().encode(d) : d; parts.push(b); size += b.length; };
  const obj = (n, body, stream) => {
    offsets[n] = size; push(`${n} 0 obj\n${body}\n`);
    if (stream) { push('stream\n'); push(stream); push('\nendstream\n'); }
    push('endobj\n');
  };
  push('%PDF-1.4\n');
  obj(1, '<</Type/Catalog/Pages 2 0 R>>');
  obj(2, `<</Type/Pages/Count ${jpegs.length}/Kids[${jpegs.map((_, i) => `${3 + i * 3} 0 R`).join(' ')}]>>`);
  jpegs.forEach((jpg, i) => {
    const n = 3 + i * 3, draw = 'q 841.89 0 0 595.28 0 0 cm /I Do Q';
    obj(n, `<</Type/Page/Parent 2 0 R/MediaBox[0 0 841.89 595.28]/Resources<</XObject<</I ${n + 2} 0 R>>>>/Contents ${n + 1} 0 R>>`);
    obj(n + 1, `<</Length ${draw.length}>>`, draw);
    obj(n + 2, `<</Type/XObject/Subtype/Image/Width ${W}/Height ${H}/ColorSpace/DeviceRGB/BitsPerComponent 8/Filter/DCTDecode/Length ${jpg.length}>>`, jpg);
  });
  const xref = size, total = offsets.length;
  push(`xref\n0 ${total}\n0000000000 65535 f \n${offsets.slice(1).map(o => String(o).padStart(10, '0') + ' 00000 n \n').join('')}trailer\n<</Size ${total}/Root 1 0 R>>\nstartxref\n${xref}\n%%EOF`);
  return new Blob(parts, { type: 'application/pdf' });
}
function download(blob, name) {
  const a = Object.assign(document.createElement('a'), { href: URL.createObjectURL(blob), download: name });
  a.click(); setTimeout(() => URL.revokeObjectURL(a.href), 30000);
}

async function exportAll(kind) {
  const list = people().filter(p => p[0]);
  if (!list.length) return toast('Recipient name din', 'error');
  const buttons = [$('jpg'), $('pdf')]; buttons.forEach(b => b.disabled = true);
  const off = Object.assign(document.createElement('canvas'), { width: W, height: H });
  const jpegs = [];
  try {
    await document.fonts.ready;
    for (const [i, p] of list.entries()) {
      $('status').textContent = `Generating ${i + 1} / ${list.length}...`;
      const { id, record } = await draw(p, off);
      if ($('qr').checked) await setDoc(doc(getFirestore(getApp()), 'certificates', id), record);
      const blob = await new Promise(r => off.toBlob(r, 'image/jpeg', .94));
      if (kind === 'jpg') download(blob, `${p[0]} - ${id}.jpg`);
      else jpegs.push(new Uint8Array(await blob.arrayBuffer()));
    }
    if (kind === 'pdf') download(makePdf(jpegs), 'BUBTDC-certificates.pdf');
    $('status').textContent = `${list.length} certificate ready.`;
  } catch (e) {
    console.error(e);
    $('status').textContent = e.code === 'permission-denied'
      ? 'QR record save hoyni: notun firestore.rules publish korun, othoba QR verification off korun.'
      : 'Export hoyni: ' + e.message;
  } finally { buttons.forEach(b => b.disabled = false); }
}

root.addEventListener('input', e => {
  signers.forEach((s, i) => { s.name = $('sn' + i).value; s.title = $('st' + i).value; });
  const bulk = $('mode').value === 'Bulk';
  $('single').hidden = bulk; $('single').style.display = bulk ? 'none' : ''; $('bulkbox').hidden = !bulk;
  const f = e.target.files?.[0];
  if (f) {
    const key = e.target.id.slice(3), reader = new FileReader();
    reader.onload = () => { store[key] = reader.result; save(); load(key, reader.result); };
    reader.readAsDataURL(f);
  } else { save(); draw(); }
});
$('jpg').onclick = () => exportAll('jpg');
$('pdf').onclick = () => exportAll('pdf');
document.head.insertAdjacentHTML('beforeend', '<link rel="stylesheet" href="https://fonts.googleapis.com/css2?family=Cormorant+Garamond:wght@700&display=swap">');
document.fonts.load('700 100px "Cormorant Garamond"').finally(() => draw());
document.addEventListener('click', e => { if (e.target.closest?.('[data-admin-panel="certificates"]')) draw(); });
