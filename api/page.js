const fs = require('fs'), path = require('path');
const C = require('../content-core.js');
const SITE = 'https://www.bubtdc.com';
const esc = s => String(s ?? '').replace(/[&<>"']/g, c => `&#${c.charCodeAt(0)};`);

module.exports = async (req, res) => {
  const { type, slug = '' } = req.query;
  if (type === 'sitemap') {
    try {
      const urls = ['', 'events', 'committee', 'alumni', 'stories', 'gallery', 'contact', 'membership', 'register'];
      for (const t of Object.keys(C.COL)) urls.push(...(await C.list(t)).map(r => `${t}/${encodeURIComponent(r.slug)}`));
      res.setHeader('Content-Type', 'application/xml; charset=utf-8');
      res.setHeader('Cache-Control', 's-maxage=600');
      return res.end('<?xml version="1.0" encoding="UTF-8"?><urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">' + urls.map(u => `<url><loc>${SITE}/${u}</loc></url>`).join('') + '</urlset>');
    } catch (e) { console.error(e); res.statusCode = 503; return res.end(); }
  }
  let html = fs.readFileSync(path.join(process.cwd(), 'index.html'), 'utf8');
  try {
    if (!C.COL[type]) throw Object.assign(new Error(), { code: 404 });
    const r = C.find(await C.list(type), slug);
    if (!r) res.statusCode = 404;
    else {
      const url = `${SITE}/${type}/${encodeURIComponent(r.slug)}`;
      const title = esc(`${r.title} | Debating Club of BUBT`);
      const desc = esc(String(r.short_description || r.description || r.story || r.bio || r.gallery_album_description || r.position || r.title).replace(/\s+/g, ' ').slice(0, 160));
      const image = r.photo_url || r.photoUrl || r.photo || '';
      const og = /^https:\/\//.test(image) ? image : `${SITE}/assets/Logo/logo-512.png`;
      html = html.replace(/<title>[^<]*<\/title>/, () => `<title>${title}</title>`)
        .replace(/<meta (name="description"|property="og:(title|description|url|image)")[^>]*>\n?/g, '')
        .replace(/<link rel="canonical"[^>]*>/, () => `<link rel="canonical" href="${url}"><meta name="description" content="${desc}"><meta property="og:title" content="${title}"><meta property="og:description" content="${desc}"><meta property="og:url" content="${url}"><meta property="og:image" content="${esc(og)}"><meta name="twitter:card" content="summary_large_image">`);
      res.setHeader('Cache-Control', 's-maxage=300');
    }
  } catch (e) { res.statusCode = e.code === 404 ? 404 : 503; }
  res.setHeader('Content-Type', 'text/html; charset=utf-8');
  res.end(html);
};
