/**
 * The one place koott-f learns where koott-b is (AD-7, story 1.2).
 *
 *   NEXT_PUBLIC_API_URL  required. The API base including `/api`
 *                        (e.g. https://api.koott.in/api). Public: Next inlines it
 *                        into the browser bundle at build time. No fallback: a
 *                        build, a dev server or `next start` without it stops
 *                        (next.config.mjs calls assertApiConfig()).
 *   API_INTERNAL_URL     optional, server only. The same base as seen from the
 *                        Next server (e.g. http://127.0.0.1:5001/api), used for
 *                        server-side calls, the pictures under /api/images
 *                        included (lib/api/images). Read when the server runs, so
 *                        one container image works beside any API. Never during
 *                        `next build`: the prerendered pages must hold the data of
 *                        the API the browser will call.
 *
 * One build can serve two addresses, each with its own API (story 8.1). next.config.mjs reads
 * SITE_ADDRESSES (lib/sites/list), checks it, and writes the result into the build as
 * KOOTT_BUILT_SITES. The browser then takes the API from the page's own address. What the
 * server draws ahead of time holds no API address but the main one's data, so one file serves
 * both. With no list every function here answers from NEXT_PUBLIC_API_URL, as always.
 *
 * Nothing else may read these (lint rule koott/one-api-client). This file is
 * imported by next.config.mjs as well, so it uses plain, erasable TypeScript and
 * no imports (Node strips the types; src/lib/api/package.json makes it ESM).
 */

export const API_URL_NAME = 'NEXT_PUBLIC_API_URL';
export const INTERNAL_URL_NAME = 'API_INTERNAL_URL';

export const MISSING_API_URL =
  `${API_URL_NAME} is not set. It is the koott-b API base including /api ` +
  '(for example https://api.example.com/api). ' +
  'There is no fallback: set it in the environment or .env.local.';

const trimSlash = (value: string): string => value.trim().replace(/\/+$/, '');

/** One address of this build, as next.config.mjs wrote it in: role, site and API. */
export interface BuiltSite {
  role: 'main' | 'portal';
  site: string;
  api: string;
}

let read: { from: string; sites: BuiltSite[] } = { from: '', sites: [] };

/** The addresses this build serves, or [] when it serves one. */
export function builtSites(): BuiltSite[] {
  // Written out in full so Next inlines the value into browser code.
  const from = process.env.KOOTT_BUILT_SITES || '';
  if (from !== read.from) read = { from, sites: from ? JSON.parse(from) : [] };
  return read.sites;
}

/**
 * The entry a `Host` belongs to (its port does not count, as in Next's own rules), or null for
 * a name that is not in the list. Give it the request's own `Host`, never X-Forwarded-Host:
 * neither CloudFront nor the load balancer sets that one, so it is whatever the visitor sent.
 */
export function siteOfHost(host: string | null | undefined): BuiltSite | null {
  const name = String(host || '').split(':', 1)[0].toLowerCase();
  return (name && builtSites().find((s) => new URL(s.site).hostname === name)) || null;
}

/** The main address of a build that serves two, or null. */
export const mainSite = (): BuiltSite | null => builtSites().find((s) => s.role === 'main') ?? null;

/** The base for calls about this address: its own API, else (no list, no address) NEXT_PUBLIC_API_URL. */
function baseOf(site: BuiltSite | null): string {
  return site ? `${site.api}/api` : settingApiBase();
}

/** The API base the browser calls: the page's own address decides. On the server, the main one's. */
export function publicApiBase(): string {
  return baseOf(typeof window === 'undefined' ? null : siteOfHost(window.location.hostname));
}

/** NEXT_PUBLIC_API_URL without a trailing slash. Throws when it is missing. */
function settingApiBase(): string {
  // Written out in full so Next inlines the value into browser code.
  const value = process.env.NEXT_PUBLIC_API_URL;
  if (!value || !value.trim()) throw new Error(MISSING_API_URL);
  return trimSlash(value);
}

/** API_INTERNAL_URL without a trailing slash, or null (unset, in the browser, or during `next build`). */
export function internalApiBase(): string | null {
  if (typeof window !== 'undefined') return null;
  if (process.env.NEXT_PHASE === 'phase-production-build') return null;
  const value = process.env.API_INTERNAL_URL;
  return value && value.trim() ? trimSlash(value) : null;
}

/** The base a call uses: the internal one on the server when set, else the public one (`site`'s, when the server names it). */
export function apiBase(site: BuiltSite | null = null): string {
  return internalApiBase() ?? (site ? baseOf(site) : publicApiBase());
}

/**
 * How a call on the internal address says which public address it is for. koott-b takes the
 * first header only with the right second one, so a visitor who writes it is not believed, and
 * nothing a visitor sends is ever copied into either.
 *   x-koott-site       https://mykoott.com, as in the list
 *   x-koott-site-key   SITE_CALL_SECRET, the same value in both apps
 */
export const SITE_HEADER = 'x-koott-site';
export const SITE_KEY_HEADER = 'x-koott-site-key';
export const SITE_SECRET_NAME = 'SITE_CALL_SECRET';

/** Those headers for a server call, or {} (one address, the browser, or the public API address). */
export function siteCallHeaders(site: BuiltSite | null = null): Record<string, string> {
  const about = site ?? mainSite();
  if (!about || !internalApiBase()) return {};
  const secret = (process.env.SITE_CALL_SECRET || '').trim();
  // Visible ASCII only: fetch refuses any other value, and its error, which is logged, repeats it.
  if (!/^[\x21-\x7e]{32,}$/.test(secret)) {
    throw new Error(`${SITE_SECRET_NAME} is not set, shorter than 32 characters, or has a space, a line break or a special letter in it. With SITE_ADDRESSES and ${INTERNAL_URL_NAME} set, koott-b needs it to know which address a call is for.`);
  }
  return { [SITE_HEADER]: about.site, [SITE_KEY_HEADER]: secret };
}

/**
 * How koott-b knows a call of the site's own server. It counts failed answers per address, and
 * this server is one address: without these, junk names asked by one person would close koott-b
 * to the whole site (story 2.4).
 *   x-koott-relay         CONTACT_RELAY_SECRET, the same value in both apps
 *   x-koott-relay-direct  1 when the call goes to API_INTERNAL_URL, so past koott-b's public proxies
 *   X-Forwarded-For       as it arrived, only where one visitor's request is being answered. Left
 *                         out it means "for nobody in particular": never an empty or made-up one.
 */
export const RELAY_HEADER = 'x-koott-relay';
export const RELAY_DIRECT_HEADER = 'x-koott-relay-direct';
/** koott-b asks for this many characters in production. */
const RELAY_SECRET_MIN = 32;

let relaySecretNoted = false;

/** CONTACT_RELAY_SECRET, or null: unset, in the browser, or not to be sent in a header. */
function relaySecret(): string | null {
  if (typeof window !== 'undefined') return null;
  const secret = (process.env.CONTACT_RELAY_SECRET || '').trim();
  if (!secret) return null;
  // Visible ASCII only: fetch refuses any other value, and its error, which is logged, repeats it.
  const usable = /^[\x21-\x7e]+$/.test(secret);
  if (!relaySecretNoted && process.env.NODE_ENV === 'production' && !(usable && secret.length >= RELAY_SECRET_MIN)) {
    relaySecretNoted = true;
    console.error(usable
      ? `[api] CONTACT_RELAY_SECRET is shorter than ${RELAY_SECRET_MIN} characters. Set a longer one here and in koott-b.`
      : '[api] CONTACT_RELAY_SECRET has a space, a line break or a special letter in it and is not used. koott-b then counts the whole site as one visitor.');
  }
  return usable ? secret : null;
}

/** Those headers for a server call, or {} (no secret, or the browser). */
export function relayCallHeaders(forwardedFor?: string | null): Record<string, string> {
  const secret = relaySecret();
  if (!secret) return {};
  return {
    [RELAY_HEADER]: secret,
    ...(internalApiBase() ? { [RELAY_DIRECT_HEADER]: '1' } : {}),
    ...(forwardedFor ? { 'X-Forwarded-For': forwardedFor } : {}),
  };
}

/** The API host without `/api` (for dns-prefetch / preconnect). */
export function apiOrigin(): string {
  return publicApiBase().replace(/\/api$/, '');
}

/**
 * Where a private file opens (story 11.2, AD-17): koott-b's
 * `GET /api/files/<bucket>/<key>`, on the API origin the browser calls, which checks
 * the login and role, logs the opening and answers a 302 to a 5-minute signed link.
 * koott-f's own /api/files route sends the browser there (a stored
 * /api/images/<private bucket>/… link reaches it through koott-b's 308). This is
 * koott-b's address, never a storage URL. Null for a bucket or key that can't be
 * one (empty, `.`/`..` parts, odd characters in the bucket name). `site`: the address
 * it was asked on, whose cookie the browser holds.
 */
export function fileEndpointUrl(bucket: string, key: string | string[], site: BuiltSite | null = null): string | null {
  const parts = (Array.isArray(key) ? key : [key]).map((p) => String(p ?? ''));
  if (!/^[a-z0-9][a-z0-9-]*$/.test(String(bucket ?? ''))) return null;
  if (!parts.length || parts.some((p) => !p || p === '.' || p === '..')) return null;
  return `${site ? baseOf(site) : publicApiBase()}/files/${encodeURIComponent(bucket)}/${parts.map(encodeURIComponent).join('/')}`;
}

/**
 * The layout's inline script when a build serves two addresses: it opens the connection to
 * the API of the address the page is on. The same file serves both, so a fixed <link> would
 * name one of them on the other.
 */
export function apiHintScript(): string {
  const apis = Object.fromEntries(builtSites().map((s) => [new URL(s.site).hostname, s.api]));
  return `(function(){var a=${JSON.stringify(apis)}[location.hostname];if(!a)return;['dns-prefetch','preconnect'].forEach(function(r){var l=document.createElement('link');l.rel=r;l.href=a;if(r==='preconnect')l.crossOrigin='anonymous';document.head.appendChild(l);});})();`;
}

/** Throws (naming NEXT_PUBLIC_API_URL) when the setting is missing. */
export function assertApiConfig(): void {
  publicApiBase();
}
