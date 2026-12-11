/**
 * POST /api/csp-report — where the browser sends what the report-only
 * Content-Security-Policy would have blocked (story 10.2, AD-13; lib/security/csp
 * names this route in report-uri and Reporting-Endpoints). Writes one redacted
 * `"event": "csp-violation"` line through lib/observability/server and answers 204.
 *
 * The limits of /api/client-errors: over 8 KB → 413; past 60 reports a minute in this
 * server process → 429 and nothing logged; not a CSP report (either format:
 * application/csp-report or application/reports+json) → 400.
 */
import { captureCspReport } from '@/lib/observability/server';
import { MAX_REPORT_BYTES, overCspReportLimit, pickCspReport } from '@/lib/observability/clientReport';

export const dynamic = 'force-dynamic';

const empty = (status) => new Response(null, { status });

export async function POST(request) {
  const declared = Number(request.headers.get('content-length'));
  if (Number.isFinite(declared) && declared > MAX_REPORT_BYTES) return empty(413);

  let text;
  try {
    text = await request.text();
  } catch {
    return empty(400);
  }
  if (Buffer.byteLength(text, 'utf8') > MAX_REPORT_BYTES) return empty(413);

  if (overCspReportLimit()) return empty(429);

  let report;
  try {
    report = pickCspReport(JSON.parse(text));
  } catch {
    report = null;
  }
  if (!report) return empty(400);

  captureCspReport(report);
  return empty(204);
}
