/**
 * The CMS service pages on the ServicePage template (story 7.2 requirements
 * 2-4): /assessments and /better-parenting (the indexes) and their CMS pages
 * /assessments/<slug> and /better-parenting/<slug>. Plain data in, a section
 * list out ({ sections: [{ kind, props, edit }] }), so the server routes and
 * the admin builders' previews draw the same page.
 *
 *   servicePageFromCms(row, { section, therapists, posts })   a CMS page (row: koott-b's assessments /
 *                                                              better_parenting row, or a builder's draft)
 *   serviceIndexOf(index, items)                              an index page, its published pages listed
 *   cmsRowOf(body)                                            GET /<section>/:slug's body → the row, or null
 *   publishedRows(body)                                       GET /<section>'s body → its published rows
 *
 * Words: every CMS word the old sections showed, mapped to the template's
 * sections (hero → hero; the assessment card, info cards and benefits →
 * text; how it works → steps; therapy types → text; videos → text with the
 * embeds; reviews → reviews; FAQ → faq; therapists → therapists). An empty
 * field leaves its section out. The few lines that are not the CMS's are
 * today's (the old sections' own words), named in CMS_COPY for the copy review.
 *
 * `edit` names the builder's editor a section opens (hero, therapists,
 * benefits, types, videos, reviews, info_cards, faqs), or null.
 */

import { LISTING } from '@/lib/servicePage/adapters';
import { normalizeImageUrl, normalizeImageUrlWithSize } from '@/lib/urlNormalizer';

export const CMS_SECTIONS = ['assessments', 'better-parenting'];

/** The old sections' own words, kept (copy review before production). */
export const CMS_COPY = {
  heroAction: 'Get started',
  therapistsTitle: 'Your journey to a happier, calmer home begins here.',
  more: 'View More',
  howTitle: "Start Your Child's Therapy Journey Towards a Happier, Calmer Home",
  how: [
    { title: "Tell Us What's Important", body: 'Choose what do you want to prioritize to get started.' },
    { title: 'Explore Your Matches', body: 'Choose a therapist for you and your child.' },
    { title: 'Schedule Your Visit', body: 'Choose your preferred slot & Get started as early as today.' },
    { title: 'Join Online Session', body: 'Join sessions on Google Meet from your comfort place.' },
  ],
  benefitsTitle: { assessments: 'Why this assessment?', 'better-parenting': 'Why this program?' },
  typesTitle: { assessments: 'What we evaluate', 'better-parenting': 'What we offer' },
  typesAction: 'Get started',
  typesHref: `${LISTING}?expertise=child-teen`,
  videosTitle: 'See More of What We Do',
  reviewsTitle: 'What parents say',
  teasersTitle: 'Parenting Tips & Child Mental Health Guidance for Everyday Life',
  faqTitle: 'Questions?',
  faqIntro: "We're here to help",
  /** The assessment card (AssessmentInfoCard), its words where the CMS has none. */
  card: {
    title: 'Assessment Overview',
    paragraphs: [
      'Our assessment package is designed to give you a clear understanding of your child’s emotional, behavioural, and learning needs.',
      'The first session will be taken by a Consultant Psychologist to understand your child’s background, concerns, and goals, and to plan the right set of assessments.',
      'The other three sessions will be taken by a Clinical Psychologist who will conduct detailed assessments and observations to explore your child’s strengths and areas that may need support.',
      'After the sessions, you’ll receive a detailed report along with clear guidance on the next steps for therapy, school, or home support.',
    ],
    action: 'Book Assessment Now',
  },
};

/** The assessment card's Google Form, unchanged (requirement 3). */
export const ASSESSMENT_FORM_URL = 'https://docs.google.com/forms/d/e/1FAIpQLSdz1l5_oKJq0SkAAzaw19hRPoooXVyt9Y3zSEAGBmG9_rKfgw/viewform?usp=header';

/** The free-assessment psychologist better-parenting pages never list (as before). */
export const ASSESSMENT_SPECIALIST_EMAIL = (process.env.NEXT_PUBLIC_FREE_ASSESSMENT_PSYCHOLOGIST_EMAIL || 'assessment.koott@gmail.com').toLowerCase();

/** The list less the assessment specialist; the whole list when that would leave none (as before). */
export function withoutAssessmentSpecialist(rows = []) {
  const kept = rows.filter((r) => String(r?.email || '').toLowerCase() !== ASSESSMENT_SPECIALIST_EMAIL);
  return kept.length ? kept : rows;
}

const text = (v) => (typeof v === 'string' ? v.trim() : '');
const list = (v) => (Array.isArray(v) ? v.filter(Boolean) : []);
const sec = (kind, props, edit = null, keep = true) => (keep ? { kind, props, edit } : null);
const compact = (xs) => xs.filter(Boolean);

/** "adhd-test" → "adhd test": the title when the CMS has none (as before). */
export const slugWords = (slug) => String(slug || '').replace(/[-_]/g, ' ');

/** A CMS page's row → its sections. `therapists` / `posts` are the server reads (null drops the section). */
export function servicePageFromCms(row, { section = 'assessments', therapists = null, posts = null } = {}) {
  const d = row || {};
  const assessment = section === 'assessments';
  const title = text(d.hero_title) || slugWords(d.slug) || (assessment ? 'Assessment' : 'Better Parenting');
  const hero = text(d.hero_image_url);
  const points = [d.hero_point_1, d.hero_point_2, d.hero_point_3].map(text).filter(Boolean);

  const benefits = list(d.benefits).filter((b) => text(b.title) || text(b.description));
  const types = list(d.types).filter((t) => text(t.title) || text(t.description));
  const videos = list(d.videos).map((v) => ({ url: text(v.url) || text(v.src), title: text(v.title), poster: text(v.thumbnailUrl) || text(v.poster) }))
    .filter((v) => v.url);
  const cards = list(d.info_cards).filter((c) => text(c.title) || text(c.description));
  const reviews = list(d.reviews).filter((r) => text(r.text)).map((r) => ({ quote: text(r.text), who: text(r.author) || text(r.name) }));
  const faqs = list(d.faqs).filter((f) => text(f.question)).slice(0, 8).map((f) => ({ q: text(f.question), a: text(f.answer) }));

  const card = CMS_COPY.card;
  // As AssessmentInfoCard: the CMS's description and sessions lines in place of the first two, the last two always.
  const cardParas = [text(d.assessment_card_description) || card.paragraphs[0], text(d.assessment_card_sessions_info) || card.paragraphs[1], ...card.paragraphs.slice(2)];

  return {
    sections: compact([
      sec('hero', {
        variant: 'city',
        title,
        subtitle: compact([text(d.hero_subtext), ...points, text(d.hero_cta_text)]),
        verifier: null,
        // The old hero's "Get started" opened the old match quiz (GuideModal); it now opens the listing (held).
        actions: [{ label: CMS_COPY.heroAction, href: LISTING, tone: 'dark' }],
        media: hero ? { kind: 'circle', src: normalizeImageUrlWithSize(hero, 600, 80), alt: '' } : null,
      }, 'hero'),
      // The assessment card (AssessmentInfoCard): the CMS's words where it has them, today's otherwise,
      // and the Google Form as today.
      assessment && sec('text', {
        title: text(d.assessment_card_title) || card.title,
        blocks: [
          ...cardParas.map((p) => ({ kind: 'p', text: p })),
          { kind: 'link', label: card.action, href: ASSESSMENT_FORM_URL, tone: 'dark', external: true },
        ],
      }),
      sec('therapists', {
        title: text(d.therapists_heading) || CMS_COPY.therapistsTitle,
        therapists,
        moreHref: LISTING,
        moreLabel: CMS_COPY.more,
      }, 'therapists', Boolean(therapists?.length)),
      sec('steps', { title: CMS_COPY.howTitle, steps: CMS_COPY.how }),
      sec('text', {
        title: text(d.benefits_title) || CMS_COPY.benefitsTitle[section],
        blocks: [{ kind: 'numbered', items: benefits.map((b) => ({ title: text(b.title), body: text(b.description) })) }],
      }, 'benefits', benefits.length > 0),
      sec('text', {
        title: text(d.types_title) || CMS_COPY.typesTitle[section],
        tone: 'warm',
        blocks: [
          { kind: 'darkList', items: types.map((t) => ({ title: text(t.title) || undefined, body: text(t.description) })) },
          { kind: 'link', label: text(d.types_button_text) || CMS_COPY.typesAction, href: CMS_COPY.typesHref, tone: 'dark' },
        ],
      }, 'types', types.length > 0),
      sec('text', {
        title: text(d.videos_heading) || CMS_COPY.videosTitle,
        subtitle: text(d.videos_subheading) || undefined,
        blocks: videos.map((v) => ({ kind: 'video', ...v, poster: v.poster ? normalizeImageUrl(v.poster) : undefined })),
      }, 'videos', videos.length > 0),
      sec('text', {
        'aria-label': cards.map((c) => text(c.title)).filter(Boolean)[0] || title,
        blocks: cards.flatMap((c) => compact([
          text(c.title) && { kind: 'h2', text: text(c.title) },
          text(c.description) && { kind: 'p', text: text(c.description) },
          text(c.cta) && { kind: 'link', label: text(c.cta), href: text(c.ctaLink) || text(c.link) || LISTING, tone: 'light' },
        ])),
      }, 'info_cards', cards.length > 0),
      sec('reviews', { title: text(d.reviews_heading) || CMS_COPY.reviewsTitle, items: reviews }, 'reviews', reviews.length > 0),
      sec('teasers', {
        title: CMS_COPY.teasersTitle,
        posts,
        more: { label: CMS_COPY.more, href: '/blog' },
      }, null, !assessment && d.blog_teaser_enabled !== false && Boolean(posts?.length)),
      sec('faq', { title: CMS_COPY.faqTitle, intro: CMS_COPY.faqIntro, items: faqs }, 'faqs', faqs.length > 0),
    ]),
  };
}

/**
 * An index page (/assessments, /better-parenting) with today's words, and its
 * published pages (null: the list did not load, and its section is left out).
 *
 *   index: { section, eyebrow, title, lead, points: [{ title, body }], steps: ['…'], cta: { label, href },
 *            secondary: { label, href }, stepsTitle, listLabel }
 */
export function serviceIndexOf(index, items = null) {
  const rows = (items || []).filter((r) => r?.slug).map((r) => ({
    href: `/${index.section}/${r.slug}`,
    label: text(r.hero_title) || text(r.title) || text(r.name) || r.slug,
  }));
  return {
    sections: compact([
      // The condition hero: the eyebrow over the h1 and two pills side by side (the city hero has room for one).
      sec('hero', {
        variant: 'condition',
        eyebrow: index.eyebrow,
        title: index.title,
        subtitle: index.lead,
        verifier: null,
        actions: compact([
          index.cta && { label: index.cta.label, href: index.cta.href, tone: 'dark' },
          index.secondary && { label: index.secondary.label, href: index.secondary.href, tone: 'light' },
        ]),
      }),
      sec('shapeCards', { items: index.points, 'aria-label': index.title }, null, list(index.points).length > 0),
      sec('text', {
        title: index.stepsTitle,
        blocks: [{ kind: 'numbered', items: list(index.steps).map((body) => ({ body })) }],
      }, null, list(index.steps).length > 0),
      sec('text', {
        title: index.listLabel,
        blocks: [{ kind: 'rows', items: rows, label: index.listLabel }],
      }, null, rows.length > 0),
    ]),
  };
}

/** GET /<section>/:slug's body → the page row (koott-b: { success, data }), or null. */
export function cmsRowOf(json) {
  if (!json || typeof json !== 'object' || json.success === false) return null;
  const payload = json.data ?? json.message ?? json.assessment ?? json.page ?? json.result ?? json;
  if (!payload || typeof payload !== 'object' || Array.isArray(payload)) return null;
  const inner = payload.assessment || payload.page;
  const row = inner && typeof inner === 'object' && !Array.isArray(inner) ? inner : payload;
  return row.slug || row.hero_title ? row : null;
}

/** GET /<section>'s body → its rows with a slug that are not drafts (as ServiceLanding kept them). */
export function publishedRows(json) {
  const d = json?.data ?? json?.message ?? json;
  const rows = Array.isArray(d) ? d : (d?.assessments || d?.pages || d?.items || []);
  return rows.filter((r) => r && r.slug && r.status !== 'draft');
}
