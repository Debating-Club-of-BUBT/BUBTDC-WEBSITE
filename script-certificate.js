// BUBTDC Certificate Generator (admin panel). A4 landscape, 300 DPI.
import { getApp } from "https://www.gstatic.com/firebasejs/10.8.0/firebase-app.js";
import { getFirestore, doc, setDoc, updateDoc } from "https://www.gstatic.com/firebasejs/10.8.0/firebase-firestore.js";

const root = document.getElementById('admin-certificate-manager');
const W = 3508, H = 2480, BLUE = '#1F5FA8', PURPLE = '#87449A', GREEN = '#8DC63F', INK = '#14213D';
const KEY = 'bubtdc_cert_assets_v2';
const toast = (m, t = 'success') => window.showToast?.(m, t);
const today = new Date().toLocaleDateString('en-CA', { timeZone: 'Asia/Dhaka' });
let store = {};
try { store = JSON.parse(localStorage.getItem(KEY)) || {}; } catch (_) {}
const signers = store.signers || [{ name: 'Chief Moderator', title: 'Debating Club of BUBT' }, { name: 'President', title: 'Debating Club of BUBT' }];
const images = {}, sigCache = new Map();
signers.forEach((x, i) => { x.sig ||= store['sig' + i]; });
let bulk = false, active = 0;
const one = ['Md. Example Student', '21225103001', 'CSE', '48', '1'];
const rows = [['Ayesha Rahman', '22235103012', 'CSE', '50', '2'], ['Tanvir Ahmed', '22235103013', 'CSE', '50', '1']];
const HEADS = ['Full Name', 'Student ID', 'Department', 'Intake', 'Section'];
const sigImage = src => {
  if (!src) return null;
  if (!sigCache.has(src)) { const im = new Image(); im.onload = () => draw(); im.src = src; sigCache.set(src, im); }
  const im = sigCache.get(src); return im.complete && im.width ? im : null;
};
const save = () => { try { localStorage.setItem(KEY, JSON.stringify({ ...store, signers })); } catch (_) {} };

const field = (id, label, value = '', type = 'text') => `<label>${label}<input id="cg-${id}" type="${type}" value="${value}"></label>`;
const select = (id, label, list) => `<label>${label}<select id="cg-${id}">${list.map(v => `<option>${v}</option>`).join('')}</select></label>`;
const file = (id, label) => `<label>${label}<input id="cg-${id}" type="file" accept="image/png,image/jpeg,image/webp"></label>`;

root.innerHTML = `<style>
#admin-certificate-manager [hidden]{display:none!important}
#admin-certificate-manager .cg{display:grid;grid-template-columns:minmax(0,1.15fr) minmax(0,1fr);gap:1.25rem;align-items:start}
#admin-certificate-manager .form-card{margin-bottom:1rem;display:grid;gap:.7rem}
#admin-certificate-manager label{display:grid;gap:.3rem;font-size:.75rem;color:var(--text-muted)}
#admin-certificate-manager :is(input,select,textarea){width:100%;padding:.6rem;border-radius:.5rem;border:1px solid rgba(128,128,128,.35);background:transparent;color:inherit;font:inherit}
#admin-certificate-manager option{color:#111}
#admin-certificate-manager .r{display:grid;grid-template-columns:repeat(auto-fit,minmax(130px,1fr));gap:.6rem}
#admin-certificate-manager button{padding:.65rem 1rem;border-radius:.5rem;border:1px solid ${BLUE};background:${BLUE};color:#fff;font-weight:600;cursor:pointer}
#admin-certificate-manager button.ghost{background:transparent;color:inherit}
#admin-certificate-manager .row{border:1px solid rgba(128,128,128,.35);border-radius:.6rem;padding:.7rem;margin-bottom:.6rem}
#admin-certificate-manager .row.on{border-color:${BLUE}}
#admin-certificate-manager .row header{display:flex;justify-content:space-between;margin-bottom:.5rem;color:${BLUE};font-weight:600;cursor:pointer}
#admin-certificate-manager .row button{padding:.2rem .6rem}
#admin-certificate-manager .info{display:grid;grid-template-columns:1fr 1fr;gap:.6rem}
#admin-certificate-manager .info label:first-child{grid-column:1/-1}
#admin-certificate-manager .cols{display:grid;grid-template-columns:2fr 1.4fr 1.1fr .7fr .7fr;gap:.4rem}
#admin-certificate-manager .logos{display:grid;grid-template-columns:repeat(3,1fr);gap:.6rem}
#admin-certificate-manager .logos .row{display:grid;gap:.5rem;align-content:start}
#admin-certificate-manager .up{display:block;text-align:center;cursor:pointer;border:1px solid rgba(128,128,128,.35);border-radius:.5rem;padding:.55rem}
#admin-certificate-manager .head{display:flex;justify-content:space-between;gap:.6rem;flex-wrap:wrap}
@media(max-width:600px){#admin-certificate-manager :is(.cols,.logos){grid-template-columns:1fr}}
#admin-certificate-manager canvas{width:100%;height:auto;background:#fff}
#admin-certificate-manager .side{position:sticky;top:6rem}
@media(max-width:1000px){#admin-certificate-manager .cg{grid-template-columns:1fr}#admin-certificate-manager .side{position:static}}
</style>
<div class="r" style="max-width:320px;margin:0 0 1rem auto"><button type="button" id="cg-tab-single">Single</button><button type="button" id="cg-tab-bulk" class="ghost">Bulk</button></div>
<div class="cg"><div>
<div class="form-card"><h3>Event & Certificate Details</h3>
 ${field('event', 'Event name', 'BUBT Intra-University Debate Championship 2026')}
 <div class="r">${select('type', 'Certificate For', ['Appreciation', 'Achievement', 'Participation', 'Excellence'])}
 ${select('role', 'Recipient Role', ['Participant', 'Champion', 'Runner-up', 'Best Speaker', 'Adjudicator', 'Organizer', 'Volunteer'])}
 ${field('date', 'Issue date', today, 'date')}</div>
 <label>Custom Statement (Optional, leave blank for auto-generated text)<textarea id="cg-custom" rows="3" placeholder="Override the recognition sentence if needed..."></textarea></label></div>
<div class="form-card" id="cg-single"><h3>Recipient Information</h3><div class="info">${HEADS.map((h, i) => `<label>${h}<input data-one="${i}"></label>`).join('')}</div></div>
<div class="form-card" id="cg-bulkbox" hidden><h3 id="cg-count"></h3>
 <div class="r"><button type="button" id="cg-csvbtn" class="ghost">Paste / Import CSV</button><button type="button" id="cg-add">+ Add row</button></div>
 <div id="cg-csv" hidden><textarea id="cg-paste" rows="5" placeholder="Name, Student ID, Department, Intake, Section"></textarea><input id="cg-csvfile" type="file" accept=".csv,.txt"><button type="button" id="cg-import">Import list</button></div>
 <div id="cg-rows"></div></div>
<div class="form-card"><h3>Logos & Branding</h3><div class="logos">
 <div class="row"><b>BUBT Logo</b><label class="up">Upload<input id="cg-bubt" type="file" accept="image/*" hidden></label></div>
 <div class="row"><b>Debating Club Logo</b><select id="cg-clubpick"><option value="assets/Logo/logo-512.png">Full logo</option><option value="assets/Logo/bubtdc-membership-logo.png">Membership logo</option></select><label class="up">Custom<input id="cg-club" type="file" accept="image/*" hidden></label></div>
 <div class="row"><b>Event Logo (Optional)</b><label class="up">Upload<input id="cg-elogo" type="file" accept="image/*" hidden></label></div>
 </div></div>
<div class="form-card"><div class="head"><h3>Signatories & Signatures (PNG)</h3><button type="button" id="cg-addsign">+ Add Signatory</button></div><div id="cg-signers"></div></div>
<div class="form-card"><h3>Verification</h3>
 
 <small>Download korle certificate register hoy. Preview-er QR tar age "not found" dekhabe.</small>
 <label>Revoke a certificate<input id="cg-revokeid" placeholder="BUBTDC-XXXXXXXXXXXX"></label><button type="button" id="cg-revoke" class="ghost">Revoke</button></div>
</div>
<div class="side form-card"><h3>Live Certificate Preview</h3><small>300 DPI A4 Landscape (3508 × 2480 px) · v3</small><canvas id="cg-canvas" width="${W}" height="${H}"></canvas>
 <div class="r"><button type="button" id="cg-jpg">Download JPG</button><button type="button" id="cg-pdf">Download PDF</button></div>
 <small id="cg-note"></small><small id="cg-status" role="status"></small></div></div>`;

const $ = id => root.querySelector('#cg-' + id);
const load = (key, src) => { if (!src) return; const im = new Image(); im.onload = () => { images[key] = im; draw(); }; im.src = src; };
load('club', store.club || 'assets/Logo/logo-512.png');
load('bubt', 'assets/Logo/bubt-logo.png');
['bubt', 'elogo'].forEach(k => load(k, store[k]));

function people() { return bulk ? rows : [one]; }

function renderRows() {
  $('count').textContent = `Bulk recipients (${rows.length})`;
  $('rows').innerHTML = rows.map((_, r) => `<div class="row${r === active ? ' on' : ''}"><header data-pick="${r}"><span>Recipient #${r + 1} ${r === active ? '(previewing)' : '- click to preview'}</span><button type="button" class="ghost" data-del="${r}" aria-label="Delete">✕</button></header><div class="cols">${HEADS.map((h, i) => `<input data-row="${r}" data-col="${i}" placeholder="${h}" aria-label="${h}">`).join('')}</div></div>`).join('');
  root.querySelectorAll('[data-row]').forEach(el => { el.value = rows[el.dataset.row][el.dataset.col] || ''; });
}
function renderSigners() {
  $('signers').innerHTML = signers.map((x, i) => `<div class="row"><header><span>Provider #${i + 1}</span><button type="button" class="ghost" data-unsign="${i}" aria-label="Delete"><i class="fa-solid fa-trash"></i></button></header><div class="r"><input data-sign="${i}" data-key="name" placeholder="Name"><input data-sign="${i}" data-key="title" placeholder="Designation"><label class="up">${x.sig ? 'Change Signature PNG' : 'Upload Signature PNG'}<input type="file" accept="image/png" data-sigfile="${i}" hidden></label></div></div>`).join('');
  root.querySelectorAll('[data-sign]').forEach(el => { el.value = signers[el.dataset.sign][el.dataset.key]; });
}
function setMode(next) {
  bulk = next; active = 0;
  $('single').hidden = bulk; $('bulkbox').hidden = !bulk;
  $('tab-single').className = bulk ? 'ghost' : ''; $('tab-bulk').className = bulk ? '' : 'ghost';
  renderRows(); labels(); draw();
}
function labels() {
  const n = rows.filter(p => p[0].trim()).length;
  $('tab-bulk').textContent = `Bulk (${rows.length})`;
  $('jpg').textContent = bulk ? `Bulk HQ JPGs (${n})` : 'Export HQ JPG';
  $('pdf').textContent = bulk ? 'Bulk Multi-Page PDF' : 'Export HQ PDF';
  $('note').textContent = bulk ? `Multi-Page PDF combines all ${n} certificates into a single print-ready file.` : '';
}
function importList(raw) {
  const list = raw.split(/\r?\n/).filter(l => l.trim()).map(l => { const v = l.split(l.includes('\t') ? '\t' : ',').map(x => x.trim().replace(/^"|"$/g, '')); return HEADS.map((_, i) => v[i] || ''); })
    .filter(p => !/^(full )?name$/i.test(p[0]));
  if (!list.length) return toast('List khali', 'error');
  if (rows.every(p => !p.join(''))) rows.length = 0;
  rows.push(...list); $('csv').hidden = true; $('paste').value = ''; setMode(true);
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
async function draw(p = people()[active] || one, canvas = $('canvas')) {
  const id = await certId(p);
  const c = canvas.getContext('2d');
  const [name, sid, dept, intake, section] = p.map(v => (v || '').trim());
  const type = $('type').value, role = $('role').value, event = $('event').value;
  const grey = '#5b6577', mid = W / 2;
  c.fillStyle = '#fff'; c.fillRect(0, 0, W, H);
  c.fillStyle = BLUE; c.fillRect(0, 0, W, 34); c.fillRect(0, H - 34, W, 34);
  c.strokeStyle = '#d5e3f3'; c.lineWidth = 6; c.strokeRect(110, 110, W - 220, H - 220);
  c.strokeStyle = BLUE; c.lineWidth = 4; c.strokeRect(138, 138, W - 276, H - 276);
  image(c, images.bubt, 220, 190, 420, 250);
  const club = images.club;
  if (club?.src.includes('logo-512')) c.drawImage(club, 60, 90, 392, 320, W - 640, 175, 380, 310);
  else image(c, club, W - 720, 190, 500, 280);
  image(c, images.elogo, 220, 460, 420, 220);
  text(c, 'BANGLADESH UNIVERSITY OF BUSINESS AND TECHNOLOGY', mid, 270, 62, { weight: 700, max: 2000 });
  text(c, 'DEBATING CLUB OF BUBT', mid, 362, 50, { weight: 700, color: BLUE });
  text(c, `CERTIFICATE OF ${type.toUpperCase()}`, mid, 610, 124, { weight: 800 });
  c.fillStyle = BLUE; c.fillRect(mid - 220, 655, 440, 10);
  text(c, 'THIS CERTIFICATE IS PROUDLY PRESENTED TO', mid, 765, 44, { color: grey });
  text(c, name || 'Recipient Name', mid, 915, 140, { weight: 800, color: '#123a6b' });
  c.fillStyle = '#d5e3f3'; c.fillRect(mid - 750, 965, 1500, 5);
  const meta = [['Student ID', sid], ['Department', dept], ['Intake', intake], ['Section', section]].filter(m => m[1]).map(m => m.join(': ')).join('   •   ');
  text(c, meta, mid, 1050, 42, { color: BLUE, weight: 700 });
  const statement = $('custom').value.trim() || `In sincere appreciation of active participation and enthusiastic engagement as ${/^[AEIOU]/.test(role) ? 'an' : 'a'} ${role} in “${event}”, organized by the Debating Club of BUBT.`;
  const lines = [''];
  c.font = '48px Inter, sans-serif';
  statement.split(/\s+/).forEach(word => {
    const next = (lines.at(-1) + ' ' + word).trim();
    if (c.measureText(next).width > 2600 && lines.at(-1)) lines.push(word); else lines[lines.length - 1] = next;
  });
  lines.slice(0, 3).forEach((l, i) => text(c, l, mid, 1160 + i * 70, 48, { color: grey }));
  const date = new Date($('date').value || today).toLocaleDateString('en-US', { day: 'numeric', month: 'long', year: 'numeric' });
  text(c, `Issued on ${date}`, mid, 1400, 40, { color: grey });
  if (window.qrcode) {
    const q = window.qrcode(0, 'M');
    q.addData(`${/^(localhost|127\.|$)/.test(location.hostname) ? 'https://bubtdcweb.vercel.app' : location.origin}/verify.html?id=${id}`); q.make();
    const n = q.getModuleCount(), cell = Math.floor(300 / n), x0 = (W - n * cell) / 2;
    c.fillStyle = INK;
    for (let r = 0; r < n; r++) for (let k = 0; k < n; k++) if (q.isDark(r, k)) c.fillRect(x0 + k * cell, 1460 + r * cell, cell, cell);
    text(c, 'SCAN TO VERIFY', mid, 1810, 34, { color: grey, weight: 700 });
    text(c, id, mid, 1860, 30, { color: grey });
  }
  const xs = [[1000], [1000, 2508], [700, 1754, 2808], [560, 1355, 2150, 2950]][signers.length - 1] || [];
  signers.forEach((x, i) => {
    image(c, sigImage(x.sig), xs[i] - 300, 1900, 600, 190);
    c.fillStyle = INK; c.fillRect(xs[i] - 300, 2100, 600, 4);
    text(c, x.name, xs[i], 2170, 46, { weight: 700, max: 700 });
    text(c, x.title, xs[i], 2230, 36, { color: grey, max: 700 });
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
  const jpegs = []; let failed = '';
  try {
    await document.fonts.ready;
    for (const [i, p] of list.entries()) {
      $('status').textContent = `Generating ${i + 1} / ${list.length}...`;
      const { id, record } = await draw(p, off);
      await setDoc(doc(getFirestore(getApp()), 'certificates', id), record, { merge: true }).catch(e => { failed = e.code || e.message; });
      const blob = await new Promise(r => off.toBlob(r, 'image/jpeg', .94));
      if (kind === 'jpg') download(blob, `${p[0]} - ${id}.jpg`);
      else jpegs.push(new Uint8Array(await blob.arrayBuffer()));
    }
    if (kind === 'pdf') download(makePdf(jpegs), 'BUBTDC-certificates.pdf');
    $('status').textContent = failed ? `Download hoyeche, kintu QR register hoyni (${failed}). firestore.rules publish kore abar download korun.` : `${list.length} certificate ready.`;
  } catch (e) {
    console.error(e);
    $('status').textContent = 'Export hoyni: ' + e.message;
  } finally { buttons.forEach(b => b.disabled = false); }
}

const readFile = (f, done, asText) => { const r = new FileReader(); r.onload = () => done(r.result); asText ? r.readAsText(f) : r.readAsDataURL(f); };
root.addEventListener('input', e => {
  const t = e.target, d = t.dataset, f = t.files?.[0];
  if (t.id === 'cg-clubpick') { delete store.club; save(); return load('club', t.value); }
  if (t.id === 'cg-paste' || t.id === 'cg-revokeid') return;
  if (f) {
    if (t.id === 'cg-csvfile') return readFile(f, importList, true);
    return readFile(f, url => {
      if (d.sigfile) { signers[d.sigfile].sig = url; renderSigners(); } else { const key = t.id.slice(3); store[key] = url; load(key, url); }
      save(); draw();
    });
  }
  if (d.one) one[d.one] = t.value;
  if (d.row) { rows[d.row][d.col] = t.value; active = +d.row; labels(); }
  if (d.sign) { signers[d.sign][d.key] = t.value; save(); }
  draw();
});
root.addEventListener('click', async e => {
  const b = e.target.closest('button'), head = e.target.closest('[data-pick]');
  if (b?.dataset.del) { rows.splice(b.dataset.del, 1); if (!rows.length) rows.push(['', '', '', '', '']); active = 0; }
  else if (b?.dataset.unsign) { signers.splice(b.dataset.unsign, 1); save(); renderSigners(); }
  else if (head) active = +head.dataset.pick;
  else if (b?.id === 'cg-add') active = rows.push(['', '', '', '', '']) - 1;
  else if (b?.id === 'cg-addsign') { if (signers.length >= 4) return toast('Sorbochcho 4 jon', 'error'); signers.push({ name: '', title: '' }); save(); renderSigners(); }
  else if (b?.id === 'cg-tab-single' || b?.id === 'cg-tab-bulk') return setMode(b.id === 'cg-tab-bulk');
  else if (b?.id === 'cg-csvbtn') return void ($('csv').hidden = !$('csv').hidden);
  else if (b?.id === 'cg-import') return importList($('paste').value);
  else if (b?.id === 'cg-revoke') {
    const id = $('revokeid').value.trim().toUpperCase();
    if (!id || b.dataset.sure !== id) { b.dataset.sure = id; b.textContent = 'Click again to revoke'; return; }
    try { await updateDoc(doc(getFirestore(getApp()), 'certificates', id), { revoked: true }); toast('Certificate revoked'); }
    catch (err) { toast('Revoke hoyni: ' + (err.code || err.message), 'error'); }
    b.textContent = 'Revoke'; delete b.dataset.sure; return;
  } else return;
  renderRows(); labels(); draw();
});
$('jpg').onclick = () => exportAll('jpg');
$('pdf').onclick = () => exportAll('pdf');
one.forEach((v, i) => { root.querySelector(`[data-one="${i}"]`).value = v; });
renderSigners(); renderRows(); labels();
document.head.insertAdjacentHTML('beforeend', '<link rel="stylesheet" href="https://fonts.googleapis.com/css2?family=Inter:wght@400;700;800&display=swap">');
document.fonts.load('800 100px Inter').finally(() => draw());
document.addEventListener('click', e => { if (e.target.closest?.('[data-admin-panel="certificates"]')) draw(); });
