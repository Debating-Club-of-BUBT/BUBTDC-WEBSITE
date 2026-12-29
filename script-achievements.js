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
document.head.append(Object.assign(document.createElement('style'), { textContent: `
.ach-dialog { width:min(760px,94vw); max-height:90vh; padding:0; border:1px solid var(--border-color,#1e293b); border-radius:16px; background:var(--bg-card,#0d121f); color:var(--text-main,#fff); }
.ach-dialog::backdrop { background:rgba(2,6,23,.85); }
.ach-dialog .ach-form { border:0; }
.ach-thumbs { display:grid; grid-template-columns:repeat(auto-fill,minmax(130px,1fr)); gap:10px; }
.ach-thumbs figure { margin:0; display:grid; gap:6px; }
.ach-thumbs img { width:100%; aspect-ratio:4/3; object-fit:cover; border-radius:8px; }
.ach-thumbs figure > div { display:flex; gap:6px; }
.ach-thumbs button { flex:1; border:1px solid var(--border-color,#334155); border-radius:8px; background:transparent; color:inherit; cursor:pointer; min-height:34px; padding:4px; font-size:.75rem; }
.ach-zoom { display:block; width:100%; height:100%; padding:0; border:0; background:none; cursor:zoom-in; }
.ach-light { width:min(1100px,96vw); text-align:center; padding:12px; }
.ach-light img { max-width:100%; max-height:74vh; }
.ach-light button, .ach-bar button { min-height:42px; margin:6px; padding:8px 18px; border-radius:999px; border:1px solid var(--border-color,#334155); background:transparent; color:inherit; cursor:pointer; }
` }));
const TYPES = ['Championship', 'TV Debate', 'In the Media', 'Individual Award'];
const view = document.getElementById('view-achievements');
const admin = document.getElementById('admin-achievements-manager');
let items = [], opened = null;
const dateText = a => a.date || String(a.year);
const el = (tag, props = {}, ...children) => { const node = Object.assign(document.createElement(tag), props); node.append(...children.filter(Boolean)); return node; };
const button = (text, onclick, className = '') => el('button', { type: 'button', textContent: text, onclick, className });
const icon = name => el('i', { className: name });
const db = () => getFirestore(getApp());
const plural = n => `${n} ${n === 1 ? 'photo' : 'photos'}`;
const count = a => a.count ?? (a.image ? 1 : 0);
const picture = (src, alt) => el('img', { src, alt, loading: 'lazy', decoding: 'async' });
const empty = text => el('div', { className: 'gallery-empty-state', textContent: text });

// Each photo is its own document, so one achievement can hold many. Older records only have `image`.
async function photosOf(a) {
  const snap = await getDocs(query(collection(db(), 'publicSiteData'), where('achievementId', '==', a.id)));
  const found = snap.docs.map(d => ({ id: d.id, ...d.data() })).sort((x, y) => x.order - y.order);
  return found.length ? found : a.image ? [{ image: a.image }] : [];
}

function dialog(className, ...children) {
  const box = el('dialog', { className: `ach-dialog ${className}` }, ...children);
  box.addEventListener('close', () => box.remove());
  document.body.append(box); box.showModal();
  return box;
}

function lightbox(photos, index) {
  const img = el('img', { alt: '' }), label = el('span');
  const show = step => { index = (index + step + photos.length) % photos.length; img.src = photos[index].image; label.textContent = `${index + 1} / ${photos.length}`; };
  const box = dialog('ach-light', img, el('div', {}, button('‹ Previous', () => show(-1)), label, button('Next ›', () => show(1)), button('Close', () => box.close())));
  box.onkeydown = e => { if (e.key === 'ArrowLeft') show(-1); if (e.key === 'ArrowRight') show(1); };
  show(0);
}

async function openDetail(a) {
  opened = a.id; renderPublic();
  window.navigate?.('achievements');
  const grid = view.querySelector('.gallery-detail-image-grid');
  try {
    const photos = await photosOf(a);
    grid.replaceChildren(...(photos.length ? photos.map((p, i) => el('figure', { className: 'gallery-detail-image' },
      el('button', { type: 'button', className: 'ach-zoom', ariaLabel: `Enlarge photo ${i + 1}`, onclick: () => lightbox(photos, i) }, picture(p.image, `${a.title}, photo ${i + 1}`)))) : [empty('No photos added yet.')]));
  } catch (error) { console.error(error); grid.replaceChildren(empty('Photos could not load. Please try again.')); }
}

function card(a) {
  const open = () => openDetail(a);
  return el('article', { className: 'gallery-album-card' },
    el('button', { type: 'button', className: 'gallery-album-cover', ariaLabel: `Open ${a.title}`, onclick: open },
      a.image ? picture(a.image, a.title) : icon('fa-solid fa-trophy'),
      el('span', { className: 'gallery-photo-count' }, icon('fa-regular fa-images'), ' ' + plural(count(a)))),
    el('div', { className: 'gallery-album-content' },
      el('div', { className: 'gallery-album-date' }, icon('fa-regular fa-calendar'), ' ' + dateText(a)),
      el('h3', { textContent: a.title }),
      el('p', { textContent: a.detail || '' }),
      el('button', { type: 'button', className: 'gallery-explore-link', onclick: open }, 'Explore achievement ', icon('fa-solid fa-arrow-up-right-from-square'))));
}

function detailView(a) {
  return el('section', { className: 'public-gallery-detail' },
    button('← Back to achievements', () => { opened = null; renderPublic(); }, 'gallery-back-button'),
    el('article', { className: 'gallery-detail-shell' },
      el('header', { className: 'gallery-detail-header' },
        el('div', { className: 'gallery-detail-date', textContent: `${dateText(a)} • ${plural(count(a))} • ${a.category}` }),
        el('h1', { textContent: a.title }),
        el('p', { textContent: a.detail || '' }),
        /^https:\/\//.test(a.link || '') ? el('a', { href: a.link, target: '_blank', rel: 'noopener', textContent: a.category === 'TV Debate' ? 'Watch the debate' : 'Read more' }) : null),
      el('div', { className: 'gallery-detail-image-grid' }, empty('Loading photos...'))));
}

function renderPublic() {
  const current = items.find(a => a.id === opened);
  const hero = el('div', { className: 'club-page-hero gallery-page-hero' }, el('div', { className: 'club-page-hero-copy' },
    el('span', { className: 'club-page-eyebrow' }, icon('fa-solid fa-trophy'), ' CLUB RECORD'),
    el('h1', { textContent: 'Victories we are proud of.' }),
    el('p', { textContent: 'Championships, television debates, media coverage and individual awards of the Debating Club of BUBT.' })));
  view.replaceChildren(el('section', { className: 'section-py' }, el('div', { className: 'container-custom' }, ...(current ? [detailView(current)] : [hero,
    items.length ? el('div', { className: 'gallery-album-grid' }, ...items.map(card)) : empty('Achievements will be published here soon.')]))));
  const home = document.getElementById('home-achievements');
  const top = items.filter(a => a.featured).slice(0, 3);
  home.hidden = !top.length;
  home.replaceChildren(el('div', { className: 'ach-wrap' }, el('h2', { textContent: 'Proud moments.' }), el('div', { className: 'gallery-album-grid' }, ...top.map(card)),
    button('View all achievements', () => { opened = null; renderPublic(); window.navigate?.('achievements'); }, 'ach-all')));
}

const shrink = file => new Promise((resolve, reject) => {
  const img = new Image();
  img.onload = () => {
    const scale = Math.min(1, 1400 / Math.max(img.width, img.height));
    const canvas = el('canvas', { width: Math.round(img.width * scale), height: Math.round(img.height * scale) });
    canvas.getContext('2d').drawImage(img, 0, 0, canvas.width, canvas.height);
    URL.revokeObjectURL(img.src); resolve(canvas.toDataURL('image/jpeg', .75));
  };
  img.onerror = () => reject(new Error('A photo could not be read.'));
  img.src = URL.createObjectURL(file);
});

function modal(id, shell, kicker, title, ...body) {
  const close = () => { box.remove(); document.body.classList.remove('modal-open'); };
  const x = el('button', { type: 'button', className: 'gallery-modal-close', ariaLabel: 'Close', onclick: close }, icon('fa-solid fa-xmark'));
  const box = el('div', { id, className: 'modal-overlay gallery-modal-overlay print-hidden' },
    el('section', { className: `modal-content ${shell}`, role: 'dialog', ariaModal: 'true' },
      el('header', { className: 'gallery-modal-header' }, el('div', {}, el('span', { className: 'gallery-modal-kicker', textContent: kicker }), el('h2', { textContent: title })), x), ...body));
  document.body.append(box);
  box.classList.add('active'); document.body.classList.add('modal-open');
  return close;
}

async function openView(a) {
  const grid = el('div', { className: 'gallery-view-image-grid' }, empty('Loading photos...'));
  modal('ach-view-modal', 'gallery-details-modal', 'ACHIEVEMENT DETAILS', a.title,
    el('div', { className: 'gallery-modal-meta' }, el('span', {}, icon('fa-regular fa-calendar'), ' ' + dateText(a)), el('span', {}, icon('fa-regular fa-images'), ' ' + plural(count(a))), el('span', { textContent: a.category })), grid);
  try { grid.replaceChildren(...(await photosOf(a)).map((p, i) => el('figure', { className: 'gallery-view-image' }, picture(p.image, `${a.title}, photo ${i + 1}`)))); }
  catch (error) { console.error(error); grid.replaceChildren(empty('Photos could not load. Please try again.')); }
}

async function openEditor(a = {}) {
  let photos = [], busy = false;
  try { if (a.id) photos = await photosOf(a); }
  catch (error) { console.error(error); return window.showToast?.('Could not load photos. Please try again.', 'error'); }
  const removed = [], id = a.id || 'ach_' + Date.now();
  const field = (tag, props) => el(tag, { className: 'form-input', ...props });
  const label = textContent => el('label', { className: 'gallery-editor-label', textContent });
  const title = field('input', { maxLength: 120, value: a.title || '', placeholder: 'e.g. National TV Debate Champion', oninput: () => preview() });
  const detail = field('textarea', { rows: 6, maxLength: 5000, value: a.detail || '', placeholder: 'Write a description for this achievement...' });
  const date = field('input', { type: 'date', value: a.date || (a.year ? `${a.year}-01-01` : ''), onchange: () => preview() });
  const select = field('select', {}); select.append(...TYPES.map(t => new Option(t, t))); select.value = a.category || TYPES[0];
  const link = field('input', { type: 'url', value: a.link || '', placeholder: 'https:// (optional)' });
  const featured = el('input', { type: 'checkbox', checked: !!a.featured });
  const status = el('div', { className: 'gallery-editor-file-status', role: 'status', textContent: 'You can select many photos together.' });
  const cover = el('div', { className: 'gallery-editor-cover' }), name = el('h3'), when = el('p');
  const thumbs = el('div', { className: 'ach-thumbs' });
  const preview = () => { name.textContent = title.value || 'New achievement'; when.textContent = date.value || '—'; };
  const draw = () => {
    cover.replaceChildren(...(photos.length ? [picture(photos[0].image, 'Cover photo')] : [icon('fa-regular fa-image'), el('span', { textContent: 'Achievement preview' })]));
    thumbs.replaceChildren(...photos.map((p, i) => el('figure', {}, picture(p.image, `Photo ${i + 1}`),
      el('div', {}, i ? button('Make cover', () => { photos.unshift(...photos.splice(i, 1)); draw(); }) : button('Cover', null),
        button('Remove', () => { if (busy) return; if (p.id) removed.push(p.id); photos.splice(i, 1); draw(); })))));
  };
  const files = el('input', { type: 'file', hidden: true, multiple: true, accept: 'image/jpeg,image/png,image/webp', onchange: async () => {
    save.disabled = true; status.textContent = 'Preparing photos...';
    try { for (const file of files.files) { photos.push({ image: await shrink(file) }); draw(); } status.textContent = `${photos.length} selected.`; }
    catch (error) { status.textContent = error.message; }
    files.value = ''; save.disabled = false;
  } });
  const save = el('button', { type: 'button', className: 'btn-solid gallery-editor-save' }, icon('fa-solid fa-floppy-disk'), ' Save Achievement');
  const cancel = button('Cancel', () => close(), 'btn-outline gallery-editor-cancel');
  const close = modal('ach-edit-modal', 'gallery-editor-modal', a.id ? 'EDIT ACHIEVEMENT' : 'CREATE ACHIEVEMENT', a.id ? a.title : 'New Achievement',
    el('div', { className: 'gallery-editor-layout' },
      el('div', { className: 'gallery-editor-fields' }, label('Title'), title, label('Description'), detail, label('Achievement Images'),
        el('label', { className: 'gallery-file-picker' }, icon('fa-solid fa-cloud-arrow-up'), el('span', { textContent: 'Choose multiple photos' }), el('small', { textContent: 'JPG, PNG or WEBP' }), files),
        status, label('Date'), date, label('Category'), select, label('News or video link'), link,
        el('label', { className: 'gallery-editor-label' }, featured, ' Show on the home page')),
      el('aside', { className: 'gallery-editor-preview' }, cover, el('div', { className: 'gallery-editor-preview-copy' }, name, when), thumbs)),
    el('footer', { className: 'gallery-editor-footer' }, cancel, save));
  preview(); draw();
  save.onclick = async () => {
    if (!title.value.trim() || !date.value) { status.textContent = 'Add a title and a date first.'; return window.showToast?.('Add a title and a date first.', 'error'); }
    busy = true; save.disabled = true;
    try {
      for (const [i, p] of photos.entries()) {
        status.textContent = `Saving photo ${i + 1} of ${photos.length}...`;
        p.id ||= `achp_${id}_${Date.now()}_${i}`;
        await setDoc(doc(db(), 'publicSiteData', p.id), { kind: 'achievement-photo', achievementId: id, image: p.image, order: i });
      }
      await setDoc(doc(db(), 'publicSiteData', id), { kind: 'achievement', title: title.value.trim(), category: select.value, date: date.value, year: Number(date.value.slice(0, 4)), detail: detail.value.trim(), link: link.value.trim(), featured: featured.checked, image: photos[0]?.image || '', count: photos.length });
      for (const photoId of removed) await deleteDoc(doc(db(), 'publicSiteData', photoId));
      close(); await load(); window.showToast?.('Achievement saved.');
    } catch (error) { console.error(error); status.textContent = 'Could not save. Check your connection and admin access.'; busy = false; save.disabled = false; }
  };
}

async function remove(a, btn) {
  if (btn.textContent !== 'Confirm delete') { btn.textContent = 'Confirm delete'; return; }
  btn.disabled = true;
  try {
    for (const p of await photosOf(a)) if (p.id) await deleteDoc(doc(db(), 'publicSiteData', p.id));
    await deleteDoc(doc(db(), 'publicSiteData', a.id)); await load(); window.showToast?.('Achievement deleted.');
  } catch (error) { console.error(error); btn.disabled = false; window.showToast?.('Could not delete. Please try again.', 'error'); }
}

function renderAdmin() {
  const stat = (label, value) => el('div', { className: 'gallery-admin-stat' }, el('span', { textContent: label }), el('strong', { textContent: String(value) }));
  const action = (kind, text, onclick) => el('button', { type: 'button', className: `gallery-admin-action gallery-admin-${kind}`, onclick }, icon({ view: 'fa-regular fa-eye', edit: 'fa-solid fa-pen', delete: 'fa-regular fa-trash-can' }[kind]), ' ' + text);
  const list = el('div', { className: 'gallery-admin-album-grid' });
  const draw = term => {
    const found = items.filter(a => `${a.title} ${a.year} ${a.category}`.toLowerCase().includes(term.toLowerCase()));
    list.replaceChildren(...(found.length ? found.map(a => el('article', { className: 'gallery-admin-album-card' },
      el('div', { className: 'gallery-admin-album-cover' }, a.image ? picture(a.image, a.title) : icon('fa-solid fa-trophy'), el('span', {}, icon('fa-regular fa-images'), ` ${count(a)} ${count(a) === 1 ? 'image' : 'images'}`)),
      el('div', { className: 'gallery-admin-album-body' },
        el('div', { className: 'gallery-admin-album-date', }, icon('fa-regular fa-calendar'), ' ' + dateText(a)),
        el('h4', { textContent: a.title }), el('p', { textContent: a.detail || 'No description added yet.' }),
        el('div', { className: 'gallery-admin-album-actions' },
          action('view', 'View', () => openView(a)), action('edit', 'Edit', () => openEditor(a)), action('delete', 'Delete', e => remove(a, e.currentTarget)))))) : [empty(items.length ? 'No match found.' : 'No achievements added yet.')]));
  };
  const search = el('input', { type: 'search', className: 'form-input', placeholder: 'Search by title, year or category', ariaLabel: 'Search achievements', oninput: () => draw(search.value) });
  draw('');
  admin.replaceChildren(el('section', { className: 'form-card gallery-admin-manager' },
    el('div', { className: 'gallery-admin-heading' },
      el('div', {}, el('span', { className: 'gallery-admin-eyebrow', textContent: 'ACHIEVEMENT MANAGEMENT' }), el('h3', { textContent: 'Manage achievements' }), el('p', { textContent: 'Add an achievement with many photos, then view, edit or delete it.' })),
      button('+ Add achievement', () => openEditor(), 'btn-solid gallery-admin-add')),
    el('div', { className: 'gallery-admin-stats' }, stat('Total Images', items.reduce((n, a) => n + count(a), 0)), stat('Total Achievements', items.length), stat('Latest Date', items[0] ? dateText(items[0]) : '—')),
    search, list));
}

async function load() {
  try {
    const snap = await getDocs(query(collection(db(), 'publicSiteData'), where('kind', '==', 'achievement')));
    items = snap.docs.map(d => ({ id: d.id, ...d.data() })).sort((a, b) => dateText(b).localeCompare(dateText(a)));
  } catch (error) { console.error(error); }
  renderPublic(); renderAdmin();
}
renderPublic(); renderAdmin(); load();
