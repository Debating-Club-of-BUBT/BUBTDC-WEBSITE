import { getApp } from "https://www.gstatic.com/firebasejs/10.8.0/firebase-app.js";
import { getFirestore, collection, doc, addDoc, getDocs, writeBatch, serverTimestamp } from "https://www.gstatic.com/firebasejs/10.8.0/firebase-firestore.js";

const db = getFirestore(getApp()), $ = id => document.getElementById(id);
const toast = (m, t) => window.showToast ? window.showToast(m, t) : alert(m);
const esc = v => String(v ?? '').replace(/[&<>"']/g, c => `&#${c.charCodeAt(0)};`);
const link = v => /^https:\/\//i.test(v || '') ? esc(v) : '';
// name, label, type, required, shown on public card
const F = [['name','Full name','text',1,1],['student_id','Student ID','text',1,0],['department','Department','text',1,1],['intake','Intake','text',1,1],
  ['passing_year','Passing year','number',1,1],['club_role','Role in the club','text',0,1],['job_title','Current job title','text',0,1],['company','Company or institution','text',0,1],
  ['email','Email (only admins see this)','email',1,0],['phone','Phone (only admins see this)','tel',1,0],['facebook','Facebook link (https://)','url',0,1],['linkedin','LinkedIn link (https://)','url',0,1]];

function card(a) {
  const social = [['facebook','facebook-f','Facebook'],['linkedin','linkedin-in','LinkedIn']].map(([k,i,l]) => link(a[k]) ? `<a href="${link(a[k])}" target="_blank" rel="noopener noreferrer" aria-label="${l}"><i class="fa-brands fa-${i}"></i></a>` : '').join('');
  const work = [a.job_title, a.company].filter(Boolean).join(', ');
  return `<div class="committee-card"><div class="comm-img-wrap"><img src="${/^data:image\/jpeg;base64,/.test(a.photo) ? esc(a.photo) : ''}" class="img-cover" alt="${esc(a.name)}" loading="lazy"><div class="comm-badge">${esc(a.club_role || 'Alumni')}</div></div>
  <div class="comm-info"><div class="comm-name">${esc(a.name)}</div><div class="comm-dept">${esc(a.department)} • Intake ${esc(a.intake)}</div><p class="alumni-meta">Passed ${esc(a.passing_year)}${work ? `<br>${esc(work)}` : ''}</p></div>${social ? `<div class="comm-socials">${social}</div>` : ''}</div>`;
}

const style = document.createElement('style');
style.textContent = `.alumni-title{margin:12px 0 18px;color:var(--text-main)}.alumni-grid{display:grid;grid-template-columns:repeat(auto-fill,minmax(250px,1fr));gap:22px}.alumni-meta,.alumni-private,.alumni-empty{color:var(--text-muted);font-size:.85rem;margin-top:6px;overflow-wrap:anywhere}.alumni-tabs{display:flex;flex-wrap:wrap;gap:8px;margin:10px 0 16px}.alumni-form2{display:grid;grid-template-columns:repeat(auto-fit,minmax(190px,1fr));gap:0 14px}.alumni-form2>button,.alumni-form2>.wide{grid-column:1/-1}.alumni-form2 input{min-width:0;width:100%}#view-alumni .member-signin-shell{width:min(1180px,calc(100% - 2rem));max-width:none}#view-alumni .member-signin-form-wrap{max-width:620px;width:100%}.alumni-thumb{width:42px;height:42px;border-radius:50%;object-fit:cover;vertical-align:middle;margin-right:10px}`;
document.head.append(style);
const view = document.createElement('div');
view.id = 'view-alumni'; view.className = 'page-view';
const field = ([n,l,t,r]) => `<div class="form-group"><label class="form-label${r ? ' required-dot' : ''}" for="al-${n}">${l}</label><input class="form-input" id="al-${n}" name="${n}" type="${t}" ${r ? 'required' : ''} ${t === 'number' ? 'min="2000" max="2100"' : 'maxlength="200"'}></div>`;
view.innerHTML = `<section class="section-py"><div class="container-custom">
  <div class="member-signin-shell" role="region" aria-label="Alumni registration">
    <section class="member-signin-brand"><a class="member-signin-logo" href="#home" onclick="navigate('home');return false"><img alt="BUBTDC"></a>
      <div class="member-signin-brand-copy"><h2>Welcome back, alumni</h2><p>Once a debater, always part of the house. Register to join the BUBTDC Alumni Club.</p></div>
      <div class="member-signin-copyright">Debating Club of BUBT</div><div class="member-signin-orbit" aria-hidden="true"></div></section>
    <section class="member-signin-content"><div class="member-signin-form-wrap">
      <span class="member-signin-overline">Alumni portal</span><h2>Alumni registration</h2>
      <p class="member-signin-intro">Your card appears below after an admin approves it.</p>
      <form id="alumni-form" class="member-signin-form alumni-form2">${F.map(field).join('')}
        <div class="form-group wide"><label class="form-label required-dot" for="al-photo">Your photo</label><input class="form-input" id="al-photo" name="photo" type="file" accept="image/*" required></div>
        <button type="submit" class="btn-primary member-signin-submit">Send registration</button></form>
    </div></section></div>
  <h2 class="alumni-title">Our alumni</h2><div id="alumni-list" class="alumni-grid"></div></div></section>`;
const logo = document.querySelector('.member-signin-logo img');
if (logo) view.querySelector('.member-signin-logo img').src = logo.src;
($('view-committee') || document.body.lastElementChild).after(view);

async function loadPublic() {
  const box = $('alumni-list');
  try {
    const list = (await getDocs(collection(db, 'publicAlumni'))).docs.map(d => d.data()).sort((a, b) => b.passing_year - a.passing_year);
    box.innerHTML = list.map(card).join('') || '<p class="alumni-empty">No alumni profiles yet. Be the first to register.</p>';
  } catch { box.innerHTML = '<p class="alumni-empty">Could not load alumni. Please refresh the page.</p>'; }
}
loadPublic();

async function shrink(file) {
  const img = await createImageBitmap(file), s = Math.min(1, 640 / Math.max(img.width, img.height)), c = document.createElement('canvas');
  c.width = img.width * s; c.height = img.height * s;
  const x = c.getContext('2d'); x.fillStyle = '#fff'; x.fillRect(0, 0, c.width, c.height); x.drawImage(img, 0, 0, c.width, c.height);
  return c.toDataURL('image/jpeg', .78);
}
const form = $('alumni-form');
form.onsubmit = async e => {
  e.preventDefault();
  const btn = form.querySelector('[type=submit]'); btn.disabled = true;
  try {
    const data = Object.fromEntries(F.map(([n]) => [n, form.elements[n].value.trim()]));
    if ([data.facebook, data.linkedin].some(v => v && !link(v))) return toast('Links must start with https://', 'error');
    data.photo = await shrink(form.elements.photo.files[0]);
    await addDoc(collection(db, 'alumniApplications'), { ...data, status: 'Pending', created_at: serverTimestamp() });
    form.reset();
    toast('Registration sent. Your card will appear after admin approval.', 'success');
  } catch (err) { console.error(err); toast('Could not send. Check your photo and connection, then try again.', 'error'); }
  finally { btn.disabled = false; }
};

let apps = [];
const panel = $('admin-alumni-manager');
async function loadAdmin() {
  if (!$('alumni-rows')) shell();
  $('alumni-rows').innerHTML = '<tr><td colspan="6">Loading…</td></tr>';
  try { apps = (await getDocs(collection(db, 'alumniApplications'))).docs.map(d => ({ ...d.data(), id: d.id })); draw(); }
  catch (err) { console.error(err); $('alumni-rows').innerHTML = '<tr><td colspan="6">Could not load. Sign in as admin and publish the new firestore.rules.</td></tr>'; }
}
function shell() {
  panel.innerHTML = `<div class="form-card admin-member-table-card">
  <div class="admin-section-head admin-member-card-head"><div><h3>Alumni Members</h3><p>Review and manage alumni club applications and approved records.</p></div><span class="admin-badge"><i class="fa-solid fa-user-graduate"></i> Alumni registrations</span></div>
  <div class="admin-member-toolbar"><div class="admin-member-toolbar-main">
    <label class="admin-member-searchbox"><i class="fa-solid fa-magnifying-glass"></i><input type="search" id="alumni-search" aria-label="Search alumni" placeholder="Search by name, email, student ID, intake"></label>
    <select id="alumni-status" aria-label="Filter by status"><option value="all">All statuses</option><option>Approved</option><option selected>Pending</option><option>Rejected</option></select>
    <button type="button" class="admin-mini-secondary" data-tab="reload">Refresh</button></div>
    <div class="admin-member-utilities"><span class="admin-member-count"><i class="fa-solid fa-database"></i> <span id="alumni-count">0 records</span></span></div></div>
  <div class="table-responsive"><table><thead><tr><th>Alumni</th><th>Contact</th><th>Department</th><th>Work</th><th>Status</th><th>Actions</th></tr></thead><tbody id="alumni-rows"></tbody></table></div></div>`;
  $('alumni-search').oninput = $('alumni-status').onchange = draw;
}
function draw() {
  const q = $('alumni-search').value.trim().toLowerCase(), st = $('alumni-status').value;
  const rows = apps.filter(a => (st === 'all' || a.status === st) && [a.name, a.email, a.student_id, a.intake, a.department].join(' ').toLowerCase().includes(q))
    .sort((a, b) => (b.created_at?.seconds || 0) - (a.created_at?.seconds || 0));
  const btn = (a, act, label, cls) => `<button type="button" class="${cls}" data-act="${act}" data-id="${a.id}">${label}</button>`;
  $('alumni-count').textContent = `${rows.length} records`;
  $('alumni-rows').innerHTML = rows.map(a => `<tr><td><img class="alumni-thumb" alt="" src="${/^data:image\/jpeg;base64,/.test(a.photo) ? esc(a.photo) : ''}"><strong>${esc(a.name)}</strong><br>${esc(a.student_id)}</td>
    <td>${esc(a.email)}<br>${esc(a.phone)}</td><td>${esc(a.department)}<br>Intake ${esc(a.intake)}, ${esc(a.passing_year)}</td><td>${esc(a.job_title)}<br>${esc(a.company)}</td><td>${esc(a.status)}</td>
    <td>${a.status !== 'Approved' ? btn(a, 'Approved', 'Approve', 'admin-mini-primary') : ''} ${a.status !== 'Rejected' ? btn(a, 'Rejected', 'Reject', 'admin-mini-secondary') : ''} ${btn(a, 'delete', 'Delete', 'admin-mini-secondary')}</td></tr>`).join('') || '<tr><td colspan="6">No applications found.</td></tr>';
}
panel?.addEventListener('click', async e => {
  const b = e.target.closest('button'); if (!b) return;
  const { tab, act, id } = b.dataset;
  if (tab === 'reload') return loadAdmin();
  if (act === 'delete' && !confirm('Delete this alumni record permanently?')) return;
  const a = apps.find(x => x.id === id), batch = writeBatch(db), app = doc(db, 'alumniApplications', id), pub = doc(db, 'publicAlumni', id);
  b.disabled = true;
  if (act === 'Approved') batch.set(pub, Object.fromEntries([...F.filter(f => f[4]).map(f => f[0]), 'photo'].map(k => [k, a[k] || ''])));
  else batch.delete(pub);
  if (act === 'delete') batch.delete(app); else batch.update(app, { status: act });
  try { await batch.commit(); toast('Saved', 'success'); await loadAdmin(); loadPublic(); }
  catch (err) { console.error(err); toast('Could not save. Check admin access.', 'error'); b.disabled = false; }
});
document.addEventListener('click', e => { if (e.target.closest('[data-admin-panel="alumni"]')) loadAdmin(); });
