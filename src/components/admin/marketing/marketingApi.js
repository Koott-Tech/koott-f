'use client';

import { getStoredToken } from '@/lib/authStorage';

const API = process.env.NEXT_PUBLIC_BACKEND_URL || process.env.NEXT_PUBLIC_API_URL || 'http://localhost:5001/api';

/**
 * marketingRequest(path, { method, body }) → the JSON answer of
 * `${API}/marketing/<path>` (koott-b routes/marketing.js: marketing, admin
 * and superadmin). Throws on an error; a 503 NOT_MIGRATED throws an error
 * with `notReady: true` (the page shows "Almost there").
 */
export async function marketingRequest(path, { method = 'GET', body } = {}) {
  const token = getStoredToken?.();
  const res = await fetch(`${API}/marketing/${path}`, {
    method,
    headers: {
      ...(token ? { Authorization: `Bearer ${token}` } : {}),
      ...(body ? { 'Content-Type': 'application/json' } : {}),
    },
    ...(body ? { body: JSON.stringify(body) } : {}),
  });
  const json = await res.json().catch(() => ({}));
  if (res.status === 503 && json.code === 'NOT_MIGRATED') {
    const e = new Error(json.message || 'The analytics tables are not set up yet.');
    e.notReady = true;
    throw e;
  }
  if (!res.ok || json.success === false) throw new Error(json.message || `Could not load (${res.status}).`);
  return json;
}
