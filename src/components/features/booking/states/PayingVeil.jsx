'use client';

import { Spinner } from '@/components/primitives/Spinner';
import { PAY_STAGE_TEXT } from '../constants';
import s from './States.module.css';

/** While the order is made and Razorpay opens (today's words). */
export function PayingVeil({ stage }) {
  return (
    <div className={s.veil} role="status" aria-live="polite">
      <div className={s.veilCard}>
        <Spinner size={24} />
        <p className={s.boxT}>{PAY_STAGE_TEXT[stage]}</p>
        <p className={s.boxS}>Secured by Razorpay</p>
      </div>
    </div>
  );
}

export default PayingVeil;
