// index.html change korle chalan: node make-pages.js
const fs = require('fs');
const pages = { events: 'Events', committee: 'Committee', alumni: 'Alumni', stories: 'Stories', gallery: 'Gallery', contact: 'Contact', membership: 'Membership', login: 'Student Login' };
const html = fs.readFileSync('index.html', 'utf8');
for (const [dir, name] of Object.entries(pages)) {
  const url = 'https://www.bubtdc.com/' + dir, title = name + ' | Debating Club of BUBT';
  fs.mkdirSync(dir, { recursive: true });
  fs.writeFileSync(dir + '/index.html', html
    .replace(/<title>[^<]*<\/title>/, `<title>${title}</title>`)
    .replace(/(<meta property="og:title" content=")[^"]*/, '$1' + title)
    .replace(/(<meta property="og:url" content=")[^"]*/, '$1' + url)
    .replace(/(<link rel="canonical" href=")[^"]*/, '$1' + url));
}
