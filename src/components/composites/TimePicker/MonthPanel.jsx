'use client';

import { useMemo } from 'react';
import { Icon } from '@/components/primitives/Icon';
import { fromYmd, ymd } from '@/lib/sessionSlots';
import styles from './TimePicker.module.css';

const WEEK = ['Su', 'Mo', 'Tu', 'We', 'Th', 'Fr', 'Sa'];
/** Up to this many free starts, a day says "2 left" in place of its count or bar. */
export const FEW_LEFT = 2;

/** The weekdays with a free time somewhere in the month: a date on any other has no word under it. */
const workedWeekdays = (freeByDay) => new Set(
  Object.entries(freeByDay).filter(([, list]) => list?.length).map(([key]) => fromYmd(key).getDay()),
);

/**
 * The month behind "More dates" (Figma 10934:9712): a bar under a day with plenty of free
 * times, "2 left" under one with few, and `emptyWord` ("Full") under one that has none left.
 */
export function MonthPanel({ month, onMonth, freeByDay, busy, error, todayKey, day, emptyWord = 'Full', onPick }) {
  const worked = useMemo(() => workedWeekdays(freeByDay), [freeByDay]);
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
          const few = free > 0 && free <= FEW_LEFT;
          const full = !free && !busy && !error && key >= todayKey && worked.has(fromYmd(key).getDay());
          const name = fromYmd(key).toLocaleDateString('en-GB', { weekday: 'long', day: 'numeric', month: 'long' });
          return (
            <button
              key={key} type="button" className={styles.monthDay} disabled={!free} aria-pressed={day === key}
              aria-label={free ? `${name}, ${few ? `${free} left` : 'plenty of times'}` : name}
              data-full={full || undefined} onClick={() => onPick(key)}
            >
              {fromYmd(key).getDate()}
              <span className={styles.monthNote} data-few={few || undefined} aria-hidden="true">
                {few ? `${free} left` : null}
                {free && !few ? <i className={styles.meter} /> : null}
                {full ? emptyWord : null}
              </span>
            </button>
          );
        })}
      </div>
      {!busy && error ? <p className={styles.note} role="alert">We could not load the free times. Please try again.</p> : null}
    </div>
  );
}
