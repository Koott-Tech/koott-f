/**
 * What a completion form says when saving failed (story 5.2). "Not completed" is said only
 * when koott-b itself refused (a 4xx). Without an answer, after a time-out or a 5xx the
 * session may be saved all the same, and saving again without a look could write it twice.
 */

export const isRefusal = (error) => error?.status >= 400 && error.status < 500;
export const isAlreadyCompleted = (error) => isRefusal(error) && /already completed/i.test(error.message);

const KEPT = 'Everything you typed is still here.';

export function completionFailure(error) {
  if (isAlreadyCompleted(error)) return `This session is already completed, so nothing was saved this time. ${KEPT}`;
  if (isRefusal(error)) {
    const why = String(error.message || 'Something went wrong').trim();
    return `The session was not completed: ${why}${/[.!?]$/.test(why) ? '' : '.'} ${KEPT}`;
  }
  return `We got no clear answer, so the session may have been saved. ${KEPT} Check the list in another tab before you save again.`;
}
