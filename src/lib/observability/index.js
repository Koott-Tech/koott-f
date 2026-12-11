/**
 * lib/observability, browser half (AD-21). Feature code reports errors only through
 * this module. It never imports pino or a vendor SDK: a report is one POST to the
 * same-origin route /api/client-errors, which writes the redacted log line (epic
 * Decision 2026-12-10, CloudWatch, no RUM). Server code imports
 * `@/lib/observability/server` instead.
 *
 * Off unless NEXT_PUBLIC_ERROR_TRACKING=on: then nothing is sent.
 */
import { isTrackingOn } from './setting';

export { isTrackingOn };

export const CLIENT_ERRORS_PATH = '/api/client-errors';
export const MAX_STACK = 4 * 1024;

let currentUser = null;

/** Who is signed in: an id and a role only (never a name, phone or email). Null clears it. */
export function setUser(id, role) {
  currentUser = id === undefined || id === null || id === ''
    ? null
    : { id: String(id).slice(0, 64), ...(role ? { role: String(role).slice(0, 32) } : {}) };
}

/**
 * Report an error from the browser. Sends name, message, a stack cut to 4 KB, the
 * digest, the page path without its query string, and the user set by setUser.
 * Returns whether a report was sent. Never throws.
 */
export function captureException(error) {
  if (typeof window === 'undefined' || !isTrackingOn()) return false;
  try {
    const e = error && typeof error === 'object' ? error : { message: String(error) };
    const body = {
      name: typeof e.name === 'string' && e.name ? e.name.slice(0, 100) : 'Error',
      message: String(e.message ?? '').slice(0, 1000),
      stack: typeof e.stack === 'string' ? e.stack.slice(0, MAX_STACK) : undefined,
      digest: typeof e.digest === 'string' ? e.digest.slice(0, 100) : undefined,
      path: window.location.pathname,
      user: currentUser || undefined,
    };
    const sent = fetch(CLIENT_ERRORS_PATH, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(body),
      credentials: 'same-origin',
      keepalive: true,
    });
    if (sent && typeof sent.catch === 'function') sent.catch(() => {});
    return true;
  } catch {
    return false;
  }
}
