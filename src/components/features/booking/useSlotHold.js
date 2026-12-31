'use client';

/**
 * Review and pay's hold (31 Dec design; Figma 10902:8371, 9000, 9080): the time is kept for
 * this client while they read, "Held 9:48".
 *
 * On Review it asks koott-b's hold-slot once per time, therapist and plan. The answer's
 * `slotHeldUntil` is the clock; nothing here knows how long a hold lasts. create-order
 * replaces the hold with the order's own, whose end arrives through the same
 * `heldUntil` (usePayment), so the pill goes on with it.
 *
 *   taken (409)      onTaken(slot): back to the times, as when create-order says so
 *   anything else    (an older koott-b's 404, no connection, 400, 401, 429) no pill, and
 *                    paying works as it always has: create-order holds the time itself
 *
 *   left        '9:48', '' with no hold
 *   over        the hold ran out on Review: "Still want 7:00 PM?"
 *   minutes     how long the hold that ran out was, for that sheet
 *   keep()      hold it again; dismiss() closes the sheet and leaves Review as it is
 */

import { useCallback, useEffect, useRef, useState } from 'react';
import { checkoutApi } from '@/lib/api/client';
import { isTakenAnswer } from '@/lib/orderRefusal';
import { holdEnd, holdLeft } from './holdClock';

export function useSlotHold({ wanted, busy, slot, body, heldUntil, setHeldUntil, onTaken }) {
  const [now, setNow] = useState(() => Date.now());
  const [since, setSince] = useState({ until: null, at: 0 }); // when the hold shown now was first seen
  const [dismissed, setDismissed] = useState(null);
  const [keeping, setKeeping] = useState(false);
  const key = wanted && slot && body ? JSON.stringify(body) : '';
  const latest = useRef({});
  useEffect(() => { latest.current = { slot, body, key, busy, onTaken }; });

  const hold = useCallback(async () => {
    const asked = latest.current;
    // Tests (and nothing else) run without the call.
    if (!asked.key || typeof checkoutApi.holdSlot !== 'function') return;
    try {
      const res = await checkoutApi.holdSlot(asked.body);
      const json = await res.json().catch(() => ({}));
      // Another time, or gone from Review; or Pay was pressed meanwhile, and the order's hold counts.
      if (latest.current.key !== asked.key || latest.current.busy) return;
      if (res.ok && json.success !== false && json.data?.slotHeldUntil) {
        setHeldUntil(json.data.slotHeldUntil);
        return;
      }
      setHeldUntil(null);
      if (res.status === 409 && isTakenAnswer(json)) asked.onTaken?.(asked.slot);
    } catch (_) {
      if (latest.current.key === asked.key && !latest.current.busy) setHeldUntil(null);
    }
  }, [setHeldUntil]);

  // Another time or plan has no hold yet: the pill goes until the answer comes. While an
  // order is being paid the order's own hold counts, and nothing new is asked for.
  const askedFor = useRef('');
  useEffect(() => {
    if (key ? busy || askedFor.current === key : !askedFor.current) return;
    if (askedFor.current) setHeldUntil(null);
    askedFor.current = key;
    if (!key) return;
    hold();
  }, [key, busy, hold, setHeldUntil]);

  useEffect(() => {
    if (!heldUntil) return undefined;
    let id = null;
    const tick = () => {
      const t = Date.now();
      setNow(t);
      if (!holdLeft(heldUntil, t) && id) { clearInterval(id); id = null; }
    };
    setSince({ until: heldUntil, at: Date.now() });
    tick();
    id = setInterval(tick, 1000);
    return () => { if (id) clearInterval(id); };
  }, [heldUntil]);

  const left = heldUntil && since.until === heldUntil ? holdLeft(heldUntil, now) : '';
  const ranOut = Boolean(heldUntil) && since.until === heldUntil && holdEnd(heldUntil) <= now;
  const over = Boolean(key) && !busy && ranOut && dismissed !== heldUntil;
  const keep = async () => {
    if (keeping) return;
    setKeeping(true);
    await hold();
    setKeeping(false);
    setDismissed(heldUntil);
  };
  return {
    left,
    over,
    minutes: Math.max(1, Math.round((holdEnd(heldUntil) - since.at) / 60000)) || 0,
    keeping,
    keep,
    dismiss: () => setDismissed(heldUntil),
  };
}

export default useSlotHold;
