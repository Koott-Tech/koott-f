/**
 * Copy for /faq. Built-in content; the admin "Pages → FAQ" editor stores
 * changes under site-config `site_faq`, read on the server (lib/pageContent)
 * and laid over this field by field (faqFromStored).
 *
 * The questions are the home page FAQ (data/koottHomeContent.js → FAQ), listed
 * in its tab order, so the two pages never disagree. The two answers that name
 * the 24-hour window take the hours from lib/policy (B3, story 6.1): the words
 * are today's, word for word.
 */

import { CANCEL_WINDOW_HOURS } from '@/lib/policy';
import { FAQ } from './koottHomeContent';

const H = CANCEL_WINDOW_HOURS;

/** The two answers that name the window, with the hours from lib/policy. */
export const FAQ_WINDOW_ANSWERS = {
  'Can I reschedule or cancel?': `Yes. A session can be rescheduled at no cost up to ${H} hours before it starts. Inside ${H} hours the session cannot be rescheduled or refunded.`,
  'How do refunds work?': `Any payment can be refunded within 30 days, provided the session has not been booked within ${H} hours of its start time. See our refund policy for the detail.`,
};

export const FAQ_DEFAULTS = {
  intro: {
    title: 'Frequently Asked Questions',
    lead: 'Answers to common questions about Koott — booking, sessions, payments and privacy.',
  },
  items: Object.values(FAQ.groups)
    .flat()
    .map(({ q, a }) => ({ q, a: FAQ_WINDOW_ANSWERS[q] ?? a })),
};

const text = (v) => (typeof v === 'string' && v.trim() ? v.trim() : null);
const isObject = (v) => Boolean(v) && typeof v === 'object' && !Array.isArray(v);

/**
 * The page's copy: the published `site_faq` over FAQ_DEFAULTS, field by field.
 * The title and the intro line each fall back on their own; the questions are
 * the stored list when it holds at least one question with an answer (rows
 * missing either are left out), else today's.
 *
 * @param {object|null} stored  the editor's object (lib/pageContent), or null
 * @returns {{ intro: { title: string, lead: string }, items: { q: string, a: string }[] }}
 */
export function faqFromStored(stored) {
  if (!isObject(stored)) return FAQ_DEFAULTS;
  const intro = isObject(stored.intro) ? stored.intro : {};
  const items = Array.isArray(stored.items)
    ? stored.items.filter(isObject).map((it) => ({ q: text(it.q), a: text(it.a) })).filter((it) => it.q && it.a)
    : [];
  return {
    intro: {
      title: text(intro.title) ?? FAQ_DEFAULTS.intro.title,
      lead: text(intro.lead) ?? FAQ_DEFAULTS.intro.lead,
    },
    items: items.length ? items : FAQ_DEFAULTS.items,
  };
}

export default FAQ_DEFAULTS;
