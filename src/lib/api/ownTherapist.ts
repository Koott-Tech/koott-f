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
 * (sessions already paid for can be booked or moved). Anyone else's therapist and nobody at
 * all are the same 404, so both are null here, and so is every other failure.
 */

import { request } from './request';
import { forwardSession } from './session';

export const TIMEOUT_MS = 5000;

const read = async (path: string, session: string): Promise<any> => {
  try {
    const res = await request<Response>(path, {
      profile: 'response', headers: forwardSession(session), cache: 'no-store', timeout: TIMEOUT_MS,
    });
    return res.ok ? await res.json() : null;
  } catch {
    return null;
  }
};

export async function ownTherapist(session: string | null, key: string): Promise<Record<string, any> | null> {
  if (!session || !key) return null;
  return (await read(`/clients/therapists/${encodeURIComponent(key)}`, session))?.data?.psychologist || null;
}

/** That therapist's full record (GET /public/psychologists/:id/details), with the same cookie; null when unread. */
export async function ownTherapistDetails(session: string | null, id: string): Promise<Record<string, any> | null> {
  if (!session || !id) return null;
  return (await read(`/public/psychologists/${encodeURIComponent(id)}/details`, session))?.data?.psychologist || null;
}
