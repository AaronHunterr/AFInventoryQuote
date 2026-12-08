/*
 * AutoFinder InventoryQuote — page configuration.
 * This is the only file most installs need to edit. No credentials go here:
 * the DT generatorId/password live on the server-side proxy (see /server).
 */
window.IQ_CONFIG = {
  /*
   * Base URL of the server-side proxy that talks to the DT API.
   *   ''                                   preview mode: sample dealers, nothing is sent
   *   '/api/inventoryquote'                same-origin proxy on autofinder.com
   *   'https://autofinder-inventoryquote.aaronjchunter.workers.dev'
   *                                        Cloudflare Worker relay used by the GitHub Pages staging copy
   */
  apiBase: 'https://autofinder-inventoryquote.aaronjchunter.workers.dev',

  /* Attribution sent to DT on every ping/post. URL parameters override these:
   *   sourceId   <- ?sourceId= | ?sid= | ?utm_source=
   *   campaignId <- ?campaignId= | ?cid= | ?utm_campaign=            */
  sourceId: '',
  campaignId: '',

  /* Vehicle picker */
  minYear: 2005,            // oldest model year offered
  requireYear: true,        // year is required for this setup; false would add an "Any year" choice
  defaultZip: '',           // set server-side from IP geolocation if available

  /* Deep links: ?make=Ford&model=Escape&year=2017&zip=48084
   * true = when make, model, year and zip arrive in the URL, check dealers
   * immediately and land the visitor on the dealer list.                        */
  autoCheckOnPrefill: true,

  /* Dealer list */
  maxDealers: 8,            // closest N dealers shown

  /* Where to send shoppers when no dealer has the vehicle */
  browseUrl: 'https://autofinder.com/marketplace/used',

  /*
   * Consent language shown above the final button. LEGAL/COMPLIANCE: replace
   * with DTC-approved language before production. Tokens: {cta} {dealers}.
   * 'button'   = consent by clicking the button (shown as fine print)
   * 'checkbox' = shopper must tick an unchecked box before submitting
   */
  consentMode: 'button',
  consentHtml:
    'By clicking "{cta}", I agree to the AutoFinder ' +
    '<a href="https://autofinder.com/terms-of-use" target="_blank" rel="noopener">Terms of Use</a> and ' +
    '<a href="https://autofinder.com/privacy-policy" target="_blank" rel="noopener">Privacy Policy</a>, ' +
    'and I give my express written consent for AutoFinder and {dealers} to contact me about my request ' +
    'at the phone number and email I provided, including by calls and text messages placed with an ' +
    'automatic telephone dialing system or prerecorded voice. Consent is not a condition of any purchase. ' +
    'Message and data rates may apply.',

  /*
   * Analytics hook. Every funnel event is also pushed to window.dataLayer
   * (GTM/GA4) as { event: 'iq_*', ... }. No personal information is included.
   */
  onEvent: null             // function (name, data) {}
};
