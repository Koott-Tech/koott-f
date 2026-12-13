'use client';

import { Sheet } from '@/components/primitives/Sheet';
import s from './Sheets.module.css';

/**
 * Coupons & Offers (Figma 7999:3426): the code and Apply inside the field. koott-b
 * checks the code as before (POST /coupons/validate); once it holds, the sheet closes
 * and Review shows the applied card.
 */
export function CouponSheet({ open, onClose, text, onText, checking, error, onApply }) {
  const apply = async () => { if (await onApply()) onClose(); };
  return (
    <Sheet isOpen={open} onOpenChange={(o) => { if (!o) onClose(); }} title="Coupons & Offers">
      <div className={s.body}>
        <div className={`${s.field}${error ? ` ${s.isInvalid}` : ''}`}>
          <input
            className={s.input}
            value={text}
            onChange={(e) => onText(e.target.value)}
            onKeyDown={(e) => { if (e.key === 'Enter') apply(); }}
            placeholder="Enter Coupon Code"
            aria-label="Coupon code"
            aria-invalid={Boolean(error) || undefined}
            aria-describedby={error ? 'booking-coupon-error' : undefined}
            autoCapitalize="characters"
            autoComplete="off"
            spellCheck={false}
          />
          <button type="button" className={s.apply} disabled={checking} onClick={apply}>
            {checking ? 'Checking…' : 'Apply'}
          </button>
        </div>
        {error && <p className={s.error} id="booking-coupon-error" role="alert">{error}</p>}
      </div>
    </Sheet>
  );
}

export default CouponSheet;
