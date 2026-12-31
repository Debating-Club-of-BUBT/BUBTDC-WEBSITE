import { getApp } from "https://www.gstatic.com/firebasejs/10.8.0/firebase-app.js";
import { getFirestore, collection, doc, addDoc, getDocs, writeBatch, serverTimestamp, updateDoc, deleteDoc } from "https://www.gstatic.com/firebasejs/10.8.0/firebase-firestore.js";

const db = getFirestore(getApp()), $ = id => document.getElementById(id);
const toast = (m, t) => window.showToast ? window.showToast(m, t) : alert(m);
const esc = v => String(v ?? '').replace(/[&<>"']/g, c => `&#${c.charCodeAt(0)};`);
const safeLink = v => /^https:\/\//i.test(v || '') ? esc(v) : '';
const F = [
  ['name','Full name','text',1,1], ['student_id','Student ID','text',1,0],
  ['department','Department','text',1,1], ['intake','Intake','text',1,1],
  ['passing_year','Passing year','number',1,1], ['club_role','Role in the club','text',0,1],
  ['job_title','Current job title','text',0,1], ['company','Company or institution','text',0,1],
  ['email','Email','email',1,0], ['phone','Phone','tel',1,0],
  ['facebook','Facebook link','url',0,1], ['linkedin','LinkedIn link','url',0,1]
];
const publicFields = F.filter(f => f[4]).map(f => f[0]).concat('photo');
const DEPARTMENTS = ['CSE','EEE','Accounting','Finance','Management','Marketing','Civil Engineering','Textile Engineering','Mathematics & Statistics','English','Economics','Law & Justice','Data Science & Engineering'];
const DEPARTMENT_LABELS = {CSE:'Computer Science & Engineering (CSE)',EEE:'Electrical & Electronics Engineering (EEE)','Data Science & Engineering':'Data Science & Engineering (DSE)'};

function publicCard(a) {
  const socials = [['facebook','facebook-f','Facebook'],['linkedin','linkedin-in','LinkedIn']]
    .map(([k,i,l]) => safeLink(a[k]) ? `<a href="${safeLink(a[k])}" target="_blank" rel="noopener noreferrer" aria-label="${l}"><i class="fa-brands fa-${i}"></i></a>` : '').join('');
  const work = [a.job_title, a.company].filter(Boolean).join(' · ');
  return `<article class="alumni-profile-card">
    <div class="alumni-profile-cover"><span class="alumni-year-tag">CLASS OF ${esc(a.passing_year || '—')}</span></div>
    <div class="alumni-profile-main">
      <img class="alumni-profile-photo" src="${/^data:image\/jpeg;base64,/.test(a.photo || '') ? esc(a.photo) : ''}" alt="${esc(a.name)}" loading="lazy">
      <div class="alumni-profile-copy"><span class="alumni-profile-kicker">${esc(a.club_role || 'BUBTDC ALUMNI')}</span>
        <h3>${esc(a.name)}</h3><p class="alumni-profile-study">${esc(a.department)} · Intake ${esc(a.intake)}</p>
        ${work ? `<p class="alumni-profile-work"><i class="fa-solid fa-briefcase"></i> ${esc(work)}</p>` : ''}
      </div>
      ${socials ? `<div class="alumni-profile-social">${socials}</div>` : ''}
    </div>
  </article>`;
}

const style = document.createElement('style');
style.textContent = `
#view-alumni .alumni-network-head{position:relative;overflow:hidden;border:1px solid rgba(34,193,238,.2);border-radius:24px;padding:clamp(25px,5vw,56px);margin:10px 0 34px;background:radial-gradient(circle at 85% 15%,rgba(0,180,225,.17),transparent 32%),linear-gradient(135deg,#101b2d,#0b1220 65%,#10283a);color:#f8fbff}
#view-alumni .alumni-network-head:after{content:"";position:absolute;width:240px;height:240px;border:1px solid rgba(34,193,238,.15);border-radius:50%;right:-65px;bottom:-145px;box-shadow:0 0 0 28px rgba(34,193,238,.025),0 0 0 58px rgba(34,193,238,.02)}
#view-alumni .alumni-eyebrow{color:#20c5ef;font-size:.76rem;font-weight:800;letter-spacing:.16em;text-transform:uppercase}
#view-alumni .alumni-network-head h2{font-size:clamp(2rem,4.4vw,3.6rem);line-height:1.08;max-width:760px;margin:13px 0;color:#fff}
#view-alumni .alumni-network-head p{max-width:720px;color:#a9bbd0;font-size:1.02rem;line-height:1.7;margin:0}
#view-alumni .alumni-network-stats{display:flex;flex-wrap:wrap;gap:12px;margin-top:25px}
#view-alumni .alumni-network-stat{padding:11px 16px;border:1px solid rgba(148,181,208,.2);border-radius:12px;background:rgba(4,12,24,.35);color:#d9e7f4;font-size:.84rem}
#view-alumni .alumni-network-stat strong{color:#24c5ef;font-size:1.1rem;margin-right:5px}
#view-alumni .alumni-register-shell{display:grid;grid-template-columns:minmax(220px,.75fr) minmax(0,1.5fr);gap:26px;padding:25px;border:1px solid var(--border-color,rgba(130,150,180,.2));border-radius:20px;background:var(--card-bg,rgba(15,23,42,.65));margin-bottom:42px}
#view-alumni .alumni-register-intro{padding:25px;border-radius:16px;background:linear-gradient(145deg,#102c42,#101a2a);color:#fff;display:flex;flex-direction:column;justify-content:space-between;min-height:260px}
#view-alumni .alumni-register-intro i{font-size:2rem;color:#24c5ef}
#view-alumni .alumni-register-intro h3{font-size:1.45rem;margin:25px 0 8px;color:#fff}
#view-alumni .alumni-register-intro p{color:#b5c6d7;line-height:1.65;font-size:.9rem}
#view-alumni .alumni-form2{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:0 14px}
#view-alumni .alumni-form2>.wide,#view-alumni .alumni-form2>button{grid-column:1/-1}
#view-alumni .alumni-form2 input{width:100%;min-width:0}
#view-alumni .alumni-directory-head{display:flex;align-items:end;justify-content:space-between;gap:16px;margin:0 0 18px}
#view-alumni .alumni-directory-head h2{font-size:clamp(1.65rem,3vw,2.3rem);margin:0;color:var(--text-main)}
#view-alumni .alumni-directory-head p{color:var(--text-muted);margin:6px 0 0}
#view-alumni .alumni-directory-tools{display:flex;gap:10px;margin-bottom:20px}
#view-alumni .alumni-directory-tools input{width:min(100%,420px);border:1px solid var(--border-color,rgba(130,150,180,.25));border-radius:12px;padding:12px 15px;background:var(--card-bg,transparent);color:var(--text-main)}
#view-alumni .alumni-grid{display:grid;grid-template-columns:repeat(auto-fill,minmax(245px,1fr));gap:20px}
#view-alumni .alumni-profile-card{overflow:hidden;border:1px solid var(--border-color,rgba(130,150,180,.2));border-radius:17px;background:var(--card-bg,rgba(15,23,42,.6));transition:transform .2s ease,border-color .2s ease,box-shadow .2s ease}
#view-alumni .alumni-profile-card:hover{transform:translateY(-4px);border-color:rgba(20,180,225,.55);box-shadow:0 14px 35px rgba(0,0,0,.12)}
#view-alumni .alumni-profile-cover{height:76px;background:linear-gradient(115deg,#07334a,#087a9a 58%,#13b8d8);position:relative}
#view-alumni .alumni-year-tag{position:absolute;right:12px;top:12px;border:1px solid rgba(255,255,255,.3);border-radius:30px;padding:5px 9px;color:white;font-size:.65rem;font-weight:800;letter-spacing:.08em}
#view-alumni .alumni-profile-main{position:relative;padding:0 17px 18px}
#view-alumni .alumni-profile-photo{width:82px;height:82px;border-radius:50%;object-fit:cover;border:4px solid var(--card-bg,#101827);margin-top:-42px;background:#dbe7ef;position:relative}
#view-alumni .alumni-profile-copy{margin-top:8px}
#view-alumni .alumni-profile-kicker{font-size:.65rem;font-weight:800;letter-spacing:.1em;color:#08a9d5}
#view-alumni .alumni-profile-copy h3{font-size:1.08rem;margin:5px 0;color:var(--text-main)}
#view-alumni .alumni-profile-study,.alumni-profile-work{font-size:.8rem;color:var(--text-muted);margin:5px 0;line-height:1.5}
#view-alumni .alumni-profile-work i{color:#08a9d5;margin-right:5px}
#view-alumni .alumni-profile-social{display:flex;gap:8px;margin-top:13px}
#view-alumni .alumni-profile-social a{width:31px;height:31px;display:grid;place-items:center;border:1px solid var(--border-color,rgba(130,150,180,.25));border-radius:9px;color:var(--text-muted)}
#view-alumni .alumni-empty{padding:30px;text-align:center;color:var(--text-muted);border:1px dashed var(--border-color,rgba(130,150,180,.3));border-radius:14px;grid-column:1/-1}
#admin-alumni-manager .alumni-admin-wrap{border:1px solid rgba(35,185,225,.2);border-radius:18px;overflow:hidden;background:var(--card-bg,#0d1420)}
#admin-alumni-manager .alumni-admin-hero{padding:23px 25px;background:linear-gradient(110deg,rgba(0,157,205,.13),transparent 65%);display:flex;justify-content:space-between;align-items:center;gap:16px}
#admin-alumni-manager .alumni-admin-hero h3{font-size:1.3rem;margin:0 0 5px;color:var(--text-main)}
#admin-alumni-manager .alumni-admin-hero p{margin:0;color:var(--text-muted);font-size:.86rem}
#admin-alumni-manager .alumni-admin-stats{display:flex;gap:8px;flex-wrap:wrap}
#admin-alumni-manager .alumni-stat{padding:9px 12px;border:1px solid var(--border-color,rgba(130,150,180,.2));border-radius:10px;font-size:.78rem;color:var(--text-muted)}
#admin-alumni-manager .alumni-stat strong{color:#19b9e5;margin-right:4px}
#admin-alumni-manager .alumni-admin-toolbar{padding:17px 22px;border-top:1px solid var(--border-color,rgba(130,150,180,.12));border-bottom:1px solid var(--border-color,rgba(130,150,180,.12));display:flex;gap:10px;flex-wrap:wrap;align-items:center}
#admin-alumni-manager .alumni-admin-toolbar input,#admin-alumni-manager .alumni-admin-toolbar select{min-height:42px;border:1px solid var(--border-color,rgba(130,150,180,.2));border-radius:10px;padding:9px 12px;background:var(--input-bg,#111b2a);color:var(--text-main)}
#admin-alumni-manager .alumni-admin-toolbar input{flex:1;min-width:220px}
#admin-alumni-manager .alumni-action{border:1px solid var(--border-color,rgba(130,150,180,.25));border-radius:9px;padding:8px 10px;background:transparent;color:var(--text-main);font-size:.76rem;margin:2px;cursor:pointer}
#admin-alumni-manager .alumni-action.approve{color:#00c99a;border-color:rgba(0,201,154,.35)}#admin-alumni-manager .alumni-action.edit{color:#f5b83d;border-color:rgba(245,184,61,.35)}#admin-alumni-manager .alumni-action.delete{color:#ff637b;border-color:rgba(255,99,123,.3)}
#admin-alumni-manager .alumni-admin-table{width:100%;border-collapse:collapse;min-width:900px}
#admin-alumni-manager .alumni-admin-table th{font-size:.72rem;text-transform:uppercase;letter-spacing:.06em;color:var(--text-muted);text-align:left;padding:14px 12px;background:rgba(120,140,160,.055)}
#admin-alumni-manager .alumni-admin-table td{padding:14px 12px;border-top:1px solid var(--border-color,rgba(130,150,180,.12));font-size:.82rem;color:var(--text-main);vertical-align:middle}
#admin-alumni-manager .alumni-admin-person{display:flex;align-items:center;gap:10px;min-width:190px}
#admin-alumni-manager .alumni-admin-person img{width:43px;height:43px;border-radius:50%;object-fit:cover;background:#dce7ee}
#admin-alumni-manager .alumni-admin-person strong{display:block}#admin-alumni-manager .alumni-admin-person small{color:var(--text-muted)}
#admin-alumni-manager .alumni-status{display:inline-flex;padding:5px 9px;border-radius:30px;font-size:.72rem;font-weight:800;background:rgba(130,145,160,.12);color:var(--text-muted)}
#admin-alumni-manager .alumni-status.Approved{color:#00c99a;background:rgba(0,201,154,.1)}#admin-alumni-manager .alumni-status.Pending{color:#f5b83d;background:rgba(245,184,61,.1)}#admin-alumni-manager .alumni-status.Rejected{color:#ff637b;background:rgba(255,99,123,.1)}
#admin-alumni-manager .alumni-admin-scroll{overflow:auto}
#admin-alumni-manager .alumni-modal-backdrop{position:fixed;inset:0;z-index:9999;background:rgba(3,8,16,.78);display:grid;place-items:center;padding:18px}
#admin-alumni-manager .alumni-edit-modal{width:min(760px,100%);max-height:90vh;overflow:auto;background:var(--card-bg,#111a29);color:var(--text-main);border:1px solid rgba(30,180,220,.35);border-radius:17px;padding:22px;box-shadow:0 25px 80px #0008}
#admin-alumni-manager .alumni-edit-modal h3{margin:0 0 16px}.alumni-edit-grid{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:12px}
#admin-alumni-manager .alumni-edit-grid label{display:grid;gap:5px;font-size:.76rem;color:var(--text-muted)}
#admin-alumni-manager .alumni-edit-grid input,#admin-alumni-manager .alumni-edit-grid select{width:100%;min-width:0;border:1px solid var(--border-color,rgba(130,150,180,.25));border-radius:9px;padding:10px;background:var(--input-bg,#0b1220);color:var(--text-main)}
#admin-alumni-manager .alumni-modal-actions{display:flex;justify-content:flex-end;gap:9px;margin-top:18px}
@media(max-width:760px){#view-alumni .alumni-register-shell{grid-template-columns:1fr;padding:14px}#view-alumni .alumni-register-intro{min-height:190px}#view-alumni .alumni-form2{grid-template-columns:1fr}#view-alumni .alumni-directory-head{align-items:start;flex-direction:column}#admin-alumni-manager .alumni-admin-hero{align-items:start;flex-direction:column}#admin-alumni-manager .alumni-edit-grid{grid-template-columns:1fr}}
`;
document.head.append(style);

const view = document.createElement('div');
view.id = 'view-alumni'; view.className = 'page-view';
const field = ([n,l,t,r]) => {
  const control = n === 'department'
    ? '<select class="form-input" id="al-department" name="department" required><option value="">Select department</option>' + DEPARTMENTS.map(d => `<option value="${esc(d)}">${esc(DEPARTMENT_LABELS[d] || d)}</option>`).join('') + '</select>'
    : `<input class="form-input" id="al-${n}" name="${n}" type="${t}" ${r ? 'required' : ''} ${t === 'number' ? 'min="2000" max="2100"' : 'maxlength="200"'}>`;
  return `<div class="form-group"><label class="form-label${r ? ' required-dot' : ''}" for="al-${n}">${l}</label>${control}</div>`;
};
view.innerHTML = `<section class="section-py"><div class="container-custom">
  <header class="club-page-hero committee-page-hero alumni-page-hero"><div class="committee-hero-copy"><div class="committee-hero-ident"><span class="club-page-eyebrow"><i class="fa-solid fa-user-graduate"></i> DEBATING CLUB OF BUBT ALUMNI</span><span class="committee-current-chip"><i class="fa-solid fa-circle-check"></i> Alumni Network</span><span class="committee-session-chip">Lifelong Connections</span></div><h1>One Club. A Lifetime of Connections.</h1><p>Reconnect with the people who helped shape the debating culture of BUBT. Celebrate shared experiences, explore professional journeys and keep the spirit of the club alive beyond campus.</p><div class="committee-hero-count"><i class="fa-solid fa-users"></i><span><strong id="alumni-public-count">0</strong> verified alumni</span></div></div><aside class="committee-hero-browse alumni-hero-aside"><div class="committee-hero-browse-title">THE BUBTDC LEGACY</div><div class="alumni-hero-feature"><i class="fa-solid fa-graduation-cap"></i><div><strong>Across batches & generations</strong><span>One community, connected beyond campus.</span></div></div><div class="alumni-hero-feature"><i class="fa-solid fa-handshake-angle"></i><div><strong>Stay connected</strong><span>Share your journey and inspire the next generation.</span></div></div></aside></header>
  <section class="alumni-register-shell"><div class="alumni-register-intro"><div><i class="fa-solid fa-people-group"></i><h3>Your BUBTDC story continues.</h3><p>Submit your alumni profile. After the club team verifies and approves it, your profile will become part of the public Alumni Network.</p></div><small>DEBATING CLUB OF BUBT</small></div>
    <div><span class="member-signin-overline">Stay connected</span><h2 style="margin:4px 0 8px">Join the Alumni Network</h2><p class="member-signin-intro">Complete your details and upload a clear profile photo.</p>
    <form id="alumni-form" class="member-signin-form alumni-form2">${F.map(field).join('')}
      <div class="form-group wide"><label class="form-label required-dot" for="al-photo">Profile photo</label><input class="form-input" id="al-photo" name="photo" type="file" accept="image/*" required></div>
      <button type="submit" class="btn-primary member-signin-submit"><i class="fa-solid fa-paper-plane"></i> Submit alumni profile</button></form></div></section>
  <section aria-label="Verified alumni directory"><div class="alumni-directory-head"><div><span class="alumni-eyebrow">The people behind the legacy</span><h2>Meet Our Alumni</h2><p>Explore approved BUBTDC alumni profiles.</p></div></div>
  <div class="alumni-directory-tools"><input id="alumni-public-search" type="search" placeholder="Search alumni by name, department, batch or role..." aria-label="Search alumni directory"></div>
  <div id="alumni-list" class="alumni-grid"></div></section></div></section>`;
($('view-committee') || document.body.lastElementChild).after(view);

let publicProfiles = [];
async function loadPublic() {
  const box = $('alumni-list');
  try {
    publicProfiles = (await getDocs(collection(db, 'publicAlumni'))).docs.map(d => ({ ...d.data(), id: d.id })).sort((a,b) => Number(b.passing_year || 0) - Number(a.passing_year || 0));
    $('alumni-public-count').textContent = publicProfiles.length;
    drawPublic();
  } catch (err) { console.error(err); box.innerHTML = '<p class="alumni-empty">The alumni directory could not be loaded. Please refresh the page.</p>'; }
}
function drawPublic() {
  const q = ($('alumni-public-search')?.value || '').trim().toLowerCase();
  const rows = publicProfiles.filter(a => [a.name,a.department,a.intake,a.passing_year,a.club_role,a.job_title,a.company].join(' ').toLowerCase().includes(q));
  $('alumni-list').innerHTML = rows.map(publicCard).join('') || '<p class="alumni-empty">No matching alumni profiles found.</p>';
}
$('alumni-public-search').addEventListener('input', drawPublic);
loadPublic();

async function shrink(file) {
  if (!file) return '';
  if (!file.type.startsWith('image/')) throw new Error('Please select an image file.');
  const img = await createImageBitmap(file), s = Math.min(1, 620 / Math.max(img.width, img.height)), c = document.createElement('canvas');
  c.width = Math.max(1, Math.round(img.width*s)); c.height = Math.max(1, Math.round(img.height*s));
  const x = c.getContext('2d'); x.fillStyle = '#fff'; x.fillRect(0,0,c.width,c.height); x.drawImage(img,0,0,c.width,c.height);
  let quality = .76, data = c.toDataURL('image/jpeg',quality);
  while (data.length > 390000 && quality > .35) { quality -= .08; data = c.toDataURL('image/jpeg',quality); }
  if (data.length > 399000) throw new Error('Photo is too large. Please choose a smaller image.');
  return data;
}
const form = $('alumni-form');
form.onsubmit = async e => {
  e.preventDefault();
  const btn = form.querySelector('[type=submit]'); btn.disabled = true;
  try {
    const data = Object.fromEntries(F.map(([n]) => [n, String(form.elements[n].value || '').trim()]));
    if ([data.facebook,data.linkedin].some(v => v && !/^https:\/\//i.test(v))) throw new Error('Social links must start with https://');
    data.photo = await shrink(form.elements.photo.files[0]);
    await addDoc(collection(db,'alumniApplications'),{...data,status:'Pending',created_at:serverTimestamp()});
    form.reset(); toast('Your alumni profile has been submitted for admin review.','success');
  } catch(err) { console.error(err); toast(err.message || 'Could not submit your profile. Please try again.','error'); }
  finally { btn.disabled = false; }
};

let apps = [];
const panel = $('admin-alumni-manager');
async function loadAdmin() {
  if (!$('alumni-rows')) shell();
  $('alumni-rows').innerHTML = '<tr><td colspan="6">Loading alumni records…</td></tr>';
  try {
    apps = (await getDocs(collection(db,'alumniApplications'))).docs.map(d => ({...d.data(),id:d.id}));
    drawAdmin();
  } catch(err) { console.error(err); $('alumni-rows').innerHTML = '<tr><td colspan="6">Could not load records. Check admin access and Firestore rules.</td></tr>'; }
}
function shell() {
  panel.innerHTML = `<div class="alumni-admin-wrap">
    <div class="alumni-admin-hero"><div class="alumni-admin-brand"><span class="alumni-admin-brand-icon" aria-hidden="true"><i class="fa-solid fa-user-graduate"></i></span><div><span class="alumni-eyebrow">COMMUNITY MANAGEMENT</span><h3>Alumni Network Management</h3><p>Review applications, verify academic and professional details, and maintain the official alumni directory.</p></div></div><div class="alumni-admin-stats"><span class="alumni-stat"><strong id="alumni-total">0</strong> total</span><span class="alumni-stat"><strong id="alumni-pending">0</strong> pending</span><span class="alumni-stat"><strong id="alumni-approved">0</strong> approved</span></div></div>
    <div class="alumni-admin-toolbar"><input type="search" id="alumni-search" placeholder="Search name, email, student ID, intake, department…"><select id="alumni-status"><option value="all">All statuses</option><option value="Pending">Pending</option><option value="Approved">Approved</option><option value="Rejected">Rejected</option></select><button type="button" class="admin-mini-secondary" data-tab="reload"><i class="fa-solid fa-rotate"></i> Refresh</button><button type="button" class="admin-mini-secondary" data-act="export"><i class="fa-solid fa-file-csv"></i> Export CSV</button></div>
    <div class="alumni-admin-scroll"><table class="alumni-admin-table"><thead><tr><th>Alumni profile</th><th>Academic details</th><th>Contact</th><th>Professional</th><th>Status</th><th>Admin actions</th></tr></thead><tbody id="alumni-rows"></tbody></table></div>
  </div><div id="alumni-modal-root"></div>`;
  $('alumni-search').oninput = $('alumni-status').onchange = drawAdmin;
}
function drawAdmin() {
  const q = $('alumni-search').value.trim().toLowerCase(), st = $('alumni-status').value;
  const filtered = apps.filter(a => (st === 'all' || a.status === st) && [a.name,a.email,a.student_id,a.intake,a.department,a.phone,a.company,a.job_title].join(' ').toLowerCase().includes(q))
    .sort((a,b) => (b.created_at?.seconds || 0) - (a.created_at?.seconds || 0));
  $('alumni-total').textContent = apps.length;
  $('alumni-pending').textContent = apps.filter(a=>a.status==='Pending').length;
  $('alumni-approved').textContent = apps.filter(a=>a.status==='Approved').length;
  const button = (a,act,label,cls) => `<button type="button" class="alumni-action ${cls||''}" data-act="${act}" data-id="${esc(a.id)}">${label}</button>`;
  $('alumni-rows').innerHTML = filtered.map(a => `<tr>
    <td><div class="alumni-admin-person"><img src="${/^data:image\/jpeg;base64,/.test(a.photo||'')?esc(a.photo):''}" alt=""><div><strong>${esc(a.name)}</strong><small>${esc(a.student_id)}</small></div></div></td>
    <td>${esc(a.department)}<br><small>Intake ${esc(a.intake)} · Passed ${esc(a.passing_year)}</small></td>
    <td>${esc(a.email)}<br><small>${esc(a.phone)}</small></td><td>${esc(a.job_title)}<br><small>${esc(a.company)}</small></td>
    <td><span class="alumni-status ${esc(a.status)}">${esc(a.status)}</span></td>
    <td>${a.status !== 'Approved' ? button(a,'approve','<i class="fa-solid fa-check"></i> Approve','approve') : button(a,'unapprove','<i class="fa-solid fa-eye-slash"></i> Unpublish','')}
      ${a.status === 'Pending' ? button(a,'reject','<i class="fa-solid fa-ban"></i> Reject','delete') : ''}
      ${a.status === 'Rejected' ? button(a,'restore','<i class="fa-solid fa-rotate-left"></i> Restore','') : ''}
      ${button(a,'edit','<i class="fa-solid fa-pen"></i> Edit','edit')} ${button(a,'delete','<i class="fa-solid fa-trash"></i> Delete','delete')}</td>
    </tr>`).join('') || '<tr><td colspan="6">No alumni records match your search.</td></tr>';
}
function exportCsv() {
  const cols = ['name','student_id','department','intake','passing_year','club_role','job_title','company','email','phone','status'];
  const csv = [cols.join(','),...apps.map(a=>cols.map(k=>`"${String(a[k]??'').replace(/"/g,'""')}"`).join(','))].join('\r\n');
  const url = URL.createObjectURL(new Blob(['\uFEFF'+csv],{type:'text/csv;charset=utf-8;'}));
  const a = document.createElement('a'); a.href=url; a.download='BUBTDC-Alumni-Directory.csv'; a.click(); URL.revokeObjectURL(url);
}
function openEdit(a) {
  const root = $('alumni-modal-root');
  root.innerHTML = `<div class="alumni-modal-backdrop" role="presentation"><section class="alumni-edit-modal" role="dialog" aria-modal="true" aria-labelledby="alumni-edit-title"><h3 id="alumni-edit-title"><i class="fa-solid fa-user-pen"></i> Edit alumni profile</h3>
    <form id="alumni-edit-form"><div class="alumni-edit-grid">${F.map(([k,l,t,req])=>k==='department' ? `<label>${l}<select name="${k}" required><option value="">Select department</option>${DEPARTMENTS.map(d=>`<option value="${esc(d)}" ${a[k]===d?'selected':''}>${esc(DEPARTMENT_LABELS[d] || d)}</option>`).join('')}${a[k]&&!DEPARTMENTS.includes(a[k])?`<option value="${esc(a[k])}" selected>${esc(a[k])} (legacy record)</option>`:''}</select></label>` : `<label>${l}<input name="${k}" type="${t}" value="${esc(a[k]||'')}" ${req?'required':''} ${t==='number'?'min="2000" max="2100"':''}></label>`).join('')}
    <label>Replace profile photo (optional)<input name="photo" type="file" accept="image/*"></label></div>
    <div class="alumni-modal-actions"><button type="button" class="admin-mini-secondary" data-act="close-modal">Cancel</button><button type="submit" class="admin-mini-primary">Save changes</button></div></form></section></div>`;
  const backdrop = root.querySelector('.alumni-modal-backdrop');
  backdrop.addEventListener('click',e=>{if(e.target===backdrop)root.innerHTML='';});
  root.querySelector('#alumni-edit-form').onsubmit = async e => {
    e.preventDefault(); const btn=e.submitter; btn.disabled=true;
    try {
      const fd=e.currentTarget, data=Object.fromEntries(F.map(([k])=>[k,String(fd.elements[k].value||'').trim()]));
      if([data.facebook,data.linkedin].some(v=>v&&!/^https:\/\//i.test(v))) throw new Error('Social links must start with https://');
      if(fd.elements.photo.files[0]) data.photo=await shrink(fd.elements.photo.files[0]);
      else data.photo=a.photo||'';
      const batch=writeBatch(db), appRef=doc(db,'alumniApplications',a.id);
      batch.update(appRef,{...data,updated_at:serverTimestamp()});
      if(a.status==='Approved') batch.set(doc(db,'publicAlumni',a.id),Object.fromEntries(publicFields.map(k=>[k,data[k]||''])));
      await batch.commit(); root.innerHTML=''; toast('Alumni profile updated and saved.','success'); await loadAdmin(); await loadPublic();
    } catch(err){console.error(err);toast(err.message||'Could not save changes.','error');btn.disabled=false;}
  };
}
panel?.addEventListener('click', async e => {
  const b=e.target.closest('button'); if(!b)return;
  const {tab,act,id}=b.dataset;
  if(tab==='reload')return loadAdmin();
  if(act==='close-modal'){ $('alumni-modal-root').innerHTML=''; return; }
  if(act==='export')return exportCsv();
  const a=apps.find(x=>x.id===id); if(!a)return;
  if(act==='edit')return openEdit(a);
  if(act==='delete'&&!confirm(`Permanently delete ${a.name}'s alumni record?`))return;
  if(act==='unapprove'&&!confirm(`Remove ${a.name} from the public Alumni Directory? The application will remain saved.`))return;
  if(act==='reject'&&!confirm(`Mark ${a.name}'s application as rejected?`))return;
  b.disabled=true;
  try {
    if(act==='approve') {
      const batch=writeBatch(db);
      batch.update(doc(db,'alumniApplications',id),{status:'Approved',approved_at:serverTimestamp()});
      batch.set(doc(db,'publicAlumni',id),Object.fromEntries(publicFields.map(k=>[k,a[k]||''])));
      await batch.commit();
    } else if(act==='unapprove') {
      const batch=writeBatch(db); batch.update(doc(db,'alumniApplications',id),{status:'Pending',unpublished_at:serverTimestamp()}); batch.delete(doc(db,'publicAlumni',id)); await batch.commit();
    } else if(act==='reject') {
      const batch=writeBatch(db); batch.update(doc(db,'alumniApplications',id),{status:'Rejected',rejected_at:serverTimestamp()}); batch.delete(doc(db,'publicAlumni',id)); await batch.commit();
    } else if(act==='restore') {
      await updateDoc(doc(db,'alumniApplications',id),{status:'Pending',restored_at:serverTimestamp()});
    } else if(act==='delete') {
      const batch=writeBatch(db); batch.delete(doc(db,'alumniApplications',id)); batch.delete(doc(db,'publicAlumni',id)); await batch.commit();
    }
    toast('Changes saved successfully.','success'); await loadAdmin(); await loadPublic();
  } catch(err){console.error(err);toast('Could not save. Check admin access and Firestore rules.','error');b.disabled=false;}
});
document.addEventListener('click',e=>{if(e.target.closest('[data-admin-panel="alumni"]'))loadAdmin();});
