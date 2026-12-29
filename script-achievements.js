// Achievements: public page, home highlights and the admin editor.
import { getApp } from "https://www.gstatic.com/firebasejs/10.8.0/firebase-app.js";
import { getFirestore, collection, query, where, getDocs, doc, setDoc, deleteDoc } from "https://www.gstatic.com/firebasejs/10.8.0/firebase-firestore.js";

// Styles travel with the script, so there is no second file to upload.
document.head.append(Object.assign(document.createElement('style'), { textContent: `
.ach-wrap { max-width:1800px; margin:auto; padding:64px clamp(20px,3.2vw,62px); }
.ach-wrap h2 { font-size:clamp(2.2rem,4.5vw,4rem); font-weight:800; margin:0 0 32px; }
#home-achievements[hidden] { display:none !important; }
.ach-stats { display:grid; grid-template-columns:repeat(4,1fr); gap:16px; margin:32px 0; }
.ach-stats div, .ach-card, .ach-panel, .ach-form, .ach-empty { background:var(--bg-card,#0d121f); border:1px solid var(--border-color,#1e293b); border-radius:14px; }
.ach-stats div { padding:22px; }
.ach-stats strong { display:block; font-size:2.6rem; line-height:1.1; color:#0ea5e9; }
.ach-stats span, .ach-row small, .ach-card p, .ach-empty p { color:var(--text-muted); }
.ach-filters { display:flex; flex-wrap:wrap; gap:10px; margin:28px 0; }
.ach-filters button, .ach-all, .ach-form button, .ach-row button { min-height:42px; margin:0; padding:8px 18px; border-radius:999px; border:1px solid var(--border-color,#334155); background:transparent; color:inherit; font-weight:700; cursor:pointer; }
.ach-filters button.on, .ach-all, .ach-form button[type=submit] { background:#0284c7; border-color:#0284c7; color:#fff; }
.ach-grid { display:grid; grid-template-columns:repeat(auto-fill,minmax(min(320px,100%),1fr)); gap:24px; }
.ach-card { overflow:hidden; display:flex; flex-direction:column; gap:10px; padding:0 0 22px; }
.ach-card > :not(img) { margin:0 22px; }
.ach-card > small:first-child { margin-top:22px; }
.ach-card img { width:100%; aspect-ratio:4/3; object-fit:cover; margin-bottom:8px; }
.ach-card small { color:#38bdf8; font-weight:800; text-transform:uppercase; letter-spacing:.06em; }
.ach-card h3 { font-size:1.3rem; font-weight:800; }
.ach-card p { line-height:1.6; }
.ach-card a { color:#38bdf8; font-weight:800; }
.ach-empty { text-align:center; padding:56px 20px; }
.ach-empty i { font-size:2.4rem; color:#0ea5e9; }
.ach-all { margin-top:32px; }
.ach-admin { display:grid; grid-template-columns:minmax(0,1fr) minmax(0,1.25fr); gap:24px; align-items:start; }
.ach-form, .ach-panel { display:grid; gap:14px; padding:24px; }
.ach-form h3, .ach-panel h3 { margin:0; font-size:1.2rem; font-weight:800; }
.ach-form label { display:grid; gap:6px; margin:0; font-weight:700; font-size:.85rem; }
.ach-form :is(input,select,textarea):not([type=checkbox]), .ach-panel input { width:100%; min-height:46px; margin:0; padding:10px 14px; font-size:16px; border-radius:8px; border:1px solid var(--border-color,#334155); background:var(--bg-main,#080c17); color:inherit; }
.ach-form .ach-check { display:flex; align-items:center; gap:10px; }
.ach-row { display:grid; grid-template-columns:64px minmax(0,1fr) auto auto; gap:12px; align-items:center; padding:12px 0; border-bottom:1px solid var(--border-color,#1e293b); }
.ach-row img, .ach-thumb { width:64px; height:52px; object-fit:cover; border-radius:8px; }
.ach-thumb { display:grid; place-items:center; border:1px solid var(--border-color,#1e293b); color:#0ea5e9; }
.ach-row b, .ach-row small { display:block; overflow-wrap:anywhere; }
.ach-row button.danger { color:#f43f5e; }
@media (max-width:900px) { .ach-admin { grid-template-columns:1fr; } .ach-stats { grid-template-columns:1fr 1fr; } }
@media (max-width:520px) { .ach-row { grid-template-columns:64px minmax(0,1fr); } }
` }));
const TYPES = ['Championship', 'TV Debate', 'In the Media', 'Individual Award'];
const view = document.getElementById('view-achievements');
const admin = document.getElementById('admin-achievements-manager');
let items = [], filter = 'All', editing = null, confirmId = null;
const el = (tag, props = {}, ...children) => { const node = Object.assign(document.createElement(tag), props); node.append(...children.filter(Boolean)); return node; };
const button = (text, onclick, className = '') => el('button', { type: 'button', textContent: text, onclick, className });
const db = () => getFirestore(getApp());

function card(a) {
  return el('article', { className: 'ach-card' },
    a.image ? el('img', { src: a.image, alt: a.title, loading: 'lazy' }) : null,
    el('small', { textContent: `${a.category} · ${a.year}` }),
    el('h3', { textContent: a.title }),
    a.detail ? el('p', { textContent: a.detail }) : null,
    /^https:\/\//.test(a.link || '') ? el('a', { href: a.link, target: '_blank', rel: 'noopener', textContent: a.category === 'TV Debate' ? 'Watch ↗' : 'Read more ↗' }) : null);
}

function renderPublic() {
  const shown = items.filter(a => filter === 'All' || a.category === filter);
  const hero = el('div', { className: 'club-page-hero gallery-page-hero' }, el('div', { className: 'club-page-hero-copy' },
    el('span', { className: 'club-page-eyebrow' }, el('i', { className: 'fa-solid fa-trophy' }), ' CLUB RECORD'),
    el('h1', { textContent: 'Victories we are proud of.' }),
    el('p', { textContent: 'Championships, television debates, media coverage and individual awards of the Debating Club of BUBT.' })));
  const counts = TYPES.map(t => [t, items.filter(a => a.category === t).length]);
  view.replaceChildren(el('section', { className: 'section-py' }, el('div', { className: 'container-custom' }, hero,
    items.length ? el('div', { className: 'ach-stats' }, ...counts.map(([t, n]) => el('div', {}, el('strong', { textContent: String(n) }), el('span', { textContent: t })))) : null,
    el('div', { className: 'ach-filters' }, ...['All', ...TYPES].map(t => button(t, () => { filter = t; renderPublic(); }, t === filter ? 'on' : ''))),
    shown.length ? el('div', { className: 'ach-grid' }, ...shown.map(card))
      : el('div', { className: 'ach-empty' }, el('i', { className: 'fa-solid fa-trophy' }), el('h3', { textContent: 'Nothing here yet' }), el('p', { textContent: 'Achievements will be published here soon.' })))));
  const home = document.getElementById('home-achievements');
  const top = items.filter(a => a.featured).slice(0, 3);
  home.hidden = !top.length;
  home.replaceChildren(el('div', { className: 'ach-wrap' }, el('h2', { textContent: 'Proud moments.' }), el('div', { className: 'ach-grid' }, ...top.map(card)), button('View all achievements →', () => { window.navigate('achievements'); window.scrollTo(0, 0); }, 'ach-all')));
}

const shrink = file => new Promise((resolve, reject) => {
  const img = new Image();
  img.onload = () => {
    const scale = Math.min(1, 1000 / Math.max(img.width, img.height));
    const canvas = el('canvas', { width: Math.round(img.width * scale), height: Math.round(img.height * scale) });
    canvas.getContext('2d').drawImage(img, 0, 0, canvas.width, canvas.height);
    URL.revokeObjectURL(img.src); resolve(canvas.toDataURL('image/jpeg', .75));
  };
  img.onerror = () => reject(new Error('This photo could not be read.'));
  img.src = URL.createObjectURL(file);
});

function renderAdmin() {
  const a = items.find(x => x.id === editing) || {};
  const input = (name, label, props = {}) => el('label', {}, label, el(props.rows ? 'textarea' : 'input', { name, value: a[name] || '', ...props }));
  const select = el('select', { name: 'category' }, ...TYPES.map(t => new Option(t, t)));
  select.value = a.category || TYPES[0];
  const featured = el('input', { type: 'checkbox', name: 'featured', checked: !!a.featured });
  const status = el('p', { className: 'ach-status', role: 'status' });
  const form = el('form', { className: 'ach-form' },
    el('h3', { textContent: editing ? 'Edit achievement' : 'Add achievement' }),
    input('title', 'Title *', { required: true, maxLength: 120 }), el('label', {}, 'Category', select),
    input('year', 'Year *', { required: true, type: 'number', min: 2011, max: 2100 }),
    input('detail', 'Details', { rows: 3, maxLength: 600 }), input('link', 'News or video link (https://)', { type: 'url' }),
    el('label', {}, a.image ? 'Replace photo' : 'Photo', el('input', { type: 'file', name: 'photo', accept: 'image/jpeg,image/png,image/webp' })),
    el('label', { className: 'ach-check' }, featured, 'Show on the home page'),
    el('div', {}, el('button', { type: 'submit', textContent: editing ? 'Save changes' : 'Publish' }), editing ? button('Cancel', () => { editing = null; renderAdmin(); }, 'ghost') : null),
    status);
  form.onsubmit = async event => {
    event.preventDefault();
    const submit = form.querySelector('[type=submit]'); submit.disabled = true; status.textContent = 'Saving...';
    try {
      const data = new FormData(form), file = data.get('photo');
      const record = { kind: 'achievement', title: data.get('title').trim(), category: data.get('category'), year: Number(data.get('year')), detail: data.get('detail').trim(), link: data.get('link').trim(), featured: featured.checked, image: file?.size ? await shrink(file) : a.image || '' };
      await setDoc(doc(db(), 'publicSiteData', editing || 'ach_' + Date.now()), record);
      editing = null; await load(); window.showToast?.('Achievement saved.');
    } catch (error) { console.error(error); status.textContent = 'Could not save. Please check your connection and admin access.'; submit.disabled = false; }
  };
  const list = el('div', { className: 'ach-list' });
  const drawRows = term => {
    const found = items.filter(x => `${x.title} ${x.year} ${x.category}`.toLowerCase().includes(term.toLowerCase()));
    list.replaceChildren(...(found.length ? found.map(x => el('div', { className: 'ach-row' },
      x.image ? el('img', { src: x.image, alt: '' }) : el('span', { className: 'ach-thumb' }, el('i', { className: 'fa-solid fa-trophy' })),
      el('div', {}, el('b', { textContent: x.title }), el('small', { textContent: `${x.category} · ${x.year}${x.featured ? ' · On home page' : ''}` })),
      button('Edit', () => { editing = x.id; renderAdmin(); admin.scrollIntoView(); }),
      button(confirmId === x.id ? 'Confirm delete' : 'Delete', async () => {
        if (confirmId !== x.id) { confirmId = x.id; return renderAdmin(); }
        try { await deleteDoc(doc(db(), 'publicSiteData', x.id)); confirmId = null; await load(); window.showToast?.('Achievement deleted.'); }
        catch (error) { console.error(error); window.showToast?.('Could not delete. Please try again.', 'error'); }
      }, 'danger'))) : [el('p', { textContent: items.length ? 'No match found.' : 'No achievements added yet.' })]));
  };
  const search = el('input', { type: 'search', placeholder: 'Search by title, year or category', oninput: () => drawRows(search.value) });
  search.setAttribute('aria-label', 'Search achievements');
  drawRows('');
  admin.replaceChildren(el('div', { className: 'ach-admin' }, form,
    el('div', { className: 'ach-panel' }, el('h3', { textContent: `Published (${items.length})` }), search, list)));
}

async function load() {
  try {
    const snap = await getDocs(query(collection(db(), 'publicSiteData'), where('kind', '==', 'achievement')));
    items = snap.docs.map(d => ({ id: d.id, ...d.data() })).sort((a, b) => b.year - a.year);
  } catch (error) { console.error(error); }
  renderPublic(); renderAdmin();
}
renderPublic(); renderAdmin(); load();
