export const CONSENT_COOKIE_NAME = "userConsent"
export const GA_MEASUREMENT_ID = "G-V5TV59NQZT"

export function consentGrant(granted: boolean) {
  const state = granted ? "granted" : "denied"
  return { ad_storage: state, analytics_storage: state }
}

const CONSENT_DEFAULT = {
  ad_storage: "denied",
  analytics_storage: "denied",
  ad_user_data: "denied",
  ad_personalization: "denied",
}

// Must run before gtag.js: it replays dataLayer in order, so a saved Accept
// has to be queued ahead of the config call that sends the first page view.
export const CONSENT_BOOTSTRAP_SCRIPT = `
window.dataLayer = window.dataLayer || [];
window.gtag = function () { window.dataLayer.push(arguments); };
window.gtag("consent", "default", ${JSON.stringify(CONSENT_DEFAULT)});
if (document.cookie.split("; ").includes("${CONSENT_COOKIE_NAME}=true")) {
  window.gtag("consent", "update", ${JSON.stringify(consentGrant(true))});
}
window.gtag("js", new Date());
window.gtag("config", "${GA_MEASUREMENT_ID}");
`
