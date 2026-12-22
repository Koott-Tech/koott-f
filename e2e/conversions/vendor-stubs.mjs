// Stand-ins for Google's gtag.js and Meta's fbevents.js, and the log of everything that
// tries to leave the machine (story 6.1). The real files are never fetched.
//
// The stand-ins do what the real ones are documented to do with what they are given, and
// no more: they read the queue the site fills, keep `set` / `consent` / `config` state,
// write the vendor's cookies, and turn each event into a request that this file catches
// and logs. What the site leaves out falls back to the page's real address, title and
// referrer, as a real tag would, so a forgotten override shows up as a leak. They show
// what the site hands over; what Google's and Meta's own code then adds is not shown.

/** Every host Google or Meta serves tags, pings or conversions from. */
export const VENDOR = /(^|\.)(googletagmanager\.com|google-analytics\.com|googleadservices\.com|googlesyndication\.com|doubleclick\.net|google\.com|google\.co\.in|facebook\.com|facebook\.net)$/;
/** The advertising ones: everything above but Google's tag script host and Analytics. */
const ADVERTISING = /(^|\.)(googleadservices\.com|googlesyndication\.com|doubleclick\.net|google\.com|google\.co\.in|facebook\.com|facebook\.net)$/;

const GTAG = `
(() => {
  if (window.__gtagStub) return;
  window.__gtagStub = true;
  const page = {}; const consent = {}; const config = {};
  const facts = (p) => ({
    dl: p.page_location ?? page.page_location ?? location.href,
    dt: p.page_title ?? page.page_title ?? document.title,
    dr: p.page_referrer ?? page.page_referrer ?? document.referrer,
  });
  const cookie = (name, value) => { document.cookie = name + '=' + value + '; Path=/; Max-Age=7776000'; };
  const send = (url, params, done) => {
    const img = new Image();
    img.onload = img.onerror = () => { if (done) done(); };
    img.src = url + '?' + new URLSearchParams(Object.entries(params).map(([k, v]) => [k, String(v)]));
  };
  const OWN = ['send_to', 'event_callback', 'page_location', 'page_title', 'page_referrer'];
  const rest = (p) => Object.fromEntries(Object.entries(p).filter(([k]) => !OWN.includes(k)));
  const event = (name, p) => {
    for (const target of p.send_to ? [].concat(p.send_to) : Object.keys(config)) {
      if (target.startsWith('G-')) {
        if (window['ga-disable-' + target]) continue;
        cookie('_ga', 'GA1.1.1.1'); cookie('_ga_' + target.slice(2), 'GS2.1.s1');
        send('https://www.google-analytics.com/g/collect', { tid: target, en: name, ...facts(p), ...rest(p) }, p.event_callback);
      } else {
        const [id, label] = target.split('/');
        if (consent.ad_storage === 'granted') cookie('_gcl_au', '1.1.1');
        send('https://www.googleadservices.com/pagead/conversion/' + id.slice(3) + '/', { en: name, label: label || '', ...facts(p), ...rest(p) }, p.event_callback);
      }
    }
  };
  const run = (args) => {
    const [kind, a, b = {}] = Array.from(args);
    if (kind === 'set') Object.assign(page, a);
    else if (kind === 'consent') {
      Object.assign(consent, b);
      // The real tag pings Google when an Ads id is there and storage is denied.
      if (b.ad_storage === 'denied' && Object.keys(config).some((id) => id.startsWith('AW-'))) send('https://pagead2.googlesyndication.com/ccm/collect', facts({}));
    } else if (kind === 'config') {
      config[a] = b;
      if (a.startsWith('AW-')) {
        if (consent.ad_storage === 'granted') {
          cookie('_gcl_au', '1.1.1');
          const click = new URL(facts(b).dl).searchParams.get('gclid');
          if (click) cookie('_gcl_aw', 'GCL.1.' + click);
        } else send('https://pagead2.googlesyndication.com/ccm/collect', facts(b));
      }
      if (b.send_page_view !== false) event('page_view', { ...b, send_to: a });
    } else if (kind === 'event') event(a, b);
  };
  const queue = window.dataLayer;
  queue.forEach(run);
  queue.push = (args) => { run(args); return Array.prototype.push.call(queue, args); };
})();
`;

const FBEVENTS = `
(() => {
  const fbq = window.fbq;
  let id = null;
  const send = (ev, data = {}) => {
    const params = { id, ev, dl: location.href, rl: document.referrer };
    Object.entries(data).forEach(([k, v]) => { params['cd[' + k + ']'] = String(v); });
    new Image().src = 'https://www.facebook.com/tr/?' + new URLSearchParams(params);
  };
  fbq.callMethod = (kind, a, b) => {
    if (kind === 'init') { id = a; document.cookie = '_fbp=fb.1.1.1; Path=/; Max-Age=7776000'; }
    if (kind === 'track') send(a, b);
  };
  fbq.queue.splice(0).forEach((args) => fbq.callMethod(...Array.from(args)));
  if (!fbq.disablePushState) {
    const push = history.pushState;
    history.pushState = function pushState(...args) { push.apply(this, args); send('PageView'); };
  }
})();
`;

/** One request as text to search: the address (decoded), its headers and its body. */
async function asText(request) {
  const headers = await request.allHeaders().catch(() => request.headers());
  const plain = (s) => { try { return decodeURIComponent(s.replace(/\+/g, ' ')); } catch { return s; } };
  return [plain(request.url()), ...Object.entries(headers).map(([k, v]) => `${k}: ${plain(v)}`), plain(request.postData() || '')].join('\n');
}

/**
 * Answer Google's and Meta's hosts here (after installMockBackend, so this wins over its
 * "abort the rest"), and log them. `blockGoogle: true` refuses Google's script, as an ad
 * blocker does.
 */
export async function stubVendors(context, { blockGoogle = false } = {}) {
  const log = [];
  const state = { blockGoogle };
  await context.route((url) => VENDOR.test(url.hostname), async (route) => {
    const request = route.request();
    const url = new URL(request.url());
    log.push({ host: url.hostname, path: url.pathname, params: Object.fromEntries(url.searchParams), text: await asText(request) });
    if (url.pathname === '/gtag/js' && state.blockGoogle) return route.abort('blockedbyclient');
    if (url.pathname === '/gtag/js') return route.fulfill({ contentType: 'application/javascript', body: GTAG });
    if (url.pathname.endsWith('/fbevents.js')) return route.fulfill({ contentType: 'application/javascript', body: FBEVENTS });
    return route.fulfill({ contentType: 'image/svg+xml', body: '<svg xmlns="http://www.w3.org/2000/svg" width="1" height="1"/>' });
  });
  return {
    log,
    state,
    advertising: () => log.filter((r) => ADVERTISING.test(r.host)),
    /** Google Ads conversions, Analytics purchases, and Meta events, as they were sent. */
    ads: () => log.filter((r) => r.path.startsWith('/pagead/conversion/')),
    purchases: () => log.filter((r) => r.path === '/g/collect' && r.params.en === 'purchase'),
    pageViews: () => log.filter((r) => r.path === '/g/collect' && r.params.en === 'page_view'),
    meta: (name) => log.filter((r) => r.path === '/tr/' && (!name || r.params.ev === name)),
  };
}
