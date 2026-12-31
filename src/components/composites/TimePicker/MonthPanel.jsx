'use client';

import { useMemo } from 'react';
import { Icon } from '@/components/primitives/Icon';
import { fromYmd, ymd } from '@/lib/sessionSlots';
import styles from './TimePicker.module.css';

const WEEK = ['Su', 'Mo', 'Tu', 'We', 'Th', 'Fr', 'Sa'];
/** Up to this many free starts, a day's bar says "A few left". */
export const FEW_LEFT = 3;

/** The month behind "More dates" (Figma 10901:7766): a bar under each day with a free time. */
export function MonthPanel({ month, onMonth, freeByDay, busy, error, todayKey, day, onPick }) {
  const cells = useMemo(() => {
    const first = new Date(month.getFullYear(), month.getMonth(), 1);
    const last = new Date(month.getFullYear(), month.getMonth() + 1, 0).getDate();
    return [
      ...Array(first.getDay()).fill(null),
      ...Array.from({ length: last }, (_, i) => ymd(new Date(month.getFullYear(), month.getMonth(), i + 1))),
    ];
  }, [month]);
  const today = fromYmd(todayKey);
  const isFirst = month.getFullYear() * 12 + month.getMonth() <= today.getFullYear() * 12 + today.getMonth();
  return (
    <div className={styles.month} data-month-grid="">
      <div className={styles.monthTop}>
        <button type="button" className={styles.monthMove} aria-label="Previous month" disabled={isFirst} onClick={() => onMonth(-1)}>
          <Icon name="chevron-left" size={16} tone="current" />
        </button>
        <span className={styles.monthName} aria-live="polite">
          {month.toLocaleDateString('en-GB', { month: 'long', year: 'numeric' })}
        </span>
        <button type="button" className={styles.monthMove} aria-label="Next month" onClick={() => onMonth(1)}>
          <Icon name="chevron-right" size={16} tone="current" />
        </button>
      </div>
      <div className={styles.monthGrid} data-busy={busy || undefined} aria-busy={busy}>
        {WEEK.map((w) => <span key={w} className={styles.weekday} aria-hidden="true">{w}</span>)}
        {cells.map((key, i) => {
          if (!key) return <span key={`x${i}`} />;
          const free = key < todayKey || busy ? 0 : (freeByDay[key]?.length || 0);
          const few = free <= FEW_LEFT;
          const name = fromYmd(key).toLocaleDateString('en-GB', { weekday: 'long', day: 'numeric', month: 'long' });
          return (
            <button
              key={key} type="button" className={styles.monthDay} disabled={!free} aria-pressed={day === key}
              aria-label={free ? `${name}, ${few ? 'a few left' : 'plenty of times'}` : name} onClick={() => onPick(key)}
            >
              {fromYmd(key).getDate()}
              {free ? <span className={styles.meter} data-few={few || undefined} aria-hidden="true" /> : null}
            </button>
          );
        })}
      </div>
      {!busy && error ? <p className={styles.note} role="alert">We could not load the free times. Please try again.</p> : null}
      <div className={styles.key} aria-hidden="true">
        <span><i className={styles.meter} />Plenty of times</span>
        <span><i className={styles.meter} data-few="" />A few left</span>
      </div>
    </div>
  );
}
