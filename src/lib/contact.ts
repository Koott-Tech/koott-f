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

/**
 * Operations' WhatsApp, for a change only the team can make (story 5.2's late step;
 * was ClientDashboard's OPS_WHATSAPP): NEXT_PUBLIC_OPERATIONS_WHATSAPP, digits only,
 * and the support number until it is set.
 */
export const OPERATIONS_WHATSAPP = String(process.env.NEXT_PUBLIC_OPERATIONS_WHATSAPP || '').replace(/\D/g, '') || SUPPORT_WHATSAPP;

/** https://wa.me/<Operations>, with a prefilled message when given. */
export function operationsWhatsappUrl(text?: string): string {
  return `https://wa.me/${OPERATIONS_WHATSAPP}${text ? `?text=${encodeURIComponent(text)}` : ''}`;
}

/**
 * The national Tele MANAS helpline, in the words /dashboard's "Find a specialist" said
 * it (ClientDashboard, deleted in 5.2; back under My sessions' empty state, H98). Not a
 * Koott number; on the copy-review list with the other crisis lines.
 */
export const TELE_MANAS_PHONE = '1800 891 4416';
/** tel: link, as ClientDashboard had it. */
export const TELE_MANAS_TEL = 'tel:18008914416';
/** The words before the number; the line ends with the number and a full stop. */
export const TELE_MANAS_LEAD = 'For emergency mental health support, please call the national Tele MANAS helpline at';

export const CONTACT = {
  phone: SUPPORT_PHONE,
  phoneIntl: SUPPORT_PHONE_INTL,
  phoneDigits: SUPPORT_PHONE_DIGITS,
  tel: SUPPORT_TEL,
  whatsapp: SUPPORT_WHATSAPP,
  email: SUPPORT_EMAIL,
  mailto: SUPPORT_MAILTO,
} as const;
