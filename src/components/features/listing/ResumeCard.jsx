'use client';

/**
 * The unfinished booking on the therapist listing and the condition pages: the one card of
 * ResumeBookingCard, given the useBookingDraft() answer as it is.
 */
import ResumeBookingCard from './ResumeBookingCard';

export function ResumeCard({ draft, slotState, suggestion, dismiss, seeOtherTimes }) {
  return <ResumeBookingCard draft={draft} slotState={slotState} suggestion={suggestion} onDismiss={dismiss} onSeeOtherTimes={seeOtherTimes} />;
}

export default ResumeCard;
