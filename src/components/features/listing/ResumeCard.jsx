'use client';

/**
 * "Resume your booking" on the therapist listing (story 4.1, requirement 1):
 * the same card as features/listing/ResumeBookingCard (the same draft, the same
 * words, the same time check, Continue / Choose a new time / ×), drawn with
 * tokens in the shared TherapistCard's shape (white, 24 radius, the card
 * shadow, the stat tiles) instead of the old injected CSS. The 12 Dec Figma
 * draws no resume card; its look is listed for the review.
 *
 * Props: the useBookingDraft() answer (draft, slotState, suggestion, dismiss,
 * takeSuggestion, seeOtherTimes).
 */

import { useState } from 'react';
import clsx from 'clsx';
import { Button } from '@/components/primitives/Button';
import { resumeLines } from '@/components/features/listing/ResumeBookingCard';
import SlotUnavailablePopup from '@/components/features/booking/SlotUnavailablePopup';
import styles from './ResumeCard.module.css';

export function ResumeCard({ draft, slotState = 'ok', suggestion = null, dismiss, takeSuggestion, seeOtherTimes }) {
  const [popupOpen, setPopupOpen] = useState(false);
  const r = resumeLines({ draft, slotState, suggestion });
  const t = r.therapist;
  const mark = r.next ? styles.isNext : styles.isWarn;

  return (
    <article className={styles.card} aria-label="Resume your booking" data-resume-card="">
      <div className={styles.head}>
        {t.photo
          ? <img className={styles.photo} src={t.photo} alt="" width={56} height={56} style={{ width: 56, height: 56 }} />
          : <span className={clsx(styles.photo, styles.initials)} aria-hidden="true">{r.initials}</span>}
        <div className={styles.who}>
          <span className={styles.pill}>Resume your booking</span>
          <span className={styles.name}>{t.name}</span>
          {t.role ? <span className={styles.role}>{t.role}</span> : null}
        </div>
        <button type="button" className={styles.close} onClick={dismiss} aria-label="Forget this booking">
          <svg viewBox="0 0 24 24" width="16" height="16" aria-hidden="true" focusable="false"><path d="M6 6l12 12M18 6L6 18" /></svg>
        </button>
      </div>
      <dl className={styles.tiles}>
        <div className={styles.tile}><dt>Session type</dt><dd>{r.kindText}</dd></div>
        {r.priceText ? (
          <div className={styles.tile}>
            <dt>Price</dt>
            <dd>{r.priceText}{r.planLabel ? <span className={styles.sub}>{r.planLabel}</span> : null}</dd>
          </div>
        ) : null}
        <div className={styles.tile}>
          <dt>Date</dt>
          <dd className={r.dateMarked ? mark : undefined}>{r.dateText}{r.next ? <span className={styles.sub}>Next slot</span> : null}</dd>
        </div>
        <div className={styles.tile}>
          <dt>Time</dt>
          <dd className={r.warn ? mark : undefined}>{r.timeText}</dd>
        </div>
      </dl>
      <div className={styles.foot}>
        {r.warn
          ? <Button kind="secondary" fullWidth onPress={() => setPopupOpen(true)}>Choose a new time</Button>
          : <Button kind="secondary" fullWidth href={r.continueHref}>Continue booking</Button>}
      </div>
      {popupOpen && (
        <SlotUnavailablePopup
          reason={slotState}
          lostLabel={r.lostLabel}
          suggestDate={r.suggestDate}
          suggestTime={r.suggestTime}
          onTake={takeSuggestion}
          onSeeOthers={seeOtherTimes}
          onClose={() => setPopupOpen(false)}
        />
      )}
    </article>
  );
}

export default ResumeCard;
