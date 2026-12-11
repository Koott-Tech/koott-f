/**
 * One error for every failed koott-b call (AD-10, story 1.2).
 *
 * koott-b answers a failure as `{ success: false, message, code }` with the right
 * HTTP status and an `X-Request-Id` header (story 13.3). It still keeps two older
 * fields some screens read: `statusCode` in the body, and a validation list
 * (`details: [...]` on a 400, or `errors: { field: message }`). ApiError carries
 * all of them, so a screen shows the same message it showed before.
 *
 *   status     the HTTP status; 0 when there was no answer (offline, timeout)
 *   code       the envelope's stable code ('WITHIN_24H', 'slot_taken', ...), or
 *              'network' / 'timeout' / 'invalid_json' / 'content_unavailable'
 *              for failures koott-b did not answer; null when none was given
 *   message    safe to show (the envelope's message, or the client's own words)
 *   requestId  X-Request-Id of the answer, for support and the logs
 *   details    the 400 validation list, when koott-b sent one
 *   errors     field errors `{ field: message }`, when koott-b sent them
 *   kind       koott-b's optional `kind` (some booking errors)
 */

export interface ApiErrorInit {
  status?: number;
  code?: string | null;
  requestId?: string | null;
  details?: unknown[];
  errors?: Record<string, string>;
  kind?: string;
  body?: unknown;
}

export class ApiError extends Error {
  status: number;
  code: string | null;
  requestId: string | null;
  details?: unknown[];
  errors?: Record<string, string>;
  kind?: string;
  /** The parsed failure body, when there was one (not for display). */
  body?: unknown;

  constructor(message: string, init: ApiErrorInit = {}) {
    super(message);
    this.name = 'ApiError';
    this.status = init.status ?? 0;
    this.code = init.code ?? null;
    this.requestId = init.requestId ?? null;
    if (init.details !== undefined) this.details = init.details;
    if (init.errors !== undefined) this.errors = init.errors;
    if (init.kind !== undefined) this.kind = init.kind;
    if (init.body !== undefined) this.body = init.body;
  }
}

export const isApiError = (value: unknown): value is ApiError => value instanceof ApiError;

type Body = Record<string, unknown> | null | undefined;

const asBody = (value: unknown): Body =>
  value && typeof value === 'object' && !Array.isArray(value) ? (value as Record<string, unknown>) : null;

/** X-Request-Id of a response (tolerates test doubles without headers). */
export function requestIdOf(res: { headers?: { get?: (name: string) => string | null } } | null | undefined): string | null {
  try {
    return res?.headers?.get?.('x-request-id') ?? null;
  } catch {
    return null;
  }
}

/** The envelope's message: `message`, else the older `error` string. */
export function envelopeMessage(value: unknown): string | null {
  const body = asBody(value);
  const msg = body?.message || body?.error;
  return msg ? String(msg) : null;
}

/**
 * The fields of a failure body that ApiError carries: code, kind, the field
 * errors object and the 400 validation list (only on a 400, as before).
 */
export function envelopeFields(value: unknown, status: number): ApiErrorInit {
  const body = asBody(value);
  if (!body) return {};
  const out: ApiErrorInit = {};
  if (body.code) out.code = String(body.code);
  if (body.kind) out.kind = String(body.kind);
  if (body.errors && typeof body.errors === 'object' && !Array.isArray(body.errors)) {
    out.errors = body.errors as Record<string, string>;
  }
  if (status === 400 && Array.isArray(body.details)) out.details = body.details;
  return out;
}

/**
 * The HTTP status to report: the response's, or the kept `statusCode` in the
 * body when the response itself said 2xx but the envelope says it failed.
 */
export function statusOf(httpStatus: number, value: unknown): number {
  if (httpStatus >= 400) return httpStatus;
  const kept = Number(asBody(value)?.statusCode);
  return Number.isInteger(kept) && kept >= 400 ? kept : httpStatus;
}

/** An ApiError from an answered failure. */
export function apiErrorFrom(
  httpStatus: number,
  value: unknown,
  requestId: string | null,
  fallbackMessage: string,
): ApiError {
  const status = statusOf(httpStatus, value);
  return new ApiError(envelopeMessage(value) ?? fallbackMessage, {
    status,
    requestId,
    ...envelopeFields(value, status),
    body: value,
  });
}
