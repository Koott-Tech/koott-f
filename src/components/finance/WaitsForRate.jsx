import { WAITS_LABEL, waitsForRate, waitingInWords } from '@/lib/payouts';

const NOTE = 'mt-0.5 whitespace-normal normal-case text-caption-1-regular text-text-tertiary';

/** Under a session's payout status, when no rate is entered for it; nothing for any other session. */
export function WaitsLabel({ session }) {
  return waitsForRate(session) ? <div className={`${NOTE} min-w-24`}>{WAITS_LABEL}</div> : null;
}

/** How many of a therapist's sessions wait; nothing when none does, or when koott-b does not say. */
export function WaitingNote({ count }) {
  return count > 0 ? <div className={NOTE}>{waitingInWords(count)}</div> : null;
}
