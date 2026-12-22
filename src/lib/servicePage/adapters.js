/**
 * Page data → the ServicePage's section list (story 7.1). Three adapters, one
 * per kind of page; each returns { sections: [{ kind, props }] } in the order
 * the 12 Dec Figma draws, and a section whose data is missing is left out
 * (no heading above nothing). The list is plain data, so the 7.2 builders can
 * render it on the client too.
 *
 *   servicePageOf(row, { therapists, posts })    a condition page (data/conditions), frame 10346:7579
 *   locationPageOf(page, layout, { therapists }) a city page with its own layout (data/locationLayouts):
 *                                                Kochi 10348:7507, Dubai 10367:7658
 *   simplePageOf(page, { therapists })           every other ported page (data/koottStaticPages);
 *                                                the other city pages take the location template's
 *                                                "Conditions We Treat" and "Meet Our Psychologists"
 *                                                (marketing Dubai 10459:8025, D6.3)
 *
 * `therapists` and `posts` are the server reads (lib/servicePageData): null
 * when they failed, and the section that shows them is dropped.
 *
 * Words are the pages' own (H30). The few the frames add (band lines, "FAQ’s",
 * "View More") are named in FRAME_COPY so the copy review sees them in one place.
 */

import { CONDITION_MENU } from '@/data/conditions/menu';
import { concernHref } from '@/lib/filters/listingUrl';
import { whatsappUrl } from '@/lib/contact';
import { SITE_PAGES } from '@/components/site/sitePages';

export const LISTING = '/book-malayali-psychologists';

/** Lines the 12 Dec frames draw that no page's data has (copy review before production). */
export const FRAME_COPY = {
  ctaBandTitle: 'All i wanted was a bit of emotional acceptance',
  teasersTitle: 'Confused, how to start?',
  faqTitle: 'FAQ’s',
  more: 'View More',
  closingTitle: 'We have supported over 1 million lives, with 4.9 star reviews',
  closingAction: 'Book Now',
  cityClosing: ['If you think you need help!', 'Koott is here drop us a whatsapp.'],
  cityClosingAction: 'Chat',
  cityBandAction: 'Book a Session',
};

/**
 * D6.3: the lines the location template (marketing Dubai 10459:8025) draws
 * around data the city pages' own copy lacks. Frame copy, word for word.
 * // copy review: every line here goes to the copy review before production.
 */
export const LOCATION_COPY = {
  conditionsTitle: 'Conditions We Treat', // copy review
  conditionsSubtitle: 'Professional support for a wide range of emotional, behavioural and relationship concerns.', // copy review
  conditionsMore: 'and more', // copy review
  therapistsTitle: 'Meet Our Psychologists', // copy review
  therapistsSubtitle: 'Qualified and experienced Malayali professionals supporting you from wherever you are.', // copy review
  therapistsMore: 'See all therapists', // copy review
};

/**
 * The frame's condition chips, each sent to the live condition page that
 * covers it (data/conditions; "Relationship Issues" → the couples page, as
 * data/concernTargets sends "relationships"). The labels are the frame's.
 * // copy review: the labels and their targets.
 */
export const CITY_CONDITIONS = [
  { label: 'Anxiety', href: '/anxiety-treatment' },
  { label: 'Depression', href: '/depression-treatment' },
  { label: 'Stress & Burnout', href: '/burnout-recovery' },
  { label: 'Panic Attacks', href: '/panic-attack-treatment' },
  { label: 'Relationship Issues', href: '/online-couples-therapy' },
  { label: 'Sleep Issues', href: '/sleep-disorder-treatment' },
  { label: 'Addiction', href: '/addiction-treatment' },
  { label: 'Mood Disorders', href: '/mood-disorder-treatment' },
  { label: 'ADHD (Adults)', href: '/adhd-treatment' },
];

/** "and more": the conditions hub, while it is live (components/site/sitePages). */
const conditionsMore = () => (SITE_PAGES.conditions?.live
  ? { label: LOCATION_COPY.conditionsMore, href: SITE_PAGES.conditions.href }
  : null);

/** Today's closing band on the ported pages (StaticPageTemplate), kept. */
export const SIMPLE_CLOSING = 'Talk to a licensed Malayali psychologist who understands your language and context.';
export const SIMPLE_CLOSING_ACTION = 'View Therapists';
/** Today's hero button on the ported pages. Figma draws "Find my therapist" (held, H108). */
export const SIMPLE_HERO_ACTION = 'Book Now';

/** The verifier the city frames draw (a placeholder, as the plan holds). */
export const CITY_VERIFIER = { name: 'Shuhaima Hanna Katti', role: 'Health Psychologist', photo: '/design/service/verifier.webp' };

const ACRONYMS = new Set(['OCD', 'ADHD', 'PTSD', 'LGBTQ+']);
/** "PANIC ATTACKS" → "Panic Attacks"; acronyms stay. */
export function menuLabel(label) {
  return String(label || '').split(' ').map((w) => (ACRONYMS.has(w) ? w : w.charAt(0) + w.slice(1).toLowerCase())).join(' ');
}

/** The header menu's group and item for a condition slug → [{ label }, { label }], or null. */
export function breadcrumbOf(slug, menu = CONDITION_MENU) {
  for (const g of menu || []) {
    const items = [...(g.items || []), ...(g.groups || []).flatMap((s) => s.items || [])];
    const hit = items.find((i) => i.slug === slug);
    if (hit) return [{ label: menuLabel(g.label) }, { label: menuLabel(hit.label) }];
  }
  return null;
}

/** "All the content below is verified by experienced health psychologist, Shuhaima Hanna Katti." → { name, role }. */
export function verifierOf(sentence) {
  const s = String(sentence || '').trim().replace(/\.$/, '');
  if (!s) return null;
  const name = s.includes(',') ? s.slice(s.lastIndexOf(',') + 1).trim() : '';
  const role = (s.match(/(?:experienced\s+)?(\w+\s+psychologist)\b/i)?.[1] || '').trim()
    .replace(/\b\w/g, (c) => c.toUpperCase());
  return name ? { name, role: role || undefined, photo: '/design/service/verifier.webp' } : null;
}

/** "First sentence. The rest." → [first, rest]. */
export function splitFirstSentence(text) {
  const s = String(text || '').trim();
  const m = s.match(/^(.+?[.!?])\s+(\S[\s\S]*)$/);
  return m ? [m[1], m[2]] : [s, ''];
}

const present = (v) => (Array.isArray(v) ? v.length > 0 : Boolean(v));
const sec = (kind, props, keep = true) => (keep ? { kind, props } : null);
const compact = (list) => list.filter(Boolean);

/* ── Condition pages ──────────────────────────────────────────────────── */

export function servicePageOf(row, { therapists = null, posts = null } = {}) {
  const c = row?.content || {};
  const slug = row?.slug;
  const hero = c.hero || {};
  const find = concernHref(slug);
  const reviews = (c.reviews?.items || []).filter((r) => r?.quote).map((r) => ({
    quote: r.quote,
    who: [r.name, r.age].filter(Boolean).join(', '),
  }));
  const [skyTitle, skyText] = splitFirstSentence(c.midCta?.text);
  const bookTitle = c.bookBand?.title || c.bookBand?.text;
  const helps = c.therapyHelps || {};

  return {
    sections: compact([
      sec('hero', {
        variant: 'condition',
        breadcrumb: breadcrumbOf(slug),
        eyebrow: hero.eyebrow,
        title: hero.title,
        subtitle: hero.subtitle,
        verifier: verifierOf(hero.verifiedBy),
        actions: compact([
          hero.primaryCta?.href && { label: hero.primaryCta.label, href: hero.primaryCta.href, tone: 'dark' },
          hero.secondaryCta?.href && { label: hero.secondaryCta.label, href: hero.secondaryCta.href, tone: 'light', external: /^https?:/.test(hero.secondaryCta.href) },
        ]),
        media: { kind: 'video', src: '/design/service/video.webp', title: hero.mediaLabel || hero.title },
      }, present(hero.title)),
      sec('stats', { items: c.stats }, present(c.stats)),
      sec('therapists', {
        eyebrow: c.therapists?.eyebrow,
        title: c.therapists?.title,
        therapists,
        moreHref: find,
        moreLabel: FRAME_COPY.more,
      }, present(therapists) && present(c.therapists?.title)),
      sec('steps', {
        title: c.howItWorks?.title,
        subtitle: c.howItWorks?.subtitle,
        video: { src: '/design/service/video-how.webp', title: c.howItWorks?.title },
        steps: c.howItWorks?.steps,
      }, present(c.howItWorks?.steps)),
      sec('shapeCards', { title: c.why?.title, subtitle: c.why?.subtitle, items: c.why?.items }, present(c.why?.items)),
      sec('plans', { title: c.plans?.title, subtitle: c.plans?.subtitle, items: c.plans?.items }, present(c.plans?.items)),
      sec('reviews', { eyebrow: c.reviews?.eyebrow, title: c.reviews?.title, items: reviews }, present(reviews)),
      sec('band', {
        tone: 'lime', title: FRAME_COPY.ctaBandTitle, text: c.ctaBand?.text, action: c.ctaBand?.cta,
      }, present(c.ctaBand?.text) || present(c.ctaBand?.cta)),
      sec('text', {
        title: c.about?.title,
        blocks: (c.about?.paragraphs || []).map((text) => ({ kind: 'p', text })),
      }, present(c.about?.title) || present(c.about?.paragraphs)),
      sec('shapeCards', { items: c.about?.pillars, 'aria-label': c.about?.title }, present(c.about?.pillars)),
      sec('checklist', {
        title: c.symptoms?.title,
        subtitle: c.symptoms?.subtitle,
        items: c.symptoms?.items,
        result: c.symptoms?.result,
        crisis: Boolean(c.symptoms?.crisis),
        bookHref: hero.primaryCta?.href || LISTING,
      }, present(c.symptoms?.items)),
      sec('band', { tone: 'sky', title: skyTitle, text: skyText, action: c.midCta?.cta }, present(c.midCta?.text)),
      sec('text', {
        title: c.seekHelp?.title,
        blocks: compact([
          c.seekHelp?.subtitle && { kind: 'p', text: c.seekHelp.subtitle },
          present(c.seekHelp?.items) && { kind: 'numbered', items: c.seekHelp.items },
        ]),
      }, present(c.seekHelp?.items)),
      sec('band', {
        tone: 'lime',
        title: bookTitle,
        text: c.bookBand?.text && c.bookBand.text !== bookTitle ? c.bookBand.text : null,
        action: c.bookBand?.cta,
      }, present(bookTitle)),
      sec('shapeCards', { title: c.types?.title, subtitle: c.types?.subtitle, items: c.types?.items }, present(c.types?.items)),
      sec('text', {
        title: helps.title,
        blocks: compact([
          helps.subtitle && { kind: 'p', text: helps.subtitle },
          present(helps.items) && { kind: 'darkList', items: helps.items },
          // The teasers carry the final line; without them it stays here.
          !present(posts) && c.finalCta?.text && { kind: 'p', text: c.finalCta.text },
          // The frame repeats the lime band's line here as the pull quote (10347:8020).
          c.ctaBand?.text && { kind: 'quote', text: c.ctaBand.text, size: 'lg' },
          c.finalCta?.cta && { kind: 'link', label: c.finalCta.cta.label, href: find, tone: 'dark' },
        ]),
      }, present(helps.items) || present(c.finalCta?.cta)),
      sec('teasers', {
        title: FRAME_COPY.teasersTitle,
        subtitle: c.finalCta?.text,
        posts,
        more: { label: FRAME_COPY.more, href: '/blog' },
      }, present(posts)),
      sec('faq', { title: c.faqsTitle || FRAME_COPY.faqTitle, items: (c.faqs || []).filter((f) => f?.q) }, present(c.faqs)),
      sec('band', {
        tone: 'dark',
        title: FRAME_COPY.closingTitle,
        action: { label: FRAME_COPY.closingAction, href: hero.primaryCta?.href || LISTING },
      }),
    ]),
  };
}

/* ── Ported pages (data/koottStaticPages) ─────────────────────────────── */

/** Scraped text that is not the page's: the video player's hint and a booking widget's slot lines. */
export const JUNK = [
  /^To play, press and hold the enter key\. To stop, release the enter key\.$/,
  /^(Today|Tomorrow|[A-Z][a-z]+ \d{1,2})( \(\d{2}:\d{2}\))+$/,
];
export const isJunk = (s) => JUNK.some((re) => re.test(String(s || '').trim()));

/**
 * "Title: body" or "Title- body" (the Dubai benefits) → { title, body }, else null
 * (the title keeps its colon, as the frames draw it).
 * The title is short, starts in capitals and does not end a sentence.
 */
export function splitTitled(s) {
  const m = String(s || '').match(/^([A-Z0-9][^:.!?]{1,70}?)(:|(?<=\S)-)\s+(\S[\s\S]*)$/);
  // The frames keep a colon on the title ("Individual Counseling:") and drop a dash.
  return m ? { title: `${m[1].trim()}${m[2] === ':' ? ':' : ''}`, body: m[3].trim() } : null;
}

/** Paragraphs → blocks: runs of two or more "Title: body" lines become a numbered list. */
export function paraBlocks(paras = []) {
  const out = [];
  let run = [];
  const flush = () => {
    if (run.length >= 2) out.push({ kind: 'numbered', items: run.map(splitTitled) });
    else run.forEach((text) => out.push({ kind: 'p', text }));
    run = [];
  };
  for (const p of paras) {
    if (splitTitled(p)) { run.push(p); continue; }
    flush();
    out.push({ kind: 'p', text: p });
  }
  flush();
  return out;
}

/** A scraped card → blocks: a list when it has items, a quote card when it has a line, else a sub-heading. */
export function cardBlocks(card) {
  const body = isJunk(card.body) ? '' : (card.body || '').trim();
  const items = (card.items || []).filter((i) => i && !isJunk(i));
  if (items.length) {
    return [{ kind: 'darkList', title: card.title, intro: body || undefined, items: items.map((i) => splitTitled(i) || { body: i }) }];
  }
  if (body) return [{ kind: 'quote', title: card.title, text: body }];
  return card.title ? [{ kind: 'h3', text: card.title }] : [];
}

/**
 * The page's sections less the repeats (the scrape keeps a phone and a desktop copy) and junk.
 * A section with its own blocks (story 8.2: ServicePage's block kinds, in live's order) is kept as written.
 */
export function cleanSections(sections = []) {
  const seen = new Set();
  const out = [];
  for (const entry of sections) {
    // { story: null }: a section kept back until its words are settled. Nothing of it is drawn.
    const s = 'story' in entry ? entry.story : entry;
    if (!s) continue;
    if (s.blocks || s.faq || s.therapists) { out.push({ ...s, blocks: s.blocks || [] }); continue; }
    const paras = (s.paras || []).filter((p) => p && !isJunk(p) && !seen.has(`p:${p}`));
    const cards = (s.cards || []).filter((c) => !seen.has(`c:${JSON.stringify(c)}`));
    paras.forEach((p) => seen.add(`p:${p}`));
    cards.forEach((c) => seen.add(`c:${JSON.stringify(c)}`));
    const cardsWithText = cards.filter((c) => cardBlocks(c).length);
    // A heading is kept once, even when the scrape left nothing under it (it led into a video).
    const heading = s.heading && !seen.has(`h:${s.heading}`) ? s.heading : '';
    if (s.heading) seen.add(`h:${s.heading}`);
    if (!paras.length && !cardsWithText.length && !heading) continue;
    out.push({ heading, paras, cards: cardsWithText });
  }
  return out;
}

const cityHero = (page, { photo, subtitle, verifier = CITY_VERIFIER } = {}) => sec('hero', {
  variant: 'city',
  eyebrow: page.eyebrow,
  title: page.title,
  subtitle: subtitle ?? (page.lines ? [page.intro, ...page.lines] : page.intro),
  verifier,
  actions: page.actions || [{ label: SIMPLE_HERO_ACTION, href: LISTING, tone: 'dark' }],
  media: photo ? { kind: 'circle', src: photo, alt: '' } : null,
});

const cityClosing = () => sec('band', {
  tone: 'dark',
  title: FRAME_COPY.cityClosing,
  action: { label: FRAME_COPY.cityClosingAction, href: whatsappUrl(), external: true },
});

/**
 * Every ported page without its own layout: the hero, each section as text,
 * the closing band. A city page (D6.3) follows the location template's order
 * (10459:8025): its first section, "Conditions We Treat", the rest of its
 * sections, "Meet Our Psychologists" (dropped when the read failed or was not
 * made), then the WhatsApp band. The template's other parts (breadcrumb,
 * promises, services with prices, steps, pricing, reviews, posts, FAQ) have
 * no data on these pages and are left out.
 *
 * The pages added in story 8.2 say more of what koott.in draws: `eyebrow`, `lines`
 * (under the intro) and `actions` for the hero, and sections of three more kinds:
 * { heading, id?, blocks } (no heading: `label` names it for a screen reader), { heading, faq: [{ q, a }] } and { heading, therapists: true }.
 */
export function simplePageOf(page, { therapists = null } = {}) {
  if (!page) return { sections: [] };
  const city = page.group === 'LOCATION';
  const text = (s, i) => sec('text', {
    id: s.id,
    title: s.heading || undefined,
    tone: i % 2 ? 'warm' : undefined,
    'aria-label': s.heading ? undefined : s.label || page.title,
    blocks: s.blocks || [...paraBlocks(s.paras), ...s.cards.flatMap(cardBlocks)],
  });
  // A therapists section goes when the read failed, its heading with it.
  const draw = (s, i) => {
    if (s.faq) return sec('faq', { title: s.heading, items: s.faq });
    if (s.therapists) return sec('therapists', { title: s.heading, subtitle: s.subtitle, therapists, moreHref: LISTING }, present(therapists));
    return text(s, i);
  };
  const body = compact(cleanSections(page.sections).map(draw));
  const [first, ...rest] = body;
  return {
    sections: compact([
      cityHero(page, { verifier: city ? CITY_VERIFIER : null }),
      ...(city ? [
        first,
        sec('conditionChips', {
          title: LOCATION_COPY.conditionsTitle,
          subtitle: LOCATION_COPY.conditionsSubtitle,
          items: CITY_CONDITIONS,
          more: conditionsMore(),
        }),
        ...rest,
        sec('therapists', {
          title: LOCATION_COPY.therapistsTitle,
          subtitle: LOCATION_COPY.therapistsSubtitle,
          therapists,
          moreHref: LISTING,
          moreLabel: LOCATION_COPY.therapistsMore,
        }, present(therapists)),
      ] : body),
      city ? cityClosing() : sec('band', {
        tone: 'dark',
        title: page.cta || SIMPLE_CLOSING,
        action: { label: SIMPLE_CLOSING_ACTION, href: LISTING },
      }),
    ]),
  };
}

/**
 * A city page with its own layout (data/locationLayouts): the layout builds
 * the body from the page's sections; the hero and closing band are the city
 * frames'. A section the layout asks for that the data lacks is dropped.
 */
export function locationPageOf(page, layout, { therapists = null } = {}) {
  if (!page || !layout) return simplePageOf(page);
  const at = pickerOf(page);
  const body = layout.build(at, { therapists }).filter(Boolean).map((s) => {
    if (s.kind === 'therapists') return sec('therapists', { ...s.props, therapists }, present(therapists));
    if (s.kind !== 'text') return s;
    const blocks = (s.props.blocks || []).filter((b) => b && (b.text || present(b.items) || present(b.paragraphs) || present(b.lines)));
    return sec('text', { ...s.props, blocks }, present(blocks));
  });
  return {
    sections: compact([
      cityHero(page, {
        photo: layout.photo,
        subtitle: layout.subtitle ? layout.subtitle(at) : undefined,
        // Dubai's frame draws no pill.
        verifier: layout.verifier === undefined ? CITY_VERIFIER : layout.verifier,
      }),
      ...body,
      cityClosing(),
    ]),
  };
}

/**
 * at('S2.p3') → the paragraph; at('S2.p13-18') → those paragraphs; at('S4.c0.title'),
 * at('S4.c0.body'), at('S4.c0.items'); at('S0.heading'); at('intro'). Missing → undefined / [].
 */
export function pickerOf(page) {
  return (ref) => {
    if (ref === 'intro' || ref === 'title') return page[ref];
    const m = String(ref).match(/^S(\d+)\.(heading|p(\d+)(?:-(\d+))?|c(\d+)\.(title|body|items))$/);
    if (!m) throw new Error(`locationLayouts: bad ref ${ref}`);
    const s = page.sections?.[Number(m[1])];
    if (m[2] === 'heading') return s?.heading || undefined;
    if (m[3] !== undefined) {
      const from = Number(m[3]);
      if (m[4] === undefined) return s?.paras?.[from];
      return (s?.paras || []).slice(from, Number(m[4]) + 1);
    }
    const card = s?.cards?.[Number(m[5])];
    if (m[6] === 'items') return card?.items || [];
    return card?.[m[6]] || undefined;
  };
}
