
(() => {
  'use strict';
  const el = id => document.getElementById(id);
  const CLAIM_ROLE = '__existing_member_claim__';
  const escapeHtml = value => String(value ?? '').replace(/[&<>"']/g, ch => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[ch]));
  const fmtDateTime = ms => ms ? new Date(ms).toLocaleString('en-GB', { dateStyle:'medium', timeStyle:'short' }) : 'Not scheduled';
  const toInputDate = ms => {
    if (!ms) return '';
    const d = new Date(ms);
    const local = new Date(d.getTime() - d.getTimezoneOffset() * 60000);
    return local.toISOString().slice(0,16);
  };
  const isOpen = cfg => !!(cfg?.enabled && cfg.startMs && cfg.endMs > cfg.startMs && Date.now() >= cfg.startMs && Date.now() <= cfg.endMs);

  // The public entry point is currently shown beside the membership/payment choices.
  // It is an action button, not a payment choice and never enters the payment/receipt flow.

  if (!el('legacy-member-activation-modal')) {
    document.body.insertAdjacentHTML('beforeend', `
      <div id="legacy-member-activation-modal" class="legacy-activation-overlay" aria-hidden="true">
        <section class="legacy-activation-modal" role="dialog" aria-modal="true" aria-labelledby="legacy-activation-title">
          <button type="button" class="legacy-activation-close" id="legacy-activation-close" aria-label="Close"><i class="fa-solid fa-xmark"></i></button>
          <div class="legacy-activation-eyebrow"><i class="fa-solid fa-shield-halved"></i> EXISTING MEMBER ACCESS</div>
          <h2 id="legacy-activation-title">Activate Existing Membership</h2>
          <p class="legacy-activation-intro">For students who already belong to the club but have not created a website account. Your details will be reviewed by the club administrator before access is activated.</p>
          <div id="legacy-activation-window-notice" class="legacy-activation-notice" role="status"></div>
          <form id="legacy-activation-form" autocomplete="on">
            <h3 class="legacy-form-section-title"><i class="fa-solid fa-user-graduate"></i> Personal & Academic Information</h3>
            <div class="legacy-activation-grid">
              <label><span>Full name *</span><input name="name" id="legacy-activation-name" maxlength="160" autocomplete="name" required></label>
              <label><span>Student ID *</span><input name="student_id" id="legacy-activation-student-id" type="text" inputmode="numeric" maxlength="100" autocomplete="off" required></label>
              <label><span>Department *</span><input name="department" id="legacy-activation-department" maxlength="120" placeholder="e.g. CSE" required></label>
              <label><span>Intake / Batch *</span><input name="intake" id="legacy-activation-intake" maxlength="80" placeholder="e.g. 52nd" required></label>
              <label><span>Date of birth *</span><input name="dob" id="legacy-activation-dob" type="date" required></label>
              <label><span>Gender *</span><select name="gender" id="legacy-activation-gender" required><option value="" selected disabled>Select gender</option><option value="Male">Male</option><option value="Female">Female</option><option value="Other">Other</option></select></label>
              <label><span>Contact number *</span><input name="phone" id="legacy-activation-phone" type="tel" maxlength="40" autocomplete="tel" placeholder="01XXXXXXXXX" required></label>
              <label><span>Email address *</span><input name="email" id="legacy-activation-email" type="email" maxlength="254" autocomplete="email" placeholder="student@example.com" required></label>
            </div>

            <h3 class="legacy-form-section-title"><i class="fa-solid fa-camera"></i> Profile Photo</h3>
            <div class="legacy-activation-photo-panel">
              <div class="legacy-activation-photo-preview" id="legacy-activation-photo-preview">
                <i class="fa-solid fa-user"></i>
                <img id="legacy-activation-photo-preview-img" alt="Profile photo preview" hidden>
              </div>
              <div class="legacy-activation-photo-copy">
                <strong>Upload a clear student photo</strong>
                <small>JPG, PNG or WEBP · Maximum 5 MB. Optional, but recommended for the member directory.</small>
                <input name="photo" id="legacy-activation-photo" type="file" accept="image/png,image/jpeg,image/webp">
              </div>
            </div>

            <h3 class="legacy-form-section-title"><i class="fa-solid fa-lightbulb"></i> Key Skills <span>(select at least one)</span></h3>
            <div class="legacy-activation-skills" id="legacy-activation-skills">
              <label><input type="checkbox" name="legacy-skills" value="Public Speaking"><span>Public Speaking</span></label>
              <label><input type="checkbox" name="legacy-skills" value="Critical Thinking"><span>Critical Thinking</span></label>
              <label><input type="checkbox" name="legacy-skills" value="Research & Analysis"><span>Research & Analysis</span></label>
              <label><input type="checkbox" name="legacy-skills" value="Leadership"><span>Leadership</span></label>
              <label><input type="checkbox" name="legacy-skills" value="Content Writing"><span>Content Writing</span></label>
              <label><input type="checkbox" name="legacy-skills" value="Event Mgmt"><span>Event Management</span></label>
              <label><input type="checkbox" name="legacy-skills" value="Problem Solving"><span>Problem Solving</span></label>
              <label><input type="checkbox" name="legacy-skills" value="Media Mgmt"><span>Media Management</span></label>
            </div>
            <p id="legacy-activation-skills-error" class="legacy-activation-field-error" hidden>Please select at least one key skill.</p>

            <h3 class="legacy-form-section-title"><i class="fa-solid fa-microphone-lines"></i> Debating Profile</h3>
            <div class="legacy-activation-grid">
              <label><span>Debate experience *</span><select name="experience" id="legacy-activation-experience" required><option value="" selected disabled>Select level</option><option value="Beginner (No prior experience)">Beginner (No prior experience)</option><option value="School/College Level">School / College Level</option><option value="University/National Level">University / National Level</option></select></label>
              <label><span>Preferred format *</span><select name="format" id="legacy-activation-format" required><option value="" selected disabled>Select format</option><option value="Asian Parliamentary (AP)">Asian Parliamentary (AP)</option><option value="British Parliamentary (BP)">British Parliamentary (BP)</option><option value="Bangla Traditional">Bangla Traditional</option><option value="Not Sure / Open to All">Not Sure / Open to All</option></select></label>
              <label class="legacy-activation-wide"><span>Previous club involvement (optional)</span><textarea name="membership_details" id="legacy-activation-details" maxlength="500" rows="2" placeholder="Committee role/term, debate competition, volunteer work or approximate joining year"></textarea></label>
            </div>
            <div class="legacy-activation-security"><i class="fa-solid fa-circle-info"></i><span>Fill in the same personal, academic and debating information required by the membership form. Since you are already a club member, no new membership payment or receipt is required. Your request will be reviewed by an administrator. After approval, use <strong>Student Login → First-time password setup</strong> to create your password. Do not enter your password in this form.</span></div>
            <div id="legacy-activation-result" class="legacy-activation-result" role="status" hidden></div>
            <div class="legacy-activation-footer"><button type="button" id="legacy-activation-cancel" class="legacy-activation-secondary">Cancel</button><button type="submit" id="legacy-activation-submit" class="legacy-activation-primary"><i class="fa-solid fa-paper-plane"></i> Submit for Verification</button></div>
          </form>
        </section>
      </div>`);
  }

  // Keep the activation schedule controls in the Existing Member panel. All
  // individual requests are rendered in its full management table below.
  const existingMemberCard = el('existing-member-admin-panel');
  if (existingMemberCard && !el('legacy-member-admin-manager')) {
    const manager = document.createElement('section');
    manager.id = 'legacy-member-admin-manager';
    manager.className = 'legacy-member-admin-manager';
    manager.innerHTML = `
      <div class="legacy-admin-header">
        <div><span class="legacy-admin-eyebrow"><i class="fa-solid fa-calendar-check"></i> MEMBER ONBOARDING</span><h3>Old Member Registration Window</h3><p>Set the allowed start and end time for existing members to submit their details. Every request appears in the Old Member table below and remains pending until approved.</p></div>
        <span id="legacy-window-admin-badge" class="legacy-window-badge is-closed"><i class="fa-solid fa-lock"></i> Closed</span>
      </div>
      <div class="legacy-window-settings-grid">
        <label class="legacy-window-toggle"><span><strong>Enable registration window</strong><small>Existing members can submit requests only during this time.</small></span><input type="checkbox" id="legacy-window-enabled"></label>
        <label><span>Start date &amp; time</span><input type="datetime-local" id="legacy-window-start"></label>
        <label><span>End date &amp; time</span><input type="datetime-local" id="legacy-window-end"></label>
      </div>
      <div class="legacy-window-period" id="legacy-window-period">No activation schedule saved yet.</div>
      <div class="legacy-admin-actions"><button type="button" id="legacy-window-save" class="legacy-admin-primary"><i class="fa-solid fa-floppy-disk"></i> Save Registration Schedule</button><button type="button" id="existing-members-refresh" class="legacy-admin-secondary"><i class="fa-solid fa-rotate"></i> Refresh Old Members</button></div>
      <p id="legacy-admin-feedback" class="legacy-admin-feedback" hidden></p>`;
    existingMemberCard.insertBefore(manager, existingMemberCard.firstChild);
  }

  let currentConfig = { enabled:false, startMs:0, endMs:0 };
  let refreshTimer = null;
  function setPublicWindowText(cfg) {
    const btn = el('legacy-member-open-modal');
    const text = el('legacy-member-window-public-status');
    if (!btn || !text) return;
    const open = isOpen(cfg);
    btn.disabled = !open;
    btn.classList.toggle('is-disabled', !open);
    btn.classList.toggle('is-open', open);
    btn.setAttribute('aria-label', open ? `Already a Member? Activation is open until ${fmtDateTime(cfg.endMs)}` : 'Already a Member? Existing-member activation is currently closed');
    if (open) text.textContent = `Open until ${fmtDateTime(cfg.endMs)}`;
    else if (cfg?.enabled && cfg.startMs && cfg.endMs > cfg.startMs && Date.now() < cfg.startMs) text.textContent = `Activation opens ${fmtDateTime(cfg.startMs)} and closes ${fmtDateTime(cfg.endMs)}.`;
    else if (cfg?.enabled && cfg.endMs && Date.now() > cfg.endMs) text.textContent = `This activation window closed on ${fmtDateTime(cfg.endMs)}.`;
    else text.textContent = 'Existing-member activation is currently closed. The club will announce the next activation dates.';
  }
  function setWindowBadge(cfg) {
    const badge = el('legacy-window-admin-badge');
    const period = el('legacy-window-period');
    if (!badge || !period) return;
    const open = isOpen(cfg);
    const upcoming = !!(cfg.enabled && cfg.startMs && cfg.endMs > cfg.startMs && Date.now() < cfg.startMs);
    badge.className = `legacy-window-badge ${open?'is-open':upcoming?'is-upcoming':'is-closed'}`;
    badge.innerHTML = open ? '<i class="fa-solid fa-unlock"></i> Open now' : upcoming ? '<i class="fa-solid fa-clock"></i> Scheduled' : '<i class="fa-solid fa-lock"></i> Closed';
    period.textContent = cfg.startMs && cfg.endMs ? `Schedule: ${fmtDateTime(cfg.startMs)} — ${fmtDateTime(cfg.endMs)}${cfg.enabled?'':' · Disabled by admin'}` : 'No activation schedule saved yet.';
    setPublicWindowText(cfg);
  }
  async function loadActivationConfig() {
    if (typeof window.bubtdcGetLegacyActivationConfig !== 'function') return;
    try {
      currentConfig = await window.bubtdcGetLegacyActivationConfig();
      const enabled = el('legacy-window-enabled'), start = el('legacy-window-start'), end = el('legacy-window-end');
      if (enabled) enabled.checked = !!currentConfig.enabled;
      if (start && document.activeElement !== start) start.value = toInputDate(currentConfig.startMs);
      if (end && document.activeElement !== end) end.value = toInputDate(currentConfig.endMs);
      setWindowBadge(currentConfig);
    } catch (error) {
      const feedback = el('legacy-admin-feedback');
      if (feedback) { feedback.hidden = false; feedback.textContent = error?.message || 'Could not load activation schedule.'; }
    }
  }

  function showAdminFeedback(message, success=false) {
    const box = el('legacy-admin-feedback');
    if (!box) return;
    box.hidden = false;
    box.className = `legacy-admin-feedback ${success?'is-success':'is-error'}`;
    box.textContent = message;
  }

  async function loadClaimList() {
    const list = el('legacy-claims-list');
    const count = el('legacy-claims-count');
    if (!list) return;
    list.innerHTML = '<div class="legacy-claims-empty"><i class="fa-solid fa-circle-notch fa-spin"></i><span>Loading activation requests…</span></div>';
    try {
      if (typeof window.bubtdcGetLegacyMemberClaims !== 'function') throw new Error('Member request service is not ready. Reload the website and try again.');
      const all = await window.bubtdcGetLegacyMemberClaims();
      const pending = all.filter(c => c.claim_status === 'Pending' || !c.claim_status);
      if (count) count.textContent = `${pending.length} pending`;
      if (!pending.length) {
        list.innerHTML = '<div class="legacy-claims-empty"><i class="fa-solid fa-circle-check"></i><span>No pending activation requests.</span></div>';
        return;
      }
      list.innerHTML = pending.map(item => {
        const skills = Array.isArray(item.skills) ? item.skills : [];
        const photo = item.photo_url || item.profile_photo || item.member_photo_url || '';
        return `
        <article class="legacy-claim-item" data-claim-id="${escapeHtml(item.id)}">
          <div class="legacy-claim-avatar">${photo ? `<img src="${escapeHtml(photo)}" alt="${escapeHtml(item.name || 'Member')} photo">` : '<i class="fa-solid fa-user"></i>'}</div>
          <div class="legacy-claim-content"><strong>${escapeHtml(item.name || 'Unnamed member')}</strong><div class="legacy-claim-meta">Student ID: ${escapeHtml(item.student_id || '—')} · ${escapeHtml(item.department || '—')} · Intake ${escapeHtml(item.intake || '—')}</div><div class="legacy-claim-meta">Phone: ${escapeHtml(item.phone || '—')} · ${escapeHtml(item.email || 'No email')}</div>
            <details class="legacy-claim-details"><summary><i class="fa-solid fa-address-card"></i> View complete membership details</summary>
              <div class="legacy-claim-detail-grid">
                <span><b>Date of birth</b>${escapeHtml(item.dob || '—')}</span>
                <span><b>Gender</b>${escapeHtml(item.gender || '—')}</span>
                <span><b>Debate experience</b>${escapeHtml(item.experience || '—')}</span>
                <span><b>Preferred format</b>${escapeHtml(item.format || '—')}</span>
                <span class="legacy-claim-detail-wide"><b>Key skills</b>${escapeHtml(skills.join(', ') || '—')}</span>
                ${item.membership_details ? `<span class="legacy-claim-detail-wide"><b>Previous club involvement</b>${escapeHtml(item.membership_details)}</span>` : ''}
                ${photo ? `<span class="legacy-claim-detail-wide"><b>Profile photo</b><img class="legacy-claim-detail-photo" src="${escapeHtml(photo)}" alt="${escapeHtml(item.name || 'Member')} profile photo"></span>` : '<span class="legacy-claim-detail-wide"><b>Profile photo</b>Not provided</span>'}
              </div>
            </details>
            <small>Submitted ${escapeHtml(fmtDateTime(Number(item.claim_submitted_at || item.timestamp) || 0))}</small></div>
          <div class="legacy-claim-actions"><button type="button" class="legacy-claim-approve" data-claim-decision="approve" data-claim-id="${escapeHtml(item.id)}"><i class="fa-solid fa-check"></i> Approve</button><button type="button" class="legacy-claim-reject" data-claim-decision="reject" data-claim-id="${escapeHtml(item.id)}"><i class="fa-solid fa-xmark"></i> Reject</button></div>
        </article>`;
      }).join('');
    } catch (error) {
      if (count) count.textContent = 'Unavailable';
      list.innerHTML = `<div class="legacy-claims-empty is-error"><i class="fa-solid fa-triangle-exclamation"></i><span>${escapeHtml(error?.message || 'Could not load requests.')}</span></div>`;
    }
  }

  async function refreshPublicConfig() {
    try {
      currentConfig = await window.bubtdcGetLegacyActivationConfig();
      setPublicWindowText(currentConfig);
      setWindowBadge(currentConfig);
    } catch (_) {}
  }

  function openModal() {
    const modal = el('legacy-member-activation-modal');
    const notice = el('legacy-activation-window-notice');
    const form = el('legacy-activation-form');
    const result = el('legacy-activation-result');
    if (!modal) return;
    if (form) form.reset();
    const photoPreview = el('legacy-activation-photo-preview-img');
    if (photoPreview) { photoPreview.removeAttribute('src'); photoPreview.hidden = true; }
    const photoPreviewWrap = el('legacy-activation-photo-preview');
    if (photoPreviewWrap) photoPreviewWrap.classList.remove('has-photo');
    if (el('legacy-activation-skills-error')) el('legacy-activation-skills-error').hidden = true;
    if (result) { result.hidden = true; result.className = 'legacy-activation-result'; result.textContent = ''; }
    if (notice) {
      const open = isOpen(currentConfig);
      notice.className = `legacy-activation-notice ${open?'is-open':'is-closed'}`;
      notice.innerHTML = open
        ? `<i class="fa-solid fa-calendar-check"></i><span><strong>Activation window is open</strong><br>Submissions close ${escapeHtml(fmtDateTime(currentConfig.endMs))}. Administrator verification is still required.</span>`
        : `<i class="fa-solid fa-lock"></i><span><strong>Activation window is closed</strong><br>The form cannot be submitted outside the announced window.</span>`;
    }
    const submit = el('legacy-activation-submit');
    if (submit) { submit.disabled = !isOpen(currentConfig); submit.innerHTML = '<i class="fa-solid fa-paper-plane"></i> Submit for Verification'; }
    modal.classList.add('is-open');
    modal.setAttribute('aria-hidden','false');
    setTimeout(() => el('legacy-activation-name')?.focus(), 80);
  }
  function closeModal() {
    const modal = el('legacy-member-activation-modal');
    if (modal) { modal.classList.remove('is-open'); modal.setAttribute('aria-hidden','true'); }
  }

  el('legacy-member-open-modal')?.addEventListener('click', async () => {
    await refreshPublicConfig();
    if (!isOpen(currentConfig)) { window.alert('Existing-member activation is currently closed. Please check the announced activation dates.'); return; }
    openModal();
  });
  el('legacy-activation-close')?.addEventListener('click', closeModal);
  el('legacy-activation-cancel')?.addEventListener('click', closeModal);
  el('legacy-member-activation-modal')?.addEventListener('click', event => { if (event.target === el('legacy-member-activation-modal')) closeModal(); });
  document.addEventListener('keydown', event => { if (event.key === 'Escape') closeModal(); });

  el('legacy-activation-photo')?.addEventListener('change', event => {
    const file = event.target.files?.[0];
    const img = el('legacy-activation-photo-preview-img');
    const wrap = el('legacy-activation-photo-preview');
    if (!img || !wrap) return;
    if (!file) { img.removeAttribute('src'); img.hidden = true; wrap.classList.remove('has-photo'); return; }
    if (file.size > 5 * 1024 * 1024) {
      event.target.value = '';
      window.alert('Profile photo must be 5 MB or smaller.');
      img.removeAttribute('src'); img.hidden = true; wrap.classList.remove('has-photo');
      return;
    }
    if (!/^image\/(jpeg|png|webp)$/i.test(file.type)) {
      event.target.value = '';
      window.alert('Please select a JPG, PNG or WEBP image.');
      img.removeAttribute('src'); img.hidden = true; wrap.classList.remove('has-photo');
      return;
    }
    const reader = new FileReader();
    reader.onload = () => { img.src = String(reader.result || ''); img.hidden = !reader.result; wrap.classList.toggle('has-photo', !!reader.result); };
    reader.readAsDataURL(file);
  });
  el('legacy-activation-skills')?.addEventListener('change', () => { if (document.querySelectorAll('input[name="legacy-skills"]:checked').length) el('legacy-activation-skills-error').hidden = true; });

  el('legacy-activation-form')?.addEventListener('submit', async event => {
    event.preventDefault();
    const form = event.currentTarget;
    const submit = el('legacy-activation-submit');
    const result = el('legacy-activation-result');
    const skills = Array.from(document.querySelectorAll('input[name="legacy-skills"]:checked')).map(input => input.value);
    const skillsError = el('legacy-activation-skills-error');
    if (!skills.length) {
      if (skillsError) skillsError.hidden = false;
      el('legacy-activation-skills')?.scrollIntoView({ behavior: 'smooth', block: 'center' });
      return;
    }
    if (skillsError) skillsError.hidden = true;
    if (submit) { submit.disabled = true; submit.innerHTML = '<i class="fa-solid fa-circle-notch fa-spin"></i> Preparing profile…'; }
    if (result) { result.hidden = true; result.className = 'legacy-activation-result'; result.textContent = ''; }
    try {
      let photoUrl = '';
      const photoFile = el('legacy-activation-photo')?.files?.[0];
      if (photoFile) {
        if (photoFile.size > 5 * 1024 * 1024) throw new Error('Profile photo must be 5 MB or smaller.');
        if (typeof window.bubtdcOptimizeStudentPhoto !== 'function') throw new Error('Photo processing is not available. Please try again or continue without a photo.');
        photoUrl = await window.bubtdcOptimizeStudentPhoto(photoFile);
        if (!photoUrl) throw new Error('Could not process the selected profile photo. Please choose another image.');
      }
      const payload = {
        name: el('legacy-activation-name')?.value,
        student_id: el('legacy-activation-student-id')?.value,
        department: el('legacy-activation-department')?.value,
        intake: el('legacy-activation-intake')?.value,
        dob: el('legacy-activation-dob')?.value,
        gender: el('legacy-activation-gender')?.value,
        phone: el('legacy-activation-phone')?.value,
        email: el('legacy-activation-email')?.value,
        skills,
        experience: el('legacy-activation-experience')?.value,
        format: el('legacy-activation-format')?.value,
        photo_url: photoUrl,
        membership_details: el('legacy-activation-details')?.value
      };
      if (submit) submit.innerHTML = '<i class="fa-solid fa-circle-notch fa-spin"></i> Submitting…';
      const response = await window.bubtdcSubmitLegacyMemberClaim(payload);
      if (result) {
        result.hidden = false; result.className = 'legacy-activation-result is-success';
        result.textContent = 'Request submitted successfully. The club administrator will verify your details. After approval, use Student Login → First-time password setup.';
      }
      form.reset();
      const savedPhotoPreview = el('legacy-activation-photo-preview-img');
      const savedPhotoWrap = el('legacy-activation-photo-preview');
      if (savedPhotoPreview) { savedPhotoPreview.removeAttribute('src'); savedPhotoPreview.hidden = true; }
      if (savedPhotoWrap) savedPhotoWrap.classList.remove('has-photo');
      if (skillsError) skillsError.hidden = true;
      if (submit) submit.innerHTML = '<i class="fa-solid fa-check"></i> Request Submitted';
      await refreshPublicConfig();
      setTimeout(closeModal, 3800);
    } catch (error) {
      if (result) { result.hidden = false; result.className = 'legacy-activation-result is-error'; result.textContent = error?.message || 'Could not submit the activation request.'; }
      if (error?.code === 'already-approved-member') {
        const setup = document.createElement('button'); setup.type = 'button'; setup.className = 'legacy-activation-setup-link'; setup.textContent = 'Open First-time Password Setup';
        setup.addEventListener('click', () => { closeModal(); window.bubtdcOpenStudentPasswordSetup?.(); });
        result?.appendChild(setup);
      }
    } finally {
      if (submit && !submit.innerHTML.includes('Request Submitted')) { submit.disabled = !isOpen(currentConfig); submit.innerHTML = '<i class="fa-solid fa-paper-plane"></i> Submit for Verification'; }
    }
  });

  el('legacy-window-save')?.addEventListener('click', async () => {
    const btn = el('legacy-window-save');
    const original = btn.innerHTML;
    try {
      const enabled = !!el('legacy-window-enabled')?.checked;
      const startVal = el('legacy-window-start')?.value || '';
      const endVal = el('legacy-window-end')?.value || '';
      const startMs = startVal ? new Date(startVal).getTime() : 0;
      const endMs = endVal ? new Date(endVal).getTime() : 0;
      if (enabled && (!startVal || !endVal || !Number.isFinite(startMs) || !Number.isFinite(endMs) || endMs <= startMs)) throw new Error('Set a valid start and end date/time. The end must be later than the start.');
      btn.disabled = true; btn.innerHTML = '<i class="fa-solid fa-circle-notch fa-spin"></i> Saving…';
      currentConfig = await window.bubtdcSaveLegacyActivationConfig({ enabled, startMs, endMs });
      setWindowBadge(currentConfig);
      showAdminFeedback('Activation schedule saved successfully.', true);
      await loadClaimList();
    } catch (error) { showAdminFeedback(error?.message || 'Could not save the activation schedule.'); }
    finally { btn.disabled = false; btn.innerHTML = original; }
  });
  el('legacy-claims-list')?.addEventListener('click', async event => {
    const btn = event.target.closest('[data-claim-decision]');
    if (!btn) return;
    const id = btn.dataset.claimId, decision = btn.dataset.claimDecision;
    const card = btn.closest('.legacy-claim-item');
    const who = card?.querySelector('strong')?.textContent || 'this request';
    if (!id || !['approve','reject'].includes(decision)) return;
    if (!window.confirm(`${decision === 'approve' ? 'Approve' : 'Reject'} the existing-member request for ${who}?`)) return;
    const original = btn.innerHTML; btn.disabled = true; btn.innerHTML = '<i class="fa-solid fa-circle-notch fa-spin"></i>';
    try {
      await window.bubtdcReviewLegacyMemberClaim(id, decision);
      showAdminFeedback(decision === 'approve' ? `${who} approved as an existing club member. They can now set their Student Login password.` : `${who}'s request has been rejected.` , true);
      await loadClaimList();
    } catch (error) { showAdminFeedback(error?.message || 'Could not review this request.'); btn.disabled = false; btn.innerHTML = original; }
  });

  // Admin panel loads after Firebase's main module becomes ready; harmless retries cover slower connections.
  const initAdmin = async () => {
    if (typeof window.bubtdcGetLegacyActivationConfig !== 'function') return false;
    await loadActivationConfig();
    await loadClaimList();
    return true;
  };
  const initWhenReady = async () => {
    if (await initAdmin()) return;
    setTimeout(initWhenReady, 350);
  };
  initWhenReady();
  refreshPublicConfig();
  refreshTimer = setInterval(refreshPublicConfig, 30000);
  window.addEventListener('focus', refreshPublicConfig);
})();
