/**
 * Limits for /api/client-errors (story 13.3, requirement 6). Kept out of the route
 * file because a route file may only export its handlers.
 */
export const MAX_REPORT_BYTES = 8 * 1024;
export const REPORTS_PER_MINUTE = 60;
const WINDOW_MS = 60 * 1000;

// One count per server process (one frontend task runs per environment), not per
// visitor: koott-f has no trusted reading of the visitor's IP of its own.
let windowStart = 0;
let count = 0;

/** Count one report; true when this one is past the minute's limit. */
export function overReportLimit(now = Date.now()) {
  if (now - windowStart >= WINDOW_MS) {
    windowStart = now;
    count = 0;
  }
  count += 1;
  return count > REPORTS_PER_MINUTE;
}

export function resetReportLimitForTests() {
  windowStart = 0;
  count = 0;
}

const str = (v, max) => (typeof v === 'string' && v ? v.slice(0, max) : undefined);

/** Only the fields a report may carry; anything else is dropped. Null if not an object. */
export function pickReport(input) {
  if (!input || typeof input !== 'object' || Array.isArray(input)) return null;
  const user = input.user && typeof input.user === 'object' && !Array.isArray(input.user)
    && (typeof input.user.id === 'string' || typeof input.user.id === 'number')
    ? { id: String(input.user.id).slice(0, 64), ...(str(input.user.role, 32) ? { role: str(input.user.role, 32) } : {}) }
    : undefined;
  return {
    name: str(input.name, 100),
    message: str(input.message, 1000),
    stack: str(input.stack, 4 * 1024),
    digest: str(input.digest, 100),
    path: str(input.path, 300),
    user,
  };
}
