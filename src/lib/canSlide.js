/**
 * canSlide (D7b, MO2 gap 19): whether react-aria's SelectionIndicator can run
 * here. It slides with the Web Animations API (Element#getAnimations), which
 * every browser has and the server render is assumed to have, so the server
 * and the browser draw the same markup. Only test DOMs without it (jsdom) leave
 * the indicator out, rather than throw.
 */
export function canSlide(ElementCtor = typeof Element === 'undefined' ? undefined : Element) {
  if (ElementCtor === undefined) return true;
  return typeof ElementCtor.prototype?.getAnimations === 'function';
}

export default canSlide;
