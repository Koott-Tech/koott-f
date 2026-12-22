import { CONDITION_PAGES, CONDITION_SLUGS, findConditionPage } from '@/data/conditions';
import { KOOTT_STATIC_PAGES } from '@/data/koottStaticPages';
import { LOCATION_LAYOUTS } from '@/data/locationLayouts';
import {
  CITY_CONDITIONS, FRAME_COPY, LOCATION_COPY, SIMPLE_CLOSING, breadcrumbOf, cleanSections, isJunk, locationPageOf, menuLabel, paraBlocks,
  pickerOf, servicePageOf, simplePageOf, splitFirstSentence, splitTitled, verifierOf,
} from '../adapters';

const THERAPISTS = [{ row: { id: 't1', name: 'Meera Nair' }, nextAt: null, slotsOnDay: null }];
const POSTS = [{ title: 'Post', href: '/blog/post', image: null }];

/** Every string anywhere in a section list, joined. */
function textOf(sections) {
  const out = [];
  const walk = (v) => {
    if (typeof v === 'string' || typeof v === 'number') out.push(String(v));
    else if (Array.isArray(v)) v.forEach(walk);
    else if (v && typeof v === 'object') Object.values(v).forEach(walk);
  };
  walk(sections);
  return out.join('\n');
}

/** A data line is kept when it appears whole, or as its "Title: body" halves. */
function kept(all, s) {
  const line = String(s).trim();
  if (!line || all.includes(line)) return true;
  const t = splitTitled(line);
  if (t && all.includes(t.title) && all.includes(t.body)) return true;
  const unquoted = line.replace(/^["“]|["”]$/g, '').trim();
  return all.includes(unquoted);
}

const kinds = (page) => page.sections.map((s) => s.kind);

describe('helpers', () => {
  test('menu labels title-case and keep acronyms', () => {
    expect(menuLabel('PANIC ATTACKS')).toBe('Panic Attacks');
    expect(menuLabel('OCD')).toBe('OCD');
    expect(menuLabel('SEXUAL & INTIMACY')).toBe('Sexual & Intimacy');
    expect(menuLabel('LGBTQ+ COUNSELLING')).toBe('LGBTQ+ Counselling');
  });

  test('the breadcrumb is the header menu group and item, nested groups included', () => {
    expect(breadcrumbOf('anxiety-treatment')).toEqual([{ label: 'Individual' }, { label: 'Anxiety' }]);
    expect(breadcrumbOf('ptsd-treatment')).toEqual([{ label: 'Individual' }, { label: 'PTSD' }]);
    expect(breadcrumbOf('nope')).toBeNull();
  });

  test('the verifier sentence gives a name and role', () => {
    expect(verifierOf('All the content below is verified by experienced health psychologist, Shuhaima Hanna Katti.'))
      .toEqual({ name: 'Shuhaima Hanna Katti', role: 'Health Psychologist', photo: '/design/service/verifier.webp' });
    expect(verifierOf('')).toBeNull();
  });

  test('splitTitled reads "Title: body" and "Title- body" only', () => {
    expect(splitTitled('Individual Counseling: Ideal for growth.')).toEqual({ title: 'Individual Counseling:', body: 'Ideal for growth.' });
    expect(splitTitled('Privacy & Confidentiality- Your talks stay private.')).toEqual({ title: 'Privacy & Confidentiality', body: 'Your talks stay private.' });
    expect(splitTitled('Call 0471-2552056 now.')).toBeNull();
    expect(splitTitled('Self-esteem matters. Really: yes')).toBeNull();
    expect(splitTitled('a lowercase: start')).toBeNull();
  });

  test('a lone "Title: body" stays a paragraph; a run becomes a list', () => {
    expect(paraBlocks(['A: b', 'Plain'])).toEqual([{ kind: 'p', text: 'A: b' }, { kind: 'p', text: 'Plain' }]);
    expect(paraBlocks(['One: a', 'Two: b'])[0]).toEqual({ kind: 'numbered', items: [{ title: 'One:', body: 'a' }, { title: 'Two:', body: 'b' }] });
  });

  test('junk is the player hint and slot lines', () => {
    expect(isJunk('To play, press and hold the enter key. To stop, release the enter key.')).toBe(true);
    expect(isJunk('September 8 (06:00) (07:00) (13:00)')).toBe(true);
    expect(isJunk('Tomorrow (14:00) (15:00) (16:00)')).toBe(true);
    expect(isJunk('Tomorrow is another day.')).toBe(false);
  });

  test('cleanSections drops repeats and repeated headings', () => {
    const s = { heading: 'H', paras: ['a'], cards: [] };
    expect(cleanSections([s, s, { heading: 'H', paras: ['b'], cards: [] }])).toEqual([
      { heading: 'H', paras: ['a'], cards: [] },
      { heading: '', paras: ['b'], cards: [] },
    ]);
  });

  test('splitFirstSentence', () => {
    expect(splitFirstSentence('One. Two three.')).toEqual(['One.', 'Two three.']);
    expect(splitFirstSentence('Only')).toEqual(['Only', '']);
  });

  test('pickerOf reads refs and refuses bad ones', () => {
    const at = pickerOf({ intro: 'i', sections: [{ heading: 'h', paras: ['a', 'b', 'c'], cards: [{ title: 't', body: 'b', items: ['x'] }] }] });
    expect(at('intro')).toBe('i');
    expect(at('S0.heading')).toBe('h');
    expect(at('S0.p1')).toBe('b');
    expect(at('S0.p0-1')).toEqual(['a', 'b']);
    expect(at('S0.c0.items')).toEqual(['x']);
    expect(at('S9.p0')).toBeUndefined();
    expect(() => at('S0.x')).toThrow();
  });
});

describe('servicePageOf (condition pages)', () => {
  const anxiety = findConditionPage('anxiety-treatment');

  test('the frame order, with therapists and posts', () => {
    expect(kinds(servicePageOf(anxiety, { therapists: THERAPISTS, posts: POSTS }))).toEqual([
      'hero', 'stats', 'therapists', 'steps', 'shapeCards', 'plans', 'reviews', 'band', 'text', 'shapeCards',
      'checklist', 'band', 'text', 'band', 'shapeCards', 'text', 'teasers', 'faq', 'band',
    ]);
  });

  test('a failed read drops its section (therapists, posts); the final line moves up', () => {
    const page = servicePageOf(anxiety, { therapists: null, posts: null });
    expect(kinds(page)).not.toContain('therapists');
    expect(kinds(page)).not.toContain('teasers');
    expect(textOf(page.sections)).toContain(anxiety.content.finalCta.text);
  });

  test('the hero: one h1 text, the breadcrumb, the verifier, the two buttons', () => {
    const hero = servicePageOf(anxiety).sections[0];
    expect(hero.props.title).toBe(anxiety.content.hero.title);
    expect(hero.props.breadcrumb).toEqual([{ label: 'Individual' }, { label: 'Anxiety' }]);
    expect(hero.props.verifier.name).toBe('Shuhaima Hanna Katti');
    expect(hero.props.actions).toEqual([
      { label: 'Book Now', href: '/book-malayali-psychologists', tone: 'dark' },
      { label: 'Whatsapp Us', href: 'https://wa.me/918606040400', tone: 'light', external: true },
    ]);
  });

  test('the "find a therapist" links carry the concern; plan prices are the data\'s', () => {
    const page = servicePageOf(anxiety, { therapists: THERAPISTS, posts: POSTS });
    expect(page.sections.find((s) => s.kind === 'therapists').props.moreHref).toBe('/book-malayali-psychologists?concern=anxiety');
    const helps = page.sections.filter((s) => s.kind === 'text').find((s) => s.props.title === anxiety.content.therapyHelps.title);
    expect(helps.props.blocks.find((b) => b.kind === 'link')).toEqual({
      kind: 'link', label: anxiety.content.finalCta.cta.label, href: '/book-malayali-psychologists?concern=anxiety', tone: 'dark',
    });
    expect(page.sections.find((s) => s.kind === 'plans').props.items.map((p) => p.from)).toEqual(anxiety.content.plans.items.map((p) => p.from));
  });

  test('missing data drops the section', () => {
    const bare = servicePageOf({ slug: 'x', content: { hero: { title: 'T' } } });
    expect(kinds(bare)).toEqual(['hero', 'band']);
  });

  // Every string the old ConditionPageTemplate showed from the data still appears.
  const SHOWN = (c) => [
    c.hero.eyebrow, c.hero.title, c.hero.subtitle, c.hero.mediaLabel, c.hero.primaryCta.label, c.hero.secondaryCta.label,
    ...c.stats.flatMap((s) => [s.value, s.label]),
    c.therapists?.title, c.howItWorks.title, ...c.howItWorks.steps.flatMap((s) => [s.title, s.body]),
    c.why.title, c.why.subtitle, ...c.why.items.flatMap((i) => [i.title, i.body]),
    c.plans.title, c.plans.subtitle, ...c.plans.items.flatMap((p) => [p.name, p.body, String(p.from)]),
    c.reviews.title, ...c.reviews.items.flatMap((r) => [r.name, r.age, r.quote]),
    c.ctaBand.text, c.ctaBand.cta.label,
    c.about.title, ...c.about.paragraphs, ...c.about.pillars.flatMap((p) => [p.title, p.body]),
    c.symptoms.title, c.symptoms.subtitle, c.symptoms.result, ...c.symptoms.items.flatMap((i) => [i.title, i.body]),
    c.seekHelp.title, c.seekHelp.subtitle, ...c.seekHelp.items.flatMap((i) => [i.title, i.body]),
    c.bookBand.title, c.bookBand.text, c.bookBand.cta.label,
    c.types.title, c.types.subtitle, ...c.types.items.flatMap((i) => [i.title, i.body]),
    c.therapyHelps.title, c.therapyHelps.subtitle, ...c.therapyHelps.items.flatMap((i) => [i.title, i.body]),
    c.finalCta.text, c.finalCta.cta.label,
    ...c.faqs.flatMap((f) => [f.q, f.a]),
  ].filter(Boolean);

  test.each(CONDITION_PAGES.map((r) => [r.slug, r]))('%s keeps every string the old template showed', (slug, row) => {
    const all = textOf(servicePageOf(row, { therapists: THERAPISTS, posts: POSTS }).sections);
    const missing = SHOWN(row.content).filter((s) => !kept(all, s));
    expect(missing).toEqual([]);
  });
});

describe('simplePageOf and locationPageOf (ported pages)', () => {
  const pages = Object.values(KOOTT_STATIC_PAGES);

  test('every ported page: hero first with the title as the h1 text, closing band last', () => {
    for (const page of pages) {
      const layout = LOCATION_LAYOUTS[page.slug];
      const out = layout ? locationPageOf(page, layout, { therapists: THERAPISTS }) : simplePageOf(page);
      expect(out.sections[0]).toMatchObject({ kind: 'hero', props: { title: page.title } });
      expect(out.sections.at(-1).kind).toBe('band');
      expect(out.sections.filter((s) => s.kind === 'hero')).toHaveLength(1);
    }
  });

  test('the city pages close on the WhatsApp band; the others keep today\'s line', () => {
    const city = simplePageOf(KOOTT_STATIC_PAGES.brampton).sections.at(-1);
    expect(city.props.title).toEqual(FRAME_COPY.cityClosing);
    expect(city.props.action).toMatchObject({ label: 'Chat', href: 'https://wa.me/918606040400', external: true });
    const business = simplePageOf(KOOTT_STATIC_PAGES.business).sections.at(-1);
    expect(business.props).toMatchObject({ title: SIMPLE_CLOSING, action: { label: 'View Therapists', href: '/book-malayali-psychologists' } });
    expect(simplePageOf(KOOTT_STATIC_PAGES.business).sections[0].props.verifier).toBeNull();
  });

  // Every heading, paragraph and card line the old StaticPageTemplate showed is still
  // there, except the scraped junk and, on the two laid-out pages, what their layout drops.
  const DROPPED = {
    'best-psychologist-in-kochi': (page) => page.sections[1].paras.slice(1),
  };
  test.each(pages.map((p) => [p.slug, p]))('%s keeps every string the old template showed', (slug, page) => {
    const layout = LOCATION_LAYOUTS[slug];
    const out = layout ? locationPageOf(page, layout, { therapists: THERAPISTS }) : simplePageOf(page);
    const all = textOf(out.sections);
    const dropped = new Set(DROPPED[slug]?.(page) || []);
    const shown = [page.title, page.intro, ...page.sections.filter((s) => s.paras).flatMap((s) => [
      s.heading, ...s.paras, ...s.cards.flatMap((c) => [c.title, ...(c.items?.length ? c.items : [c.body])]),
    ])].filter((s) => s && !isJunk(s) && !dropped.has(s));
    const missing = shown.filter((s) => !kept(all, s) && !kept(all, String(s).replace(/^Conclusion\s+/, '')) && !kept(all, String(s).replace(/^📞\s*/, '')));
    expect(missing).toEqual([]);
  });

  test('Kochi: therapists under the page\'s own heading; dropped when the read fails', () => {
    const kochi = KOOTT_STATIC_PAGES['best-psychologist-in-kochi'];
    const layout = LOCATION_LAYOUTS['best-psychologist-in-kochi'];
    const row = locationPageOf(kochi, layout, { therapists: THERAPISTS }).sections.find((s) => s.kind === 'therapists');
    expect(row.props).toMatchObject({ title: kochi.sections[1].heading, eyebrow: kochi.sections[1].paras[0], therapists: THERAPISTS });
    expect(kinds(locationPageOf(kochi, layout, { therapists: null }))).not.toContain('therapists');
    expect(locationPageOf(kochi, layout).sections[0].props.media).toEqual({ kind: 'circle', src: '/design/service/kochi.webp', alt: '' });
  });

  test('Dubai: hospitals as an accordion, the helplines as call rows, the FAQ answer whole', () => {
    const dubai = KOOTT_STATIC_PAGES['malayalam-online-counselling-in-dubai'];
    const out = locationPageOf(dubai, LOCATION_LAYOUTS['malayalam-online-counselling-in-dubai'], { therapists: THERAPISTS });
    const blocks = out.sections.filter((s) => s.kind === 'text').flatMap((s) => s.props.blocks);
    expect(blocks.find((b) => b.kind === 'hospitals').items).toEqual(['American Hospital Dubai', 'Al Zahra Hospital Dubai', 'Rashid Hospital']);
    expect(blocks.find((b) => b.kind === 'helpline').lines).toEqual([
      { label: "Dubai Mental Health Center's Helpline:", number: '800-4673 (800-HOPE)' },
      { label: 'Dubai Foundation for Women and Children:', number: '800-111' },
    ]);
    const faq = out.sections.find((s) => s.kind === 'faq');
    expect(faq.props.items[0].a).toHaveLength(2);
    expect(out.sections[0].props.subtitle).toEqual([dubai.sections[0].paras[0], dubai.intro]);
  });
});

describe('the city pages on the location template (D6.3)', () => {
  const pages = Object.values(KOOTT_STATIC_PAGES);
  const generic = pages.filter((p) => p.group === 'LOCATION' && !LOCATION_LAYOUTS[p.slug]);
  const others = pages.filter((p) => p.group !== 'LOCATION');

  test('every condition chip opens a live condition page; "and more" the conditions hub', () => {
    for (const c of CITY_CONDITIONS) expect(CONDITION_SLUGS).toContain(c.href.slice(1));
    const chips = simplePageOf(generic[0]).sections.find((s) => s.kind === 'conditionChips');
    expect(chips.props).toMatchObject({ title: LOCATION_COPY.conditionsTitle, items: CITY_CONDITIONS, more: { label: 'and more', href: '/counselling' } });
  });

  test.each(generic.map((p) => [p.slug, p]))('%s: hero, its first section, the chips, the rest, the therapists, the band', (slug, page) => {
    const k = kinds(simplePageOf(page, { therapists: THERAPISTS }));
    expect(k[0]).toBe('hero');
    expect(k[1]).toBe('text');
    expect(k[2]).toBe('conditionChips');
    expect(k.slice(-2)).toEqual(['therapists', 'band']);
    const row = simplePageOf(page, { therapists: THERAPISTS }).sections.at(-2);
    expect(row.props).toMatchObject({
      title: LOCATION_COPY.therapistsTitle, subtitle: LOCATION_COPY.therapistsSubtitle,
      therapists: THERAPISTS, moreHref: '/book-malayali-psychologists', moreLabel: 'See all therapists',
    });
    // No read, no therapists section.
    expect(kinds(simplePageOf(page))).not.toContain('therapists');
  });

  test('the other ported pages keep the generic body: no chips, and therapists only where the page asks for them', () => {
    for (const page of others) {
      const k = kinds(simplePageOf(page, { therapists: THERAPISTS }));
      expect(k).not.toContain('conditionChips');
      expect(k.includes('therapists')).toBe(page.sections.some((s) => s.therapists));
    }
  });
});

describe('a ported page with its own blocks (story 8.2)', () => {
  const PAGE = {
    slug: 'x', group: 'MISSING', title: 'T', intro: 'One.', lines: ['Two.'], eyebrow: 'E',
    actions: [{ label: 'WhatsApp Now', href: '#a' }],
    sections: [
      { heading: 'A', id: 'a', blocks: [{ kind: 'p', text: 'Said.' }, { kind: 'p', text: 'Said.' }] },
      { story: null },
      { heading: 'Our therapists', therapists: true },
      { heading: 'Asked', faq: [{ q: 'Q?', a: 'A.' }] },
    ],
  };

  test('hero lines, eyebrow and actions; each section in the page\'s order, as written', () => {
    const { sections } = simplePageOf(PAGE, { therapists: THERAPISTS });
    expect(sections.map((s) => s.kind)).toEqual(['hero', 'text', 'therapists', 'faq', 'band']);
    expect(sections[0].props).toMatchObject({ eyebrow: 'E', title: 'T', subtitle: ['One.', 'Two.'], actions: PAGE.actions });
    expect(sections[1].props).toMatchObject({ id: 'a', title: 'A', blocks: PAGE.sections[0].blocks });
    expect(sections[2].props).toMatchObject({ title: 'Our therapists', therapists: THERAPISTS });
    expect(sections[3].props).toEqual({ title: 'Asked', items: PAGE.sections[3].faq });
  });

  test('a section with no heading is named by its own label, else by the page', () => {
    const { sections } = simplePageOf({ ...PAGE, sections: [{ heading: '', label: 'Three ways', blocks: [] }, { heading: '', blocks: [] }] });
    expect(sections.filter((s) => s.kind === 'text').map((s) => s.props['aria-label'])).toEqual(['Three ways', 'T']);
  });

  test('therapists that did not load take their heading with them', () => {
    expect(textOf(simplePageOf(PAGE).sections)).not.toContain('Our therapists');
  });

  test('a story kept back draws nothing at all; its words and picture alone put it back in its place', () => {
    const story = { heading: 'Made-up heading', blocks: [{ kind: 'picture', src: '/made-up.webp', alt: '' }, { kind: 'p', text: 'Made-up words.' }] };
    const back = simplePageOf({ ...PAGE, sections: PAGE.sections.map((s) => ('story' in s ? { story } : s)) }, { therapists: THERAPISTS });
    expect(back.sections.map((s) => s.kind)).toEqual(['hero', 'text', 'text', 'therapists', 'faq', 'band']);
    expect(back.sections[2].props).toMatchObject({ title: 'Made-up heading', blocks: story.blocks });
    const without = simplePageOf(PAGE, { therapists: THERAPISTS }).sections;
    expect(without.filter((s) => s.kind === 'text')).toHaveLength(1);
  });
});
