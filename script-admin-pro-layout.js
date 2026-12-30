
(() => {
  'use strict';

  function initBUBTDCAdminLayout() {
    const dashboard = document.getElementById('admin-dashboard');
    if (!dashboard || dashboard.dataset.proLayoutReady === '1') return;

    const direct = Array.from(dashboard.children).filter(el => el.nodeType === 1);
    const pickClass = cls => direct.find(el => el.classList.contains(cls));
    const pickHeading = phrase => direct.find(el => Array.from(el.querySelectorAll('h3, h2')).some(h => (h.textContent || '').trim().toLowerCase().includes(phrase.toLowerCase())));
    const header = pickClass('admin-header');
    const overview = pickClass('admin-overview-grid');
    const analytics = pickClass('admin-analytics-grid');
    const recent = pickClass('recent-grid');
    const profile = pickClass('admin-profile-card');
    const website = pickHeading('Website Control Center');
    const notices = pickHeading('Notice & Announcement Center');
    const events = direct.find(el => el.id === 'event-admin-manager') || pickHeading('Event Registration Manager');
    const hero = pickHeading('Homepage Hero Slider');
    const gallery = dashboard.querySelector('.gallery-admin-manager') || pickHeading('Gallery Manager');
    const archiveSetup = pickHeading('Committee Archive Setup');
    const memberTable = dashboard.querySelector('#members-table-body')?.closest('.form-card');
    const existingMemberTable = direct.find(el => el.id === 'existing-member-admin-panel');
    const committeeManager = direct.find(el => el.id === 'committee-admin-manager');
    const maintenanceManager = direct.find(el => el.id === 'admin-maintenance-manager');
    const radarManager = document.getElementById('legacy-notice-manager');
    if (radarManager) { radarManager.hidden = false; radarManager.removeAttribute('aria-hidden'); }
    const certificateManager = direct.find(el => el.id === 'admin-certificate-manager');
    const ticketsManager = direct.find(el => el.id === 'admin-event-tickets-manager');

    const sessionPanel = document.createElement('section');
    sessionPanel.className = 'form-card admin-session-management';
    sessionPanel.id = 'admin-session-management';
    sessionPanel.innerHTML = `
      <div class="admin-session-heading">
        <div><span class="admin-profile-eyebrow">ACCOUNT SECURITY</span><h3>Session Management</h3><p>Review devices currently signed in to this administrator account.</p></div>
        <span class="admin-session-count"><i class="fa-solid fa-shield-halved" aria-hidden="true"></i> <strong id="admin-session-total">0</strong> Active Sessions</span>
      </div>
      <div class="admin-account-details">
        <div class="admin-account-details-head"><div><h4>Account Information</h4><p>Administrator identity and current website access details.</p></div><span class="admin-account-secure"><i class="fa-solid fa-lock" aria-hidden="true"></i> Verified account</span></div>
        <div class="admin-account-grid">
          <div><span>Full name</span><strong id="admin-account-name">Loading…</strong></div>
          <div><span>Email address</span><strong id="admin-account-email">Loading…</strong></div>
          <div><span>Phone number</span><strong id="admin-account-phone">Loading…</strong></div>
          <div><span>Administrator UID</span><strong id="admin-account-uid">Loading…</strong></div>
          <div><span>Website</span><strong id="admin-account-website">Loading…</strong></div>
          <div><span>Sign-in method</span><strong id="admin-account-provider">Loading…</strong></div>
          <div><span>Account created</span><strong id="admin-account-created">Loading…</strong></div>
          <div><span>Last sign-in</span><strong id="admin-account-last-signin">Loading…</strong></div>
          <div><span>Email verification</span><strong id="admin-account-email-verified">Loading…</strong></div>
          <div><span>Current session</span><strong id="admin-account-current-device">Loading…</strong></div>
          <div><span>Current IP address</span><strong id="admin-account-current-ip">Loading…</strong></div>
        </div>
      </div>
      <div class="admin-session-current-banner"><span class="admin-session-live-dot"></span><div><strong>Current Session</strong><span id="admin-current-session-state">Checking this device…</span></div></div>
      <div class="admin-session-group"><div class="admin-session-group-head"><div><span class="admin-session-group-icon mobile"><i class="fa-solid fa-mobile-screen-button" aria-hidden="true"></i></span><div><h4>Mobile Session</h4><p>Phones and tablets currently signed in</p></div></div><span class="admin-session-type-label">MOBILE</span></div><div id="admin-mobile-sessions" class="admin-session-list"><div class="admin-session-empty">Loading mobile sessions…</div></div></div>
      <div class="admin-session-group"><div class="admin-session-group-head"><div><span class="admin-session-group-icon desktop"><i class="fa-solid fa-desktop" aria-hidden="true"></i></span><div><h4>Desktop Session</h4><p>Desktop and laptop browsers currently signed in</p></div></div><span class="admin-session-type-label">DESKTOP</span></div><div id="admin-desktop-sessions" class="admin-session-list"><div class="admin-session-empty">Loading desktop sessions…</div></div></div>
      <div class="admin-session-footer"><div><strong>Sign out everywhere</strong><p>End all active administrator sessions across connected devices.</p></div><button type="button" id="admin-logout-all-devices" class="admin-logout-all-btn"><i class="fa-solid fa-right-from-bracket" aria-hidden="true"></i> Logout from All Devices</button></div>
      <p class="admin-session-privacy-note"><i class="fa-solid fa-circle-info" aria-hidden="true"></i> IP addresses are retrieved through a public IP lookup service for account-security visibility. Session details update while devices are connected to the website.</p>
    `;

    const shell = document.createElement('div');
    shell.className = 'admin-layout-shell';
    shell.id = 'bubtdc-admin-layout';

    const sidebar = document.createElement('aside');
    sidebar.className = 'admin-sidebar';
    sidebar.setAttribute('aria-label', 'Administrator navigation');
    sidebar.innerHTML = `
      <div class="admin-sidebar-brand">
        <span class="admin-brand-mark" aria-hidden="true"><i class="fa-solid fa-border-all"></i></span>
        <div class="admin-brand-copy"><strong>BUBTDC ADMIN</strong></div>
        <button type="button" class="admin-sidebar-close" id="admin-sidebar-close" aria-label="Close admin menu"><i class="fa-solid fa-xmark" aria-hidden="true"></i></button>
      </div>
      <div class="admin-sidebar-profile">
        <div class="admin-sidebar-avatar" id="admin-sidebar-avatar"><i class="fa-solid fa-user-shield"></i><img id="admin-sidebar-photo" alt="Administrator profile" hidden></div>
        <div class="admin-sidebar-usercopy"><strong id="admin-sidebar-name">Administrator</strong><span id="admin-sidebar-email">Secure admin access</span></div>
      </div>
      <div class="admin-sidebar-section-label">MANAGEMENT</div>
      <nav class="admin-sidebar-nav" aria-label="Admin sections">
        <button type="button" class="admin-nav-item is-active" data-admin-panel="overview" data-title="Analytics Dashboard" data-kicker="ADMIN OVERVIEW" data-description="Real-time breakdown of new and old member registrations, approval status, payment methods, department distribution and recent activity."><span class="admin-nav-icon"><i class="fa-solid fa-chart-line"></i></span><span>Analytics</span></button>
        <button type="button" class="admin-nav-item" data-admin-panel="members" data-title="New Members" data-kicker="MEMBER MANAGEMENT" data-description="Review new member applications, search by name, email, student ID, intake, section, role, mobile number or gender, and manage membership approvals."><span class="admin-nav-icon"><i class="fa-solid fa-user-plus"></i></span><span>New Members</span><small class="admin-nav-count" id="admin-sidebar-member-count">0</small></button>
        <button type="button" class="admin-nav-item" data-admin-panel="existing" data-title="Old Members" data-description="Review old-member records, update profiles, manage approvals and export session-based records."><span class="admin-nav-icon"><i class="fa-solid fa-user-check"></i></span><span>Old Members</span><small class="admin-nav-count" id="admin-sidebar-existing-count">0</small></button>
        <button type="button" class="admin-nav-item" data-admin-panel="events" data-title="Event Management" data-description="Create and update club events, registration links, schedules and event details."><span class="admin-nav-icon"><i class="fa-regular fa-calendar-days"></i></span><span>Events</span></button>
        <button type="button" class="admin-nav-item" data-admin-panel="tickets" data-title="Event Registrations" data-kicker="REGISTRATION &amp; CHECK-IN" data-description="Open registration for events, approve participants, adjudicators, volunteers and guests, and run QR check-in on the event day."><span class="admin-nav-icon"><i class="fa-solid fa-ticket"></i></span><span>Registrations</span><small class="admin-nav-count admin-nav-state" id="admin-sidebar-tickets-state">0</small></button>
        <button type="button" class="admin-nav-item" data-admin-panel="media" data-title="Galleries" data-description="Manage homepage slider images and the public club photo gallery."><span class="admin-nav-icon"><i class="fa-regular fa-images"></i></span><span>Galleries</span></button>
        <button type="button" class="admin-nav-item" data-admin-panel="committees" data-title="Committee Management" data-description="Create committee terms and manually upload, edit and publish executive member profiles."><span class="admin-nav-icon"><i class="fa-solid fa-people-group"></i></span><span>Committees</span></button>
        <button type="button" class="admin-nav-item" data-admin-panel="website" data-title="Website Settings" data-description="Manage homepage content, portal settings and public website controls."><span class="admin-nav-icon"><i class="fa-solid fa-sliders"></i></span><span>Website Settings</span></button>
        <button type="button" class="admin-nav-item" data-admin-panel="maintenance" data-title="Maintenance Mode" data-kicker="SITE AVAILABILITY" data-description="Take the public website offline for updates with a professional notice, expected return time and live countdown."><span class="admin-nav-icon"><i class="fa-solid fa-screwdriver-wrench"></i></span><span>Maintenance</span><small class="admin-nav-count admin-nav-state" id="admin-sidebar-maint-state">OFF</small></button>
        <button type="button" class="admin-nav-item" data-admin-panel="certificates" data-title="Certificate Generator" data-kicker="ADMIN GENERATOR" data-description="Generate 300 DPI A4 landscape certificates for the Debating Club of BUBT."><span class="admin-nav-icon"><i class="fa-solid fa-award"></i></span><span>Certificate Generate</span></button>
        <button type="button" class="admin-nav-item" data-admin-panel="notices" data-title="Live Radar" data-description="Update the live announcement ticker shown across the club website."><span class="admin-nav-icon"><i class="fa-solid fa-bullhorn"></i></span><span>Live Radar</span></button>
        <button type="button" class="admin-nav-item" data-admin-panel="profile" data-title="Profile" data-kicker="ACCOUNT & SECURITY" data-description="View administrator information, review active sessions and manage account security."><span class="admin-nav-icon"><i class="fa-solid fa-user-shield"></i></span><span>Profile</span></button>
      </nav>
      <div class="admin-sidebar-bottom">
        <button type="button" class="admin-theme-toggle" id="admin-theme-toggle" aria-pressed="false"><span><i class="fa-regular fa-sun"></i></span><span>Theme</span><span class="admin-theme-track"><i></i></span></button>
        <div class="admin-sidebar-logout-slot" id="admin-sidebar-logout-slot"></div>
        <div class="admin-sidebar-footnote"><i class="fa-solid fa-shield-halved"></i> Protected administrator area</div>
      </div>`;

    const workspace = document.createElement('div');
    workspace.className = 'admin-workspace';

    const mobileTopbar = document.createElement('div');
    mobileTopbar.className = 'admin-mobile-topbar';
    mobileTopbar.innerHTML = `
      <button type="button" class="admin-mobile-menu-toggle" id="admin-mobile-menu-toggle" aria-label="Open admin menu" aria-controls="bubtdc-admin-sidebar" aria-expanded="false"><i class="fa-solid fa-bars" aria-hidden="true"></i></button>
      <strong>ADMIN DASHBOARD</strong>`;

    const mobileBackdrop = document.createElement('button');
    mobileBackdrop.type = 'button';
    mobileBackdrop.className = 'admin-drawer-backdrop';
    mobileBackdrop.setAttribute('aria-label', 'Close admin menu');
    mobileBackdrop.setAttribute('tabindex', '-1');

    sidebar.id = 'bubtdc-admin-sidebar';
    const panelsHost = document.createElement('div');
    panelsHost.className = 'admin-panels-host';
    panelsHost.id = 'admin-panels-host';

    const panelSpecs = [
      { id: 'overview', title: 'Analytics Dashboard', items: [overview, analytics, recent] },
      { id: 'members', title: 'Member Management', items: [memberTable] },
      { id: 'existing', title: 'Old Members', items: [existingMemberTable] },
      { id: 'events', title: 'Event Management', items: [events] },
      { id: 'tickets', title: 'Event Registrations', items: [ticketsManager] },
      { id: 'media', title: 'Media Management', items: [hero, gallery] },
      { id: 'committees', title: 'Committee Management', items: [archiveSetup, committeeManager] },
      { id: 'notices', title: 'Live Radar', items: [radarManager, notices] },
      { id: 'website', title: 'Website Settings', items: [website] },
      { id: 'maintenance', title: 'Maintenance Mode', items: [maintenanceManager] },
      { id: 'certificates', title: 'Certificate Generator', items: [certificateManager] },
      { id: 'profile', title: 'Profile', items: [profile, sessionPanel] }
    ];

    const used = new Set([header]);
    panelSpecs.forEach(spec => {
      spec.items = spec.items.filter(Boolean);
      spec.items.forEach(node => used.add(node));
      const panel = document.createElement('section');
      panel.className = 'admin-panel-view' + (spec.id === 'overview' ? ' is-active' : '');
      panel.id = `admin-panel-${spec.id}`;
      panel.dataset.adminPanelView = spec.id;
      panel.setAttribute('aria-label', spec.title);
      spec.items.forEach(node => panel.appendChild(node));
      panelsHost.appendChild(panel);
    });

    // Preserve any unexpected existing dashboard content in a visible fallback panel.
    const extras = direct.filter(node => !used.has(node));
    if (extras.length) {
      const panel = document.createElement('section');
      panel.className = 'admin-panel-view';
      panel.id = 'admin-panel-additional';
      panel.dataset.adminPanelView = 'additional';
      extras.forEach(node => panel.appendChild(node));
      panelsHost.appendChild(panel);
    }

    // Move the original header into the workspace and restyle it as a persistent top bar.
    if (header) {
      header.classList.add('admin-topbar');
      const h2 = header.querySelector('h2');
      if (h2) {
        h2.textContent = 'Analytics Dashboard';
        h2.dataset.kicker = 'ADMIN OVERVIEW';
        const titleWrap = document.createElement('div');
        titleWrap.className = 'admin-topbar-title';
        header.insertBefore(titleWrap, h2);
        titleWrap.appendChild(h2);
        const desc = document.createElement('p');
        desc.className = 'admin-page-description';
        desc.textContent = 'Real-time breakdown of new and old member registrations, approval status, payment methods, department distribution and recent activity.';
        titleWrap.appendChild(desc);
      }
      const controls = header.querySelector('.admin-controls');
      const logout = header.querySelector('#btn-logout');
      const logoutSlot = sidebar.querySelector('#admin-sidebar-logout-slot');
      if (logout && logoutSlot) {
        logout.innerHTML = '<i class="fa-solid fa-arrow-right-from-bracket" aria-hidden="true"></i><span>Logout</span>';
        logout.classList.add('admin-sidebar-logout');
        logoutSlot.appendChild(logout);
      }
      if (controls) controls.classList.add('admin-topbar-actions');

    }

    // Add IT Club-inspired member search controls while preserving the original Firebase table and actions.
    if (memberTable && !memberTable.querySelector('#admin-member-search')) {
      memberTable.classList.add('admin-member-table-card');
      const memberCardHead = document.createElement('div');
      memberCardHead.className = 'admin-section-head admin-member-card-head';
      memberCardHead.innerHTML = '<div><h3>New Members</h3><p>Review and manage recent membership applications and approved member records.</p></div><span class="admin-badge"><i class="fa-solid fa-user-plus"></i> New registrations</span>';
      memberTable.insertBefore(memberCardHead, memberTable.firstChild);
      const toolbar = document.createElement('div');
      toolbar.className = 'admin-member-toolbar';
      toolbar.innerHTML = `
        <div class="admin-member-toolbar-main">
          <label class="admin-member-searchbox" for="admin-member-search"><i class="fa-solid fa-magnifying-glass" aria-hidden="true"></i><input type="search" id="admin-member-search" aria-label="Search members" placeholder="Search by name, email, student ID, intake, section, role, mobile or gender..."></label>
          <select id="admin-member-cycle" aria-label="Filter members by membership session"><option value="Fall 2026" selected>Fall 2026</option><option value="Summer 2026">Summer 2026</option><option value="Spring 2027">Spring 2027</option><option value="Summer 2027">Summer 2027</option><option value="Fall 2027">Fall 2027</option><option value="all">All sessions</option></select>
          <select id="admin-member-status" aria-label="Filter by member status"><option value="all">All statuses</option><option value="approved">Approved</option><option value="pending">Pending</option><option value="rejected">Rejected</option></select>
          <button type="button" id="admin-member-search-button" class="admin-mini-primary"><i class="fa-solid fa-magnifying-glass"></i> Search</button>
          <button type="button" id="admin-member-reset-button" class="admin-mini-secondary">Reset</button>
        </div>
        <div class="admin-member-utilities">
          <span class="admin-member-count"><i class="fa-solid fa-database" aria-hidden="true"></i> <span id="admin-member-visible-count">0 records</span></span>
          <button type="button" id="btn-member-copy-sheets" class="admin-mini-secondary" title="Copy all Member Directory rows for Google Sheets"><i class="fa-solid fa-copy"></i> Copy for Sheets</button>
          <button type="button" id="admin-member-assign-fall" class="admin-mini-secondary" title="Set every current member record to Fall 2026"><i class="fa-solid fa-calendar-check"></i> Set All → Fall 2026</button>
        </div>`;
      const tableWrap = memberTable.querySelector('.table-responsive');
      memberTable.insertBefore(toolbar, tableWrap || memberTable.firstChild);

      // Reuse the original CSV export button and its existing export handler.
      const exportButton = header?.querySelector('#btn-export');
      if (exportButton) {
        exportButton.classList.remove('btn-export');
        exportButton.classList.add('admin-mini-export');
        exportButton.title = 'Export Member Directory as CSV';
        exportButton.innerHTML = '<i class="fa-solid fa-file-csv" aria-hidden="true"></i> Export CSV';
        toolbar.querySelector('.admin-member-toolbar-main')?.appendChild(exportButton);
      }
    }

    if (existingMemberTable && !existingMemberTable.querySelector('#admin-existing-search')) {
      existingMemberTable.classList.add('admin-member-table-card');
      const toolbar = document.createElement('div');
      toolbar.className = 'admin-member-toolbar';
      toolbar.innerHTML = `
        <div class="admin-member-toolbar-main">
          <label class="admin-member-searchbox" for="admin-existing-search"><i class="fa-solid fa-magnifying-glass" aria-hidden="true"></i><input type="search" id="admin-existing-search" aria-label="Search old members" placeholder="Search by name, email, student ID, intake, section or mobile..."></label>
          <select id="admin-existing-cycle" aria-label="Filter old members by membership session"><option value="Fall 2026" selected>Fall 2026</option><option value="Summer 2026">Summer 2026</option><option value="Spring 2027">Spring 2027</option><option value="Summer 2027">Summer 2027</option><option value="Fall 2027">Fall 2027</option><option value="all">All sessions</option></select>
          <select id="admin-existing-status" aria-label="Filter old-member status"><option value="all">All statuses</option><option value="approved">Approved</option><option value="pending">Pending</option><option value="rejected">Rejected</option></select>
          <button type="button" id="admin-existing-search-button" class="admin-mini-primary"><i class="fa-solid fa-magnifying-glass"></i> Search</button>
          <button type="button" id="admin-existing-reset-button" class="admin-mini-secondary">Reset</button>
          <button type="button" id="btn-existing-export" class="admin-mini-export"><i class="fa-solid fa-file-csv"></i> Export CSV</button>
        </div>
        <div class="admin-member-utilities">
          <button type="button" id="btn-existing-copy-sheets" class="admin-mini-secondary" title="Copy all old-member rows for Google Sheets"><i class="fa-solid fa-copy"></i> Copy for Sheets</button>
          <button type="button" id="admin-existing-assign-fall" class="admin-mini-secondary" title="Set every current old-member record to Fall 2026"><i class="fa-solid fa-calendar-check"></i> Set All → Fall 2026</button>
        </div>`;
      const tableWrap = existingMemberTable.querySelector('.table-responsive');
      const cardHead = document.createElement('div');
      cardHead.className = 'admin-section-head admin-member-card-head';
      cardHead.innerHTML = '<div><h3>Old Member Records</h3><p>Manage old-member records, profile updates and approval status by membership session.</p></div><span class="admin-badge"><i class="fa-solid fa-database"></i> <span id="admin-existing-visible-count">0</span> visible / <span id="existing-member-record-total">0</span> total</span>';
      existingMemberTable.insertBefore(cardHead, existingMemberTable.firstChild);
      existingMemberTable.insertBefore(toolbar, tableWrap || existingMemberTable.firstChild.nextSibling);
    }

    // Add matching 10-row pagination footers to both member tables.
    function ensureMemberPagination(card, footerId, label) {
      if (!card || card.querySelector(`#${footerId}`)) return;
      const footer = document.createElement('div');
      footer.className = 'admin-member-pagination';
      footer.id = footerId;
      footer.setAttribute('aria-label', `${label} pagination`);
      footer.innerHTML = `
        <div class="admin-pagination-summary" aria-live="polite">Showing 0 members</div>
        <div class="admin-pagination-controls">
          <button type="button" class="admin-page-arrow" data-page-step="-1" aria-label="Previous page"><i class="fa-solid fa-chevron-left" aria-hidden="true"></i><span>Previous</span></button>
          <div class="admin-page-numbers" aria-label="Page numbers"></div>
          <button type="button" class="admin-page-arrow" data-page-step="1" aria-label="Next page"><span>Next</span><i class="fa-solid fa-chevron-right" aria-hidden="true"></i></button>
        </div>`;
      const tableWrap = card.querySelector('.table-responsive');
      if (tableWrap) tableWrap.insertAdjacentElement('afterend', footer);
      else card.appendChild(footer);
    }
    ensureMemberPagination(memberTable, 'admin-member-pagination', 'New Members');
    ensureMemberPagination(existingMemberTable, 'admin-existing-pagination', 'Old Members');

    // Install the new shell and keep every original form/ID intact for existing Firebase handlers.
    dashboard.replaceChildren();
    shell.appendChild(mobileBackdrop);
    shell.appendChild(sidebar);
    workspace.appendChild(mobileTopbar);
    if (header) workspace.appendChild(header);
    workspace.appendChild(panelsHost);
    shell.appendChild(workspace);
    dashboard.appendChild(shell);
    dashboard.dataset.proLayoutReady = '1';

    const mobileMenuButton = mobileTopbar.querySelector('#admin-mobile-menu-toggle');
    const closeMenuButton = sidebar.querySelector('#admin-sidebar-close');
    function closeAdminDrawer() {
      sidebar.classList.remove('is-open');
      shell.classList.remove('admin-drawer-open');
      document.body.classList.remove('admin-drawer-open');
      mobileMenuButton?.setAttribute('aria-expanded', 'false');
    }
    function openAdminDrawer() {
      if (!window.matchMedia('(max-width: 760px)').matches) return;
      sidebar.classList.add('is-open');
      shell.classList.add('admin-drawer-open');
      document.body.classList.add('admin-drawer-open');
      mobileMenuButton?.setAttribute('aria-expanded', 'true');
      closeMenuButton?.focus({ preventScroll: true });
    }
    mobileMenuButton?.addEventListener('click', openAdminDrawer);
    closeMenuButton?.addEventListener('click', closeAdminDrawer);
    mobileBackdrop.addEventListener('click', closeAdminDrawer);
    document.addEventListener('keydown', event => {
      if (event.key === 'Escape' && shell.classList.contains('admin-drawer-open')) {
        closeAdminDrawer();
        mobileMenuButton?.focus({ preventScroll: true });
      }
    });
    window.addEventListener('resize', () => {
      if (!window.matchMedia('(max-width: 760px)').matches) closeAdminDrawer();
    }, { passive: true });

    const navItems = Array.from(sidebar.querySelectorAll('[data-admin-panel]'));
    const panels = Array.from(panelsHost.querySelectorAll('[data-admin-panel-view]'));
    const titleEl = header?.querySelector('h2');
    const descriptionEl = header?.querySelector('.admin-page-description');
    header?.classList.add('is-overview');

    function activatePanel(name, shouldScroll = true) {
      const button = navItems.find(item => item.dataset.adminPanel === name);
      const panel = panels.find(item => item.dataset.adminPanelView === name);
      if (!button || !panel) return;
      navItems.forEach(item => {
        const active = item === button;
        item.classList.toggle('is-active', active);
        item.setAttribute('aria-current', active ? 'page' : 'false');
      });
      panels.forEach(item => {
        const active = item === panel;
        item.classList.toggle('is-active', active);
        item.hidden = !active;
      });
      if (titleEl) {
        const headings = {
          overview: ['Admin Overview', 'Analytics Dashboard'],
          members: ['Member Management', 'Manage BUBTDC Members'],
          existing: ['Member Management', 'Manage BUBTDC Members']
        };
        const title = button.dataset.title || button.textContent.trim();
        const [kicker, heading] = headings[name] || [title, 'Manage ' + title];
        titleEl.textContent = heading;
        titleEl.dataset.kicker = kicker.toUpperCase();
      }
      if (descriptionEl) descriptionEl.textContent = button.dataset.description || '';
      header?.classList.toggle('is-overview', name === 'overview');
      header?.classList.toggle('is-hidden-for-events', name === 'events');
      if (shouldScroll) window.scrollTo({ top: 0, behavior: 'smooth' });
      if (name === 'members') applyMemberFilters();
      if (name === 'existing') applyExistingMemberFilters();
    }
    navItems.forEach(item => item.addEventListener('click', () => {
      if (item.dataset.adminPanel === 'profile') {
        closeAdminDrawer();
        if (!window.__bubtdcAdminAuthenticated) {
          window.showToast?.('Please sign in as an administrator to view this profile.', 'error');
          window.navigate?.('admin');
          return;
        }
        window.navigate?.('admin-profile');
        if (window.__bubtdcAdminWebsiteProfileData) {
          window.bubtdcAdminWebsiteProfile?.renderProfile(window.__bubtdcAdminWebsiteProfileData);
        }
        window.bubtdcAdminWebsiteProfile?.renderSessions(window.__bubtdcAdminSessionState || {});
        return;
      }
      activatePanel(item.dataset.adminPanel);
      closeAdminDrawer();
    }));
    dashboard.querySelector('#admin-logout-all-devices')?.addEventListener('click', async event => {
      const button = event.currentTarget;
      if (button.disabled) return;
      if (typeof window.bubtdcAdminLogoutAllSessions !== 'function') {
        window.showToast?.('Session security is not available right now. Refresh the dashboard and try again.', 'error');
        return;
      }
      if (!window.confirm('Log out this administrator account from all active devices?')) return;
      button.disabled = true;
      const original = button.innerHTML;
      button.innerHTML = '<i class="fa-solid fa-circle-notch fa-spin" aria-hidden="true"></i> Signing out…';
      try { await window.bubtdcAdminLogoutAllSessions(); }
      catch (error) { window.showToast?.(error?.message || 'Could not end all sessions.', 'error'); }
      finally { button.disabled = false; button.innerHTML = original; }
    });

    const committeeShortcut = header?.querySelector('#btn-open-committee-manager');
    if (committeeShortcut) committeeShortcut.addEventListener('click', () => activatePanel('committees', false));

    // A dashboard-only appearance switch avoids changing the public website's theme preference.
    const themeButton = sidebar.querySelector('#admin-theme-toggle');
    if (themeButton) themeButton.addEventListener('click', () => {
      const light = shell.classList.toggle('admin-light');
      themeButton.setAttribute('aria-pressed', light ? 'true' : 'false');
      const icon = themeButton.querySelector('span:first-child i');
      if (icon) icon.className = light ? 'fa-regular fa-moon' : 'fa-regular fa-sun';
      const label = themeButton.querySelector('span:nth-child(2)');
      if (label) label.textContent = light ? 'Light appearance' : 'Dark appearance';
    });

    const normalizeAdminMemberSearch = value => String(value ?? '').normalize('NFKC').toLowerCase().replace(/\s+/g, ' ').trim();

    // A single controller keeps filtering and pagination in sync for both directories.
    function createMemberPaginationController(bodyId, footerId, memberLabel) {
      const body = dashboard.querySelector(`#${bodyId}`);
      const footer = dashboard.querySelector(`#${footerId}`);
      const summary = footer?.querySelector('.admin-pagination-summary');
      const pageNumbers = footer?.querySelector('.admin-page-numbers');
      const pageSize = 10;
      const state = { page: 1, total: 0, matches: [] };
      if (!body || !footer || !summary || !pageNumbers) {
        return { render: () => {}, reset: () => {} };
      }

      let noMatchRow = null;
      function ensureNoMatchRow() {
        if (!noMatchRow) {
          noMatchRow = document.createElement('tr');
          noMatchRow.dataset.adminPaginationEmpty = 'true';
          noMatchRow.innerHTML = '<td colspan="6" class="admin-pagination-empty-cell">No matching members found. Try changing your search or filters.</td>';
        }
        if (!body.contains(noMatchRow)) body.appendChild(noMatchRow);
      }

      function pageList(totalPages, currentPage) {
        if (totalPages <= 7) return Array.from({ length: totalPages }, (_, index) => index + 1);
        const pages = [1];
        const middleStart = Math.max(2, currentPage - 1);
        const middleEnd = Math.min(totalPages - 1, currentPage + 1);
        if (middleStart > 2) pages.push('…');
        for (let page = middleStart; page <= middleEnd; page++) pages.push(page);
        if (middleEnd < totalPages - 1) pages.push('…');
        pages.push(totalPages);
        return pages;
      }

      function renderPage() {
        ensureNoMatchRow();
        const rows = Array.from(body.querySelectorAll('tr')).filter(row => row !== noMatchRow);
        const actualRows = rows.filter(row => !(row.cells.length === 1 && Number(row.cells[0]?.colSpan || 1) > 1));
        const originalEmptyRow = rows.find(row => row.cells.length === 1 && Number(row.cells[0]?.colSpan || 1) > 1);

        if (!actualRows.length && originalEmptyRow) {
          originalEmptyRow.style.display = '';
          noMatchRow.style.display = 'none';
          footer.hidden = true;
          summary.textContent = `0 ${memberLabel.toLowerCase()}`;
          pageNumbers.innerHTML = '';
          footer.querySelector('[data-page-step="-1"]').disabled = true;
          footer.querySelector('[data-page-step="1"]').disabled = true;
          return;
        }

        const totalPages = Math.max(1, Math.ceil(state.matches.length / pageSize));
        state.page = Math.min(Math.max(1, state.page), totalPages);
        const startIndex = (state.page - 1) * pageSize;
        const endIndex = Math.min(startIndex + pageSize, state.matches.length);
        const visibleRows = new Set(state.matches.slice(startIndex, endIndex));

        actualRows.forEach(row => { row.style.display = visibleRows.has(row) ? '' : 'none'; });
        if (originalEmptyRow) originalEmptyRow.style.display = 'none';
        noMatchRow.style.display = state.matches.length ? 'none' : '';

        if (state.matches.length) {
          summary.textContent = `Showing page ${state.page} of ${totalPages} • ${state.matches.length} total ${memberLabel.toLowerCase()}`;
        } else {
          summary.textContent = `No ${memberLabel.toLowerCase()} match the selected filters`;
        }

        footer.hidden = state.matches.length <= pageSize;
        const previous = footer.querySelector('[data-page-step="-1"]');
        const next = footer.querySelector('[data-page-step="1"]');
        previous.disabled = state.page <= 1;
        next.disabled = state.page >= totalPages;
        pageNumbers.innerHTML = pageList(totalPages, state.page).map(page => {
          if (page === '…') return '<span class="admin-page-ellipsis" aria-hidden="true">…</span>';
          const active = page === state.page;
          return `<button type="button" class="admin-page-number${active ? ' is-active' : ''}" data-page-number="${page}" aria-label="Go to page ${page}" aria-current="${active ? 'page' : 'false'}">${page}</button>`;
        }).join('');
      }

      footer.addEventListener('click', event => {
        const button = event.target.closest('button');
        if (!button || button.disabled) return;
        if (button.hasAttribute('data-page-number')) {
          state.page = Number(button.dataset.pageNumber) || 1;
        } else if (button.hasAttribute('data-page-step')) {
          state.page += Number(button.dataset.pageStep) || 0;
        } else {
          return;
        }
        renderPage();
      });

      return {
        render(matches, resetPage = false) {
          state.matches = Array.isArray(matches) ? matches : [];
          state.total = state.matches.length;
          if (resetPage) state.page = 1;
          renderPage();
        },
        reset() { state.page = 1; }
      };
    }

    const memberPagination = createMemberPaginationController('members-table-body', 'admin-member-pagination', 'members');
    const existingPagination = createMemberPaginationController('existing-members-table-body', 'admin-existing-pagination', 'old members');

    const memberSearch = dashboard.querySelector('#admin-member-search');
    const memberStatus = dashboard.querySelector('#admin-member-status');
    const memberCycle = dashboard.querySelector('#admin-member-cycle');
    const memberVisibleCount = dashboard.querySelector('#admin-member-visible-count');
    function applyMemberFilters(resetPage = false) {
      const body = dashboard.querySelector('#members-table-body');
      if (!body) return;
      const query = normalizeAdminMemberSearch(memberSearch?.value || '');
      const searchTerms = query ? query.split(' ').filter(Boolean) : [];
      const status = String(memberStatus?.value || 'all').trim().toLowerCase();
      const cycle = String(memberCycle?.value || 'Fall 2026').trim();
      const rows = Array.from(body.querySelectorAll('tr')).filter(row => !row.hasAttribute('data-admin-pagination-empty'));
      const dataRows = rows.filter(row => !(row.cells.length === 1 && Number(row.cells[0]?.colSpan || 1) > 1));
      const matchingRows = dataRows.filter(row => {
        const cells = Array.from(row.cells || []);
        const statusText = String(cells[4]?.innerText || '').toLowerCase();
        const rowText = normalizeAdminMemberSearch(row.dataset.memberSearch || [cells[1]?.innerText, cells[2]?.innerText].filter(Boolean).join(' '));
        const queryMatch = !searchTerms.length || searchTerms.every(term => rowText.includes(term));
        const statusMatch = status === 'all' || statusText.includes(status);
        const cycleMatch = cycle === 'all' || String(row.dataset.membershipCycle || 'Fall 2026') === cycle;
        return queryMatch && statusMatch && cycleMatch;
      });
      memberPagination.render(matchingRows, resetPage);
      if (memberVisibleCount) memberVisibleCount.textContent = `${matchingRows.length} record${matchingRows.length === 1 ? '' : 's'}`;
    }
    memberSearch?.addEventListener('input', () => applyMemberFilters(true));
    memberSearch?.addEventListener('search', () => applyMemberFilters(true));
    memberStatus?.addEventListener('change', () => applyMemberFilters(true));
    memberCycle?.addEventListener('change', () => applyMemberFilters(true));
    dashboard.querySelector('#admin-member-search-button')?.addEventListener('click', () => applyMemberFilters(true));
    dashboard.querySelector('#admin-member-reset-button')?.addEventListener('click', () => {
      if (memberSearch) memberSearch.value = '';
      if (memberStatus) memberStatus.value = 'all';
      if (memberCycle) memberCycle.value = 'Fall 2026';
      applyMemberFilters(true);
    });
    dashboard.querySelector('#btn-member-copy-sheets')?.addEventListener('click', () => window.bubtdcCopyMembersForSheets?.());
    dashboard.querySelector('#admin-member-assign-fall')?.addEventListener('click', () => window.bubtdcAssignUnassignedToFall2026?.());
    if (memberSearch) memberSearch.addEventListener('keydown', event => {
      if (event.key === 'Enter') { event.preventDefault(); applyMemberFilters(true); }
    });

    const existingSearch = dashboard.querySelector('#admin-existing-search');
    const existingStatus = dashboard.querySelector('#admin-existing-status');
    const existingCycle = dashboard.querySelector('#admin-existing-cycle');
    const existingVisibleCount = dashboard.querySelector('#admin-existing-visible-count');
    function applyExistingMemberFilters(resetPage = false) {
      const body = dashboard.querySelector('#existing-members-table-body');
      if (!body) return;
      const query = normalizeAdminMemberSearch(existingSearch?.value || '');
      const searchTerms = query ? query.split(' ').filter(Boolean) : [];
      const status = String(existingStatus?.value || 'all').trim().toLowerCase();
      const cycle = String(existingCycle?.value || 'Fall 2026').trim();
      const rows = Array.from(body.querySelectorAll('tr')).filter(row => !row.hasAttribute('data-admin-pagination-empty'));
      const dataRows = rows.filter(row => !(row.cells.length === 1 && Number(row.cells[0]?.colSpan || 1) > 1));
      const matchingRows = dataRows.filter(row => {
        const cells = Array.from(row.cells || []);
        const statusText = String(cells[4]?.innerText || '').toLowerCase();
        const rowText = normalizeAdminMemberSearch(row.dataset.memberSearch || [cells[1]?.innerText, cells[2]?.innerText].filter(Boolean).join(' '));
        const queryMatch = !searchTerms.length || searchTerms.every(term => rowText.includes(term));
        const statusMatch = status === 'all' || statusText.includes(status);
        const cycleMatch = cycle === 'all' || String(row.dataset.membershipCycle || 'Fall 2026') === cycle;
        return queryMatch && statusMatch && cycleMatch;
      });
      existingPagination.render(matchingRows, resetPage);
      if (existingVisibleCount) existingVisibleCount.textContent = `${matchingRows.length}`;
    }
    existingSearch?.addEventListener('input', () => applyExistingMemberFilters(true));
    existingSearch?.addEventListener('search', () => applyExistingMemberFilters(true));
    existingStatus?.addEventListener('change', () => applyExistingMemberFilters(true));
    existingCycle?.addEventListener('change', () => applyExistingMemberFilters(true));
    dashboard.querySelector('#admin-existing-search-button')?.addEventListener('click', () => applyExistingMemberFilters(true));
    dashboard.querySelector('#admin-existing-reset-button')?.addEventListener('click', () => {
      if (existingSearch) existingSearch.value = '';
      if (existingStatus) existingStatus.value = 'all';
      if (existingCycle) existingCycle.value = 'Fall 2026';
      applyExistingMemberFilters(true);
    });
    dashboard.querySelector('#btn-existing-export')?.addEventListener('click', () => window.bubtdcExportExistingMembers?.());
    dashboard.querySelector('#btn-existing-copy-sheets')?.addEventListener('click', () => window.bubtdcCopyExistingMembersForSheets?.());
    dashboard.querySelector('#admin-existing-assign-fall')?.addEventListener('click', () => window.bubtdcAssignUnassignedToFall2026?.());
    existingSearch?.addEventListener('keydown', event => { if (event.key === 'Enter') { event.preventDefault(); applyExistingMemberFilters(true); } });
    const existingRefreshButton = dashboard.querySelector('#existing-members-refresh');
    existingRefreshButton?.addEventListener('click', () => window.bubtdcRefreshAdminData?.());

    // Reapply filters and current-page visibility after Firebase replaces table rows.
    const memberBody = dashboard.querySelector('#members-table-body');
    if (memberBody && 'MutationObserver' in window) {
      new MutationObserver(() => applyMemberFilters(false)).observe(memberBody, { childList: true, subtree: true });
    }
    const existingMemberBody = dashboard.querySelector('#existing-members-table-body');
    if (existingMemberBody && 'MutationObserver' in window) {
      new MutationObserver(() => applyExistingMemberFilters(false)).observe(existingMemberBody, { childList: true, subtree: true });
    }

    // Mirror the current account email and saved profile picture in the sidebar.
    const sidebarEmail = sidebar.querySelector('#admin-sidebar-email');
    const accountEmail = dashboard.querySelector('#current-admin-email');
    const sidebarPhoto = sidebar.querySelector('#admin-sidebar-photo');
    const sidebarAvatar = sidebar.querySelector('#admin-sidebar-avatar');
    const sourcePhoto = dashboard.querySelector('#admin-profile-photo-preview');
    function syncSidebarProfile() {
      if (sidebarEmail && accountEmail) {
        const email = (accountEmail.textContent || '').trim();
        sidebarEmail.textContent = email && email !== '—' ? email : 'Secure admin access';
      }
      if (sourcePhoto && sidebarPhoto) {
        const src = sourcePhoto.getAttribute('src') || '';
        if (src && sourcePhoto.style.display !== 'none') {
          sidebarPhoto.src = src;
          sidebarPhoto.hidden = false;
          if (sidebarAvatar) sidebarAvatar.classList.add('has-photo');
        } else {
          sidebarPhoto.removeAttribute('src');
          sidebarPhoto.hidden = true;
          if (sidebarAvatar) sidebarAvatar.classList.remove('has-photo');
        }
      }
    }
    syncSidebarProfile();
    if ('MutationObserver' in window) {
      if (accountEmail) new MutationObserver(syncSidebarProfile).observe(accountEmail, { childList: true, characterData: true, subtree: true });
      if (sourcePhoto) new MutationObserver(syncSidebarProfile).observe(sourcePhoto, { attributes: true, attributeFilter: ['src', 'style', 'class'] });
    }
    sidebarPhoto?.addEventListener('error', () => { sidebarPhoto.hidden = true; sidebarAvatar?.classList.remove('has-photo'); });

    // Profile details and session cards are rendered by the authenticated Firebase module.
    window.bubtdcAdminProfileUI = {
      renderAccount(details) {
        const fields = {
          'admin-account-name': details?.name,
          'admin-account-email': details?.email,
          'admin-account-phone': details?.phone,
          'admin-account-uid': details?.uid,
          'admin-account-website': details?.website,
          'admin-account-provider': details?.provider,
          'admin-account-created': details?.created,
          'admin-account-last-signin': details?.lastSignIn,
          'admin-account-email-verified': details?.emailVerified,
          'admin-account-current-device': details?.currentDevice,
          'admin-account-current-ip': details?.currentIp
        };
        Object.entries(fields).forEach(([id, value]) => {
          const node = document.getElementById(id);
          if (node) node.textContent = value == null || value === '' ? 'Not available' : String(value);
        });
      },
      renderSessions(state) {
        const currentId = state?.currentId || '';
        const sessions = Object.values(state?.sessions || {}).filter(session => Number(session?.expires_at || 0) > Date.now());
        const renderGroup = (containerId, type) => {
          const host = document.getElementById(containerId);
          if (!host) return;
          const filtered = sessions.filter(session => String(session.device_type || '').toLowerCase() === type);
          host.replaceChildren();
          if (!filtered.length) {
            const empty = document.createElement('div');
            empty.className = 'admin-session-empty';
            empty.textContent = `No active ${type} sessions.`;
            host.appendChild(empty);
            return;
          }
          filtered.sort((a, b) => Number(b.last_active || 0) - Number(a.last_active || 0));
          filtered.forEach(session => {
            const card = document.createElement('article');
            card.className = 'admin-session-card' + (session.id === currentId ? ' is-current' : '');
            const icon = document.createElement('div');
            icon.className = 'admin-session-device-icon';
            icon.innerHTML = type === 'mobile' ? '<i class="fa-solid fa-mobile-screen-button" aria-hidden="true"></i>' : '<i class="fa-solid fa-desktop" aria-hidden="true"></i>';
            const content = document.createElement('div');
            content.className = 'admin-session-content';
            const top = document.createElement('div');
            top.className = 'admin-session-topline';
            const title = document.createElement('strong');
            title.textContent = `${session.browser || 'Unknown browser'} · ${session.platform || 'Unknown platform'}`;
            const status = document.createElement('span');
            const isOnline = session.id === currentId || (Date.now() - Number(session.last_active || 0) <= 12 * 60 * 1000);
            status.className = 'admin-session-status' + (session.id === currentId ? ' current' : isOnline ? '' : ' inactive');
            status.textContent = session.id === currentId ? 'Current Session' : isOnline ? 'Active' : 'Inactive';
            top.append(title, status);
            const metadata = document.createElement('div');
            metadata.className = 'admin-session-meta';
            const rows = [
              ['Device', type === 'mobile' ? 'Mobile' : 'Desktop'],
              ['Browser', session.browser || 'Not available'],
              ['Platform', session.platform || 'Not available'],
              ['IP address', session.ip_address || 'Not available'],
              ['Last active', formatAdminSessionDate(session.last_active)],
              ['Expiry', formatAdminSessionDate(session.expires_at)]
            ];
            rows.forEach(([label, value]) => {
              const item = document.createElement('div');
              item.className = 'admin-session-meta-item';
              const caption = document.createElement('span');
              caption.textContent = label;
              const valueNode = document.createElement('strong');
              valueNode.textContent = value;
              item.append(caption, valueNode);
              metadata.appendChild(item);
            });
            content.append(top, metadata);
            card.append(icon, content);
            host.appendChild(card);
          });
        };
        renderGroup('admin-mobile-sessions', 'mobile');
        renderGroup('admin-desktop-sessions', 'desktop');
        const total = sessions.length;
        const count = document.getElementById('admin-session-total');
        if (count) count.textContent = String(total);
        const current = document.getElementById('admin-current-session-state');
        if (current) current.textContent = currentId && sessions.some(item => item.id === currentId) ? 'Active on this device' : 'Session unavailable';
      }
    };
    function formatAdminSessionDate(timestamp) {
      const value = Number(timestamp || 0);
      if (!value) return 'Not available';
      try { return new Intl.DateTimeFormat('en-BD', { dateStyle: 'medium', timeStyle: 'short' }).format(new Date(value)); }
      catch (_) { return new Date(value).toLocaleString(); }
    }
    if (window.__bubtdcAdminAccountDetails) window.bubtdcAdminProfileUI.renderAccount(window.__bubtdcAdminAccountDetails);
    if (window.__bubtdcAdminSessionState) window.bubtdcAdminProfileUI.renderSessions(window.__bubtdcAdminSessionState);
    window.addEventListener('bubtdc-admin-session-update', event => {
      window.bubtdcAdminProfileUI?.renderSessions(event.detail);
      window.bubtdcAdminWebsiteProfile?.renderSessions(event.detail);
    });

    const publicProfileText = (id, value) => {
      const node = document.getElementById(id);
      if (node) node.textContent = value == null || String(value).trim() === '' ? '—' : String(value);
    };
    const publicProfileDate = value => {
      if (!value) return '—';
      let timestamp = value;
      if (typeof value?.toMillis === 'function') timestamp = value.toMillis();
      else if (typeof value?.seconds === 'number') timestamp = value.seconds * 1000;
      else if (typeof value !== 'number') timestamp = Date.parse(value);
      if (!Number.isFinite(Number(timestamp)) || Number(timestamp) <= 0) return '—';
      try { return new Intl.DateTimeFormat('en-BD', { dateStyle: 'long' }).format(new Date(Number(timestamp))); }
      catch (_) { return new Date(Number(timestamp)).toLocaleDateString(); }
    };
    const publicSessionDate = value => {
      const timestamp = Number(value || 0);
      if (!timestamp) return 'Not available';
      try { return new Intl.DateTimeFormat('en-BD', { dateStyle: 'medium', timeStyle: 'short' }).format(new Date(timestamp)); }
      catch (_) { return new Date(timestamp).toLocaleString(); }
    };
    function renderPublicSessionGroup(containerId, deviceType, sessions, currentId) {
      const host = document.getElementById(containerId);
      if (!host) return;
      host.replaceChildren();
      const relevant = sessions.filter(session => String(session.device_type || '').toLowerCase() === deviceType)
        .sort((a, b) => Number(b.last_active || 0) - Number(a.last_active || 0));
      if (!relevant.length) {
        const empty = document.createElement('div');
        empty.className = 'admin-public-session-empty';
        empty.textContent = `No active ${deviceType} sessions.`;
        host.appendChild(empty);
        return;
      }
      relevant.forEach(session => {
        const isCurrent = session.id === currentId;
        const isOnline = isCurrent || (Date.now() - Number(session.last_active || 0) <= 12 * 60 * 1000);
        const card = document.createElement('article');
        card.className = 'admin-public-session-card' + (isCurrent ? ' is-current' : '');

        const head = document.createElement('div');
        head.className = 'admin-public-session-card-head';
        const left = document.createElement('div');
        left.className = 'admin-public-session-card-identity';
        const icon = document.createElement('span');
        icon.className = 'admin-public-session-device-icon ' + deviceType;
        icon.innerHTML = deviceType === 'mobile' ? '<i class="fa-solid fa-mobile-screen-button" aria-hidden="true"></i>' : '<i class="fa-solid fa-desktop" aria-hidden="true"></i>';
        const titleWrap = document.createElement('div');
        titleWrap.className = 'admin-public-session-card-title';
        const titleLine = document.createElement('div');
        titleLine.className = 'admin-public-session-title-line';
        const title = document.createElement('h4');
        title.textContent = deviceType === 'mobile' ? 'Mobile Session' : 'Desktop Session';
        const status = document.createElement('span');
        status.className = 'admin-public-session-status ' + (isCurrent ? 'current' : isOnline ? 'active' : 'inactive');
        status.textContent = isCurrent ? 'Current Session' : isOnline ? 'Active' : 'Inactive';
        titleLine.append(title, status);
        const subtitle = document.createElement('p');
        subtitle.textContent = `${session.browser || 'Unknown browser'} on ${session.platform || 'Unknown platform'}`;
        titleWrap.append(titleLine, subtitle);
        left.append(icon, titleWrap);

        const action = document.createElement('div');
        action.className = 'admin-public-session-action';
        if (isCurrent) {
          const current = document.createElement('span');
          current.className = 'admin-public-current-device';
          current.textContent = 'Current Device';
          action.appendChild(current);
        } else {
          const logout = document.createElement('button');
          logout.type = 'button';
          logout.className = 'admin-public-session-logout';
          logout.innerHTML = '<i class="fa-solid fa-right-from-bracket" aria-hidden="true"></i> Logout';
          logout.addEventListener('click', async () => {
            if (logout.disabled) return;
            if (!window.confirm('Sign out this device session?')) return;
            logout.disabled = true;
            logout.textContent = 'Signing out…';
            try {
              await window.bubtdcAdminLogoutOneSession?.(session.id);
              window.showToast?.('The selected device session has been ended.');
            } catch (error) {
              window.showToast?.(error?.message || 'Could not end this session.', 'error');
              logout.disabled = false;
              logout.innerHTML = '<i class="fa-solid fa-right-from-bracket" aria-hidden="true"></i> Logout';
            }
          });
          action.appendChild(logout);
        }
        head.append(left, action);

        const meta = document.createElement('div');
        meta.className = 'admin-public-session-meta-grid';
        const items = [
          ['IP ADDRESS', session.ip_address || 'Not available', 'fa-location-dot'],
          ['EXPIRES AT', publicSessionDate(session.expires_at), 'fa-shield-halved'],
          ['BROWSER', session.browser || 'Not available', 'fa-compass'],
          ['PLATFORM', session.platform || 'Not available', deviceType === 'mobile' ? 'fa-mobile-screen-button' : 'fa-windows']
        ];
        items.forEach(([label, value, iconName]) => {
          const item = document.createElement('div');
          item.className = 'admin-public-session-meta-item';
          const caption = document.createElement('span');
          caption.innerHTML = `<i class="fa-solid ${iconName}" aria-hidden="true"></i> ${label}`;
          const strong = document.createElement('strong');
          strong.textContent = value;
          item.append(caption, strong);
          meta.appendChild(item);
        });
        const footer = document.createElement('div');
        footer.className = 'admin-public-session-card-footer';
        footer.innerHTML = '<i class="fa-solid fa-fingerprint" aria-hidden="true"></i> <span>Session registered</span>';
        const last = document.createElement('span');
        last.textContent = `Last active: ${publicSessionDate(session.last_active)}`;
        footer.appendChild(last);
        card.append(head, meta, footer);
        host.appendChild(card);
      });
    }

    window.bubtdcAdminWebsiteProfile = {
      renderProfile(data) {
        if (!data) return;
        const admin = data.admin || {};
        const member = data.member || null;
        const displayName = member?.name || admin.name || 'Administrator';
        const role = member?.position || (member?.role && !String(member.role).startsWith('__') ? member.role : '') || 'Administrator';
        const status = member?.status || member?.claim_status || (member ? 'Member record found' : 'Admin account');
        const existing = member && (member.existing_member_claim === true || String(member.role || '').includes('existing_member'));
        const paymentMethod = member?.payment_method || 'Not recorded';
        const paymentReference = member?.payment_ref || 'Not recorded';
        const paymentStatus = existing || String(paymentMethod).toLowerCase() === 'not applicable'
          ? 'Not Required'
          : (member?.payment_status || (String(member?.status || '').toLowerCase() === 'approved' ? 'Completed' : 'Pending'));
        const registration = publicProfileDate(member?.timestamp || member?.claim_submitted_at);

        publicProfileText('admin-sidebar-name', displayName);
        publicProfileText('public-admin-profile-name', displayName);
        publicProfileText('public-admin-profile-role', role);
        publicProfileText('public-admin-profile-student-id', member?.student_id || 'Not linked');
        publicProfileText('public-admin-summary-role', role);
        publicProfileText('public-admin-summary-semester', member?.membership_cycle || member?.membership_session || 'Not recorded');
        publicProfileText('public-admin-summary-payment', paymentStatus);
        publicProfileText('public-admin-summary-status', status);
        publicProfileText('public-admin-email', member?.email || admin.email || 'Not available');
        publicProfileText('public-admin-phone', member?.phone || admin.phone || 'Not available');
        publicProfileText('public-admin-dob', member?.dob || 'Not recorded');
        publicProfileText('public-admin-gender', member?.gender || 'Not recorded');
        publicProfileText('public-admin-academic-id', member?.student_id || 'Not linked');
        publicProfileText('public-admin-department', member?.department || 'Not recorded');
        publicProfileText('public-admin-intake', member?.intake || 'Not recorded');
        publicProfileText('public-admin-experience', member?.experience || 'Not recorded');
        publicProfileText('public-admin-format', member?.format || 'Not recorded');
        publicProfileText('public-admin-payment-method', paymentMethod);
        publicProfileText('public-admin-payment-reference', paymentReference);
        publicProfileText('public-admin-registration-date', registration);
        publicProfileText('public-admin-tracking-id', member?.tracking_id ? `#${member.tracking_id}` : 'Not recorded');
        publicProfileText('public-admin-uid', admin.uid || 'Not available');
        publicProfileText('public-admin-provider', admin.provider || 'Not available');
        publicProfileText('public-admin-created', admin.created || 'Not available');
        publicProfileText('public-admin-last-signin', admin.lastSignIn || 'Not available');
        publicProfileText('public-admin-email-verified', admin.emailVerified ? 'Verified' : 'Not verified');
        publicProfileText('public-admin-website', admin.website || window.location.host || 'This website');

        const paymentLabel = document.getElementById('public-admin-payment-reference-label');
        if (paymentLabel) paymentLabel.childNodes[0].textContent = String(paymentMethod).toLowerCase() === 'cash' ? 'Received By' : 'Transaction ID';
        const emailBadge = document.getElementById('public-admin-profile-email-badge');
        if (emailBadge) {
          emailBadge.replaceChildren();
          const verifiedIcon = document.createElement('i'); verifiedIcon.className = 'fa-solid fa-shield-halved';
          emailBadge.append(verifiedIcon, document.createTextNode(admin.emailVerified ? ' Email Verified' : ' Account Signed In'));
        }
        const paymentBadge = document.getElementById('public-admin-profile-payment-badge');
        if (paymentBadge) {
          paymentBadge.replaceChildren();
          const paymentIcon = document.createElement('i'); paymentIcon.className = 'fa-solid fa-credit-card';
          paymentBadge.append(paymentIcon, document.createTextNode(` Payment: ${paymentStatus}`));
        }
        const statusBadge = document.getElementById('public-admin-profile-status-badge');
        if (statusBadge) {
          statusBadge.replaceChildren();
          const statusIcon = document.createElement('i'); statusIcon.className = 'fa-solid fa-user-check';
          statusBadge.append(statusIcon, document.createTextNode(` ${String(status)}`));
        }

        const avatar = document.getElementById('public-admin-profile-avatar');
        const avatarIcon = document.getElementById('public-admin-profile-avatar-icon');
        const photo = member?.photo_url || member?.profile_photo || member?.member_photo_url || data.adminPhoto || '';
        if (avatar && photo) {
          avatar.src = photo;
          avatar.hidden = false;
          if (avatarIcon) avatarIcon.hidden = true;
        } else if (avatar) {
          avatar.removeAttribute('src');
          avatar.hidden = true;
          if (avatarIcon) avatarIcon.hidden = false;
        }

        const skills = document.getElementById('public-admin-skills');
        if (skills) {
          skills.replaceChildren();
          const list = Array.isArray(member?.skills) ? member.skills : (typeof member?.skills === 'string' ? member.skills.split(',').map(value => value.trim()).filter(Boolean) : []);
          if (!list.length) {
            const empty = document.createElement('span'); empty.className = 'admin-public-empty'; empty.textContent = 'No skills listed.'; skills.appendChild(empty);
          } else {
            list.forEach(skill => { const chip = document.createElement('span'); chip.className = 'admin-public-skill-chip'; chip.textContent = String(skill); skills.appendChild(chip); });
          }
        }
        const note = document.getElementById('public-admin-profile-note');
        if (note) {
          note.hidden = !!member;
          note.textContent = member ? '' : `No BUBTDC membership record is linked to ${admin.email || 'this administrator email'}. The details shown above are limited to the authenticated administrator account; membership fields are left blank rather than guessed.`;
        }
        this.renderSessions(window.__bubtdcAdminSessionState || {});
      },
      renderSessions(state) {
        const currentId = state?.currentId || '';
        const sessions = Object.values(state?.sessions || {}).filter(session => Number(session?.expires_at || 0) > Date.now());
        const count = document.getElementById('public-admin-session-total');
        if (count) count.textContent = String(sessions.length);
        renderPublicSessionGroup('public-admin-mobile-sessions', 'mobile', sessions, currentId);
        renderPublicSessionGroup('public-admin-desktop-sessions', 'desktop', sessions, currentId);
      }
    };
    if (window.__bubtdcAdminWebsiteProfileData) window.bubtdcAdminWebsiteProfile.renderProfile(window.__bubtdcAdminWebsiteProfileData);
    if (window.__bubtdcAdminSessionState) window.bubtdcAdminWebsiteProfile.renderSessions(window.__bubtdcAdminSessionState);

    document.getElementById('public-admin-logout-all')?.addEventListener('click', async event => {
      const button = event.currentTarget;
      if (button.disabled) return;
      if (typeof window.bubtdcAdminLogoutAllSessions !== 'function') {
        window.showToast?.('Session security is not available right now. Refresh and try again.', 'error');
        return;
      }
      if (!window.confirm('Log out this administrator account from all active devices?')) return;
      button.disabled = true;
      const original = button.innerHTML;
      button.innerHTML = '<i class="fa-solid fa-circle-notch fa-spin" aria-hidden="true"></i> Signing out…';
      try { await window.bubtdcAdminLogoutAllSessions(); }
      catch (error) { window.showToast?.(error?.message || 'Could not end all sessions.', 'error'); button.disabled = false; button.innerHTML = original; }
    });

    document.querySelectorAll('[data-toggle-password]').forEach(button => {
      if (button.dataset.bound === '1') return;
      button.dataset.bound = '1';
      button.addEventListener('click', () => {
        const input = document.getElementById(button.dataset.togglePassword || '');
        if (!input) return;
        const show = input.type === 'password';
        input.type = show ? 'text' : 'password';
        button.innerHTML = show ? '<i class="fa-regular fa-eye-slash"></i>' : '<i class="fa-regular fa-eye"></i>';
      });
    });

    // Update the count chip using the existing live analytics values.
    const sidebarCount = sidebar.querySelector('#admin-sidebar-member-count');
    const sidebarExistingCount = sidebar.querySelector('#admin-sidebar-existing-count');
    const newMemberMetric = dashboard.querySelector('#analytics-new');
    const existingMetric = dashboard.querySelector('#analytics-existing');
    const syncCount = () => {
      if (sidebarCount && newMemberMetric) sidebarCount.textContent = (newMemberMetric.textContent || '0').trim();
      if (sidebarExistingCount && existingMetric) sidebarExistingCount.textContent = (existingMetric.textContent || '0').trim();
    };
    syncCount();
    if (newMemberMetric && 'MutationObserver' in window) new MutationObserver(syncCount).observe(newMemberMetric, { childList: true, characterData: true, subtree: true });
    if (existingMetric && 'MutationObserver' in window) new MutationObserver(syncCount).observe(existingMetric, { childList: true, characterData: true, subtree: true });

    // Expand the admin UI to the viewport only after an authenticated dashboard is visible.
    const view = document.getElementById('view-admin');
    function syncAdminPageMode() {
      const active = !!(view && view.classList.contains('active-view') && !dashboard.classList.contains('hidden-section'));
      document.body.classList.toggle('admin-dashboard-active', active);
    }
    syncAdminPageMode();
    if ('MutationObserver' in window) {
      new MutationObserver(syncAdminPageMode).observe(dashboard, { attributes: true, attributeFilter: ['class'] });
      if (view) new MutationObserver(syncAdminPageMode).observe(view, { attributes: true, attributeFilter: ['class'] });
    }
    window.addEventListener('pageshow', syncAdminPageMode);
    window.addEventListener('hashchange', syncAdminPageMode);
  }

  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', initBUBTDCAdminLayout, { once: true });
  else initBUBTDCAdminLayout();
})();

// Admin theme, injected here so it cannot be missed during deployment.
document.head.append(Object.assign(document.createElement('style'), { id: 'bubtdc-admin-theme', textContent: `/* IT Club style admin theme. Loaded last. */
#bubtdc-admin-layout#bubtdc-admin-layout{--primary:#0284c7;--primary-hover:#0369a1}
#bubtdc-admin-layout#bubtdc-admin-layout:not(.admin-light){--bg-main:#080c17;--card-bg:#0e1320;--border-color:#1e293b;--input-bg:#131a2b;--text-main:#f8fafc;--text-muted:#8291a9;background:#080c17}
#bubtdc-admin-layout#bubtdc-admin-layout:not(.admin-light) :is(.admin-workspace,.admin-main){background:#080c17}
#bubtdc-admin-layout#bubtdc-admin-layout:not(.admin-light) .admin-sidebar{background:#0e1320!important;border-color:#1e293b}

/* cards never clip their content */
#bubtdc-admin-layout#bubtdc-admin-layout .admin-workspace, #bubtdc-admin-layout#bubtdc-admin-layout .admin-workspace :is([id^="admin-panel-"],.form-card,.admin-kpi,.an-box){min-width:0;max-width:100%}
#bubtdc-admin-layout#bubtdc-admin-layout :is(.form-card,.admin-kpi,.an-box,.event-admin-stat-card,.gallery-admin-stat,.admin-public-summary-card,.admin-public-info-card){height:auto!important;max-height:none!important;border-radius:8px!important;overflow-wrap:anywhere}
#bubtdc-admin-layout#bubtdc-admin-layout :is(.form-card,.event-admin-table-card,.event-admin-table-scroll,.an-box){overflow-x:auto!important}
#bubtdc-admin-layout#bubtdc-admin-layout .an-stats{grid-template-columns:repeat(auto-fit,minmax(min(210px,100%),1fr))}

/* page headings */
#bubtdc-admin-layout#bubtdc-admin-layout :is(.event-admin-kicker,.gallery-admin-eyebrow,.admin-profile-eyebrow){color:#38bdf8;font-weight:800;text-transform:uppercase;letter-spacing:.02em}
#bubtdc-admin-layout#bubtdc-admin-layout :is(.admin-topbar,.event-admin-page-heading,.gallery-admin-heading){border-bottom:1px solid var(--border-color);padding-bottom:24px}
#bubtdc-admin-layout#bubtdc-admin-layout .admin-workspace h2{font-size:clamp(1.6rem,2.4vw,2rem);font-weight:800}

/* tables */
#bubtdc-admin-layout#bubtdc-admin-layout table thead th{background:#222224;color:#64748b;text-transform:none;letter-spacing:0;padding:16px 20px}
#bubtdc-admin-layout#bubtdc-admin-layout.admin-light table thead th{background:#eef2f7}
#bubtdc-admin-layout#bubtdc-admin-layout table tbody td{background:var(--card-bg);border-bottom:1px solid var(--border-color);padding:18px 20px;vertical-align:middle}
#bubtdc-admin-layout#bubtdc-admin-layout .admin-badge{border-radius:999px;padding:7px 16px;font-weight:700}

/* inputs, buttons, pagination */
#bubtdc-admin-layout#bubtdc-admin-layout :is(input:not([type=checkbox],[type=radio]),select,textarea){background:var(--input-bg);border:1px solid var(--border-color);border-radius:10px;color:var(--text-main)}
#bubtdc-admin-layout#bubtdc-admin-layout :is(.admin-mini-primary,.event-admin-primary-btn){background:#0284c7;color:#fff;border-radius:8px}
#bubtdc-admin-layout#bubtdc-admin-layout :is(.admin-page-numbers button,.admin-page-arrow){border-radius:999px}

/* sidebar */
#bubtdc-admin-layout#bubtdc-admin-layout .admin-nav-item{border-radius:6px;min-height:58px;color:#94a3b8}
#bubtdc-admin-layout#bubtdc-admin-layout .admin-nav-item.is-active{background:#0c1a2e!important;color:#38bdf8!important;box-shadow:inset 4px 0 #0284c7}
#bubtdc-admin-layout#bubtdc-admin-layout .admin-nav-item.is-active::before{display:none}

/* plain page header, no box */
#bubtdc-admin-layout#bubtdc-admin-layout.admin-layout-shell .admin-workspace .admin-topbar{background:none!important;box-shadow:none!important;backdrop-filter:none!important;border-width:0 0 1px!important;border-radius:0!important;padding:0 0 24px!important}
#bubtdc-admin-layout#bubtdc-admin-layout .admin-topbar h2::before{font-size:14px;margin-bottom:6px}
/* section cards need inner space so headings are not cut by rounded corners */
#bubtdc-admin-layout#bubtdc-admin-layout :has(> .admin-section-head){padding:22px!important}
/* download tracking */
#bubtdc-admin-layout#bubtdc-admin-layout .dl-title{margin:0;font-weight:800;font-size:1.5rem}
#bubtdc-admin-layout#bubtdc-admin-layout .dl-stat{position:relative;padding-right:80px}
#bubtdc-admin-layout#bubtdc-admin-layout .dl-stat>i{position:absolute;top:24px;right:20px;width:48px;height:48px;display:grid;place-items:center;border:1px solid var(--border-color);border-radius:6px;background:var(--input-bg);color:#38bdf8;font-size:18px}
#bubtdc-admin-layout#bubtdc-admin-layout .dl-card{padding:0!important}
#bubtdc-admin-layout#bubtdc-admin-layout .dl-head{display:flex;justify-content:space-between;gap:12px;flex-wrap:wrap;padding:20px 24px}
#bubtdc-admin-layout#bubtdc-admin-layout .dl-scroll{overflow-x:auto}
#bubtdc-admin-layout#bubtdc-admin-layout .dl-table{width:100%;white-space:nowrap;text-align:left}
#bubtdc-admin-layout#bubtdc-admin-layout .dl-table small{display:block}
#bubtdc-admin-layout#bubtdc-admin-layout .dl-table em,#bubtdc-admin-layout#bubtdc-admin-layout .dl-pill{color:#38bdf8;font-style:normal;font-weight:800}
#bubtdc-admin-layout#bubtdc-admin-layout .dl-pill{background:#0c1a2e;border-radius:6px;padding:4px 12px}
#bubtdc-admin-layout#bubtdc-admin-layout.admin-light .dl-pill{background:#e0f2fe;color:#0369a1}
` }));
