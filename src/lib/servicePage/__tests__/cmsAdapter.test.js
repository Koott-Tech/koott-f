// Story 7.2: the CMS pages and the two indexes on the ServicePage template.
// Every CMS word lands in a section; an empty field leaves its section out.
import { SECTION_KINDS } from '@/components/templates/ServicePage';
import { BLOCK_KINDS } from '@/components/templates/ServicePage/ServicePage';
import { SERVICE_INDEXES } from '@/data/serviceIndexes';
import {
  ASSESSMENT_FORM_URL, CMS_COPY, cmsRowOf, publishedRows, serviceIndexOf, servicePageFromCms, slugWords,
} from '@/lib/servicePage/cmsAdapter';
import { CMS_PAGES } from '../../../../e2e/support/mock/fixtures/pages.mjs';

const [assessment] = CMS_PAGES.assessments;
const [parenting] = CMS_PAGES['better-parenting'];
const kinds = (page) => page.sections.map((s) => s.kind);
const words = (x) => JSON.stringify(x);

describe('servicePageFromCms', () => {
  test('a full assessment row: every section, in the old order, each a template kind', () => {
    const therapists = [{ row: { id: 't1' } }];
    const page = servicePageFromCms(assessment, { section: 'assessments', therapists });
    expect(kinds(page)).toEqual(['hero', 'text', 'therapists', 'steps', 'text', 'text', 'text', 'text', 'reviews', 'faq']);
    for (const s of page.sections) expect(SECTION_KINDS).toContain(s.kind);
    for (const s of page.sections) for (const b of s.props.blocks || []) expect(BLOCK_KINDS).toContain(b.kind);
    expect(page.sections.map((s) => s.edit)).toEqual(['hero', null, 'therapists', null, 'benefits', 'types', 'videos', 'info_cards', 'reviews', 'faqs']);
  });

  test('every CMS word is kept', () => {
    const page = words(servicePageFromCms(assessment, { section: 'assessments', therapists: [{ row: {} }] }));
    const cms = [
      assessment.hero_title, assessment.hero_subtext, assessment.hero_point_1, assessment.hero_point_2, assessment.hero_point_3,
      assessment.hero_cta_text, assessment.therapists_heading, assessment.benefits_title, assessment.types_title,
      assessment.assessment_card_title, assessment.assessment_card_description, assessment.assessment_card_sessions_info,
      ...assessment.benefits.flatMap((b) => [b.title, b.description]),
      ...assessment.types.flatMap((b) => [b.title, b.description]),
      ...assessment.reviews.flatMap((r) => [r.text, r.author]),
      ...assessment.faqs.flatMap((f) => [f.question, f.answer]),
      ...assessment.videos.flatMap((v) => [v.url, v.title]),
      ...assessment.info_cards.flatMap((c) => [c.title, c.description, c.cta, c.ctaLink]),
    ];
    for (const w of cms) expect(page).toContain(JSON.stringify(w).slice(1, -1));
  });

  test('the hero is the page\'s h1 (its title), the hero image a circle', () => {
    const [hero] = servicePageFromCms(assessment).sections;
    expect(hero.props.title).toBe('ADHD assessment for children');
    expect(hero.props.actions).toEqual([{ label: 'Get started', href: '/book-malayali-psychologists', tone: 'dark' }]);
    expect(hero.props.media).toEqual({ kind: 'circle', src: assessment.hero_image_url, alt: '' });
    expect(servicePageFromCms({ slug: 'adhd-test' }).sections[0].props.title).toBe('adhd test');
  });

  test('the assessment card keeps its Google Form link; better parenting has no card', () => {
    const card = servicePageFromCms(assessment, { section: 'assessments' }).sections[1];
    expect(card.props.blocks.filter((b) => b.kind === 'p').map((b) => b.text)).toEqual([
      assessment.assessment_card_description, assessment.assessment_card_sessions_info, ...CMS_COPY.card.paragraphs.slice(2),
    ]);
    expect(card.props.blocks.at(-1)).toEqual({ kind: 'link', label: 'Book Assessment Now', href: ASSESSMENT_FORM_URL, tone: 'dark', external: true });
    expect(ASSESSMENT_FORM_URL).toMatch(/^https:\/\/docs\.google\.com\/forms\//);
    // Without the CMS's words, today's.
    const bare = servicePageFromCms({ slug: 'x', hero_title: 'X' }, { section: 'assessments' }).sections[1];
    expect(bare.props.title).toBe(CMS_COPY.card.title);
    expect(bare.props.blocks.filter((b) => b.kind === 'p').map((b) => b.text)).toEqual(CMS_COPY.card.paragraphs);
    expect(words(servicePageFromCms(parenting, { section: 'better-parenting' }))).not.toContain('docs.google.com');
  });

  test('empty fields drop their sections', () => {
    const page = servicePageFromCms({ slug: 'x', hero_title: 'X', benefits: [], types: [{ title: ' ' }], faqs: null, reviews: [{ text: '' }], videos: [{ title: 'no url' }], info_cards: [] }, { section: 'better-parenting' });
    expect(kinds(page)).toEqual(['hero', 'steps']);
    expect(page.sections[0].props.media).toBeNull();
  });

  test('therapists: none read, no section; profile and booking links come from the cards (TherapistRow)', () => {
    expect(kinds(servicePageFromCms(assessment, { therapists: null }))).not.toContain('therapists');
    expect(kinds(servicePageFromCms(assessment, { therapists: [] }))).not.toContain('therapists');
    const t = servicePageFromCms(assessment, { therapists: [{ row: {} }] }).sections.find((s) => s.kind === 'therapists');
    expect(t.props).toMatchObject({ title: 'Psychologists who run this assessment', moreHref: '/book-malayali-psychologists' });
  });

  test('better parenting: the blog teasers when posts came and the CMS has not turned them off', () => {
    const posts = [{ href: '/blog/a', title: 'A' }];
    expect(kinds(servicePageFromCms(parenting, { section: 'better-parenting', posts }))).toContain('teasers');
    expect(kinds(servicePageFromCms({ ...parenting, blog_teaser_enabled: false }, { section: 'better-parenting', posts }))).not.toContain('teasers');
    expect(kinds(servicePageFromCms(assessment, { section: 'assessments', posts }))).not.toContain('teasers');
  });

  test('no link to /online-child-psychologist/* and no /conditions/ link', () => {
    const page = words(servicePageFromCms(assessment, { therapists: [{ row: {} }] }));
    expect(page).not.toMatch(/online-child-psychologist|\/conditions\//);
  });

  test('a YouTube video and a file both become video blocks', () => {
    const v = servicePageFromCms({ slug: 'x', videos: [{ url: 'https://youtu.be/abc' }, { url: '/a.mp4', thumbnailUrl: '/p.webp' }] })
      .sections.find((s) => s.edit === 'videos');
    expect(v.props.blocks).toEqual([
      { kind: 'video', url: 'https://youtu.be/abc', title: '', poster: undefined },
      { kind: 'video', url: '/a.mp4', title: '', poster: '/p.webp' },
    ]);
    expect(slugWords('a-b_c')).toBe('a b c');
  });
});

describe('serviceIndexOf', () => {
  test('today\'s words, then the published pages as row links', () => {
    const page = serviceIndexOf(SERVICE_INDEXES.assessments, [{ slug: 'adhd-assessment', hero_title: 'ADHD assessment for children' }, { title: 'no slug' }]);
    expect(kinds(page)).toEqual(['hero', 'shapeCards', 'text', 'text']);
    const [hero, , steps, list] = page.sections;
    expect(hero.props).toMatchObject({ eyebrow: 'Assessments', title: 'Psychological assessments that point somewhere' });
    expect(hero.props.actions).toEqual([
      { label: 'Book an assessment', href: '/book-malayali-psychologists', tone: 'dark' },
      { label: 'Talk to us first', href: '/get-in-touch', tone: 'light' },
    ]);
    expect(steps.props.blocks[0].items).toHaveLength(4);
    expect(list.props.title).toBe('Available assessments');
    expect(list.props.blocks[0].items).toEqual([{ href: '/assessments/adhd-assessment', label: 'ADHD assessment for children' }]);
  });

  test('no list (the read failed) or an empty one: the list is left out', () => {
    expect(kinds(serviceIndexOf(SERVICE_INDEXES['better-parenting'], null))).toEqual(['hero', 'shapeCards', 'text']);
    expect(kinds(serviceIndexOf(SERVICE_INDEXES['better-parenting'], []))).toEqual(['hero', 'shapeCards', 'text']);
  });
});

describe('koott-b bodies', () => {
  test('cmsRowOf: the row from { success, data }; nothing from a failure or an empty body', () => {
    expect(cmsRowOf({ success: true, message: 'Assessment retrieved', data: assessment })).toBe(assessment);
    expect(cmsRowOf({ success: false, message: 'Assessment not found' })).toBeNull();
    expect(cmsRowOf({ success: true, data: null })).toBeNull();
    expect(cmsRowOf(null)).toBeNull();
  });

  test('publishedRows: rows with a slug that are not drafts, from either list body', () => {
    expect(publishedRows({ success: true, data: { assessments: CMS_PAGES.assessments } }).map((r) => r.slug)).toEqual(['adhd-assessment']);
    expect(publishedRows({ success: true, data: { pages: CMS_PAGES['better-parenting'] } }).map((r) => r.slug)).toEqual(['calm-mornings']);
    expect(publishedRows({})).toEqual([]);
  });
});
