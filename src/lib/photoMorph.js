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

/**
 * Open a profile with no wait (user, 19 Dec): on the tap itself, `show()` puts the
 * profile's skeleton over the list (TherapistCard's opening sheet) inside a view
 * transition, so the list cross-fades into it and the card's photo flies into the
 * skeleton's photo at once. When the real page arrives, its photo takes over from
 * the skeleton's in the same place (the page transition pairs them by name).
 * Without View Transitions or under reduced motion, `show()` just runs.
 */
export function openWithMorph(el, show) {
  const reduced = typeof window !== 'undefined' && window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;
  if (typeof document === 'undefined' || typeof document.startViewTransition !== 'function' || reduced || !el) {
    show();
    return;
  }
  document.querySelectorAll(`[${MARK}]`).forEach((n) => { n.style.viewTransitionName = ''; n.removeAttribute(MARK); });
  el.style.viewTransitionName = PHOTO_MORPH;
  document.startViewTransition(() => {
    // Only one element may carry the name once the sheet's skeleton (named) is in.
    el.style.viewTransitionName = '';
    show();
  });
}
