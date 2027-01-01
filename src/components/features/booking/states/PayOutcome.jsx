'use client';

import Image from 'next/image';
import { KoottGlass } from '@/components/composites/KoottGlass';
import { inr } from '@/lib/format';
import look from '../look/Look.module.css';
import s from './Pay.module.css';

/**
 * What Failed and "Your bank is taking a while" share (1 Jan 2027 design; Figma 10903:8183, 8229):
 * the picture (`art`, a KoottGlass name), a heading and a line under it, the booking's own card when it is known, and
 * the two buttons in the white bar at the foot (`children`).
 * `card` is { photo, initials, when, line, price } or null.
 */
export function PayOutcome({ state, art, title, text, card, headingRef, children }) {
  return (
    <div className={s.outcome} data-booking-state={state}>
      <KoottGlass name={art} size={72} className={s.art} priority />
      <h1 ref={headingRef} tabIndex={-1} className={s.outcomeH}>{title}</h1>
      <p className={s.outcomeP}>{text}</p>
      {card?.when ? (
        <div className={s.card} data-failed-slot="">
          {card.photo
            ? <Image className={s.cardPhoto} src={card.photo} alt="" width={44} height={44} style={{ width: 44, height: 44 }} unoptimized />
            : <span className={s.cardPhoto} aria-hidden="true">{card.initials}</span>}
          <span className={s.cardText}>
            <span className={s.cardWhen}>{card.when}</span>
            {card.line ? <span className={s.cardLine}>{card.line}</span> : null}
          </span>
          {card.price != null ? <span className={s.cardPrice}>{inr(card.price)}</span> : null}
        </div>
      ) : null}
      <div className={`${s.outcomeBar} ${look.buttons}`} data-k-kb-bar="end">{children}</div>
    </div>
  );
}

export default PayOutcome;
