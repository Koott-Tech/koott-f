import { NextResponse } from 'next/server';
import { publicApi } from '@/lib/api/public';
import { relayHeaders } from '@/lib/relayHeaders';

/**
 * POST /api/newsletter/subscribe keeps answering (story U1, item 2; user rule 18 Dec:
 * no address stops working). Production's blog newsletter box posts here,
 * `{ email, consent: true }` as JSON, and an open tab keeps that script after the
 * switch. The sign-up itself is koott-b's (story 11.2, SF-10): this route only relays,
 * holds no database key, and imports no database client.
 *
 * A relay, not a 308: a redirected cross-origin fetch carries `Origin: null`, which
 * koott-b's CORS refuses, so a redirect would fail in the browser.
 *
 * The body goes on as the visitor sent it (at most 4 KB). With CONTACT_RELAY_SECRET
 * set, so do `x-koott-relay` and the X-Forwarded-For this request arrived with
 * (lib/relayHeaders), so koott-b's limit (5 an hour) counts the visitor, not this
 * server. koott-b's answer comes back with its status and body: 200 { success: true,
 * message, data: { subscribed: true } }, 400 INVALID_EMAIL / CONSENT_REQUIRED, 429
 * RATE_LIMITED (with its Retry-After), 500. No answer at all: 502. The address is
 * never logged.
 */

const MAX_BODY = 4096;

const fail = (status, message, code) => NextResponse.json({ success: false, message, code }, { status });

export async function POST(request) {
  const body = await request.text();
  if (body.length > MAX_BODY) return fail(413, 'The request is too large.', 'PAYLOAD_TOO_LARGE');

  let response;
  try {
    response = await publicApi.relay.newsletter(body, relayHeaders(request));
  } catch (error) {
    // The error's name only: never the body, which holds the address (AD-21).
    console.error('[api/newsletter/subscribe] relay failed:', error?.name || 'Error');
    return fail(502, 'Could not save subscription', 'BAD_GATEWAY');
  }

  let payload = null;
  try {
    payload = await response.json();
  } catch {
    payload = null;
  }
  const headers = {};
  const retryAfter = response.headers?.get?.('retry-after');
  if (retryAfter) headers['Retry-After'] = retryAfter;
  if (!payload) {
    return response.ok
      ? NextResponse.json({ success: true, message: 'Subscribed', data: { subscribed: true } }, { status: response.status, headers })
      : NextResponse.json({ success: false, message: 'Could not save subscription', code: 'INTERNAL_ERROR' }, { status: response.status, headers });
  }
  return NextResponse.json(payload, { status: response.status, headers });
}
