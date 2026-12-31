/**
 * Booked's curtain (story 4.4, X6): the Booked panel lifts off the top like the
 * splash curtain (layout.js ~452, after Swish) to show the booked session's page.
 *
 * The panel belongs to the page that is being left (Booking or /payment/success),
 * which unmounts when the session page arrives. So, as the move starts, a copy of
 * the panel is laid over the window, outside React (like the splash, which also
 * sits in <body> over the page). It waits for the session page to be there
 * (READY: Session details past its loading state), at most CAP_MS, and then goes:
 *
 *   lift (motion)        its badge and words settle out (the splash wordmark's 320 /
 *                        420 ms), then the whole panel rises off the top on 1.6's
 *                        curtain (--km-ease-curtain, --km-dur-curtain) after the
 *                        splash's 180 ms wait. Transform and opacity only.
 *   fade (reduced)       the panel fades away (--km-dur-page), nothing moves.
 *
 * Then it is removed (a timer, not transitionend, so it always goes). It never takes
 * a tap (pointer-events none, inert) and is hidden from assistive tech: the page
 * under it is the one that counts.
 */

import { ms } from '@/lib/motion';
import s from './States.module.css';

/** The session page is there: Session details past its loading state. */
export const CURTAIN_READY = '[data-session-details]:not([data-loading])';
/** How often the copy looks for the session page. */
export const CURTAIN_POLL_MS = 50;
/** The most the copy waits for it; then it goes anyway (a slow or failed load). */
export const CURTAIN_CAP_MS = 1500;
/** From the moment it goes until it is removed: the lift (wait + lift) or the fade. */
export const curtainOutMs = (lift) => (lift ? ms.curtainDelay + ms.curtain : ms.page);

/**
 * Lay a copy of `source` (the Booked panel) over the window and lift (or fade) it
 * once the session page is there. Returns a function that removes it at once.
 * @param {Element|null} source
 * @param {{ lift?: boolean, doc?: Document }} [o] lift false: reduced motion (a fade)
 */
export function carryBookedCurtain(source, { lift = true, doc = typeof document === 'undefined' ? null : document } = {}) {
  if (!source || !doc?.body) return () => {};
  const curtain = doc.createElement('div');
  curtain.className = s.curtain;
  curtain.setAttribute('data-k-skin', 'dec12'); // the panel's colours are the 12 Dec roles
  curtain.setAttribute('data-booked-curtain', 'waiting');
  curtain.setAttribute('aria-hidden', 'true');
  curtain.inert = true;
  curtain.appendChild(source.cloneNode(true));
  doc.body.appendChild(curtain);

  let timer = null;
  let waited = 0;
  const remove = () => { clearTimeout(timer); curtain.remove(); };
  const go = () => {
    curtain.getBoundingClientRect(); // the start is drawn before the change, so it transitions
    curtain.classList.add(lift ? s.lifting : s.fading);
    curtain.setAttribute('data-booked-curtain', lift ? 'lifting' : 'fading');
    timer = setTimeout(remove, curtainOutMs(lift));
  };
  const look = () => {
    waited += CURTAIN_POLL_MS;
    if (doc.querySelector(CURTAIN_READY) || waited >= CURTAIN_CAP_MS) go();
    else timer = setTimeout(look, CURTAIN_POLL_MS);
  };
  timer = setTimeout(look, CURTAIN_POLL_MS);
  return remove;
}

export default carryBookedCurtain;
