/**
 * What a completion form says when saving failed (story 5.2). "Not completed" is said only
 * when koott-b itself refused (a 4xx). Without an answer, after a time-out or a 5xx the
 * session may be saved all the same, and saving again without a look could write it twice.
 */

export const isRefusal = (error) => error?.status >= 400 && error.status < 500;
/** By koott-b's code; one from before story 5.2 has only the words. */
export const isAlreadyCompleted = (error) => isRefusal(error)
  && (error.code === 'ALREADY_COMPLETED' || /already completed/i.test(error.message));

/**
 * After a try without a clear answer, "already completed" probably means that try worked. Not
 * certainly: it may never have reached koott-b, and someone else completed the session. Then
 * nothing typed here is saved, so the form asks for a look before it is closed.
 */
export const SAVED_EARLIER = 'This session is completed now, probably by your earlier save. Before you close this form, compare what is saved with what you typed: anything missing there was not saved.';

/**
 * One form's tries to save, from its opening on. `read(error)` → { saved, text }: what the form
 * says, and whether as something saved or as a failure.
 */
export function saveTries() {
  let unclear = false;
  return {
    read(error) {
      if (unclear && isAlreadyCompleted(error)) return { saved: true, text: SAVED_EARLIER };
      if (!isRefusal(error)) unclear = true;
      return { saved: false, text: completionFailure(error) };
    },
  };
}

const KEPT = 'Everything you typed is still here.';

export function completionFailure(error) {
  if (isAlreadyCompleted(error)) return `This session is already completed, so nothing was saved this time. ${KEPT}`;
  if (isRefusal(error)) {
    const why = String(error.message || 'Something went wrong').trim();
    return `The session was not completed: ${why}${/[.!?]$/.test(why) ? '' : '.'} ${KEPT}`;
  }
  return `We got no clear answer, so the session may have been saved. ${KEPT} Check the list in another tab before you save again.`;
}
