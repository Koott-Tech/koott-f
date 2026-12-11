/**
 * Koott's support contact, in one place (story 1.2, UX-16). Every page that
 * shows or links a support phone, WhatsApp number or email takes it from here;
 * a test greps src/ for any other support number.
 *
 * 86060 40400 is the number for now (Q5); OQ-9 confirms it before production.
 * The three phone numbers in structured data (app/layout.js, lib/seo.js) are
 * left as they are (epic Decision 2026-12-09) and are on the copy-review list.
 */

/** The number as people read it: "86060 40400". */
export const SUPPORT_PHONE = '86060 40400';
/** With the country code, for pages read abroad: "+91 86060 40400". */
export const SUPPORT_PHONE_INTL = `+91 ${SUPPORT_PHONE}`;
/** E.164 digits for tel: and wa.me: "918606040400". */
export const SUPPORT_PHONE_DIGITS = '918606040400';
/** tel: link. */
export const SUPPORT_TEL = `tel:+${SUPPORT_PHONE_DIGITS}`;
/** WhatsApp is the same number. */
export const SUPPORT_WHATSAPP = SUPPORT_PHONE_DIGITS;
/** The support email. */
export const SUPPORT_EMAIL = 'care@koott.in';
export const SUPPORT_MAILTO = `mailto:${SUPPORT_EMAIL}`;

/** https://wa.me/918606040400, with a prefilled message when given. */
export function whatsappUrl(text?: string): string {
  return `https://wa.me/${SUPPORT_WHATSAPP}${text ? `?text=${encodeURIComponent(text)}` : ''}`;
}

export const CONTACT = {
  phone: SUPPORT_PHONE,
  phoneIntl: SUPPORT_PHONE_INTL,
  phoneDigits: SUPPORT_PHONE_DIGITS,
  tel: SUPPORT_TEL,
  whatsapp: SUPPORT_WHATSAPP,
  email: SUPPORT_EMAIL,
  mailto: SUPPORT_MAILTO,
} as const;
