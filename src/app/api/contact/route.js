import { NextResponse } from 'next/server';
import { publicApi } from '@/lib/api/public';
import { relayHeaders } from '@/lib/relayHeaders';

/**
 * Contact form relay (story 12.2, requirement 4).
 *
 * Every enquiry is first a lead in the Operations dashboard: koott-b POST
 * /api/leads/inbound, which limits each visitor (10 per 15 minutes, keyed through
 * its own client-IP helper on the X-Forwarded-For lib/relayHeaders passes on).
 * Only once koott-b has accepted the lead (2xx) is the enquiry also emailed through
 * Resend, when RESEND_API_KEY is set; without it the saved lead is the answer.
 *
 * koott-b answers 429 → this answers 429 with koott-b's body and sends nothing.
 * Any other refusal, or no answer → 502 and no email (the visitor can try again).
 *
 * The attachment is intentionally not relayed yet; only its filename is passed
 * through, so the reply can ask for it.
 */

const TO = process.env.CONTACT_TO || 'admin@koott.in';
const FROM = process.env.RESEND_FROM || process.env.RESEND_FROM_EMAIL;

const NOT_SENT = 'We couldn’t send that just now.';
/** koott-b's limiter body, should its 429 carry none. */
const RATE_LIMITED = { success: false, message: 'Too many requests, please try again later.', code: 'RATE_LIMITED' };

function clean(v, max = 2000) {
  return typeof v === 'string' ? v.trim().slice(0, max) : '';
}

export async function POST(request) {
  let body;
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ message: 'Invalid request body.' }, { status: 400 });
  }

  const name = clean(body.name, 120);
  const email = clean(body.email, 200);
  const phone = clean(body.phone, 40);
  const reason = clean(body.reason, 80);
  const position = clean(body.position, 80);
  const message = clean(body.message, 5000);
  const fileName = clean(body.fileName, 200);

  if (!name || !email || !phone || !message) {
    return NextResponse.json(
      { message: 'Name, phone, email and message are all required.' },
      { status: 400 }
    );
  }
  if (!/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(email)) {
    return NextResponse.json({ message: 'That email address looks incomplete.' }, { status: 400 });
  }

  // The lead first. No name, email, phone or message in any log line here (AD-21).
  let leadRes;
  try {
    leadRes = await publicApi.relay.inboundLead(
      { analytics: body.analytics && typeof body.analytics === 'object' && JSON.stringify(body.analytics).length < 8000 ? body.analytics : undefined, name, email, phone, topic: [reason, position].filter(Boolean).join(' · ') || 'Contact form', message },
      relayHeaders(request),
    );
  } catch (e) {
    console.warn('[api/contact] koott-b did not answer; the enquiry was not saved:', e?.code || e?.name || 'Error');
    return NextResponse.json({ message: NOT_SENT }, { status: 502 });
  }
  if (leadRes.status === 429) {
    const limited = await leadRes.json().catch(() => null);
    return NextResponse.json(limited && typeof limited.message === 'string' ? limited : RATE_LIMITED, { status: 429 });
  }
  if (!leadRes.ok) {
    console.warn('[api/contact] koott-b refused the enquiry; it was not saved:', leadRes.status);
    return NextResponse.json({ message: NOT_SENT }, { status: 502 });
  }

  const apiKey = process.env.RESEND_API_KEY;
  if (!apiKey || !FROM) return NextResponse.json({ message: 'Thanks — we have your message and will get back to you soon.' });

  const lines = [
    `Name: ${name}`,
    `Phone: ${phone}`,
    `Email: ${email}`,
    reason && `Reason: ${reason}`,
    position && `Position: ${position}`,
    fileName && `Attachment named: ${fileName} (not transmitted)`,
    '',
    message,
  ].filter(Boolean);

  try {
    const res = await fetch('https://api.resend.com/emails', {
      method: 'POST',
      headers: { Authorization: `Bearer ${apiKey}`, 'Content-Type': 'application/json' },
      body: JSON.stringify({
        from: FROM,
        to: [TO],
        reply_to: email,
        subject: `Website enquiry — ${reason || 'General'} — ${name}`,
        text: lines.join('\n'),
      }),
    });
    if (!res.ok) {
      // Resend's status only: its error text can quote the message's addresses (AD-21).
      console.error('[api/contact] resend rejected the message:', res.status);
      return NextResponse.json({ message: NOT_SENT }, { status: 502 });
    }
    return NextResponse.json({ ok: true });
  } catch (err) {
    console.error('[api/contact] resend did not answer:', err?.name || 'Error');
    return NextResponse.json({ message: NOT_SENT }, { status: 502 });
  }
}
