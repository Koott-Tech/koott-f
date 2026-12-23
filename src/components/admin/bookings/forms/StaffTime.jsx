'use client';

import FreeTimes from './FreeTimes';
import { Hint, Notice, TimeSelects } from './fields';
import { MINUTES_5, isPastStart } from './formUtils';

/** Said before a past date is saved, in Reschedule and Book next (story 5.3). */
export const PAST_NOTE = 'This is in the past. No email, WhatsApp or calendar event will be sent to the client or the therapist.';

/**
 * The time of a session that staff may also put in the past, to correct a record: the free times
 * for a day to come, and a time to type for a day that is over (nothing is free there).
 */
export default function StaffTime({ date, value, onChange, error, label = 'Time', children, ...rest }) {
  if (!date) return null;
  return (
    <>
      {isPastStart(date) ? (
        <div className="flex flex-col gap-1">
          <TimeSelects label={`${label} (IST)`} isRequired minutes={MINUTES_5} value={value} onChange={onChange} error={error} />
          <Hint>Saving is still refused if it overlaps another booking.</Hint>
        </div>
      ) : (
        <FreeTimes label={label} date={date} value={value} onChange={onChange} error={error} {...rest}>
          {children}
        </FreeTimes>
      )}
      {isPastStart(date, value) ? <Notice>{PAST_NOTE}</Notice> : null}
    </>
  );
}
