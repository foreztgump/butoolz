export const CONSENT_COOKIE_NAME = "userConsent"
export const GA_MEASUREMENT_ID = "G-V5TV59NQZT"

export const CONSENT_BOOTSTRAP_SCRIPT = `
window.dataLayer = window.dataLayer || [];
window.gtag = function () { window.dataLayer.push(arguments); };
window.gtag("js", new Date());
window.gtag("config", "${GA_MEASUREMENT_ID}");
`
