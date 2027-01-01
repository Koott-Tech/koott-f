'use client';

/**
 * AvailabilityLine (composites, story 3.1; from TherapistCard2): a therapist's next
 * free time, as the therapist card writes it.
 *
 *   within an hour   "Next available in" · ⚡ "16 min" (or "Under a minute")
 *   later            "Next available" · "Today, 8:25 PM" / "MON, 4 PM" / "12 FEB" · "+2 slots"
 *   none             "Next available" · "Ask for a time"
 *
 *   <AvailabilityLine nextAt={iso | null} slotsOnDay={n | null} />
 *
 * `nextAt` and `slotsOnDay` come from /api/public/psychologists/order (lib/therapistOrder:
 * order.nextAt / order.slotsOnDay), so the line needs no request of its own. The time
 * and the day are India's (Asia/Kolkata, lib/nextAvailable), never
 * the machine's zone. It is read against the visitor's clock, so only once hydrated
 * (lib/useHydrated): the server's clock differs, and different text would not hydrate.
 * Until then it says "Next available" over a blank value of the same height.
 * D11.5: the short forms only (lib/nextAvailable cardWhenLabel): "Today, 12 PM",
 * "MON, 4 PM" within the week, "12 FEB" later; never "Tomorrow".
 */

import clsx from 'clsx';
import { cardWhenLabel } from '@/lib/nextAvailable';
import { useHydrated } from '@/lib/useHydrated';
import styles from './AvailabilityLine.module.css';

/** "Within 16 min" while the next start is inside the hour; the card calls that immediate. */
export const IMMEDIATE_MINUTES = 60;

const minutesTo = (iso, now) => {
  if (!iso) return null;
  const ms = new Date(iso).getTime() - now;
  return Number.isNaN(ms) ? null : Math.round(ms / 60000);
};

/**
 * What the line says: { label, value, bolt, slots } (`slots` is the "+N" count, 0 for
 * none). Pure apart from the clock (`now`, ms); the zone is always IST, so it is
 * unit-tested on its own under any TZ. Before hydration (`hydrated` false) a set `nextAt` gives a blank value.
 */
export function availabilityText({ nextAt, slotsOnDay, hydrated = true, now = Date.now() }) {
  const mins = hydrated ? minutesTo(nextAt, now) : null;
  const immediate = mins != null && mins >= 0 && mins <= IMMEDIATE_MINUTES;
  if (immediate) {
    return { label: 'Next available in', value: mins <= 1 ? 'Under a minute' : `${mins} min`, bolt: true, slots: 0 };
  }
  const extra = Number(slotsOnDay) > 1 ? Number(slotsOnDay) - 1 : 0;
  return {
    label: 'Next available',
    value: nextAt && !hydrated ? ' ' : cardWhenLabel(nextAt, undefined, now) || 'Ask for a time',
    bolt: false,
    slots: extra,
  };
}

export function AvailabilityLine({ nextAt = null, slotsOnDay = null, className }) {
  const hydrated = useHydrated();
  const avail = availabilityText({ nextAt, slotsOnDay, hydrated });
  return (
    <div className={clsx(styles.line, className)}>
      <span className={styles.label}>{avail.label}</span>
      <span className={clsx(styles.row, avail.bolt && styles.isNow)}>
        {avail.bolt && (
          <span className={styles.bolt} aria-hidden="true">
            <img src="/design/card2/flash.svg" alt="" width={14} height={14} />
          </span>
        )}
        <span className={styles.value}>{avail.value}</span>
        {avail.slots > 0 && (
          <span className={styles.slots}>+{avail.slots} slot{avail.slots === 1 ? '' : 's'}</span>
        )}
      </span>
    </div>
  );
}

export default AvailabilityLine;
