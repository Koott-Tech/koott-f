'use client';

import { KoottGlass } from '@/components/composites/KoottGlass';
import s from './FirstSteps.module.css';

/**
 * Step 1 of 3 · What kind of session (Figma 10901:6990): a card per kind, its picture in a
 * grey tile. A tap is the answer; the one picked before has the outline.
 */
export function TypeStep({ choices, kind, onChoose }) {
  return (
    <div className={s.list} role="group" aria-label="Kind of session">
      {choices.map((c) => (
        <button key={c.id} type="button" aria-pressed={kind === c.id} className={`${s.card} ${s.kind}`} onClick={() => onChoose(c.id)}>
          <span className={s.kindTile}>
            <KoottGlass name={c.art} size={48} priority />
          </span>
          <span>
            <span className={s.kindName}>{c.title}</span>
            <span className={s.kindText}>{c.text}</span>
          </span>
        </button>
      ))}
    </div>
  );
}

export default TypeStep;
