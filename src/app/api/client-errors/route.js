/**
 * POST /api/client-errors — browser errors, sent by lib/observability's browser half
 * (story 13.3, requirement 6; AD-21). Writes one redacted `"event": "exception"` line
 * through the server half and answers 204.
 *
 * Refuses anything else: over 8 KB → 413; past 60 reports a minute in this server
 * process → 429 and nothing logged; not a JSON object, or one with no name, message
 * or stack → 400. Unknown fields are dropped. With NEXT_PUBLIC_ERROR_TRACKING unset
 * or off: 204 and nothing logged.
 */
import { captureClientReport, isTrackingOn } from '@/lib/observability/server';
import { MAX_REPORT_BYTES, overReportLimit, pickReport } from '@/lib/observability/clientReport';

export const dynamic = 'force-dynamic';

const empty = (status) => new Response(null, { status });

export async function POST(request) {
  if (!isTrackingOn()) return empty(204);

  const declared = Number(request.headers.get('content-length'));
  if (Number.isFinite(declared) && declared > MAX_REPORT_BYTES) return empty(413);

  let text;
  try {
    text = await request.text();
  } catch {
    return empty(400);
  }
  if (Buffer.byteLength(text, 'utf8') > MAX_REPORT_BYTES) return empty(413);

  if (overReportLimit()) return empty(429);

  let report;
  try {
    report = pickReport(JSON.parse(text));
  } catch {
    report = null;
  }
  if (!report || (!report.name && !report.message && !report.stack)) return empty(400);

  captureClientReport(report);
  return empty(204);
}
