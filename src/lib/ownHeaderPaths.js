/**
 * Client pages whose phone design (Koott 2.0, Figma "Account · A · One page", "My
 * sessions", "Session details", "Refunds") starts with its own back button and no site
 * header — and the therapist profile, whose hero carries back and share. On a phone the
 * header stands down there; wider screens keep it, since the
 * designs are phone-only and the header carries the account menu on a laptop.
 */
const OWN_HEADER = [
  /^\/profile$/,
  /^\/profile\/(sessions|refunds|payments|reports|profile|packages)(\/|$)/,
  // Therapist profile (Figma 7858:80652): back and share sit in its own hero.
  /^\/service-page\/[^/]+\/?$/,
  /^\/book\/[^/]+\/?$/,
];

export const hasOwnPhoneHeader = (pathname = '') => OWN_HEADER.some((re) => re.test(pathname || ''));
