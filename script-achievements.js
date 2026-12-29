// Achievements: public page, home highlights and the admin editor.
import { getApp } from "https://www.gstatic.com/firebasejs/10.8.0/firebase-app.js";
import { getFirestore, collection, query, where, getDocs, doc, setDoc, deleteDoc } from "https://www.gstatic.com/firebasejs/10.8.0/firebase-firestore.js";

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
  view.replaceChildren(el('div', { className: 'ach-wrap' },
    el('h2', { textContent: 'Our achievements.' }),
    el('p', { className: 'ach-lead', textContent: 'Championships, television debates and recognition earned by the Debating Club of BUBT.' }),
    el('div', { className: 'ach-stats' }, ...TYPES.map(t => [t, items.filter(a => a.category === t).length]).filter(([, n]) => n).map(([t, n]) => el('div', {}, el('strong', { textContent: n }), el('span', { textContent: t })))),
    el('div', { className: 'ach-filters' }, ...['All', ...TYPES].map(t => button(t, () => { filter = t; renderPublic(); }, t === filter ? 'on' : ''))),
    shown.length ? el('div', { className: 'ach-grid' }, ...shown.map(card)) : el('p', { textContent: 'Achievements will be published here soon.' })));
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
  const rows = items.map(x => el('div', { className: 'ach-row' }, el('span', { textContent: `${x.year} · ${x.title}` }),
    button('Edit', () => { editing = x.id; renderAdmin(); admin.scrollIntoView(); }, 'ghost'),
    button(confirmId === x.id ? 'Confirm delete' : 'Delete', async () => {
      if (confirmId !== x.id) { confirmId = x.id; return renderAdmin(); }
      try { await deleteDoc(doc(db(), 'publicSiteData', x.id)); confirmId = null; await load(); window.showToast?.('Achievement deleted.'); }
      catch (error) { console.error(error); window.showToast?.('Could not delete. Please try again.', 'error'); }
    }, 'danger')));
  admin.replaceChildren(form, ...rows);
}

async function load() {
  try {
    const snap = await getDocs(query(collection(db(), 'publicSiteData'), where('kind', '==', 'achievement')));
    items = snap.docs.map(d => ({ id: d.id, ...d.data() })).sort((a, b) => b.year - a.year);
  } catch (error) { console.error(error); }
  renderPublic(); renderAdmin();
}
renderPublic(); renderAdmin(); load();
