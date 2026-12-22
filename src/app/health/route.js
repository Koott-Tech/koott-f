/**
 * GET /health: is this Next server answering, and which commit is it (story 1.3)? For the
 * container's health check and the load balancer.
 *
 * It asks nobody else: with koott-b down the site still serves its pages, and restarting
 * it would only add a second outage. `commit` is written as koott-b's /health writes it:
 * the first 7 characters of the commit the image was built from (KOOTT_GIT_COMMIT, set by
 * the Dockerfile), or 'unknown'. The answer is JSON with no script, so no analytics runs.
 */
export const dynamic = 'force-dynamic';

export function GET() {
  const commit = (process.env.KOOTT_GIT_COMMIT || '').trim().slice(0, 7) || 'unknown';
  return Response.json({ status: 'ok', commit }, { headers: { 'Cache-Control': 'no-store' } });
}
