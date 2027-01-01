'use client';

/**
 * "Try searching for" (1 Jan 2027 design, C2): three rows of ideas that drift, the
 * middle one the other way. They stop at the first touch, scroll, or keyboard focus
 * and stay stopped while the search is open (`stopped`); then each row scrolls by
 * hand from where it stood. Reduced motion: they never move.
 */

import { useEffect, useRef } from 'react';
import clsx from 'clsx';
import { KoottIcon } from '@/components/composites/FilterParts';
import s from './SearchIdeas.module.css';

/** Hand the row from its moving transform to its own scroll, in place. */
function settle(rail) {
  const track = rail.firstElementChild;
  if (!track) return;
  let x = 0;
  try { x = new DOMMatrixReadOnly(getComputedStyle(track).transform).m41; } catch (_) { /* no layout */ }
  track.style.animation = 'none';
  rail.scrollLeft = -x;
}

export function SearchIdeas({ rows, stopped, onStop, onPick }) {
  const root = useRef(null);
  const done = useRef(stopped);
  useEffect(() => { done.current = stopped; }, [stopped]);
  const stop = () => {
    if (done.current) return;
    done.current = true;
    root.current?.querySelectorAll('[data-rail]').forEach(settle);
    onStop();
  };
  const chips = (row, copy) => (
    <span className={clsx(s.set, copy && s.copy)} aria-hidden={copy || undefined}>
      {row.map((idea) => (
        <button
          key={idea.label}
          type="button"
          className={s.idea}
          tabIndex={copy ? -1 : undefined}
          onClick={() => onPick(idea.pick)}
          data-search-item={copy ? undefined : ''}
        >
          <KoottIcon src={idea.pick.icon} size={24} />
          {idea.label}
        </button>
      ))}
    </span>
  );
  return (
    <div className={s.ideas} ref={root} onPointerDown={stop} onFocus={stop} onWheel={stop} data-stopped={stopped || undefined}>
      {rows.map((row, i) => (
        <div key={row[0].label} className={s.rail} data-rail="">
          <div className={clsx(s.track, i % 2 === 1 && s.back)}>
            {chips(row, false)}
            {chips(row, true)}
          </div>
        </div>
      ))}
    </div>
  );
}

export default SearchIdeas;
