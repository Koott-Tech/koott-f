import { NextResponse } from 'next/server';

/**
 * Contact form relay.
 *
 * Sends the enquiry on by email when RESEND_API_KEY is configured. When it is
 * not, this returns 501 with a clear message rather than pretending the message
 * was delivered — a contact form that silently drops enquiries is worse than one
 * that says it is not wired up.
 *
 * The attachment is intentionally not relayed yet; only its filename is passed
 * through, so the reply can ask for it.
 */

const TO = process.env.CONTACT_TO || 'admin@koott.in';
const FROM = process.env.RESEND_FROM || process.env.RESEND_FROM_EMAIL;

function clean(v, max = 2000) {
  return typeof v === 'string' ? v.trim().slice(0, max) : '';
}

/** The visitor's IP as the hosting proxy reports it (first X-Forwarded-For hop), for this route's own limit. */
function clientIp(request) {
  const xff = request.headers.get('x-forwarded-for') || '';
  return (xff.split(',')[0] || request.headers.get('x-real-ip') || 'unknown').trim().slice(0, 64);
}

// A small per-visitor limit here too (per server instance): 5 messages in 10 minutes.
const recent = new Map();
function tooMany(ip) {
  const now = Date.now();
  const list = (recent.get(ip) || []).filter((t) => now - t < 10 * 60 * 1000);
  list.push(now);
  recent.set(ip, list);
  if (recent.size > 5000) recent.clear();
  return list.length > 5;
}

export async function POST(request) {
  if (tooMany(clientIp(request))) {
    return NextResponse.json({ message: 'Too many messages. Please try again in a few minutes.' }, { status: 429 });
  }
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

  // Every enquiry is also a lead in the Operations dashboard (backend /api/leads/inbound),
  // so it is followed up even when no mail transport is configured.
  let savedAsLead = false;
  try {
    const backend = String(process.env.NEXT_PUBLIC_BACKEND_URL || process.env.NEXT_PUBLIC_API_URL || 'http://localhost:5001/api').replace(/\/+$/, '');
    const leadRes = await fetch(`${backend}/leads/inbound`, {
      method: 'POST',
      // The shared secret (CONTACT_RELAY_SECRET, server-only) and the X-Forwarded-For this
      // request arrived with, unchanged: koott-b reads the visitor's IP from it with its own
      // client-IP helper, so it limits each visitor, not this server (spine, Client IP).
      headers: {
        'Content-Type': 'application/json',
        ...(process.env.CONTACT_RELAY_SECRET ? {
          'x-koott-relay': process.env.CONTACT_RELAY_SECRET,
          ...(request.headers.get('x-forwarded-for') ? { 'X-Forwarded-For': request.headers.get('x-forwarded-for') } : {}),
        } : {}),
      },
      body: JSON.stringify({ analytics: body.analytics && typeof body.analytics === 'object' && JSON.stringify(body.analytics).length < 8000 ? body.analytics : undefined, name, email, phone, topic: [reason, position].filter(Boolean).join(' · ') || 'Contact form', message }),
      signal: AbortSignal.timeout(5000),
    });
    savedAsLead = leadRes.ok;
  } catch (e) {
    console.warn('[api/contact] could not save the enquiry as a lead:', e?.message);
  }

  const apiKey = process.env.RESEND_API_KEY;
  if (!apiKey || !FROM) {
    if (savedAsLead) return NextResponse.json({ message: 'Thanks — we have your message and will get back to you soon.' });
    // No name, email or phone in logs (AD-21).
    console.warn('[api/contact] enquiry received but no mail transport is configured:', { reason });
    return NextResponse.json(
      { message: 'Contact delivery is not configured yet. Please email admin@koott.in directly.' },
      { status: 501 }
    );
  }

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
      const detail = await res.text().catch(() => '');
      console.error('[api/contact] resend rejected the message:', res.status, detail.slice(0, 300));
      return NextResponse.json({ message: 'We couldn’t send that just now.' }, { status: 502 });
    }
    return NextResponse.json({ ok: true });
  } catch (err) {
    console.error('[api/contact]', err);
    return NextResponse.json({ message: 'We couldn’t send that just now.' }, { status: 502 });
  }
}
