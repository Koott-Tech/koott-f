/**
 * lib/observability, server half (AD-21). Node only: the Next server, route handlers,
 * server components and instrumentation import this file; browser code imports
 * `@/lib/observability` (index.js), which never loads pino.
 *
 * The tracker is AWS CloudWatch (epic Decision 2026-12-10): an error is one redacted
 * JSON line with `"event": "exception"` on stdout, which CloudWatch Logs collects once
 * E17 runs the app on AWS. No vendor SDK. Off unless NEXT_PUBLIC_ERROR_TRACKING=on.
 */
import { AsyncLocalStorage } from 'node:async_hooks';
import pino from 'pino';
import { REDACTED, redact, scrub } from './redact';
import { isTrackingOn } from './setting';

export { isTrackingOn };

let logger = null;

/**
 * The Next server's logger: one JSON line per event on stdout, level from LOG_LEVEL
 * (default `info`). It writes through process.stdout, so tests can read it.
 */
export function getLogger() {
  if (!logger) {
    logger = pino(
      {
        level: process.env.LOG_LEVEL || 'info',
        base: null,
        timestamp: pino.stdTimeFunctions.isoTime,
        formatters: { level: (label) => ({ level: label }) },
        // Our own redact() runs first; this list is the backstop for direct logger calls.
        redact: {
          paths: [
            'password', 'token', 'authorization', 'cookie', 'email', 'phone', 'otp', 'body',
            '*.password', '*.token', '*.authorization', '*.cookie', '*.email', '*.phone', '*.otp', '*.body',
            'headers.authorization', 'headers.cookie', '*.headers.authorization', '*.headers.cookie',
          ],
          censor: REDACTED,
        },
      },
      process.stdout,
    );
  }
  return logger;
}

/** Tests only: the next getLogger() builds a fresh logger (to pick up LOG_LEVEL). */
export function resetLoggerForTests() {
  logger = null;
}

const userStore = new AsyncLocalStorage();

function cleanUser(user) {
  if (!user || user.id === undefined || user.id === null || user.id === '') return undefined;
  const id = scrub(String(user.id)).slice(0, 64);
  if (id.includes(REDACTED)) return undefined; // an email or phone is not an id
  const role = user.role ? scrub(String(user.role)).slice(0, 32) : undefined;
  return role ? { id, role } : { id };
}

/**
 * Who the current request is for: an id and a role, nothing else (no name, phone or
 * email). Held for the rest of the current async context only, so concurrent requests
 * never see each other's user.
 */
export function setUser(id, role) {
  userStore.enterWith(cleanUser({ id, role }) || null);
}

/** A path without its query string or fragment. */
export function cleanPath(path) {
  if (typeof path !== 'string' || !path) return undefined;
  return scrub(path.split(/[?#]/)[0]).slice(0, 300);
}

function errorFields(err) {
  if (err && typeof err === 'object') {
    const name = typeof err.name === 'string' && err.name ? err.name.slice(0, 100) : 'Error';
    const message = scrub(String(err.message ?? '')).slice(0, 2000);
    const stack = typeof err.stack === 'string' ? scrub(err.stack).slice(0, 8192) : undefined;
    return { name, message, stack };
  }
  return { name: 'NonError', message: scrub(String(err)).slice(0, 2000) };
}

/**
 * Report an error: one `"event": "exception"` line. `context` may carry `user`
 * ({ id, role }), `route` (a route pattern, never a full URL), `method`, `digest`,
 * `path` (its query is dropped) and `source`; anything else goes under `context`,
 * redacted. Returns whether a line was written.
 */
export function captureException(err, context = {}) {
  if (!isTrackingOn()) return false;
  try {
    const { user, route, method, digest, path, source, status, ...extra } = context || {};
    const error = errorFields(err);
    const digestValue = digest ?? (err && typeof err === 'object' ? err.digest : undefined);
    const line = {
      event: 'exception',
      source: source || 'server',
      error,
      digest: digestValue !== undefined && digestValue !== null ? String(digestValue).slice(0, 100) : undefined,
      route: typeof route === 'string' ? scrub(route).slice(0, 300) : undefined,
      method: typeof method === 'string' ? method.slice(0, 10).toUpperCase() : undefined,
      status: Number.isInteger(status) ? status : undefined,
      path: cleanPath(path),
      user: cleanUser(user) || userStore.getStore() || undefined,
      context: Object.keys(extra).length ? redact(extra) : undefined,
    };
    getLogger().error(line, `${error.name}: ${error.message}`.slice(0, 300));
    return true;
  } catch {
    return false; // reporting must never break the request that failed
  }
}

// Next answers notFound(), redirect() and the like by throwing; they are not failures.
const isNextControlFlow = (err) => {
  const digest = err && typeof err === 'object' ? err.digest : undefined;
  return typeof digest === 'string'
    && (digest.startsWith('NEXT_') || digest === 'DYNAMIC_SERVER_USAGE' || digest === 'BAILOUT_TO_CLIENT_SIDE_RENDERING');
};

/** instrumentation's onRequestError: a server render, route handler or action threw. */
export function captureRequestError(err, request, context) {
  if (isNextControlFlow(err)) return false;
  return captureException(err, {
    source: 'server',
    route: context?.routePath,
    routeType: context?.routeType,
    method: request?.method,
  });
}

/** The /api/client-errors route: a report the browser half sent, already trimmed. */
export function captureClientReport(report) {
  return captureException(
    { name: report.name || 'Error', message: report.message || '', stack: report.stack },
    { source: 'browser', digest: report.digest, path: report.path, user: report.user },
  );
}
