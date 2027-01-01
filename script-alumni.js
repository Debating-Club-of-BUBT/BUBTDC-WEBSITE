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
  const socials = [['facebook','facebook-f','Facebook','facebook'],['linkedin','linkedin-in','LinkedIn','linkedin']]
    .map(([k,i,l,c]) => safeLink(a[k]) ? `<a class="alumni-social-link ${c}" href="${safeLink(a[k])}" target="_blank" rel="noopener noreferrer" aria-label="${l}" title="${l}"><i class="fa-brands fa-${i}"></i></a>` : '').join('');
  const work = [a.job_title, a.company].filter(Boolean).join(' · ');
  return `<article class="alumni-profile-card">
    <div class="alumni-profile-cover"><span class="alumni-cover-mark"><i class="fa-solid fa-landmark"></i> BUBTDC ALUMNI</span><span class="alumni-year-tag">CLASS OF ${esc(a.passing_year || '—')}</span></div>
    <div class="alumni-profile-main">
      <img class="alumni-profile-photo" src="${/^data:image\/jpeg;base64,/.test(a.photo || '') ? esc(a.photo) : ''}" alt="${esc(a.name)}" loading="lazy">
      <div class="alumni-profile-copy"><span class="alumni-profile-kicker">${esc(a.club_role || 'BUBTDC ALUMNI')}</span>
        <h3>${esc(a.name)}</h3><p class="alumni-profile-study"><i class="fa-solid fa-graduation-cap"></i> ${esc(DEPARTMENT_LABELS[a.department] || a.department)} · Intake ${esc(a.intake)}</p>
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
/* Alumni page: committee-matched hero, refined registration panel and polished profile cards. */
#view-alumni .alumni-page-hero{display:grid;grid-template-columns:minmax(0,1.3fr) minmax(300px,.78fr);align-items:end;gap:clamp(1.2rem,3vw,2.6rem);min-height:252px;padding:clamp(1.55rem,2.5vw,2.2rem) clamp(1.4rem,3vw,2.8rem);margin:10px 0 26px;}
#view-alumni .alumni-page-hero .committee-hero-copy{min-width:0;position:relative;z-index:1}
#view-alumni .alumni-page-hero .committee-hero-ident{display:flex;flex-wrap:wrap;align-items:center;gap:.5rem .65rem;margin-bottom:.6rem}
#view-alumni .alumni-page-hero h1{max-width:780px;margin:0 0 .65rem;font-size:clamp(2rem,3.35vw,3.12rem);line-height:1.1;color:#f8fafc}
#view-alumni .alumni-page-hero p{max-width:700px;font-size:.98rem;line-height:1.6;color:#c0cad7;margin:0}
#view-alumni .alumni-page-hero .committee-hero-count{display:inline-flex;align-items:center;gap:.45rem;margin-top:.95rem;color:#aab8c9;font-size:.76rem;font-weight:700}
#view-alumni .alumni-hero-aside{position:relative;z-index:1;min-width:0;padding:1rem;border:1px solid rgba(148,163,184,.16);border-radius:1rem;background:rgba(148,163,184,.13)}
#view-alumni .alumni-hero-feature{display:flex;align-items:center;gap:12px;padding:13px;margin-top:8px;border:1px solid rgba(148,163,184,.13);border-radius:12px;background:rgba(10,15,24,.48);color:#dce7f2}
#view-alumni .alumni-hero-feature>i{width:36px;height:36px;display:grid;place-items:center;border-radius:10px;background:rgba(8,169,232,.13);color:#25bde9}
#view-alumni .alumni-hero-feature strong,#view-alumni .alumni-hero-feature span{display:block}
#view-alumni .alumni-hero-feature strong{font-size:.8rem;color:#f4f8fc}
#view-alumni .alumni-hero-feature span{margin-top:3px;font-size:.7rem;line-height:1.45;color:#a9b9ca}
#view-alumni .alumni-register-shell{grid-template-columns:minmax(245px,.72fr) minmax(0,1.55fr);gap:clamp(18px,2.4vw,30px);padding:clamp(16px,2.2vw,26px);margin:0 0 48px;border-radius:20px;box-shadow:0 15px 45px rgba(0,0,0,.08)}
#view-alumni .alumni-register-intro{min-height:100%;padding:25px;background:radial-gradient(circle at 100% 0,rgba(19,184,216,.18),transparent 40%),linear-gradient(145deg,#102c42,#101a2a);border:1px solid rgba(52,185,225,.18)}
#view-alumni .alumni-register-brand{display:flex;align-items:center;gap:12px;margin-bottom:20px}
#view-alumni .alumni-register-brand img{width:54px;height:54px;object-fit:contain;padding:5px;border-radius:12px;background:#fff;box-shadow:0 7px 20px rgba(0,0,0,.18)}
#view-alumni .alumni-register-brand span{display:block;color:#9db6c9;font-size:.62rem;font-weight:850;letter-spacing:.12em}
#view-alumni .alumni-register-brand strong{display:block;margin-top:3px;color:#fff;font-size:.86rem}
#view-alumni .alumni-register-intro h3{margin:0 0 10px;font-size:clamp(1.25rem,2vw,1.55rem);line-height:1.25}
#view-alumni .alumni-register-intro p{font-size:.86rem;line-height:1.7;color:#c0d0df}
#view-alumni .alumni-register-foot{display:flex;align-items:center;gap:8px;margin-top:22px;color:#9eb7c9;font-size:.68rem;font-weight:750;letter-spacing:.08em}
#view-alumni .alumni-register-foot i{color:#25c4ed}
#view-alumni .alumni-register-form-panel{min-width:0;padding:5px 4px}
#view-alumni .alumni-profile-card{border-radius:19px;box-shadow:0 10px 30px rgba(0,0,0,.07)}
#view-alumni .alumni-profile-cover{height:94px;background:radial-gradient(circle at 90% 10%,rgba(255,255,255,.17),transparent 28%),linear-gradient(115deg,#08283d,#087a9a 58%,#13b8d8)}
#view-alumni .alumni-cover-mark{position:absolute;left:15px;top:15px;color:rgba(255,255,255,.78);font-size:.58rem;font-weight:850;letter-spacing:.12em}
#view-alumni .alumni-profile-photo{width:92px;height:92px;margin-top:-47px;border-width:5px;box-shadow:0 5px 15px rgba(0,0,0,.12)}
#view-alumni .alumni-profile-copy{margin-top:10px;min-height:106px}
#view-alumni .alumni-profile-copy h3{font-size:1.12rem;line-height:1.3;margin:7px 0}
#view-alumni .alumni-profile-study i{color:#0ba8d7;margin-right:4px}
#view-alumni .alumni-profile-social{padding-top:12px;border-top:1px solid var(--border-color,rgba(130,150,180,.16))}
#view-alumni .alumni-profile-social a{width:36px;height:36px;border-radius:10px;font-size:1rem;transition:transform .18s,filter .18s}
#view-alumni .alumni-profile-social a:hover{transform:translateY(-2px);filter:brightness(1.12)}
#view-alumni .alumni-social-link.facebook{background:#1877f2;color:#fff;border-color:#1877f2}
#view-alumni .alumni-social-link.linkedin{background:#0a66c2;color:#fff;border-color:#0a66c2}
#admin-alumni-manager .alumni-admin-wrap{border:1px solid rgba(35,185,225,.2);border-radius:14px;background:#0c0c0d;overflow:hidden}
#admin-alumni-manager .alumni-admin-card-head{display:flex;align-items:center;justify-content:space-between;gap:16px;padding:22px 24px;border-bottom:1px solid rgba(148,163,184,.1)}
#admin-alumni-manager .alumni-admin-card-head h3{margin:0 0 5px;color:#f3f6fb;font-size:1.3rem;font-weight:800}
#admin-alumni-manager .alumni-admin-card-head p{margin:0;color:#91a1b8;font-size:.84rem;line-height:1.5}
#admin-alumni-manager .alumni-admin-toolbar{display:flex;flex-direction:column;gap:12px;padding:18px 20px;background:#0c0c0d;border:0;border-bottom:1px solid rgba(148,163,184,.1)}
#admin-alumni-manager .alumni-toolbar-main{display:grid;grid-template-columns:minmax(230px,1fr) 155px auto auto auto;gap:10px;align-items:center;width:100%}
#admin-alumni-manager .alumni-searchbox{position:relative;min-width:0}
#admin-alumni-manager .alumni-searchbox i{position:absolute;left:16px;top:50%;transform:translateY(-50%);color:#7488a2}
#admin-alumni-manager .alumni-admin-toolbar input,#admin-alumni-manager .alumni-admin-toolbar select{height:48px;min-height:48px;border:1px solid #17191c;border-radius:14px;padding:0 14px;background:#101011;color:#f4f7fb;font:500 13px Inter,sans-serif}
#admin-alumni-manager .alumni-admin-toolbar input{width:100%;padding-left:42px}
#admin-alumni-manager .alumni-admin-toolbar input::placeholder{color:#71839d}
#admin-alumni-manager .alumni-admin-toolbar .admin-mini-primary,#admin-alumni-manager .alumni-admin-toolbar .admin-mini-secondary,#admin-alumni-manager .alumni-admin-toolbar .admin-mini-export{height:48px;min-height:48px;padding:0 16px;border-radius:999px;white-space:nowrap}
#admin-alumni-manager .alumni-admin-utilities{display:flex;align-items:center;gap:9px;flex-wrap:wrap}
#admin-alumni-manager .alumni-admin-count{display:inline-flex;align-items:center;gap:7px;margin-right:auto;color:#91a1b8;font-size:11px;font-weight:750}
#admin-alumni-manager .alumni-admin-count i{color:#0eafe8}
#admin-alumni-manager .alumni-admin-utilities .admin-mini-secondary{height:36px;min-height:36px;padding:0 12px;border-radius:9px;font-size:11px}
#admin-alumni-manager .alumni-admin-scroll{overflow:auto;background:#0c0c0d}
#admin-alumni-manager .alumni-admin-table{min-width:1050px}
#admin-alumni-manager .alumni-admin-table th{background:#111112;color:#8293aa;padding:16px 14px}
#admin-alumni-manager .alumni-admin-table td{padding:16px 14px;border-color:#191b1e}
#admin-alumni-manager .alumni-admin-table tbody tr:hover td{background:#111820}
#admin-alumni-manager .alumni-admin-person strong{color:#f4f7fb}
#admin-alumni-manager .alumni-admin-person small{display:block;margin-top:4px;color:#8394aa}
#admin-alumni-manager .alumni-admin-pagination{display:flex;align-items:center;justify-content:space-between;gap:12px;padding:14px 20px;border-top:1px solid rgba(148,163,184,.1);color:#91a1b8;font-size:12px}
#admin-alumni-manager .alumni-page-controls{display:flex;align-items:center;gap:6px}
#admin-alumni-manager .alumni-page-controls button{min-width:34px;height:34px;padding:0 10px;border:1px solid #253345;border-radius:9px;background:#101820;color:#b8c7d8;cursor:pointer}
#admin-alumni-manager .alumni-page-controls button.active{background:#087fb5;border-color:#087fb5;color:#fff}
#admin-alumni-manager .alumni-page-controls button:disabled{opacity:.35;cursor:not-allowed}
#admin-alumni-manager .alumni-empty-row{text-align:center;color:#91a1b8;padding:28px!important}
#bubtdc-admin-layout.admin-light #admin-alumni-manager .alumni-admin-wrap,#bubtdc-admin-layout.admin-light #admin-alumni-manager .alumni-admin-toolbar,#bubtdc-admin-layout.admin-light #admin-alumni-manager .alumni-admin-scroll{background:#fff}
#bubtdc-admin-layout.admin-light #admin-alumni-manager .alumni-admin-card-head h3{color:#172033}
#bubtdc-admin-layout.admin-light #admin-alumni-manager .alumni-admin-table th{background:#edf2f7;color:#526176}
#bubtdc-admin-layout.admin-light #admin-alumni-manager .alumni-admin-table td{color:#172033}
@media(max-width:900px){#admin-alumni-manager .alumni-toolbar-main{grid-template-columns:minmax(0,1fr) 150px auto auto}#admin-alumni-manager .alumni-toolbar-main .admin-mini-export{grid-column:2}}
@media(max-width:760px){#view-alumni .alumni-page-hero{grid-template-columns:1fr;gap:16px;padding:1.4rem 1.1rem}#view-alumni .alumni-register-shell{grid-template-columns:1fr;padding:14px}#view-alumni .alumni-register-intro{min-height:190px}#view-alumni .alumni-form2{grid-template-columns:1fr}#view-alumni .alumni-directory-head{align-items:start;flex-direction:column}#admin-alumni-manager .alumni-admin-card-head{align-items:flex-start;flex-direction:column;padding:18px}#admin-alumni-manager .alumni-toolbar-main{grid-template-columns:1fr 1fr}#admin-alumni-manager .alumni-searchbox{grid-column:1/-1}#admin-alumni-manager .alumni-toolbar-main .admin-mini-export{grid-column:auto}#admin-alumni-manager .alumni-admin-utilities{justify-content:flex-start}#admin-alumni-manager .alumni-admin-count{width:100%}#admin-alumni-manager .alumni-admin-pagination{align-items:flex-start;flex-direction:column}#admin-alumni-manager .alumni-edit-grid{grid-template-columns:1fr}}
@media(max-width:760px){#view-alumni .alumni-register-shell{grid-template-columns:1fr;padding:14px}#view-alumni .alumni-register-intro{min-height:190px}#view-alumni .alumni-form2{grid-template-columns:1fr}#view-alumni .alumni-directory-head{align-items:start;flex-direction:column}#admin-alumni-manager .alumni-admin-hero{align-items:start;flex-direction:column}#admin-alumni-manager .alumni-edit-grid{grid-template-columns:1fr}}

/* Alumni page spacing, directory hierarchy and accessible inline validation. */
#view-alumni>section.section-py{margin-top:0!important;padding:clamp(1.25rem,2.1vw,2rem) 0 clamp(2.4rem,4vw,3.5rem)!important;border-top:0!important}
#view-alumni .container-custom{width:calc(100% - clamp(2rem,5vw,5rem));max-width:1680px;margin-inline:auto;padding:0}
#view-alumni .alumni-page-hero{margin:0 0 clamp(1.65rem,2.5vw,2.3rem)!important}
#view-alumni .alumni-directory-section{margin:0 0 clamp(2rem,3vw,2.7rem)}
#view-alumni .alumni-directory-head{align-items:flex-end;padding:0 0 1rem;margin:0 0 1.15rem;border-bottom:1px solid var(--border-color,rgba(148,163,184,.18))}
#view-alumni .alumni-directory-head h2{margin:.28rem 0 .35rem;font-size:clamp(1.7rem,2.6vw,2.25rem);font-weight:850;letter-spacing:-.035em}
#view-alumni .alumni-directory-head p{margin:0;color:var(--text-muted);font-size:.86rem;line-height:1.55}
#view-alumni .alumni-directory-count{display:inline-flex;align-items:center;gap:.45rem;flex:0 0 auto;padding:.58rem .82rem;border:1px solid var(--border-color,rgba(148,163,184,.18));border-radius:999px;background:var(--card-bg,rgba(148,163,184,.06));color:var(--text-muted);font-size:.72rem;font-weight:700}
#view-alumni .alumni-directory-count i,#view-alumni .alumni-directory-count strong{color:#1eb7e5}
#view-alumni .alumni-directory-tools{margin:0 0 1.2rem}
#view-alumni .alumni-directory-search{position:relative;display:block;width:min(100%,520px)}
#view-alumni .alumni-directory-search>i{position:absolute;left:15px;top:50%;transform:translateY(-50%);color:#8194aa;pointer-events:none}
#view-alumni .alumni-directory-search input{width:100%;min-height:46px;padding:11px 14px 11px 43px;border:1px solid var(--border-color,rgba(130,150,180,.25));border-radius:11px;background:var(--card-bg,transparent);color:var(--text-main);outline:none}
#view-alumni .alumni-directory-search input:focus{border-color:#0ba8d7;box-shadow:0 0 0 3px rgba(11,168,215,.12)}
#view-alumni .alumni-register-shell{margin-top:0!important;margin-bottom:0!important}
#view-alumni .alumni-form2 .form-group{min-width:0;margin-bottom:13px}
#view-alumni .alumni-field-error{display:block;min-height:0;margin-top:5px;color:#ef4444;font-size:.72rem;font-weight:700;line-height:1.4}
#view-alumni .alumni-field-error:empty{display:none}
#view-alumni .alumni-form2 .form-input.alumni-input-invalid,#view-alumni .alumni-form2 .form-input[aria-invalid="true"]{border-color:#ef4444!important;background:rgba(239,68,68,.045)!important;box-shadow:0 0 0 2px rgba(239,68,68,.09)!important}
#view-alumni .alumni-form2 .form-input.alumni-input-invalid:focus{border-color:#dc2626!important;box-shadow:0 0 0 3px rgba(239,68,68,.13)!important}
#view-alumni .alumni-form2 button[type="submit"]{margin-top:8px}
/* A calmer notice strip with a clear label and restrained motion. */
html body .radar-bar{height:44px!important;min-height:44px!important;padding:0!important;background:linear-gradient(90deg,#081827 0%,#0b3048 48%,#0a2234 100%)!important;border:0!important;border-bottom:1px solid rgba(47,183,229,.28)!important;box-shadow:inset 0 1px 0 rgba(255,255,255,.035),0 4px 15px rgba(0,0,0,.12)!important}
html body .radar-inner{max-width:1680px!important;padding:0 clamp(1rem,3vw,3rem)!important}
html body .ticker-wrap{height:100%!important;mask-image:linear-gradient(90deg,transparent 0,#000 18px,#000 calc(100% - 18px),transparent 100%)!important;-webkit-mask-image:linear-gradient(90deg,transparent 0,#000 18px,#000 calc(100% - 18px),transparent 100%)!important}
html body #live-ticker-text.ticker-text{height:100%!important;font-size:clamp(.74rem,.92vw,.86rem)!important;font-weight:650!important;letter-spacing:.005em!important;line-height:1.35!important;color:#edf7ff!important}
html body .ticker-group{gap:1.7rem!important;padding-right:1.7rem!important}
html body .ticker-item{gap:.62rem!important}
html body .ticker-stream-label{padding:.25rem .55rem!important;border:1px solid rgba(79,195,232,.26)!important;border-radius:999px!important;background:rgba(19,151,199,.15)!important;color:#9de4ff!important;font-size:.64rem!important;font-weight:900!important;letter-spacing:.09em!important}
html body .ticker-item-copy{color:#edf7ff!important;font-weight:650!important}
@media(max-width:640px){html body .radar-bar{height:40px!important;min-height:40px!important}html body .radar-inner{padding-inline:.75rem!important}html body #live-ticker-text.ticker-text{font-size:.72rem!important}#view-alumni>section.section-py{padding-top:1rem!important}#view-alumni .container-custom{width:calc(100% - 1.5rem)}#view-alumni .alumni-directory-head{align-items:flex-start;flex-direction:column;gap:.8rem}#view-alumni .alumni-directory-count{align-self:flex-start}#view-alumni .alumni-register-shell{grid-template-columns:1fr;padding:13px}#view-alumni .alumni-register-intro{min-height:190px}}

`;
document.head.append(style);

const view = document.createElement('div');
view.id = 'view-alumni'; view.className = 'page-view';
const field = ([n,l,t,r]) => {
  const control = n === 'department'
    ? '<select class="form-input" id="al-department" name="department" required aria-describedby="al-err-department"><option value="">Select department</option>' + DEPARTMENTS.map(d => `<option value="${esc(d)}">${esc(DEPARTMENT_LABELS[d] || d)}</option>`).join('') + '</select>'
    : `<input class="form-input" id="al-${n}" name="${n}" type="${t}" ${r ? 'required' : ''} ${t === 'number' ? 'min="2000" max="2100"' : 'maxlength="200"'} aria-describedby="al-err-${n}">`;
  return `<div class="form-group"><label class="form-label${r ? ' required-dot' : ''}" for="al-${n}">${l}</label>${control}<span class="alumni-field-error" id="al-err-${n}" role="alert" aria-live="polite"></span></div>`;
};
view.innerHTML = `<section class="section-py"><div class="container-custom">
  <header class="club-page-hero committee-page-hero alumni-page-hero"><div class="committee-hero-copy"><div class="committee-hero-ident"><span class="club-page-eyebrow"><i class="fa-solid fa-building-columns"></i> DEBATING CLUB OF BUBT ALUMNI</span><span class="committee-current-chip"><i class="fa-solid fa-circle-check"></i> Verified Alumni Network</span><span class="committee-session-chip">Lifelong Connections</span></div><h1>One Club. A Lifetime of Connections.</h1><p>Stay connected to the people, experiences and ideas that shaped your BUBTDC journey. Discover the achievements of our alumni and help strengthen the community for generations to come.</p><div class="committee-hero-count"><i class="fa-solid fa-users"></i><span><strong id="alumni-public-count">0</strong> verified alumni</span></div></div><aside class="alumni-hero-aside"><div class="committee-hero-browse-title">THE BUBTDC ALUMNI NETWORK</div><div class="alumni-hero-feature"><i class="fa-solid fa-graduation-cap"></i><div><strong>Celebrate every journey</strong><span>Recognising the people behind our shared legacy.</span></div></div><div class="alumni-hero-feature"><i class="fa-solid fa-people-arrows-left-right"></i><div><strong>Connect beyond campus</strong><span>Keep relationships and opportunities moving forward.</span></div></div></aside></header>
  <section class="alumni-directory-section" aria-label="Verified alumni directory"><div class="alumni-directory-head"><div><span class="alumni-eyebrow">THE PEOPLE BEHIND THE LEGACY</span><h2>Meet Our Alumni</h2><p>Discover the journeys, achievements and professional paths of our verified BUBTDC alumni.</p></div><span class="alumni-directory-count"><i class="fa-solid fa-user-group" aria-hidden="true"></i><strong id="alumni-public-count-directory">0</strong> verified profiles</span></div>
  <div class="alumni-directory-tools"><label class="alumni-directory-search"><i class="fa-solid fa-magnifying-glass" aria-hidden="true"></i><input id="alumni-public-search" type="search" placeholder="Search by name, department, intake or role..." aria-label="Search alumni directory"></label></div>
  <div id="alumni-list" class="alumni-grid"><p class="alumni-empty">Loading verified alumni profiles…</p></div></section>
  <section class="alumni-register-shell" aria-label="Submit your alumni profile"><div class="alumni-register-intro"><div><div class="alumni-register-brand"><img src="assets/Logo/logo-96.png" alt="Debating Club of BUBT logo"><div><span>OFFICIAL ALUMNI COMMUNITY</span><strong>Debating Club of BUBT</strong></div></div><h3>Your BUBTDC story continues.</h3><p>Share your alumni profile with the club. Once your details have been reviewed and approved by the BUBTDC team, your profile will be featured in our verified Alumni Network.</p></div><div class="alumni-register-foot"><i class="fa-solid fa-shield-halved"></i> VERIFIED PROFILES · LASTING CONNECTIONS</div></div>
    <div class="alumni-register-form-panel"><span class="member-signin-overline">RECONNECT WITH BUBTDC</span><h2 style="margin:4px 0 8px">Submit Your Alumni Profile</h2><p class="member-signin-intro">Complete all required fields to submit your profile for verification.</p>
    <form id="alumni-form" class="member-signin-form alumni-form2" novalidate>${F.map(field).join('')}
      <div class="form-group wide"><label class="form-label required-dot" for="al-photo">Profile photo</label><input class="form-input" id="al-photo" name="photo" type="file" accept="image/*" required aria-describedby="al-err-photo"><span class="alumni-field-error" id="al-err-photo" role="alert" aria-live="polite"></span></div>
      <button type="submit" class="btn-primary member-signin-submit"><i class="fa-solid fa-paper-plane"></i> Submit alumni profile</button></form></div></section>
  </div></section>`;
($('view-committee') || document.body.lastElementChild).after(view);

let publicProfiles = [];
async function loadPublic() {
  const box = $('alumni-list');
  try {
    publicProfiles = (await getDocs(collection(db, 'publicAlumni'))).docs.map(d => ({ ...d.data(), id: d.id })).sort((a,b) => Number(b.passing_year || 0) - Number(a.passing_year || 0));
    $('alumni-public-count').textContent = publicProfiles.length;
    $('alumni-public-count-directory').textContent = publicProfiles.length;
    drawPublic();
  } catch (err) { console.error(err); box.innerHTML = '<p class="alumni-empty">The alumni directory could not be loaded. Please refresh the page.</p>'; $('alumni-public-count-directory').textContent = '—'; }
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
let alumniValidationStarted = false;
function setAlumniFieldError(name, message = '') {
  const control = form.elements.namedItem(name);
  if (!control) return;
  const group = control.closest('.form-group');
  const error = group?.querySelector('.alumni-field-error');
  if (error) error.textContent = message;
  control.setAttribute('aria-invalid', message ? 'true' : 'false');
  control.classList.toggle('alumni-input-invalid', !!message);
}
function alumniFieldError(name) {
  const def = F.find(item => item[0] === name);
  const control = form.elements.namedItem(name);
  const value = String(control?.value || '').trim();
  if (def?.[3] && !value) return `Please enter your ${def[1].toLowerCase()}.`;
  if (name === 'email' && value && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(value)) return 'Please enter a valid email address.';
  if (name === 'passing_year' && value && (!Number.isInteger(Number(value)) || Number(value) < 2000 || Number(value) > 2100)) return 'Enter a valid passing year between 2000 and 2100.';
  if ((name === 'facebook' || name === 'linkedin') && value && !/^https:\/\//i.test(value)) return 'Enter a secure profile URL beginning with https://.';
  return '';
}
function validateAlumniForm() {
  let firstInvalid = null, valid = true;
  F.forEach(([name]) => {
    const message = alumniFieldError(name);
    setAlumniFieldError(name, message);
    if (message) { valid = false; firstInvalid ||= form.elements.namedItem(name); }
  });
  const photo = form.elements.namedItem('photo');
  const photoMessage = !photo.files?.[0] ? 'Please upload a profile photo.' : (!photo.files[0].type.startsWith('image/') ? 'Please choose a valid image file.' : '');
  setAlumniFieldError('photo', photoMessage);
  if (photoMessage) { valid = false; firstInvalid ||= photo; }
  if (firstInvalid) firstInvalid.focus();
  return valid;
}
form.addEventListener('input', e => {
  if (alumniValidationStarted && e.target.name && F.some(([name]) => name === e.target.name)) {
    setAlumniFieldError(e.target.name, alumniFieldError(e.target.name));
  }
});
form.addEventListener('change', e => {
  if (alumniValidationStarted && e.target.name === 'photo') {
    const f = e.target.files?.[0];
    setAlumniFieldError('photo', !f ? 'Please upload a profile photo.' : (!f.type.startsWith('image/') ? 'Please choose a valid image file.' : ''));
  } else if (alumniValidationStarted && e.target.name && F.some(([name]) => name === e.target.name)) {
    setAlumniFieldError(e.target.name, alumniFieldError(e.target.name));
  }
});
form.onsubmit = async e => {
  e.preventDefault();
  alumniValidationStarted = true;
  if (!validateAlumniForm()) return;
  const btn = form.querySelector('[type=submit]'); btn.disabled = true;
  try {
    const data = Object.fromEntries(F.map(([n]) => [n, String(form.elements[n].value || '').trim()]));
    data.photo = await shrink(form.elements.photo.files[0]);
    await addDoc(collection(db,'alumniApplications'),{...data,status:'Pending',created_at:serverTimestamp()});
    form.reset();
    F.forEach(([name]) => setAlumniFieldError(name, ''));
    setAlumniFieldError('photo', '');
    alumniValidationStarted = false;
    toast('Your alumni profile has been submitted for admin review.','success');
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
let alumniPage = 1;
const ALUMNI_PAGE_SIZE = 10;
function shell() {
  panel.innerHTML = `<div class="alumni-admin-wrap">
    <div class="alumni-admin-card-head"><div><h3>Alumni Network Management</h3><p>Review and manage alumni applications, verify profile information and maintain the public Alumni Network.</p></div><span class="admin-badge"><i class="fa-solid fa-user-graduate"></i> Alumni registrations</span></div>
    <div class="alumni-admin-toolbar"><div class="alumni-toolbar-main">
      <label class="alumni-searchbox"><i class="fa-solid fa-magnifying-glass" aria-hidden="true"></i><input type="search" id="alumni-search" placeholder="Search by name, email, student ID, intake, department, phone or company…" aria-label="Search alumni"></label>
      <select id="alumni-status" aria-label="Filter alumni status"><option value="all">All statuses</option><option value="Pending">Pending</option><option value="Approved">Approved</option><option value="Rejected">Rejected</option></select>
      <button type="button" class="admin-mini-primary" id="alumni-search-button"><i class="fa-solid fa-magnifying-glass"></i> Search</button><button type="button" class="admin-mini-secondary" id="alumni-reset-button">Reset</button><button type="button" class="admin-mini-export" data-act="export"><i class="fa-solid fa-file-csv"></i> Export CSV</button>
    </div><div class="alumni-admin-utilities"><span class="alumni-admin-count"><i class="fa-solid fa-database"></i><span id="alumni-visible-count">0 records</span> <span>·</span> <strong id="alumni-total">0 total</strong> <span>·</span> <strong id="alumni-pending">0 pending</strong> <span>·</span> <strong id="alumni-approved">0 approved</strong></span><button type="button" class="admin-mini-secondary" id="alumni-copy-sheets"><i class="fa-solid fa-copy"></i> Copy for Sheets</button><button type="button" class="admin-mini-secondary" data-tab="reload"><i class="fa-solid fa-rotate"></i> Refresh records</button></div></div>
    <div class="alumni-admin-scroll"><table class="alumni-admin-table"><thead><tr><th>Alumni profile</th><th>Academic details</th><th>Contact</th><th>Professional</th><th>Status</th><th>Admin actions</th></tr></thead><tbody id="alumni-rows"></tbody></table></div>
    <div class="alumni-admin-pagination"><span id="alumni-page-summary">Showing 0 records</span><div class="alumni-page-controls" id="alumni-page-controls"></div></div>
  </div><div id="alumni-modal-root"></div>`;
  $('alumni-search').oninput = () => { alumniPage=1; drawAdmin(); };
  $('alumni-status').onchange = () => { alumniPage=1; drawAdmin(); };
  $('alumni-search-button').onclick = () => { alumniPage=1; drawAdmin(); };
  $('alumni-reset-button').onclick = () => { $('alumni-search').value=''; $('alumni-status').value='all'; alumniPage=1; drawAdmin(); };
  $('alumni-copy-sheets').onclick = copyForSheets;
}
function drawAdmin() {
  const q = $('alumni-search').value.trim().toLowerCase(), st = $('alumni-status').value;
  const filtered = apps.filter(a => (st === 'all' || a.status === st) && [a.name,a.email,a.student_id,a.intake,a.department,a.phone,a.company,a.job_title,a.club_role,a.passing_year].join(' ').toLowerCase().includes(q))
    .sort((a,b) => (b.created_at?.seconds || 0) - (a.created_at?.seconds || 0));
  $('alumni-total').textContent = `${apps.length} total`;
  $('alumni-pending').textContent = `${apps.filter(a=>a.status==='Pending').length} pending`;
  $('alumni-approved').textContent = `${apps.filter(a=>a.status==='Approved').length} approved`;
  $('alumni-visible-count').textContent = `${filtered.length} matching records`;
  const pages = Math.max(1,Math.ceil(filtered.length/ALUMNI_PAGE_SIZE)); alumniPage=Math.min(alumniPage,pages);
  const shown = filtered.slice((alumniPage-1)*ALUMNI_PAGE_SIZE,alumniPage*ALUMNI_PAGE_SIZE);
  const button = (a,act,label,cls) => `<button type="button" class="alumni-action ${cls||''}" data-act="${act}" data-id="${esc(a.id)}">${label}</button>`;
  $('alumni-rows').innerHTML = shown.map(a => `<tr>
    <td><div class="alumni-admin-person"><img src="${/^data:image\/jpeg;base64,/.test(a.photo||'')?esc(a.photo):''}" alt=""><div><strong>${esc(a.name)}</strong><small>ID: ${esc(a.student_id || 'Not provided')}</small></div></div></td>
    <td><strong>${esc(DEPARTMENT_LABELS[a.department] || a.department)}</strong><br><small>Intake ${esc(a.intake)} · Passed ${esc(a.passing_year)}</small></td>
    <td>${esc(a.email)}<br><small>${esc(a.phone)}</small></td><td>${esc(a.job_title || '—')}<br><small>${esc(a.company || '—')}</small></td>
    <td><span class="alumni-status ${esc(a.status)}">${esc(a.status)}</span></td>
    <td>${a.status !== 'Approved' ? button(a,'approve','<i class="fa-solid fa-check"></i> Approve','approve') : button(a,'unapprove','<i class="fa-solid fa-eye-slash"></i> Unpublish','')}
      ${a.status === 'Pending' ? button(a,'reject','<i class="fa-solid fa-ban"></i> Reject','delete') : ''}
      ${a.status === 'Rejected' ? button(a,'restore','<i class="fa-solid fa-rotate-left"></i> Restore','') : ''}
      ${button(a,'edit','<i class="fa-solid fa-pen"></i> Edit','edit')} ${button(a,'delete','<i class="fa-solid fa-trash"></i> Delete','delete')}</td>
    </tr>`).join('') || '<tr><td colspan="6" class="alumni-empty-row">No alumni records match your search.</td></tr>';
  $('alumni-page-summary').textContent = filtered.length ? `Showing ${(alumniPage-1)*ALUMNI_PAGE_SIZE+1}–${Math.min(alumniPage*ALUMNI_PAGE_SIZE,filtered.length)} of ${filtered.length} records` : 'Showing 0 records';
  $('alumni-page-controls').innerHTML = `<button type="button" data-page="${alumniPage-1}" ${alumniPage<=1?'disabled':''}>Previous</button>${Array.from({length:pages},(_,i)=>i+1).map(n=>`<button type="button" data-page="${n}" class="${n===alumniPage?'active':''}" aria-label="Page ${n}">${n}</button>`).join('')}<button type="button" data-page="${alumniPage+1}" ${alumniPage>=pages?'disabled':''}>Next</button>`;
}
function copyForSheets() {
  const cols=['name','student_id','department','intake','passing_year','club_role','job_title','company','email','phone','status'];
  const rows=[cols.join('\t'),...apps.map(a=>cols.map(k=>String(a[k]??'').replace(/[\t\r\n]+/g,' ')).join('\t'))].join('\n');
  if (!navigator.clipboard?.writeText) return toast('Clipboard access is unavailable in this browser.','error');
  navigator.clipboard.writeText(rows).then(()=>toast('Alumni records copied. Paste them into Google Sheets.','success')).catch(()=>toast('Clipboard access is unavailable in this browser.','error'));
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
  if(b.dataset.page){alumniPage=Number(b.dataset.page);drawAdmin();return;}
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
