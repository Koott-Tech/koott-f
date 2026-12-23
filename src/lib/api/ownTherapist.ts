/**
 * One of a signed-in client's own therapists, asked of koott-b from the Next server
 * (story 2.4): a therapist hidden from the public site still has clients with sessions they
 * paid for, and only those clients may see that the person exists.
 *
 *   GET {API_INTERNAL_URL, else NEXT_PUBLIC_API_URL}/clients/therapists/:key
 *   Cookie: koott_session=<the visitor's own>      (never kept: `no-store`)
 *
 * `key` is the therapist's id, stored address or name slug. The answer is the public card
 * plus `shown_on_site`, `bookable` (a new session can be paid for) and `can_use_paid`
 * (sessions already paid for can be booked or moved).
 *
 * null: koott-b answered, and it is nobody of theirs. That is a 404 (somebody else's therapist
 * and no one at all are the same), a 401 (the session has ended) or a 403 (a staff account).
 * undefined: it could not say (any other answer, a timeout, no connection), and the visitor
 * must not be told that the page does not exist.
 */

import type { BuiltSite } from './config';
import { request } from './request';
import { forwardSession } from './session';

export const TIMEOUT_MS = 5000;

const NOT_THEIRS = [401, 403, 404];

/**
 * `forwardedFor`: the visitor's own X-Forwarded-For, so koott-b counts a wrong name against them alone.
 * `site`: the address the page was opened on; a session counts only there (story 8.1).
 */
type Visitor = { forwardedFor?: string | null; site?: BuiltSite | null };

const read = async (path: string, session: string, { forwardedFor, site }: Visitor): Promise<Record<string, any> | null | undefined> => {
  try {
    const res = await request<Response>(path, {
      profile: 'response', headers: forwardSession(session), cache: 'no-store', timeout: TIMEOUT_MS, forwardedFor, site,
    });
    if (NOT_THEIRS.includes(res.status)) return null;
    return res.ok ? (await res.json())?.data?.psychologist || undefined : undefined;
  } catch {
    return undefined;
  }
};

export async function ownTherapist(session: string | null, key: string, visitor: Visitor = {}): Promise<Record<string, any> | null | undefined> {
  if (!session || !key) return null;
  return read(`/clients/therapists/${encodeURIComponent(key)}`, session, visitor);
}

/** That therapist's full record (GET /public/psychologists/:id/details), with the same cookie; null or undefined when unread. */
export async function ownTherapistDetails(session: string | null, id: string, visitor: Visitor = {}): Promise<Record<string, any> | null | undefined> {
  if (!session || !id) return null;
  return read(`/public/psychologists/${encodeURIComponent(id)}/details`, session, visitor);
}
