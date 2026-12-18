/**
 * The plans on sale, read once on the server for /plans-pricing (story 8.1,
 * requirement 4): through lib/api (`publicApi.plans.list`, GET /api/plans),
 * cached for 300 seconds under the `plans` tag (a staff create, change or
 * retire shows at once: koott-b calls POST /api/revalidate with `plans`), with
 * a 3 second limit. No cookie and no Authorization header, so the page is the
 * same for every visitor and stays cacheable (AD-5, AD-8).
 *
 *   const { ready, plans } = await readPlans();
 *
 * - koott-b answered: `{ ready, plans }` as it sent them (`ready: false` with no
 *   plans only on a database without migration 0047). Prices and every word
 *   are koott-b's; nothing here fills one in.
 * - koott-b did not answer (network, timeout, 5xx, wrong shape):
 *   - during `next build`: `{ ready: false, plans: [], unavailable: true }` with
 *     one warn, so a build with no backend (CI) still finishes; the page shows
 *     the intro and StateBlock's error with Try again (story 8.2) until the first
 *     revalidation that reaches koott-b;
 *   - otherwise it throws, so Next keeps serving the last page it made (ISR
 *     keeps its last good copy) instead of caching a page with no plans.
 *
 * Server only: it imports the server logger.
 */

import { publicApi } from '@/lib/api/public';
import { getLogger } from '@/lib/observability/server';

/** The cache lifetime (s) and time limit (ms), as the page-content read's. */
export const PLANS_REVALIDATE_S = 300;
export const PLANS_TIMEOUT_MS = 3000;

const isObject = (v) => Boolean(v) && typeof v === 'object' && !Array.isArray(v);
const building = () => process.env.NEXT_PHASE === 'phase-production-build';

export class PlansUnavailableError extends Error {
  constructor(reason) {
    super(`Plans unavailable: ${reason}`);
    this.name = 'PlansUnavailableError';
    this.reason = reason;
  }
}

/** The answer's data, or the reason it can't be used. */
function shapeOf(body) {
  const data = isObject(body) ? body.data : undefined;
  if (!isObject(data)) return { reason: 'shape' };
  if (data.ready === false) return { ready: false, plans: [] };
  if (!Array.isArray(data.plans)) return { reason: 'shape' };
  return { ready: true, plans: data.plans.filter(isObject) };
}

/** @returns {Promise<{ ready: boolean, plans: import('@/lib/api/types').Plan[], unavailable?: true }>} */
export async function readPlans() {
  let reason;
  let status = 0;
  try {
    const body = await publicApi.plans.list({ revalidate: PLANS_REVALIDATE_S, timeout: PLANS_TIMEOUT_MS });
    const out = shapeOf(body);
    if (!out.reason) return out;
    reason = out.reason;
  } catch (err) {
    reason = err?.code === 'timeout' ? 'timeout' : 'unavailable';
    status = err?.status ?? 0;
  }
  getLogger().warn({ event: 'plans_unavailable', reason, status, building: building() }, 'Plans: koott-b did not answer');
  if (building()) return { ready: false, plans: [], unavailable: true };
  throw new PlansUnavailableError(reason);
}

export default readPlans;
