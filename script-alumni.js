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

const view = document.createElement('div');
view.id = 'view-alumni'; view.className = 'page-view';
view.innerHTML = `<section class="section-py"><div class="container-custom">
  <div class="alumni-hero"><h1>BUBTDC Alumni Club</h1><p>Once a debater, always part of the house. Register to join our alumni club.</p>
  <button type="button" id="alumni-open">Register as alumni</button></div>
  <form id="alumni-form" hidden>${F.map(([n,l,t,r]) => `<label>${l}${r ? ' *' : ''}<input name="${n}" type="${t}" ${r ? 'required' : ''} ${t === 'number' ? 'min="2000" max="2100"' : 'maxlength="200"'}></label>`).join('')}
  <label>Your photo *<input name="photo" type="file" accept="image/*" required></label><button type="submit">Send registration</button></form>
  <h2 class="alumni-title">Our alumni</h2><div id="alumni-list" class="alumni-grid"></div></div></section>`;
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
$('alumni-open').onclick = () => { form.hidden = !form.hidden; };
form.onsubmit = async e => {
  e.preventDefault();
  const btn = form.querySelector('[type=submit]'); btn.disabled = true;
  try {
    const data = Object.fromEntries(F.map(([n]) => [n, form.elements[n].value.trim()]));
    if ([data.facebook, data.linkedin].some(v => v && !link(v))) return toast('Links must start with https://', 'error');
    data.photo = await shrink(form.elements.photo.files[0]);
    await addDoc(collection(db, 'alumniApplications'), { ...data, status: 'Pending', created_at: serverTimestamp() });
    form.reset(); form.hidden = true;
    toast('Registration sent. Your card will appear after admin approval.', 'success');
  } catch (err) { console.error(err); toast('Could not send. Check your photo and connection, then try again.', 'error'); }
  finally { btn.disabled = false; }
};

let apps = [], filter = 'Pending';
const panel = $('admin-alumni-manager');
async function loadAdmin() {
  panel.innerHTML = '<p>Loading…</p>';
  try { apps = (await getDocs(collection(db, 'alumniApplications'))).docs.map(d => ({ ...d.data(), id: d.id })); draw(); }
  catch (err) { console.error(err); panel.innerHTML = '<p>Could not load. Sign in as admin and publish the new firestore.rules.</p>'; }
}
function draw() {
  const rows = apps.filter(a => a.status === filter).sort((a, b) => (b.created_at?.seconds || 0) - (a.created_at?.seconds || 0));
  panel.innerHTML = `<div class="alumni-tabs">${['Pending','Approved','Rejected'].map(s => `<button type="button" data-tab="${s}" class="${s === filter ? 'on' : ''}">${s} (${apps.filter(a => a.status === s).length})</button>`).join('')}<button type="button" data-tab="reload">Refresh</button></div>
  <div class="alumni-grid">${rows.map(a => `<div>${card(a)}<p class="alumni-private">ID ${esc(a.student_id)}<br>${esc(a.email)}<br>${esc(a.phone)}</p><div class="alumni-tabs">${a.status !== 'Approved' ? `<button type="button" data-act="Approved" data-id="${a.id}" class="on">Approve</button>` : ''}${a.status !== 'Rejected' ? `<button type="button" data-act="Rejected" data-id="${a.id}">Reject</button>` : ''}<button type="button" data-act="delete" data-id="${a.id}">Delete</button></div></div>`).join('') || `<p class="alumni-empty">No ${filter.toLowerCase()} applications.</p>`}</div>`;
}
panel?.addEventListener('click', async e => {
  const b = e.target.closest('button'); if (!b) return;
  const { tab, act, id } = b.dataset;
  if (tab) { if (tab === 'reload') return loadAdmin(); filter = tab; return draw(); }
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
