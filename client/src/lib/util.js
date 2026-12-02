// Smaller copies of the bundled photos, so phones download less. Uploaded photos are served as they are.
export const srcSet = (src) => (/^\/img\/p\d+\.webp$/.test(src || '') ? `${src.replace('/img/', '/img/t/')} 640w, ${src.replace('/img/', '/img/m/')} 860w, ${src} 1280w` : undefined);

export function inr(n, { short = true } = {}) {
  n = Number(n) || 0;
  if (short && n >= 1e7) return `₹${(n / 1e7).toFixed(n % 1e7 === 0 ? 0 : 2).replace(/\.?0+$/, '')} Cr`;
  if (short && n >= 1e5) return `₹${(n / 1e5).toFixed(n % 1e5 === 0 ? 0 : 2).replace(/\.?0+$/, '')} L`;
  return `₹${n.toLocaleString('en-IN')}`;
}
export const priceLabel = (p) => (p.listingType === 'rent' ? `${inr(p.price)}` : inr(p.price));
export const priceSuffix = (p) => (p.listingType === 'rent' ? '/ month' : p.listingType === 'lease' ? p.priceUnit || 'per year' : '');
export const TYPE_LABEL = { buy: 'For sale', rent: 'For rent', lease: 'For lease' };
export const TYPE_PATH = { buy: '/buy', rent: '/rent', lease: '/lease-land' };
export const STATUS_LABEL = { available: 'Available', sold: 'Sold', rented: 'Rented', leased: 'Leased', unavailable: 'Unavailable' };
export const fmtDate = (d) => new Date(d).toLocaleDateString('en-IN', { day: 'numeric', month: 'short', year: 'numeric' });

export const WA_TEXT = {
  buy: 'Hi, I am interested in this property. Please share the details.',
  rent: 'Hi, I am interested in renting this property. Please share the details.',
  lease: 'Hi, I am interested in leasing this land. Please share the lease details.',
  plantation: 'Hi, I am interested in the plantation opportunity. Please share the investment and profit-sharing details.',
  general: 'Hi, I would like to know more about your properties.',
};
// WhatsApp is offered only when a business number is set in Admin → Settings.
export const hasWhatsApp = (number) => String(number || '').replace(/\D/g, '').length >= 8;
export const waLink = (number, kind = 'general', title = '') =>
  `https://wa.me/${String(number).replace(/\D/g, '')}?text=${encodeURIComponent(WA_TEXT[kind] + (title ? `\n\n${title}\n${window.location.href}` : ''))}`;

// ---- lead source: worked out once from the landing URL / referrer ----
export function leadSource() {
  try {
    const saved = sessionStorage.getItem('tv_source');
    if (saved) return saved;
    const q = new URLSearchParams(window.location.search);
    const utm = (q.get('utm_source') || '').toLowerCase();
    const ref = document.referrer;
    let s = 'Direct';
    if (q.get('gclid') || utm.includes('google')) s = 'Google Ads';
    else if (q.get('fbclid') || /facebook|instagram|meta/.test(utm)) s = 'Meta Ads';
    else if (utm.includes('whatsapp')) s = 'WhatsApp';
    else if ((q.get('utm_campaign') || '').toLowerCase().includes('plantation')) s = 'Plantation Campaign';
    else if (/google\.|bing\.|duckduckgo\.|yahoo\./.test(ref)) s = 'Organic Search';
    else if (ref && !ref.includes(window.location.host)) s = 'Referral';
    else s = 'Website';
    sessionStorage.setItem('tv_source', s);
    return s;
  } catch { return 'Website'; }
}

// ---- analytics: GA4 / GTM / Meta Pixel load only when IDs are set in .env AND cookies are accepted ----
let loaded = false;
export function loadAnalytics({ ga4, gtm, pixel } = {}) {
  if (loaded || !(ga4 || gtm || pixel)) return;
  loaded = true;
  const add = (src) => { const s = document.createElement('script'); s.async = true; s.src = src; document.head.appendChild(s); };
  window.dataLayer = window.dataLayer || [];
  if (gtm) { window.dataLayer.push({ 'gtm.start': Date.now(), event: 'gtm.js' }); add(`https://www.googletagmanager.com/gtm.js?id=${gtm}`); }
  if (ga4) { window.gtag = function () { window.dataLayer.push(arguments); }; window.gtag('js', new Date()); window.gtag('config', ga4); add(`https://www.googletagmanager.com/gtag/js?id=${ga4}`); }
  if (pixel) {
    const f = (window.fbq = function () { f.callMethod ? f.callMethod.apply(f, arguments) : f.queue.push(arguments); });
    f.queue = []; f.loaded = true; f.version = '2.0';
    add('https://connect.facebook.net/en_US/fbevents.js');
    window.fbq('init', pixel); window.fbq('track', 'PageView');
  }
}
// Conversion events: enquiry, call, whatsapp, brochure_download, floorplan_download, site_visit, investment_enquiry, listing_submission
export function track(event, params = {}) {
  try {
    window.dataLayer?.push({ event, ...params });
    window.gtag?.('event', event, params);
    window.fbq?.('trackCustom', event, params);
  } catch { /* analytics must never break the page */ }
}
