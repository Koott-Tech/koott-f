/**
 * Home's words and lists (D2.1/D2.5 top, D2.4 below the list; Figma 10699:12890 with the 18 Dec SEO
 * doc, which wins on text, headings and order). Plain data and small pure
 * helpers, so the tests read them without rendering the page.
 *
 * COPY REVIEW: every value marked `copy review` below is a claim that has to be
 * checked (and proven, for the logos) before production; see decisions.md
 * "Copy review additions".
 */

import { CANCELLATION_RULE, CANCEL_WINDOW_HOURS, REFUND_RULE } from '@/lib/policy';
import { SITE_PAGES } from '@/components/site/sitePages';
import { listingHref } from '@/lib/filters/listingUrl';
import { CHILD_TEEN } from '@/lib/filters/childTeen';
import { inr } from '@/lib/format';
import { FAQ } from '@/data/koottHomeContent';
import { FAQ_WINDOW_ANSWERS } from '@/data/faqContent';

/** The hero's first line, in turn (H1b; D11.2 folds each one in and out with
    FoldText). The first is the one the server draws and the one reduced motion
    starts on. */
export const HERO_LINES = [
  'Stress less',
  'Feel less anxious',
  'Improve relationships',
  'Sleep better',
  'Find your calm',
];
/** The hero's second line, under the turning one. */
export const HERO_TAIL = 'with koott';
/** The fold's timing (s; FoldText props, D11.2): each phrase folds in letter by
    letter, holds, blurs and dims, then folds out before the next. */
export const HERO_FOLD = { duration: 0.7, stagger: 0.035, hold: 2.2, blurIn: 6, blurOut: 4, dimTo: 0.3 };
/** Figma's five-dot pager under the hero card is hidden (Figma hides it too;
    the user, 19 Dec: it marks image slides that don't exist yet). true draws it again. */
export const SHOW_HERO_PAGER = false;

/** The page's one h1 (H1). D11.2: Figma's tag text, which the user chose over the SEO doc's "… in Malayalam". */
export const HOME_H1 = 'Kerala’s First Online Counselling Platform'; // Figma 10756:18326 (D11.2). copy review: "Kerala's First"
/** The therapist list's h2 (H1). */
export const HOME_LIST_H2 = 'Find your Malayali psychologist';

/** The list's search pill hint (F3; was homeChips.js until the filter was shared, D2.6). */
export const SEARCH_HINT = 'Search for therapists… concerns… conditions…';

/** The laptop hero's search and quick picks (D10.3; Figma 10759:5634 in 10759:5602). */
export const HERO_SEARCH = {
  hint: 'Search “anxiety”',
  action: 'Search',
  popular: 'Popular',
  quick: ['Anxiety', 'Stress', 'Couple Therapist', 'Sleep'],
};

/** The next line's index, wrapping round. */
export const nextLine = (i, count = HERO_LINES.length) => (count > 0 ? (i + 1) % count : 0);

/**
 * The page's numbers, in one list (D2.1, D2.5). `where` says which block draws
 * it: 'badges' the trust badges under the hero (Figma 10699:14615; the SEO doc's
 * hero items iii–iv), 'trust' in "Why people trust Koott" (Figma 10640:9656).
 * A badge's `label` is drawn on two lines, split at its first space; `icon`
 * draws Figma's award badge in place of a number. Every number is a copy review item.
 */
export const HOME_STATS = [
  { id: 'experts', where: 'badges', icon: 'award', label: 'Expert Clinicians' },
  { id: 'lives', where: 'badges', value: '1M+', label: 'Lives impacted' }, // copy review: the SEO doc's "1 Million+"
  { id: 'sessions', where: 'badges', value: '46k+', label: 'Sessions completed' }, // copy review: the SEO doc's 46k+ (Figma draws 32k+)
  { id: 'easy', where: 'trust', value: '92%', tag: 'Felt Easy', label: 'Opened up in first session' }, // copy review
  { id: 'rating', where: 'trust', value: '4.8/5', mark: 'google', label: 'Google Rating' }, // copy review
];

/** A badge label's two lines: up to its first space, then the rest. */
export const badgeLines = (label) => {
  const at = String(label).indexOf(' ');
  return at < 0 ? [String(label)] : [label.slice(0, at), label.slice(at + 1)];
};

/** The stats one block draws, in list order. */
export const statsFor = (where, stats = HOME_STATS) => stats.filter((st) => st.where === where);

/**
 * "Recognised by" (H7; Figma 10699:13757, the SEO doc's order). A logo is shown
 * only once it is `approved`: written proof of the recognition has been seen in
 * the copy review. Until then every flag stays false and the section is not
 * drawn. `src` is a file under public/; `mark` draws Figma's shield and a word
 * instead (HIPAA, DPDP); `w`/`h` are the drawn logo's size inside its 120×52 box.
 */
// D11.6: the user asked for the section on the demo, so all six show; each stays
// on the copy review list (written proof) before production.
export const RECOGNISED_LOGOS = [
  { id: 'ksum', name: 'Kerala Startup Mission (KSUM)', src: '/design/home4/logos/ksum.svg', w: 86, h: 48, approved: true }, // copy review
  { id: 'startup-india', name: 'Startup India (DPIIT)', src: '/design/home4/logos/startup-india.png', w: 120, h: 52, approved: true }, // copy review
  { id: 'rci', name: 'RCI (Rehabilitation Council of India)', src: '/design/home4/logos/rci.png', w: 120, h: 52, approved: true }, // copy review
  { id: 'nimhans', name: 'NIMHANS', src: '/design/home4/logos/nimhans.png', w: 120, h: 52, approved: true }, // copy review
  { id: 'hipaa', name: 'HIPAA', mark: 'HIPAA', approved: true }, // copy review
  { id: 'dpdp', name: 'DPDP', mark: 'DPDP Act', approved: true }, // copy review
];

/** The logos the page may show: approved ones only, in list order. */
export const shownLogos = (logos = RECOGNISED_LOGOS) => logos.filter((l) => l.approved === true);

/* ─────────────── below the therapist list (D2.4; Figma 10639:9591, SEO doc order) ─────────────── */

/**
 * The refund promise Figma puts between the 3rd and 4th therapist card
 * (10699:13192 in the confirmed frame 10699:12890). The hours come from lib/policy.
 */
export const PROMISE = { title: '100% refund. Koott promise.', note: `Full refund with ${CANCEL_WINDOW_HOURS} hrs notice.` }; // Figma 10707:11887; copy review: "100% refund"
/** The phone's two promises (31 Dec, Figma 11098:16618), in order, and how long each shows. copy review: "100% refund" */
export const PROMISES = [
  { id: 'private', title: 'Private, always', note: 'Only you and your therapist.' },
  { id: 'refund', title: '100% refund', note: `Cancel up to ${CANCEL_WINDOW_HOURS} hours before.` },
];
export const PROMISE_TURN_MS = 5000;
/** The promise goes after this many therapist cards (or after the last, in a shorter list). */
export const PROMISE_AFTER = 3;
/** Index of the therapist card the promise follows; -1 when there are no cards. */
export const promiseIndex = (count, after = PROMISE_AFTER) => (count > 0 ? Math.min(after, count) - 1 : -1);

/**
 * The WhatsApp band (Figma "Media card" 10707:12493). D11.6: Figma's words win,
 * "Not sure, who to choose?" with its comma (the SEO doc had none). copy review.
 */
export const WHATSAPP_BAND = {
  eyebrow: 'Not sure, who to choose?',
  before: 'Ask our ',
  highlight: 'care team',
  after: ' on',
  brand: 'WhatsApp.',
  action: 'Let’s chat',
  message: 'Hi Koott, I am not sure which therapist to choose.',
};

/**
 * Our Services (Figma 10647:11236; the SEO doc's item f): eight cards in Figma's
 * order. `key` is the service's key in GET /public/services/prices (D0.2);
 * `page` its SITE_PAGES entry (the footer's Services column). While that page is
 * not live (D6.4) the card opens the therapist listing, narrowed where the
 * listing has a filter for it (`fallback`).
 */
export const SERVICES_HEAD = {
  title: 'Our Services',
  lead: 'A complete range of evidence-based support for your mental well-being',
};
export const SERVICES = [
  { key: 'individual', name: 'Individual Therapy', page: 'individualTherapy', icon: 'individual' },
  { key: 'couple', name: 'Couple Therapy', page: 'coupleTherapy', icon: 'couple' },
  { key: 'sexual', name: 'Sexual Health Support', page: 'sexualCare', icon: 'sexual-health' },
  { key: 'psychiatry', name: 'Psychiatry', page: 'psychiatryCare', icon: 'psychiatry', fallback: { query: 'Psychiatrist' } },
  { key: 'child', name: 'Child & Teen Counselling', page: 'childTeenCare', icon: 'child-and-teen', fallback: { selection: { expertise: [CHILD_TEEN] } } },
  { key: 'parenting', name: 'Parenting Support', page: 'parentingSupport', icon: 'parenting', fallback: { selection: { expertise: [CHILD_TEEN] } } },
  { key: 'elderly', name: 'Elderly Care', page: 'elderlyCare', icon: 'elderly-care' },
  { key: 'assessment', name: 'Psychological Assessments', page: 'assessments', icon: 'assessment', more: 'Learn more' },
];

/** Where a service card goes: its page once live, else the listing (filtered when it can be). */
export function serviceHref(service, pages = SITE_PAGES) {
  const p = pages[service.page];
  if (p && p.live) return p.href;
  const f = service.fallback || {};
  return listingHref(f.selection || {}, f.query || '');
}

/**
 * "From ₹1,299" for a price in rupees, or null (no "From" line) when the price
 * is missing, not a number or not above 0 — nobody offers the service yet.
 */
export function fromPrice(rupees) {
  const n = typeof rupees === 'number' ? rupees : Number.NaN;
  return Number.isFinite(n) && n > 0 ? inr(Math.round(n)) : null;
}

/** "Your first session, step by step" (Figma 10647:11108; the SEO doc's "How it works"). */
export const FIRST_SESSION = {
  title: ['Your first session,', 'step by step'],
  lead: 'You don’t need the right words. Your therapist leads, and you set the pace.',
  steps: [
    { when: 'Before', what: 'Pick a time that suits you' },
    { when: 'During · about 50 minutes', what: 'Talk about what brought you here' }, // copy review: 50 vs 60 minutes
    { when: 'After', what: 'Leave with a plan' },
  ],
  action: 'Book your first session',
};

/** The About card (Figma 10644:10990; the SEO doc's item j). */
export const ABOUT_CARD = {
  eyebrow: 'New to Koott?',
  title: ['Get to know us', 'and our team.'],
  action: 'About us',
  caption: 'Team Koott',
};

/** Latest articles (Figma 10641:9681; the SEO doc's item k). */
export const ARTICLES = { title: 'Latest articles', seeAll: 'See all', read: 'Read article', count: 3 };

/**
 * The FAQ (Figma 10641:9711; the SEO doc's item m, "add category"): the FAQ
 * page's own questions (data/koottHomeContent FAQ, the same source /faq lists)
 * under its category chips. The two answers that name the 24-hour window are
 * worded from lib/policy: "Can I reschedule or cancel?" says the rule in the
 * policy's own sentences (Decision 2026-12-11), "How do refunds work?" is
 * /faq's answer.
 */
export const FAQ_TITLE = ['Questions before', 'you start'];
export const RESCHEDULE_ANSWER = `Yes. Move or cancel a session from your account. ${CANCELLATION_RULE} ${REFUND_RULE} Closer to the time, our care team settles it with you.`;

/** → [{ id, label, items: [{ q, a }] }], in the chips' order; categories with no questions are left out. */
export function homeFaqGroups(faq = FAQ) {
  const tabs = Array.isArray(faq?.tabs) ? faq.tabs : [];
  return tabs
    .map((label) => ({
      id: String(label).toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, ''),
      label,
      items: (faq.groups?.[label] || []).map(({ q, a }) => ({
        q,
        a: q === 'Can I reschedule or cancel?' ? RESCHEDULE_ANSWER : (FAQ_WINDOW_ANSWERS[q] ?? a),
      })),
    }))
    .filter((g) => g.items.length > 0);
}

/** The closing card (Figma 10641:9744; the SEO doc's item n). */
export const HOME_CTA = {
  title: ['Take the first', 'step today'],
  body: 'Talk to a licensed Malayali therapist and start feeling calmer.', // copy review: "licensed"
  action: 'Book a session',
};
