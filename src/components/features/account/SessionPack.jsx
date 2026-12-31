'use client';

/**
 * The session pack on My sessions (Figma 10946:9917): how many sessions, when to use them
 * by, a dot for each (green once used) and Book next. The day is the pack's own
 * `valid_until`; a pack without one shows how long it lasts, or nothing.
 */

import { SizedIcon } from '@/components/composites/SessionCard';
import { packValidity } from '@/components/composites/PackCard';
import { packLeftToBook } from '@/lib/clientJourney';
import { dayOf } from '@/lib/format';
import { IST } from '@/lib/sessionClock';
import styles from './SessionPack.module.css';

/** More dots than this would not fit; the count says it then. */
const MAX_DOTS = 8;

export function SessionPack({ pack, onBook }) {
  const left = packLeftToBook(pack);
  const total = Math.max(Number(pack?.total_sessions || pack?.session_count || pack?.package?.session_count || 0), left);
  const until = pack?.valid_until || pack?.expires_at;
  const lasts = until ? '' : packValidity(pack);
  if (!total) return null;
  return (
    <section className={styles.card} aria-label="Session pack" data-session-pack="">
      <div className={styles.facts}>
        <p className={styles.fact}><span>Session pack</span><strong>{`${total} session${total === 1 ? '' : 's'}`}</strong></p>
        {until ? <p className={styles.fact}><span>Use by</span><strong>{dayOf(until, IST)}</strong></p>
          : lasts ? <p className={styles.fact}><span>Valid for</span><strong>{lasts}</strong></p> : null}
      </div>
      <div className={styles.rule} />
      <div className={styles.foot}>
        {total <= MAX_DOTS ? (
          <span className={styles.dots} aria-hidden="true">
            {Array.from({ length: total }, (_, i) => <span key={i} className={i < total - left ? styles.used : undefined} />)}
          </span>
        ) : null}
        <span className={styles.left}>{left} left</span>
        <button type="button" className={styles.book} onClick={onBook}>Book next <SizedIcon name="chevron-right" size={15} /></button>
      </div>
    </section>
  );
}

export default SessionPack;
