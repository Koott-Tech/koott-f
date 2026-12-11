/**
 * Limits for /api/client-errors (story 13.3, requirement 6) and /api/csp-report
 * (story 10.2). Kept out of the route
 * file because a route file may only export its handlers.
 */
export const MAX_REPORT_BYTES = 8 * 1024;
export const REPORTS_PER_MINUTE = 60;
const WINDOW_MS = 60 * 1000;

// One count per server process (one frontend task runs per environment), not per
// visitor: koott-f has no trusted reading of the visitor's IP of its own.
function minuteLimit() {
  let windowStart = 0;
  let count = 0;
  return {
    /** Count one report; true when this one is past the minute's limit. */
    over(now = Date.now()) {
      if (now - windowStart >= WINDOW_MS) {
        windowStart = now;
        count = 0;
      }
      count += 1;
      return count > REPORTS_PER_MINUTE;
    },
    reset() {
      windowStart = 0;
      count = 0;
    },
  };
}

const errorReports = minuteLimit();
// /api/csp-report (story 10.2) has the same limits, counted on its own so a page that
// trips the policy many times can't use up the error reports' minute.
const cspReports = minuteLimit();

/** Count one error report; true when this one is past the minute's limit. */
export const overReportLimit = (now) => errorReports.over(now);
export const resetReportLimitForTests = () => errorReports.reset();

/** Count one CSP report; true when this one is past the minute's limit. */
export const overCspReportLimit = (now) => cspReports.over(now);
export const resetCspReportLimitForTests = () => cspReports.reset();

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

/** One CSP violation's fields, from either report format, trimmed; null if it is not one. */
export function pickCspReport(input) {
  // report-uri: { "csp-report": { "document-uri", "effective-directive", ... } }
  // report-to:  [{ type: "csp-violation", body: { documentURL, effectiveDirective, ... } }, ...]
  let r = null;
  let count = 1;
  if (Array.isArray(input)) {
    const list = input.filter((x) => x && typeof x === 'object' && x.type === 'csp-violation' && x.body && typeof x.body === 'object');
    if (!list.length) return null;
    count = list.length;
    const b = list[0].body;
    r = {
      document: b.documentURL, directive: b.effectiveDirective || b.violatedDirective, blocked: b.blockedURL,
      source: b.sourceFile, line: b.lineNumber, disposition: b.disposition,
    };
  } else if (input && typeof input === 'object' && input['csp-report'] && typeof input['csp-report'] === 'object') {
    const b = input['csp-report'];
    r = {
      document: b['document-uri'], directive: b['effective-directive'] || b['violated-directive'], blocked: b['blocked-uri'],
      source: b['source-file'], line: b['line-number'], disposition: b.disposition,
    };
  } else {
    return null;
  }
  const directive = str(r.directive, 60);
  if (!directive) return null;
  return {
    document: str(r.document, 500),
    directive: directive.split(' ')[0],
    blocked: str(r.blocked, 500),
    source: str(r.source, 500),
    line: Number.isInteger(r.line) ? r.line : undefined,
    disposition: str(r.disposition, 20),
    count,
  };
}
