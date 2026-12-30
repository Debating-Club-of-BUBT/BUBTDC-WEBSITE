// Admin analytics, sidebar icons and dashboard colours.
(() => {
  const P = '#admin-dashboard#admin-dashboard';
  document.head.append(Object.assign(document.createElement('style'), { textContent: `
html.dark body.admin-dashboard-active, html.dark ${P} .admin-layout-shell, html.dark ${P} .admin-main, html.dark ${P} .admin-workspace{background:#080c17!important}
html.dark ${P} .admin-sidebar, html.dark ${P} .admin-topbar{background:#0e1320!important;border-color:#1e293b!important}
html.dark ${P} .form-card, html.dark ${P} [class*="stat-card"], html.dark ${P} [class*="analytics-card"]{background:#0e1320!important;border:1px solid #1e293b!important;border-radius:14px!important}
html.dark ${P} .admin-nav-item.is-active, html.dark ${P} .admin-nav-item.active{background:#0c1a2e!important;color:#38bdf8!important}
html.dark ${P} .admin-nav-icon{background:#131a2b!important;border-radius:8px;display:grid!important;place-items:center;width:44px;height:44px;flex:none}
${P} .admin-nav-icon svg{width:22px;height:22px;fill:none;stroke:currentColor;stroke-width:2;stroke-linecap:round;stroke-linejoin:round}
#admin-panel-overview > :not(.an){display:none!important}
.an{display:grid;gap:24px;color:#f8fafc;font-family:'Plus Jakarta Sans',Inter,sans-serif}
.an-row{display:grid;gap:24px;grid-template-columns:repeat(auto-fit,minmax(min(340px,100%),1fr))}
.an-stats{display:grid;gap:20px;grid-template-columns:repeat(4,minmax(0,1fr))}
.an-box{background:#0e1320;border:1px solid #1e293b;border-radius:14px;padding:24px;min-width:0}
.an h4{margin:0 0 20px;font-size:.95rem;font-weight:800;letter-spacing:.08em;text-transform:uppercase;color:#64748b}
.an strong{display:block;font-size:2.4rem;font-weight:800;line-height:1.2}
.an small{color:#64748b}
.an-donut{display:block;width:180px;margin:0 auto 16px;transform:rotate(-90deg)}
.an-key,.an-bar div,.an-person{display:flex;justify-content:space-between;gap:12px;align-items:center}
.an-key i{display:inline-block;width:10px;height:10px;border-radius:50%;margin-right:8px}
.an-bar{margin-bottom:12px}.an-bar span{color:#94a3b8;overflow-wrap:anywhere}
.an-bar b{display:block;height:8px;border-radius:8px;margin-top:4px}
.an-person{justify-content:flex-start;border:1px solid #1e293b;border-radius:10px;padding:12px;margin-bottom:10px}
.an-person em{flex:none;width:44px;height:44px;border-radius:50%;background:#2563eb;display:grid;place-items:center;font-style:normal;font-weight:800}
.an-line{width:100%;height:auto;overflow:visible}.an-line text{fill:#64748b;font-size:12px}
html.dark ${P} .admin-sidebar *:not(.admin-nav-icon, .admin-nav-item, .admin-nav-item *, button, img){background-color:transparent!important}
html:not(.dark) .an{color:#0f172a}html:not(.dark) .an-box{background:#fff;border-color:#e2e8f0}
@media(max-width:1100px){.an-stats{grid-template-columns:1fr 1fr}}` }));

  const icon = { overview: 'M3 17l6-6 4 4 8-8', notices: 'M3 11v2a1 1 0 001 1h2l5 4V6L6 10H4a1 1 0 00-1 1M16 9a4 4 0 010 6', members: 'M9 11a4 4 0 100-8 4 4 0 000 8M2 21a7 7 0 0114 0M19 8v6M22 11h-6', existing: 'M9 11a4 4 0 100-8 4 4 0 000 8M2 21a7 7 0 0114 0M16 4a4 4 0 010 7M22 21a6 6 0 00-4-6', events: 'M4 5h16v16H4zM4 10h16M8 3v4M16 3v4', tickets: 'M3 7h18v4a2 2 0 000 4v3H3v-3a2 2 0 000-4z', media: 'M4 4h16v16H4zM4 16l5-5 4 4 3-3 4 4M9 9h.01', committees: 'M9 11a4 4 0 100-8 4 4 0 000 8M2 21a7 7 0 0114 0M17 11l2 2 4-4', website: 'M4 6h10M18 6h2M4 12h2M10 12h10M4 18h12M16 4v4M8 10v4M18 16v4', maintenance: 'M14 6a4 4 0 00-5 5l-6 6 4 4 6-6a4 4 0 005-5l-3 3-3-3z', certificates: 'M12 15a6 6 0 100-12 6 6 0 000 12M9 14l-2 7 5-3 5 3-2-7', profile: 'M12 21a9 9 0 100-18 9 9 0 000 18M12 13a3 3 0 100-6 3 3 0 000 6M6 19a7 7 0 0112 0' };
  const paint = () => document.querySelectorAll('.admin-nav-item').forEach(item => {
    const box = item.querySelector('.admin-nav-icon'), d = icon[item.dataset.adminPanel];
    if (box && d && !box.querySelector('svg')) box.innerHTML = `<svg viewBox="0 0 24 24" aria-hidden="true"><path d="${d}"/></svg>`;
  });

  const esc = v => String(v ?? '').replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
  const colors = ['#2563eb', '#10b981', '#f59e0b', '#8b5cf6', '#f43f5e', '#0ea5e9'];
  const group = (list, key) => Object.entries(list.reduce((o, m) => { const k = String(key(m) || 'Not specified').trim(); o[k] = (o[k] || 0) + 1; return o; }, {})).sort((a, b) => b[1] - a[1]);
  const box = (title, body) => `<div class="an-box"><h4>${title}</h4>${body || '<small>No data yet.</small>'}</div>`;
  const donut = (data, palette = colors) => {
    const total = data.reduce((s, x) => s + x[1], 0); if (!total) return '';
    let at = 0;
    return `<svg class="an-donut" viewBox="0 0 42 42">${data.map(([, n], i) => { const p = n / total * 100, c = `<circle cx="21" cy="21" r="15.9" fill="none" stroke="${palette[i % palette.length]}" stroke-width="5" stroke-dasharray="${p} ${100 - p}" stroke-dashoffset="${-at}"/>`; at += p; return c; }).join('')}</svg>` +
      data.map(([k, n], i) => `<div class="an-key"><span><i style="background:${palette[i % palette.length]}"></i>${esc(k)}</span><b>${n} (${Math.round(n / total * 100)}%)</b></div>`).join('');
  };
  const bars = (data, color) => { const max = Math.max(1, ...data.map(x => x[1])); return data.slice(0, 10).map(([k, n]) => `<div class="an-bar"><div><span>${esc(k)}</span><strong style="font-size:1rem">${n}</strong></div><b style="width:${Math.max(2, n / max * 100)}%;background:${color}"></b></div>`).join(''); };
  const when = m => new Date(Number(m.timestamp) || m.created_at?.seconds * 1000 || m.created_at || NaN);
  const line = list => {
    const months = {};
    list.map(when).filter(d => !isNaN(d)).sort((a, b) => a - b).forEach(d => { const k = d.toLocaleDateString('en-US', { month: 'short', year: 'numeric' }); months[k] = (months[k] || 0) + 1; });
    const e = Object.entries(months).slice(-8); if (!e.length) return '';
    const max = Math.max(...e.map(x => x[1])), x = i => 30 + i * (740 / Math.max(1, e.length - 1)), y = n => 190 - n / max * 160;
    return `<svg class="an-line" viewBox="0 0 800 220"><polyline fill="none" stroke="#2563eb" stroke-width="3" points="${e.map(([, n], i) => x(i) + ',' + y(n)).join(' ')}"/>${e.map(([k, n], i) => `<circle cx="${x(i)}" cy="${y(n)}" r="5" fill="#2563eb"/><text x="${x(i)}" y="${y(n) - 12}" text-anchor="middle">${n}</text><text x="${x(i)}" y="214" text-anchor="middle">${k}</text>`).join('')}</svg>`;
  };
  const people = list => [...list].sort((a, b) => (when(b) || 0) - (when(a) || 0)).slice(0, 5).map(m => { const n = m.name || m.full_name || 'Member'; return `<div class="an-person"><em>${esc(n[0])}</em><div><b>${esc(n)}</b><br><small>${esc([m.student_id, m.department, m.intake && 'Intake ' + m.intake].filter(Boolean).join(' · '))}</small></div></div>`; }).join('');

  let last = '';
  function render() {
    paint();
    const panel = document.getElementById('admin-panel-overview'), data = window.__bubtdcData?.();
    if (!panel || !data) return;
    window.bubtdcDownloadsSection?.(panel);
    const { members: m, existing: old, events: ev } = data;
    const sign = JSON.stringify([m.length, old.length, ev.length, m.map(x => x.status)]);
    let root = panel.querySelector('.an:not(.an-downloads)');
    if (root && sign === last) return;
    last = sign;
    if (!root) { root = document.createElement('div'); root.className = 'an'; panel.prepend(root); }
    const status = x => String(x.status || 'Pending').toLowerCase(), approved = m.filter(x => status(x) === 'approved').length, today = new Date().toLocaleDateString('en-CA');
    const upcoming = ev.filter(e => e.event_date >= today).length;
    const stats = [['New Members', m.length, '#38bdf8', 'Registered in the portal'], ['Legacy Members', old.length, '#a78bfa', 'Pre-portal records'], ['Total Events', ev.length, '#2dd4bf', `${upcoming} upcoming · ${ev.length - upcoming} past`], ['Approved Members', approved, '#34d399', `${m.length - approved} not approved`], ['Pending', m.filter(x => status(x) === 'pending').length, '#fbbf24', 'Awaiting review'], ['Rejected', m.filter(x => status(x) === 'rejected').length, '#fb7185', 'Applications'], ['Upcoming Events', upcoming, '#fbbf24', 'Scheduled events'], ['Joined Today', m.filter(x => !isNaN(when(x)) && when(x).toLocaleDateString('en-CA') === today).length, '#38bdf8', 'New records']];
    root.innerHTML = `<div class="an-stats">${stats.map(([t, n, c, s]) => `<div class="an-box"><h4>${t}</h4><strong style="color:${c}">${n}</strong><small>${s}</small></div>`).join('')}</div>
<div class="an-row">${box('Application Status', donut(group(m, x => String(x.status || 'pending').replace(/^./, c => c.toUpperCase())), ['#10b981', '#f59e0b', '#f43f5e']))}${box('Payment Method', donut(group(m, x => x.payment_method), ['#6366f1', '#f59e0b', '#0ea5e9']))}</div>
${box('New Member Registrations Over Time', line(m))}
<div class="an-row">${box('New Members by Intake', bars(group(m, x => x.intake), '#2563eb'))}${box('Legacy Members by Intake', bars(group(old, x => x.intake), '#8b5cf6'))}</div>
<div class="an-row">${box('New Members by Department', bars(group(m, x => x.department), '#2563eb'))}${box('Legacy Members by Department', bars(group(old, x => x.department), '#8b5cf6'))}</div>
<div class="an-row">${box('New — Gender Split', donut(group(m, x => x.gender)))}${box('Legacy — Gender Split', donut(group(old, x => x.gender)))}${box('Members by Semester', donut(group(m, x => x.semester)))}</div>
<div class="an-row">${box('Events by Status', donut(group(ev, e => e.event_date >= today ? 'Upcoming' : 'Completed')))}${box('Events by Category', bars(group(ev, e => e.category), '#10b981'))}</div>
<div class="an-row">${box('Recently Joined Members', people(m))}${box('Recent Legacy Records', people(old))}</div>`;
  }
  setInterval(() => { if (document.body.classList.contains('admin-dashboard-active')) render(); }, 2000);
  paint(); setTimeout(paint, 1500);
})();
