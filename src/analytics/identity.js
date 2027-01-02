/**
 * First-party visitor and session identity, and landing attribution.
 *
 *   koott_aid  cookie, random UUID, 13 months — the anonymous visitor
 *   koott_sid  cookie, random UUID, 30 minutes of inactivity — the session;
 *              a new campaign click (new utm_campaign / gclid / fbclid) also
 *              starts a new session, as GA does
 *   koott_ft   localStorage — the visitor's first touch (kept 90 days)
 *   koott_st   localStorage — the current session's touch + landing page
 *   koott_geo  sessionStorage — the country for this visit (/api/geo, from the
 *              location headers of the network in front of the site, CloudFront's
 *              or Vercel's; no IP address is ever read)
 *
 * All five are kept only while analytics is accepted (story 6.2): they exist for
 * measurement. India is not asked, so there they are kept (consent.js). Without a yes they live in this page's memory, for what a booking
 * or a login tells koott-b, and a reload starts afresh.
 *
 * Never derived from email or phone. Raw touch values are sent to the backend,
 * which decides the channel itself.
 */

import { getConsent, isNoticePending, settlePlace } from './consent';

const AID = 'koott_aid';
const SID = 'koott_sid';
const FT = 'koott_ft';
const ST = 'koott_st';
const GEO = 'koott_geo';
const SESSION_MS = 30 * 60 * 1000;
const YEAR_S = 395 * 24 * 3600;
const FIRST_TOUCH_MS = 90 * 24 * 3600 * 1000;
const TOUCH_KEYS = ['utm_source', 'utm_medium', 'utm_campaign', 'utm_content', 'utm_term', 'fbclid', 'gclid', 'gbraid', 'wbraid'];

const uuid = () => (crypto?.randomUUID ? crypto.randomUUID()
  : 'xxxxxxxx-xxxx-4xxx-yxxx-xxxxxxxxxxxx'.replace(/[xy]/g, (c) => { const r = (Math.random() * 16) | 0; return (c === 'x' ? r : (r & 0x3) | 0x8).toString(16); }));

function readCookie(name) {
  const m = document.cookie.match(new RegExp(`(?:^|; )${name}=([^;]*)`));
  return m ? decodeURIComponent(m[1]) : null;
}
function writeCookie(name, value, maxAgeS) {
  const secure = window.location.protocol === 'https:' ? '; Secure' : '';
  document.cookie = `${name}=${encodeURIComponent(value)}; Max-Age=${maxAgeS}; Path=/; SameSite=Lax${secure}`;
}

/* ── Where they are kept: on the device once analytics is accepted, else in memory ── */

const COOKIE_AGE_S = { [AID]: YEAR_S, [SID]: SESSION_MS / 1000 };
const NAMES = [AID, SID, FT, ST, GEO];
const box = (name) => (name === GEO ? sessionStorage : localStorage);

const device = {
  get(name) {
    if (COOKIE_AGE_S[name]) return readCookie(name);
    try { return JSON.parse(box(name).getItem(name) || 'null'); } catch (_) { return null; }
  },
  set(name, value) {
    if (COOKIE_AGE_S[name]) { writeCookie(name, value, COOKIE_AGE_S[name]); return; }
    try { box(name).setItem(name, JSON.stringify(value)); } catch (_) { /* private mode */ }
  },
  remove(name) {
    if (COOKIE_AGE_S[name]) { writeCookie(name, '', 0); return; }
    try { box(name).removeItem(name); } catch (_) { /* private mode */ }
  },
};

const held = new Map(); // name → { value, until }: this page load only
const memory = {
  get(name) {
    const entry = held.get(name);
    return entry && Date.now() < entry.until ? entry.value : null;
  },
  set(name, value) { held.set(name, { value, until: Date.now() + (COOKIE_AGE_S[name] || YEAR_S) * 1000 }); },
};

const store = () => (getConsent()?.analytics ? device : memory);

/** Analytics was accepted: what this page load held in memory is kept from now on. */
export function keepIdentity() {
  // Accepted in another tab first: that visitor id stands, and this tab joins it.
  if (!device.get(AID)) NAMES.forEach((name) => { const v = memory.get(name); if (v) device.set(name, v); });
  held.clear();
}

/** No yes (any more): nothing of it stays on the device. */
export function forgetIdentity() {
  NAMES.forEach(device.remove);
}

/** The landing's raw touch: campaign params + referrer origin (never a full referrer URL). */
function readTouch() {
  const p = new URLSearchParams(window.location.search);
  const touch = {};
  TOUCH_KEYS.forEach((k) => { const v = p.get(k); if (v) touch[k] = v.slice(0, 300); });
  if (document.referrer) {
    try {
      const r = new URL(document.referrer);
      if (r.hostname !== window.location.hostname) touch.referrer = r.origin;
    } catch (_) { /* ignore */ }
  }
  return touch;
}
const isCampaign = (t) => !!(t.utm_source || t.utm_campaign || t.gclid || t.fbclid || t.gbraid || t.wbraid);
const sameCampaign = (a = {}, b = {}) => ['utm_source', 'utm_campaign', 'gclid', 'fbclid', 'gbraid', 'wbraid'].every((k) => (a[k] || '') === (b[k] || ''));

/**
 * Call on every page load / route change. Returns the current identity and
 * attribution, rolling the session when it expired or a new campaign arrived.
 */
export function resolveIdentity() {
  const kept = store();
  if (kept === memory && !isNoticePending()) forgetIdentity(); // what the old silent default left behind

  const anonymousId = kept.get(AID) || uuid();
  kept.set(AID, anonymousId);

  const touchNow = readTouch();
  let sessionId = kept.get(SID);
  let st = kept.get(ST);
  const newCampaign = isCampaign(touchNow) && !sameCampaign(touchNow, st?.touch);
  if (!sessionId || !st || st.sid !== sessionId || newCampaign) {
    sessionId = uuid();
    st = { sid: sessionId, touch: touchNow, landingPath: window.location.pathname, at: Date.now() };
    kept.set(ST, st);
  }
  kept.set(SID, sessionId);

  let ft = kept.get(FT);
  if (!ft || Date.now() - (ft.at || 0) > FIRST_TOUCH_MS) {
    ft = { touch: st.touch, at: Date.now() };
    kept.set(FT, ft);
  }
  return { anonymousId, sessionId, touch: st.touch, first: ft.touch, landingPath: st.landingPath };
}

/**
 * The Google click ids this session arrived with, as readTouch kept them (only read).
 * A visitor who lands on a condition page meets the Ads tag on a later page, whose
 * address no longer has them (story 6.1, google.js).
 */
export function sessionClickIds() {
  const touch = store().get(ST)?.touch || {};
  return Object.fromEntries(['gclid', 'gbraid', 'wbraid'].filter((k) => touch[k]).map((k) => [k, String(touch[k])]));
}

/** Keep the session alive on activity without re-reading attribution. */
export function extendSession() {
  const kept = store();
  const sid = kept.get(SID);
  if (sid) kept.set(SID, sid);
}

/** Meta and GA browser ids, only read (never created) — they exist only with consent. */
export function vendorIds() {
  const ga = readCookie('_ga');
  const gaClientId = ga ? ga.split('.').slice(-2).join('.') : null;
  let gaSessionId = null;
  const gaSession = document.cookie.match(/(?:^|; )_ga_[A-Z0-9]+=([^;]*)/);
  if (gaSession) gaSessionId = (decodeURIComponent(gaSession[1]).match(/^GS\d\.\d\.s?(\d+)/) || [])[1] || null;
  return { fbp: readCookie('_fbp'), fbc: readCookie('_fbc'), gaClientId, gaSessionId };
}

/** The country (ISO code) for this visit, never the city: fetched once and kept for the session. */
let geoPromise = null;
const GEO_WAIT_MS = 3000; // then the visitor is asked, as from an unknown country
function placeIs(g) {
  settlePlace(g?.country); // first: it decides where the answer is kept
  if (!getConsent()) forgetIdentity(); // kept for India's rule, which is over
  if (g) store().set(GEO, g);
}
export function visitGeo() {
  const known = store().get(GEO);
  if (known) return known;
  if (!geoPromise) {
    const giveUp = setTimeout(placeIs, GEO_WAIT_MS);
    geoPromise = fetch('/api/geo', { credentials: 'same-origin' })
      .then((r) => (r.ok ? r.json() : null))
      .catch(() => null)
      .then((g) => { clearTimeout(giveUp); placeIs(g); });
  }
  return null; // available from the next event on
}
