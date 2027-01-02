(function (root) {
  const KEY = 'AIzaSyBiAFV0_5-aIe6sISALA7S2X0H1i1ChRM0';
  const BASE = 'https://firestore.googleapis.com/v1/projects/bubt-dc-portal/databases/(default)/documents/';
  const COL = { events: 'publicEvents', committee: 'publicCommittee', alumni: 'publicAlumni', stories: 'publicExperienceStories', gallery: 'publicGallery' };
  const val = v => 'mapValue' in v ? obj(v.mapValue.fields) : 'arrayValue' in v ? (v.arrayValue.values || []).map(val) : Object.values(v)[0];
  const obj = f => Object.fromEntries(Object.entries(f || {}).map(([k, v]) => [k, val(v)]));
  const slugify = s => String(s || '').toLowerCase().replace(/[^\p{L}\p{M}\p{N}]+/gu, '-').replace(/^-|-$/g, '').slice(0, 80);
  async function list(type) {
    let docs = [], token = '';
    do {
      const res = await fetch(`${BASE}${COL[type]}?pageSize=300&key=${KEY}${token && '&pageToken=' + token}`);
      if (!res.ok) throw new Error('Firestore ' + res.status);
      const json = await res.json(); docs.push(...(json.documents || [])); token = json.nextPageToken || '';
    } while (token);
    let rows = docs.map(d => ({ id: d.name.split('/').pop(), ...obj(d.fields) }));
    rows = rows.flatMap(r => Array.isArray(r.members) ? r.members : [r]);
    const seen = new Set();
    return rows.map(r => {
      const id = String(type === 'gallery' ? r.gallery_album_id || r.id : r.id || r.source_id || '');
      const title = type === 'gallery' ? r.gallery_album_title || r.title : type === 'committee' || type === 'alumni' ? r.name : r.title;
      const tail = id.slice(-6).toLowerCase();
      return { ...r, id, title, tail, slug: slugify(r.slug) || `${slugify(title) || type}-${tail}` };
    }).filter(r => r.title && r.published !== false && !seen.has(r.id) && seen.add(r.id));
  }
  const find = (rows, slug) => rows.find(r => r.slug === slug) || rows.find(r => slug.endsWith('-' + r.tail));
  const api = { COL, list, find };
  if (typeof module !== 'undefined') module.exports = api; else root.bubtdcContent = api;
})(this);
