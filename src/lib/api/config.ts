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

/** NEXT_PUBLIC_API_URL without a trailing slash. Throws when it is missing. */
export function publicApiBase(): string {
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

/** The base a call uses: the internal one on the server when set, else the public one. */
export function apiBase(): string {
  return internalApiBase() ?? publicApiBase();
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
 * one (empty, `.`/`..` parts, odd characters in the bucket name).
 */
export function fileEndpointUrl(bucket: string, key: string | string[]): string | null {
  const parts = (Array.isArray(key) ? key : [key]).map((p) => String(p ?? ''));
  if (!/^[a-z0-9][a-z0-9-]*$/.test(String(bucket ?? ''))) return null;
  if (!parts.length || parts.some((p) => !p || p === '.' || p === '..')) return null;
  return `${publicApiBase()}/files/${encodeURIComponent(bucket)}/${parts.map(encodeURIComponent).join('/')}`;
}

/** Throws (naming NEXT_PUBLIC_API_URL) when the setting is missing. */
export function assertApiConfig(): void {
  publicApiBase();
}
