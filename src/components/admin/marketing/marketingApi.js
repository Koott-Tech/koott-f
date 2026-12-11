'use client';

import { marketingAnswer } from '@/lib/api/staff';

/**
 * marketingRequest(path, { method, body }) → the JSON answer of
 * /api/marketing/<path> (lib/api/staff marketingAnswer; koott-b routes/marketing.js: marketing, admin
 * and superadmin). Throws on an error; a 503 NOT_MIGRATED throws an error
 * with `notReady: true` (the page shows "Almost there").
 */
export async function marketingRequest(path, { method = 'GET', body } = {}) {
  const res = await marketingAnswer(path, { method, body });
  const json = await res.json().catch(() => ({}));
  if (res.status === 503 && json.code === 'NOT_MIGRATED') {
    const e = new Error(json.message || 'The analytics tables are not set up yet.');
    e.notReady = true;
    throw e;
  }
  if (!res.ok || json.success === false) throw new Error(json.message || `Could not load (${res.status}).`);
  return json;
}
