/**
 * Who a staff page request belongs to, asked of koott-b from the Next server
 * (story 10.3, SF-04, AD-12): src/proxy.js calls this once per staff page request
 * that carries a `koott_session` cookie, before any of the page is sent.
 *
 *   GET {API_INTERNAL_URL, else NEXT_PUBLIC_API_URL}/auth/profile
 *   Cookie: koott_session=<the request's value>   (lib/api/session forwardSession;
 *                                                  nothing else of the visitor's)
 *
 * koott-b reads the role from the account on every call, so a profile the browser
 * stored (or someone edited in DevTools) has no say. Its answers:
 *   200 { data: { user: { id, email, role, … } } }  → signed in with that role
 *   401 (no, revoked, expired or altered session),
 *   403 (a token koott-b cannot read)                 → ended
 *   503 (Supabase down), any other answer, no answer
 *   within TIMEOUT_MS                                 → unknown (the page is not sent)
 * No retry and no cache: one call per request. `forwardedFor` is the visitor's own
 * X-Forwarded-For: koott-b then counts a failed read against them, not against the
 * Next server's address, which every visitor shares.
 */

import type { BuiltSite } from './config';
import { request } from './request';
import { forwardSession } from './session';

export type SessionRole =
  | { status: 'signed-in'; role: string }
  | { status: 'ended' }
  | { status: 'unknown' };

/** How long a staff page waits for koott-b before it is refused as unavailable. */
export const TIMEOUT_MS = 5000;

/** `site`: the address the page was opened on; a session counts only there (story 8.1). */
export async function sessionRole(
  session: string, { forwardedFor, site = null }: { forwardedFor?: string | null; site?: BuiltSite | null } = {},
): Promise<SessionRole> {
  let res: Response;
  try {
    res = await request<Response>('/auth/profile', {
      profile: 'response',
      headers: forwardSession(session),
      cache: 'no-store',
      forwardedFor,
      timeout: TIMEOUT_MS,
      site,
    });
  } catch {
    return { status: 'unknown' };
  }
  if (res.status === 401 || res.status === 403) return { status: 'ended' };
  if (!res.ok) return { status: 'unknown' };
  const body: any = await res.json().catch(() => null);
  const role = body?.data?.user?.role;
  return typeof role === 'string' && role ? { status: 'signed-in', role } : { status: 'unknown' };
}
