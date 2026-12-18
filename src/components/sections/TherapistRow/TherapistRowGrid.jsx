'use client';

/**
 * The cards of a TherapistRow: the shared TherapistGrid, built from the API
 * rows the server read (lib/servicePageData), with "Resume your booking" first
 * when this browser holds an unfinished booking (as the condition pages showed
 * it before story 7.1). The card shape is built here because lib/therapistCards
 * reads a client module.
 */
import { useMemo } from 'react';
import { useBookingDraft } from '@/components/features/listing/ResumeBookingCard';
import { ResumeCard } from '@/components/features/listing/ResumeCard';
import { bookHref, profileHref, toListCard } from '@/lib/therapistCards';
import { TherapistGrid } from '../TherapistGrid';

/** [{ row, nextAt, slotsOnDay }] → TherapistGrid's items. */
export function gridItemsOf(entries = []) {
  return entries.map(({ row, nextAt = null, slotsOnDay = null }) => {
    const c = toListCard(row);
    return { therapist: c, nextAt, slotsOnDay, profileHref: profileHref(c), bookHref: bookHref(c) };
  });
}

export function TherapistRowGrid({ entries, 'aria-label': ariaLabel }) {
  const booking = useBookingDraft();
  const items = useMemo(() => gridItemsOf(entries), [entries]);
  return (
    <TherapistGrid
      items={items}
      lead={booking.draft ? <ResumeCard {...booking} /> : null}
      aria-label={ariaLabel}
    />
  );
}

export default TherapistRowGrid;
