'use client';

import { useEffect, useState } from 'react';
import Image from 'next/image';
import { Icon } from '@/components/primitives/Icon';
import { checkoutApi } from '@/lib/api/client';
import { inr } from '@/lib/format';
import { BookingSheet } from './BookingSheet';
import s from './PaySheets.module.css';

/** The client's offers that hold for this price (koott-b already leaves out the ended and the used ones). */
export const offersFor = (rows, price) => (Array.isArray(rows) ? rows : [])
  .filter((o) => o?.code && !(Number(o.min_order_amount) > Number(price || 0)));

/** Read each time the sheet opens; nothing is shown when they can't be read. */
function useOffers(open) {
  const [offers, setOffers] = useState([]);
  useEffect(() => {
    if (!open || typeof checkoutApi.offers !== 'function') return undefined;
    let off = false;
    checkoutApi.offers()
      .then(async (res) => {
        const json = res.ok ? await res.json().catch(() => null) : null;
        if (!off) setOffers(json?.data?.coupons || []);
      })
      .catch(() => { if (!off) setOffers([]); });
    return () => { off = true; };
  }, [open]);
  return offers;
}

/**
 * "Add a coupon" (31 Dec design; Figma 10902:8451, 8549): the code with Apply inside its
 * box, and "For you", the client's own offers. koott-b checks every code as before (POST
 * /coupons/validate) and its words say what is wrong; once a code holds, the sheet closes
 * and the bill shows it.
 */
export function CouponSheet({ open, onClose, text, onText, checking, error, price, onApply }) {
  const offers = offersFor(useOffers(open), price);
  const apply = async (code) => { if (await onApply(code)) onClose(); };
  return (
    <BookingSheet isOpen={open} onClose={onClose} title="Add a coupon">
      <Image
        className={s.couponArt} src="/design/objects/ticket.webp" alt="" width={64} height={64}
        style={{ width: 64, height: 64 }} unoptimized
      />
      <form className={s.couponForm} noValidate onSubmit={(e) => { e.preventDefault(); if (text.trim()) apply(); }}>
        <div className={s.field}>
          <input
            className={s.input} value={text} onChange={(e) => onText(e.target.value)}
            placeholder="Coupon code" aria-label="Coupon code" name="coupon"
            aria-invalid={Boolean(error) || undefined} aria-describedby={error ? 'booking-coupon-error' : undefined}
            autoCapitalize="characters" autoComplete="off" autoCorrect="off" spellCheck={false} enterKeyHint="done"
          />
          <button type="submit" className={s.apply} disabled={checking || !text.trim()}>{checking ? 'Checking…' : 'Apply'}</button>
        </div>
        {error ? <p className={s.error} id="booking-coupon-error" role="alert">{error}</p> : null}
      </form>
      {offers.length ? (
        <section className={s.offers} aria-labelledby="booking-offers">
          <h3 className={s.offersHead} id="booking-offers">For you</h3>
          {offers.map((o) => (
            <div className={s.offer} key={o.code}>
              <Icon name="tag-01" size={20} tone="current" />
              <span className={s.offerText}>
                <span className={s.offerCode}>{o.code}</span>
                <span className={s.offerLine}>
                  {o.description || o.label}
                  {Number(o.min_order_amount) > 0 ? `, on ${inr(o.min_order_amount)} or more` : ''}
                </span>
              </span>
              <button type="button" className={s.use} disabled={checking} aria-label={`Use ${o.code}`} onClick={() => apply(o.code)}>Use</button>
            </div>
          ))}
        </section>
      ) : null}
    </BookingSheet>
  );
}

export default CouponSheet;
