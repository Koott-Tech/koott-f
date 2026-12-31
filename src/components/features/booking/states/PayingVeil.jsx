'use client';

import { PAY_STAGE_TEXT } from '../constants';
import s from './States.module.css';

/**
 * While the order is made and Razorpay opens (31 Dec design; Figma 10902:8919): Review stays
 * as it is with the spinner in its Pay button. This lies over the page unseen, so nothing on
 * it can be changed meanwhile, and says the stage to a screen reader.
 */
export function PayingVeil({ stage }) {
  return (
    <div className={s.veil} role="status" aria-live="polite">
      <span className={s.veilText}>{PAY_STAGE_TEXT[stage]}</span>
    </div>
  );
}

export default PayingVeil;
