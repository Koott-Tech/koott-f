/**
 * The therapist's photo flies from the card into the profile (user, 19 Dec: going
 * into a profile "should be a smooth animation"). A shared-element view transition:
 * the profile's photo always carries PHOTO_MORPH (set inline in TherapistProfile.jsx,
 * and in its skeleton; a CSS module would rename it), and the card's portrait takes the same name only for
 * the click that opens that profile, so exactly one element on each side has it.
 * The flight itself is styled in app/motion.css (::view-transition-group(k-therapist-photo)).
 *
 * Does nothing without View Transitions or under reduced motion; the name is
 * cleared again shortly after, so returning to the list never leaves two named.
 */
export const PHOTO_MORPH = 'k-therapist-photo';
const MARK = 'data-k-photo-morph';

export function morphPhotoFrom(el) {
  if (typeof document === 'undefined' || !el || typeof document.startViewTransition !== 'function') return;
  if (window.matchMedia?.('(prefers-reduced-motion: reduce)').matches) return;
  document.querySelectorAll(`[${MARK}]`).forEach((n) => { n.style.viewTransitionName = ''; n.removeAttribute(MARK); });
  el.style.viewTransitionName = PHOTO_MORPH;
  el.setAttribute(MARK, '');
  window.setTimeout(() => { el.style.viewTransitionName = ''; el.removeAttribute(MARK); }, 1600);
}
