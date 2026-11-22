// BUBTDC EmailJS configuration. The EmailJS public key is intended for browser use.
// EmailJS configuration for registration acknowledgement and admin approval emails.
(function () {
  const config = Object.freeze({
    serviceId: "service_ozjdhuk",
    approvalTemplateId: "template_5x2lrfh",
    registrationTemplateId: "template_cq4eysk"
  });

  window.BUBTDC_EMAIL_CONFIG = config;

  if (window.emailjs && typeof window.emailjs.init === "function") {
    window.emailjs.init("bROxb0FadQKUIuxU2");
  } else {
    console.error("EmailJS SDK is not available. Check the EmailJS script include in index.html.");
  }
})();
