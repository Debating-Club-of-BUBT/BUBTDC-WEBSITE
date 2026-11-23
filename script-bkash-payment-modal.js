
(function () {
  const overlay = document.getElementById('bubtdc-bkash-payment-modal');
  if (!overlay) return;
  const number = '01784511988';
  const bkashRadio = document.querySelector('input[name="payment_method"][value="bKash"]');
  const nagadRadio = document.querySelector('input[name="payment_method"][value="Nagad"]');
  const form = document.getElementById('registration-form');
  let lastFocused = null;
  let activePaymentMethod = 'bKash';

  function updatePaymentBrand(method) {
    activePaymentMethod = method === 'Nagad' ? 'Nagad' : 'bKash';
    const isNagad = activePaymentMethod === 'Nagad';
    overlay.classList.toggle('nagad-mode', isNagad);
    const brandImage = document.getElementById('payment-modal-brand-image');
    const brandText = document.getElementById('payment-modal-brand-text');
    const title = document.getElementById('bkash-payment-title');
    const appName = document.getElementById('payment-modal-app-name');
    const numberText = document.getElementById('bkash-payment-number');
    const copyStatus = document.getElementById('bkash-copy-status');
    const copyButton = document.getElementById('bkash-copy-number');
    if (brandText) {
      brandText.hidden = true;
      brandText.textContent = activePaymentMethod;
    }
    if (brandImage) {
      brandImage.hidden = false;
      brandImage.alt = isNagad ? 'Nagad logo' : 'bKash logo';
      const localFallback = isNagad ? 'assets/Payments/nagad-mark.svg' : 'assets/Payments/bkash-mark.svg';
      const remoteLogo = isNagad
        ? 'https://download.logo.wine/logo/Nagad/Nagad-Logo.wine.png'
        : 'https://www.logo.wine/a/logo/BKash/BKash-bKash-Logo.wine.svg';
      brandImage.dataset.fallbackApplied = 'false';
      brandImage.onerror = function () {
        if (brandImage.dataset.fallbackApplied !== 'true') {
          brandImage.dataset.fallbackApplied = 'true';
          brandImage.src = localFallback;
          return;
        }
        brandImage.hidden = true;
        if (brandText) {
          brandText.textContent = activePaymentMethod;
          brandText.hidden = false;
        }
      };
      brandImage.onload = function () {
        if (brandText) brandText.hidden = true;
      };
      brandImage.src = remoteLogo;
    }
    if (title) title.textContent = isNagad ? 'Pay with Nagad' : 'Pay with bKash';
    if (appName) appName.textContent = activePaymentMethod;
    if (numberText) numberText.textContent = number;
    if (copyStatus) copyStatus.textContent = '';
    if (copyButton) copyButton.innerHTML = '<i class="fa-regular fa-copy"></i> Copy';
  }

  function openPaymentModal(method) {
    if (overlay.classList.contains('is-open')) {
      updatePaymentBrand(method);
      return;
    }
    lastFocused = document.activeElement;
    updatePaymentBrand(method);
    overlay.classList.add('is-open');
    overlay.setAttribute('aria-hidden', 'false');
    document.body.classList.add('bkash-payment-modal-open');
    const inlineInstruction = document.getElementById('bkash-instruction');
    if (inlineInstruction) inlineInstruction.style.display = 'none';
    const closeButton = document.getElementById('bkash-payment-close');
    window.setTimeout(() => closeButton?.focus(), 30);
  }
  function closePaymentModal(focusInput) {
    overlay.classList.remove('is-open');
    overlay.setAttribute('aria-hidden', 'true');
    document.body.classList.remove('bkash-payment-modal-open');
    if (focusInput) {
      document.getElementById('reg-payment-ref')?.focus({preventScroll:false});
    } else if (lastFocused && typeof lastFocused.focus === 'function') {
      lastFocused.focus({preventScroll:true});
    }
  }
  async function copyPaymentNumber() {
    const status = document.getElementById('bkash-copy-status');
    try {
      if (navigator.clipboard && window.isSecureContext) {
        await navigator.clipboard.writeText(number);
      } else {
        const helper = document.createElement('textarea');
        helper.value = number;
        helper.setAttribute('readonly', '');
        helper.style.position = 'fixed'; helper.style.opacity = '0';
        document.body.appendChild(helper); helper.select();
        const successful = document.execCommand('copy'); helper.remove();
        if (!successful) throw new Error('Clipboard unavailable');
      }
      if (status) status.textContent = activePaymentMethod + ' number copied successfully.';
      const button = document.getElementById('bkash-copy-number');
      if (button) button.innerHTML = '<i class="fa-solid fa-check"></i> Copied';
    } catch (error) {
      if (status) status.textContent = 'Number: ' + number + ' — please copy it manually.';
    }
  }

  bkashRadio?.addEventListener('change', function () {
    if (bkashRadio.checked) openPaymentModal('bKash');
  });
  bkashRadio?.closest('label')?.addEventListener('click', function () {
    window.setTimeout(() => { if (bkashRadio?.checked) openPaymentModal('bKash'); }, 0);
  });
  nagadRadio?.addEventListener('change', function () {
    if (nagadRadio.checked) openPaymentModal('Nagad');
  });
  nagadRadio?.closest('label')?.addEventListener('click', function () {
    window.setTimeout(() => { if (nagadRadio?.checked) openPaymentModal('Nagad'); }, 0);
  });
  document.getElementById('bkash-payment-close')?.addEventListener('click', () => closePaymentModal(false));
  document.getElementById('bkash-payment-cancel')?.addEventListener('click', () => closePaymentModal(false));
  document.getElementById('bkash-payment-continue')?.addEventListener('click', () => closePaymentModal(true));
  document.getElementById('bkash-copy-number')?.addEventListener('click', copyPaymentNumber);
  overlay.addEventListener('click', event => { if (event.target === overlay) closePaymentModal(false); });
  document.addEventListener('keydown', event => {
    if (event.key === 'Escape' && overlay.classList.contains('is-open')) closePaymentModal(false);
  });
  form?.addEventListener('reset', () => window.setTimeout(() => closePaymentModal(false), 0));
})();
