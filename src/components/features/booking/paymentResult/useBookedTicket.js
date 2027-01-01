'use client';

import { useEffect, useState } from 'react';
import { clientApi, paymentApi } from '@/lib/api/client';
import { inr } from '@/lib/format';
import { sessionLength } from '@/lib/sessionLengths';
import { IST, istToInstant } from '@/lib/sessionSlots';
import { readType } from '../constants';
import { therapistPhoto } from '@/lib/therapistPhoto';

/** Ticket's props from koott-b's session (GET /clients/sessions/:id); what it does not say is left out. */
export function ticketOf(session) {
  if (!session?.id) return {};
  const p = session.psychologist || {};
  const pack = session.package || null;
  const total = Number(pack?.total_sessions || pack?.session_count) || 0;
  const { minutes, type } = sessionLength({ ...pack, ...session, package_type: pack?.package_type || session.package_type });
  const kind = pack ? readType(pack).kind : type;
  const time = session.scheduled_time;
  return {
    name: [p.first_name, p.last_name].filter(Boolean).join(' ') || p.name || '',
    photo: therapistPhoto(p),
    role: p.designation || '',
    startsAt: session.scheduled_date && time ? istToInstant(session.scheduled_date, String(time).slice(0, 8)) : null,
    tz: IST,
    zoneShort: 'IST',
    minutes,
    kind: kind || 'individual',
    place: session.session_place || null,
    mode: session.session_mode || null,
    address: session.location || '',
    number: Number(pack?.session_number) || 0,
    total,
    single: 'Single session',
  };
}

/**
 * The booked session for /payment/success's ticket: its id at once, the rest when it has been
 * read. "Paid" is what koott-b says was charged for this order, never the session's price.
 */
export function useBookedTicket(sessionId, orderId) {
  const [read, setRead] = useState(null);
  const [paid, setPaid] = useState('');
  useEffect(() => {
    if (!sessionId) return undefined;
    let off = false;
    clientApi.getSession(sessionId)
      .then((res) => { if (!off) setRead(ticketOf(res?.data?.session || res?.data)); })
      .catch(() => { /* signed out, or no answer: the ticket shows its id */ });
    if (orderId) {
      paymentApi.getBookingStatusByOrderId(orderId)
        .then((res) => { const n = Number(res?.data?.payment?.amount); if (!off && n > 0) setPaid(inr(n)); })
        .catch(() => { /* the ticket does without it */ });
    }
    return () => { off = true; };
  }, [sessionId, orderId]);
  return { ...read, sessionId, paid };
}

export default useBookedTicket;
