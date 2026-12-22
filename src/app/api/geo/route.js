/**
 * Visitor country and city for Koott's own analytics, from the location headers of the
 * network in front of the site (lib/geo: CloudFront's, else Vercel's). The IP address
 * itself is never read, stored or returned. Called once per visit by
 * src/analytics/identity.js; with neither (a laptop) it answers nulls and the backend
 * falls back to the browser time zone.
 */
import { visitorPlace } from '@/lib/geo';

export const dynamic = 'force-dynamic';

export function GET(request) {
  return Response.json(visitorPlace(request.headers), { headers: { 'Cache-Control': 'private, no-store' } });
}
