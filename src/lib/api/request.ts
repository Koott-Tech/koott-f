/**
 * The one core every koott-b call goes through (AD-6, story 1.2).
 *
 * Sections (public.ts, client.ts, staff/*) call `request(path, options)`; nothing
 * outside src/lib/api calls fetch for koott-b (lint rule koott/one-api-client).
 *
 * The URL comes from lib/api/config, how the session travels from lib/api/session
 * (the httpOnly cookie, sent with `credentials: 'include'`; no Authorization
 * header, story 10.2), and every
 * failure is one ApiError (lib/api/errors). How an answer is read is the call's
 * `profile`, so each screen keeps exactly what it sent, received and showed
 * before the client was unified (Boundary: no call changes):
 *
 *   'app'       the signed-in app (was lib/backendApi): timeout per endpoint,
 *               read retries, de-duplicated identical calls, sign-out on a
 *               401/403, and its error wording. Resolves
 *               to the whole JSON body ({ success, data, ... }) or null.
 *   'staff'     the staff dashboards' calls (was lib/staffApi): no timeout or
 *               retry; `success: false` is a failure; resolves to `data`.
 *   'plain'     a public read: resolves to the JSON body; a non-2xx answer or
 *               a body that is not JSON throws.
 *   'body'      resolves to the JSON body whatever the status (null when not
 *               JSON); throws only when there was no answer.
 *   'response'  resolves to the Response itself (files, CSV, status-dependent
 *               reads); throws only when there was no answer.
 */

import { apiBase, relayCallHeaders, siteCallHeaders, type BuiltSite } from './config';
import { ApiError, apiErrorFrom, envelopeFields, requestIdOf } from './errors';
import { clearAuthData, endSession, requestCredentials } from './session';

export type Profile = 'app' | 'staff' | 'plain' | 'body' | 'response';
export type Query = Record<string, unknown>;

export interface RequestOptions {
  method?: string;
  /** A FormData, Blob, URLSearchParams, ArrayBuffer or string goes as it is; anything else as JSON. */
  body?: unknown;
  /** Appended as ?a=1&b=2; undefined, null and '' are left out. */
  query?: Query | null;
  headers?: Record<string, string>;
  /** Send `Content-Type: application/json` (default: 'app' and 'staff' always, others when the body is JSON). */
  json?: boolean;
  /** Next's data cache (server): revalidate seconds and tags from lib/api/tags. */
  next?: { revalidate?: number | false; tags?: string[] };
  cache?: RequestCache;
  /** Default `'include'` in the browser (the session cookie goes along, lib/api/session). */
  credentials?: RequestCredentials;
  keepalive?: boolean;
  /** 'manual': a redirect is the answer and is not followed (lib/api/images). */
  redirect?: RequestRedirect;
  /**
   * Server only: the X-Forwarded-For of the visitor whose request is being answered, exactly as it
   * arrived (lib/api/config relayCallHeaders). Never sent with an answer that Next may keep.
   */
  forwardedFor?: string | null;
  signal?: AbortSignal;
  /** ms before the call is given up; 'auto' = the per-endpoint table ('app' default). */
  timeout?: number | 'auto' | null;
  /** Extra tries for a GET/HEAD after a 5xx or timeout ('app' default 2). */
  retries?: number;
  /** Share one in-flight promise between identical calls ('app' default). */
  dedupe?: boolean;
  /** Console noise on failure ('app' only). */
  silent?: boolean;
  profile?: Profile;
  /** 'app': a 403 here is an answer to show ("Cannot delete superadmin user"), not a lost session. (koott-b answers a bad token with 401; its rare 403 "Invalid token" ends the session too.) */
  refusal403?: boolean;
  /** Server only: the address the page was opened on (lib/api/config siteOfHost). Default the main one. */
  site?: BuiltSite | null;
  /** 'staff': resolve to the whole body instead of `data`. */
  whole?: boolean;
  /** 'staff': the message when the answer had none. */
  fallback?: (status: number) => string;
  /** 'staff': the message when there was no answer (null: keep the browser's). */
  offline?: string | null;
}

/** Old option bag of lib/backendApi's apiRequest(endpoint, options). */
export interface AppOptions {
  method?: string;
  body?: unknown;
  headers?: Record<string, string>;
  silent?: boolean;
  retries?: number;
  signal?: AbortSignal;
  cache?: RequestCache;
  refusal403?: boolean;
  [key: string]: unknown;
}

const STAFF_OFFLINE = "Can't reach Koott right now. Check your connection — this page will try again.";

const staffFallback = (status: number): string =>
  status === 429 ? 'Too many requests just now. Wait a minute and try again.'
    : status >= 500 ? 'Something went wrong on our side. Please try again in a moment.'
      : `Request failed (${status})`;

/** ?a=1&b=2 from an object, leaving out undefined, null and ''. */
export function queryString(query: Query | null | undefined): string {
  if (!query) return '';
  const params = new URLSearchParams();
  for (const [k, v] of Object.entries(query)) {
    if (v === undefined || v === null || v === '') continue;
    params.append(k, String(v));
  }
  const qs = params.toString();
  return qs ? `?${qs}` : '';
}

const isRawBody = (body: unknown): boolean =>
  typeof body === 'string'
  || (typeof FormData !== 'undefined' && body instanceof FormData)
  || (typeof Blob !== 'undefined' && body instanceof Blob)
  || (typeof URLSearchParams !== 'undefined' && body instanceof URLSearchParams)
  || (typeof ArrayBuffer !== 'undefined' && body instanceof ArrayBuffer);

// ---- timeouts ('app'), as lib/backendApi chose them ---------------------------

const HIGH_LATENCY_ZONES = [
  'Asia/Dubai', 'Asia/Qatar', 'Asia/Kuwait', 'Asia/Bahrain',
  'Asia/Riyadh', 'Asia/Muscat', 'Asia/Abu_Dhabi', 'Asia/Doha',
];

const detectRegion = (): 'high-latency' | 'default' => {
  if (typeof window === 'undefined') return 'default';
  try {
    const timezone = Intl.DateTimeFormat().resolvedOptions().timeZone;
    return HIGH_LATENCY_ZONES.some((tz) => timezone === tz) ? 'high-latency' : 'default';
  } catch {
    return 'default';
  }
};

/** The 'app' timeout for an endpoint (ms). */
export function timeoutFor(endpoint: string): number {
  // Payment and reschedule endpoints always get 30s
  if (endpoint.includes('/payment/') || endpoint.includes('/reschedule') || endpoint.includes('/reschedule-request')) {
    return 30000;
  }
  // Blocks: several Google Calendar calls, a DB upsert, and an availability
  // sync — together these can exceed 15s.
  if (endpoint.includes('/recurring-blocks') || endpoint.includes('/date-blocks') || endpoint.includes('/blocking-options')) {
    return 45000;
  }
  // Bulk admin session listing can be slow on large date ranges
  if (endpoint.includes('/admin/sessions/all')) return 60000;
  // Public psychologist availability range: optional ?sync=1 runs GCal sync — must not abort at 15s
  if (endpoint.includes('/availability/psychologist/') && endpoint.includes('/range')) return 60000;
  // Finance month views can touch large historical ranges and cold starts.
  if (endpoint.includes('/finance/payouts') || endpoint.includes('/finance/commissions') || endpoint.includes('/finance/doctors/')) {
    return 60000;
  }
  // High-latency regions get 25s, others get 15s
  return detectRegion() === 'high-latency' ? 25000 : 15000;
}

// ---- 'app' answers, worded as lib/backendApi worded them ----------------------

const isAuthEndpoint = (endpoint: string): boolean =>
  endpoint.includes('/auth/login') || endpoint.includes('/auth/register');

const notApiError = (e: unknown): boolean => !(e instanceof ApiError);

/**
 * 403s koott-b answers as a refusal of what was asked, not as "you are not signed
 * in" (story 8.2: booking from a plan; story 5.10: a password or an email for somebody
 * with a higher role, by its new and its old name): the person stays signed in and sees
 * koott-b's message. Every other 403 still ends the session, as before.
 */
export const REFUSAL_403_CODES: ReadonlySet<string> = new Set([
  'PLAN_NOT_FOR_THERAPIST', 'NOT_YOUR_PLAN', 'HIGHER_ROLE', 'SUPERADMIN_ONLY',
]);

/**
 * lib/backendApi's handleResponse, as it behaved: the backend's message where
 * there is one (with status, code, kind, field errors and the 400 list), a
 * sign-out on a 401/403 that is not a login, and its fixed wording otherwise.
 */
async function readAppAnswer(response: Response, endpoint: string, silent: boolean, refusal403 = false): Promise<unknown> {
  const requestId = requestIdOf(response);
  const status = response.status;
  if (!response.ok) {
    try {
      const error: any = await response.json();

      if (!silent) {
        console.error('Backend API Error Response:', {
          status,
          statusText: response.statusText,
          errorMessage: error?.message || error?.error || 'Unknown error',
        });
      }

      // Login / register handle their own errors (400 for validation, duplicate email).
      if (isAuthEndpoint(endpoint) && (status === 400 || status === 401 || status === 403)) {
        throw new ApiError(error?.message || error?.error || 'Authentication failed', {
          status, requestId, ...envelopeFields(error, status), body: error,
        });
      }

      if (status === 403 && ([error?.code, error?.error].some((code) => REFUSAL_403_CODES.has(String(code)))
        || (refusal403 && error?.message && error.error !== 'Invalid token'))) {
        throw apiErrorFrom(status, error, requestId, `HTTP error! status: ${status}`);
      }

      if ((status === 401 || status === 403) && !isAuthEndpoint(endpoint)) {
        // 403 from the CSRF (Origin/Referer) check must not sign anyone out: it is a config issue.
        const isCsrfFailure = status === 403 && (
          (error?.message && (error.message.includes('CSRF') || error.message.includes('ALLOWED_ORIGINS')))
          || (error?.error && String(error.error).includes('CSRF'))
        );
        if (isCsrfFailure) {
          throw new ApiError(
            error?.message || error?.error || 'CSRF validation failed. Ensure the backend ALLOWED_ORIGINS includes this site\'s URL.',
            { status, requestId, ...envelopeFields(error, status), body: error },
          );
        }
        const isTokenExpired = error?.error === 'Token expired'
          || error?.error === 'bad_jwt'
          || error?.message?.includes('expired')
          || error?.message?.includes('token is expired');
        endSession(isTokenExpired
          ? 'Your session has expired. Please log in again to continue.'
          : 'Authentication failed. Please log in again.');
        throw new ApiError(isTokenExpired ? 'Session expired' : 'Authentication failed', {
          status, requestId, code: error?.code ? String(error.code) : null, body: error,
        });
      }

      if (!error || Object.keys(error).length === 0) {
        if (status === 404) throw new ApiError('Resource not found', { status, requestId });
        throw new ApiError(`HTTP error! status: ${status} - ${response.statusText}`, { status, requestId });
      }

      // The backend's message, with its status, code (WITHIN_24H, NEEDS_TEAM, ...),
      // kind, field errors and 400 validation list for the screen.
      throw apiErrorFrom(status, error, requestId, `HTTP error! status: ${status}`);
    } catch (thrown: any) {
      // Our own error with the backend's words (or a JSON parse error): as it is.
      if (thrown instanceof Error && thrown.message && !thrown.message.includes('HTTP error')) {
        if (notApiError(thrown)) throw new ApiError(thrown.message, { status, requestId, code: 'invalid_json' });
        throw thrown;
      }

      // No usable message: the fixed wording per status.
      let errorMessage = `HTTP error! status: ${status}`;
      if (response.statusText) errorMessage += ` - ${response.statusText}`;
      switch (status) {
        case 400:
          errorMessage = 'Please check your input and try again.';
          break;
        case 401:
        case 403:
          if (!isAuthEndpoint(endpoint)) endSession('Your session has expired. Please log in again.');
          errorMessage = isAuthEndpoint(endpoint)
            ? 'Invalid email or password. No account found. Please create a new account.'
            : 'Authentication required. Please log in again.';
          break;
        case 404:
          errorMessage = 'Resource not found. The requested endpoint does not exist.';
          break;
        case 500:
          errorMessage = 'Internal server error. Please try again later.';
          break;
        case 502:
        case 503:
        case 504:
          errorMessage = 'Service temporarily unavailable. Please try again later.';
          break;
        default:
          break;
      }
      throw new ApiError(errorMessage, { status, requestId });
    }
  }

  // Success: the parsed body, or null for an empty one.
  try {
    const responseText = await response.text();
    if (!responseText || responseText.trim() === '') return null;
    return JSON.parse(responseText);
  } catch (parseError) {
    console.error('Response parsing failed:', parseError);
    throw new ApiError('Invalid response format from server', { status, requestId, code: 'invalid_json' });
  }
}

// ---- the core -----------------------------------------------------------------

const pending = new Map<string, Promise<unknown>>();

interface Prepared {
  url: string;
  init: RequestInit & { next?: RequestOptions['next'] };
}

/**
 * May Next keep this answer? It makes the request's headers part of the key of what it keeps, so a
 * visitor's address there would give everybody a copy of their own. A GET that says nothing about
 * keeping counts as kept: in a page that Next keeps, it is.
 */
const mayBeKept = (o: RequestOptions): boolean =>
  Boolean(o.next) || o.cache === 'force-cache'
  || (/^(GET|HEAD)$/i.test(o.method || 'GET') && o.cache !== 'no-store');

/** The caller's headers without those that only this file may set. */
const callersHeaders = (o: RequestOptions, visitorSet: boolean): Record<string, string> =>
  Object.fromEntries(Object.entries(o.headers || {}).filter(([name]) => {
    const n = name.toLowerCase();
    return !/^x-koott-(relay|site)/.test(n) && !(visitorSet && n === 'x-forwarded-for');
  }));

function prepare(path: string, o: RequestOptions, profile: Profile): Prepared {
  const url = `${apiBase(o.site)}${path}${queryString(o.query)}`;
  const hasBody = o.body !== undefined;
  const jsonBody = hasBody && !isRawBody(o.body);
  const json = o.json ?? (profile === 'app' || profile === 'staff' || jsonBody);
  const kept = mayBeKept(o);
  const relay = relayCallHeaders(kept ? null : o.forwardedFor);
  const ours = { ...siteCallHeaders(o.site), ...relay };
  const headers: Record<string, string> = {
    ...(json ? { 'Content-Type': 'application/json' } : {}),
    ...callersHeaders(o, kept || 'X-Forwarded-For' in relay),
    ...ours, // last: no caller's header stands in for these
  };
  const init: Prepared['init'] = {};
  if (o.method) init.method = o.method;
  if (Object.keys(headers).length) init.headers = headers;
  if (hasBody) init.body = (jsonBody ? JSON.stringify(o.body) : o.body) as BodyInit;
  if (o.signal) init.signal = o.signal;
  if (o.cache) init.cache = o.cache;
  const credentials = o.credentials ?? requestCredentials();
  if (credentials) init.credentials = credentials;
  if (o.keepalive) init.keepalive = o.keepalive;
  if (o.redirect) init.redirect = o.redirect;
  // fetch would take our secrets along to wherever a redirect points; koott-b answers none here.
  else if (Object.keys(ours).length) init.redirect = 'error';
  if (o.next) init.next = o.next;
  return { url, init };
}

/** An address without its query: a search holds names and emails, which stay out of the console. */
const bare = (path: string): string => path.split('?')[0];

/** One fetch with the 'app' timeout; errors worded as before. */
async function sendApp(prepared: Prepared, path: string, o: RequestOptions): Promise<Response> {
  const timeoutMs = o.timeout === 'auto' || o.timeout === undefined ? timeoutFor(path) : o.timeout;
  const controller = new AbortController();
  const timer = timeoutMs ? setTimeout(() => controller.abort(), timeoutMs) : null;
  const init = { ...prepared.init, signal: prepared.init.signal ?? controller.signal };
  try {
    const response = await fetch(prepared.url, init);
    if (timer) clearTimeout(timer);
    return response;
  } catch (error: any) {
    if (timer) clearTimeout(timer);
    if (error instanceof ApiError) throw error;
    if (error?.name === 'AbortError') {
      const offline = typeof navigator !== 'undefined' && !navigator.onLine;
      throw new ApiError(
        offline
          ? 'No internet connection. Please check your network and try again.'
          : `Request timeout after ${timeoutMs}ms. The server may be slow or unreachable. Please try again.`,
        { status: 0, code: offline ? 'network' : 'timeout' },
      );
    }
    const message = String(error?.message || error);
    if (message.includes('Failed to fetch') || message.includes('NetworkError')) {
      throw new ApiError(
        `Unable to connect to the server while calling ${bare(path)}. Please check if the backend server is running and try again.`,
        { status: 0, code: 'network' },
      );
    }
    throw new ApiError(message, { status: 0, code: 'network' });
  }
}

/** 'app': timeout, read retries with back-off, de-duplication, the old wording. */
function requestApp(path: string, o: RequestOptions): Promise<unknown> {
  const method = String(o.method || 'GET').toUpperCase();
  const key = `${path}-${JSON.stringify({ ...o, signal: undefined })}`;
  const dedupe = o.dedupe ?? true;
  if (dedupe && pending.has(key)) return pending.get(key) as Promise<unknown>;

  // Read requests only: a POST/PUT/DELETE that failed with a 5xx or timed out may
  // still have worked on the server (an order, a booking), so it is never repeated.
  const retryable = method === 'GET' || method === 'HEAD';
  const readRetries = Number.isInteger(o.retries) ? Math.max(0, o.retries as number) : 2;
  const maxRetries = retryable ? readRetries : 0;

  const run = (async () => {
    try {
      const prepared = prepare(path, o, 'app');
      let response: Response | undefined;
      for (let attempt = 0; attempt <= maxRetries; attempt++) {
        try {
          response = await sendApp(prepared, path, o);
          if (response.ok || response.status < 500) break;
          if (attempt < maxRetries) {
            await new Promise((r) => { setTimeout(r, Math.min(1000 * 2 ** attempt, 5000)); });
            continue;
          }
          break;
        } catch (error: any) {
          const m = String(error?.message || '');
          if (attempt < maxRetries && (m.includes('timeout') || m.includes('network') || m.includes('Failed to fetch'))) {
            await new Promise((r) => { setTimeout(r, Math.min(1000 * 2 ** attempt, 5000)); });
            continue;
          }
          throw error;
        }
      }
      return await readAppAnswer(response as Response, path, Boolean(o.silent), Boolean(o.refusal403));
    } finally {
      if (dedupe) pending.delete(key);
    }
  })();
  if (dedupe) pending.set(key, run);

  return run.catch((error: any) => {
    if (!o.silent) {
      console.error('API Request Failed:', {
        url: `${apiBase()}${bare(path)}`,
        error: error?.message,
        errorType: error?.constructor?.name,
      });
    }
    throw error;
  });
}

/**
 * The answer, or the signal's own error once it ends. Next's fetch drops the signal when it reads
 * again what it has kept (patch-fetch: "don't pass through signal when revalidating"), so a page
 * being drawn would wait for a hanging koott-b for minutes (story 2.4).
 */
const orAborted = (answer: Promise<Response>, signal: AbortSignal): Promise<Response> =>
  Promise.race([answer, new Promise<never>((_, reject) => {
    signal.addEventListener('abort', () => reject(signal.reason), { once: true });
  })]);

/**
 * The last good answer Next still has for a kept read, however old, or null. Drawing a kept page
 * again, Next waits for fresh data and hands over koott-b's 429 or 5xx in place of what it has; the
 * page would then replace its good copy by one without the data. The key is the same call, so only
 * the age asked for differs. The signal has ended already: with nothing kept, koott-b is not asked again.
 */
async function lastGood({ url, init }: Prepared): Promise<Response | null> {
  if (typeof window !== 'undefined' || !init.next) return null;
  try {
    const res = await orAborted(
      fetch(url, { ...init, signal: AbortSignal.abort(), next: { ...init.next, revalidate: false } }),
      AbortSignal.timeout(1000), // Next may be reading the same call for another page, and waits for that
    );
    if (!res.ok) return null;
    console.warn(`[api] koott-b could not answer ${new URL(url).pathname}: the last good copy is used`);
    return res;
  } catch {
    return null;
  }
}

/** koott-b is limiting or failing: no answer to the question that was asked. */
const isOutage = (status: number): boolean => status === 429 || status >= 500;

async function send(prepared: Prepared, o: RequestOptions): Promise<Response> {
  try {
    const res = await sendOnce(prepared, o);
    return (isOutage(res.status) && await lastGood(prepared)) || res;
  } catch (error) {
    const old = await lastGood(prepared);
    if (old) return old;
    throw error;
  }
}

async function sendOnce(prepared: Prepared, o: RequestOptions): Promise<Response> {
  const limit = typeof o.timeout === 'number' && o.timeout && !prepared.init.signal ? AbortSignal.timeout(o.timeout) : null;
  try {
    return limit
      ? await orAborted(fetch(prepared.url, { ...prepared.init, signal: limit }), limit)
      : await fetch(prepared.url, prepared.init);
  } catch (error: any) {
    const timedOut = error?.name === 'TimeoutError' || error?.name === 'AbortError';
    throw new ApiError(String(error?.message || error), { status: 0, code: timedOut ? 'timeout' : 'network' });
  }
}

/** The full URL of an API path (for navigator.sendBeacon and links that cannot go through request). */
export function apiUrl(path: string, query?: Query | null): string {
  return `${apiBase()}${path}${queryString(query)}`;
}

/**
 * Call koott-b. `path` starts with '/' and is relative to the API base (no /api).
 * See the profiles above for what it resolves to.
 */
export async function request<T = any>(path: string, options: RequestOptions = {}): Promise<T> {
  const profile = options.profile ?? 'plain';
  if (profile === 'app') return requestApp(path, options) as Promise<T>;

  const prepared = prepare(path, options, profile);

  if (profile === 'staff') {
    let res: Response;
    try {
      res = await fetch(prepared.url, prepared.init);
    } catch (error: any) {
      // Network down / server unreachable: say so in plain words (was "Failed to fetch").
      const offline = options.offline === undefined ? STAFF_OFFLINE : options.offline;
      throw new ApiError(offline ?? String(error?.message || error), { status: 0, code: 'network' });
    }
    const json: any = await res.json().catch(() => ({}));
    if (!res.ok || json?.success === false) {
      throw apiErrorFrom(res.status, json, requestIdOf(res), (options.fallback ?? staffFallback)(res.status));
    }
    return (options.whole ? json : json?.data ?? json) as T;
  }

  const res = await send(prepared, options);
  if (profile === 'response') return res as unknown as T;

  if (profile === 'body') {
    return (await res.json().catch(() => null)) as T;
  }

  // 'plain'
  const requestId = requestIdOf(res);
  if (!res.ok) {
    const body = await res.json().catch(() => null);
    throw apiErrorFrom(res.status, body, requestId, `HTTP ${res.status}`);
  }
  try {
    return (await res.json()) as T;
  } catch {
    throw new ApiError('Not JSON', { status: res.status, requestId, code: 'invalid_json' });
  }
}

/**
 * lib/backendApi's handleResponse on an answer already in hand (the uploads read
 * theirs this way): the body on 2xx, else the ApiError the 'app' profile throws.
 */
export function appAnswer<T = any>(response: Response, endpoint: string, silent = false): Promise<T> {
  return readAppAnswer(response, endpoint, silent) as Promise<T>;
}

/** POST a FormData (the session cookie goes along), read as lib/backendApi read its uploads (no timeout, no retry). */
export async function appUpload<T = any>(endpoint: string, form: FormData): Promise<T> {
  const res = await request<Response>(endpoint, { profile: 'response', method: 'POST', body: form });
  return appAnswer<T>(res, endpoint);
}

/** lib/backendApi's apiRequest(endpoint, options), for the signed-in app's named functions. */
export function appRequest<T = any>(endpoint: string, options: AppOptions = {}): Promise<T> {
  const { method, body, headers, silent, retries, signal, cache, refusal403 } = options;
  return request<T>(endpoint, {
    profile: 'app',
    method,
    body,
    headers,
    silent,
    retries,
    signal,
    cache,
    refusal403,
  });
}

/** lib/staffApi's staffFetch(path, { method, body, query }), for the staff section. */
export function staffRequest<T = any>(
  path: string,
  { method = 'GET', body, query }: { method?: string; body?: unknown; query?: Query } = {},
): Promise<T> {
  return request<T>(path, { profile: 'staff', method, body, query });
}

/** The stored session, cleared (for a section that signs out without a request). */
export const forgetSession = clearAuthData;
