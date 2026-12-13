'use client';

import { KIND_ART } from '../constants';
import s from './Steps.module.css';

/**
 * Step 1 · What kind of session (Figma 7858:85649, 7858:85701): a card per kind with
 * Figma's abstract icon in a 64 px tinted tile, in sentence case. A tap is the
 * answer (no Continue). "Others" opens WhatsApp, as before.
 */
export function TypeStep({ choices, kind, onChoose }) {
  return (
    <div className={s.list} role="group" aria-label="Kind of session">
      {choices.map(([k, label]) => (
        <button
          key={k}
          type="button"
          aria-pressed={kind === k}
          className={`${s.card} ${s.kind}`}
          onClick={() => onChoose(k)}
        >
          <img className={s.kindArt} src={`/design/booking3/${KIND_ART[k] || KIND_ART.individual}`} alt="" width={64} height={64} style={{ width: 64, height: 64 }} />
          <span className={s.kindLabel}>{label}</span>
        </button>
      ))}
    </div>
  );
}

export default TypeStep;
