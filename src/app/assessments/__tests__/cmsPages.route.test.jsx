/** @jest-environment jsdom */
// Story 7.2: the CMS pages and indexes, rendered as the server renders them,
// with fetch answered by the mock backend (koott-b's bodies): 200 with the h1
// and the CMS title for one page under each section, 404 for an unknown slug,
// the draft only with ?preview=1, the indexes listing their published pages
// and answering without the list when the read fails.
import '@testing-library/jest-dom';
import { render, screen, within } from '@testing-library/react';
import AssessmentPage, { generateMetadata as assessmentMetadata } from '@/app/assessments/[slug]/page';
import AssessmentsIndex, { metadata as assessmentsIndexMetadata } from '@/app/assessments/page';
import BetterParentingPage, { generateMetadata as parentingMetadata } from '@/app/better-parenting/[slug]/page';
import BetterParentingIndex, { metadata as parentingIndexMetadata } from '@/app/better-parenting/page';
import { createMockApi } from '../../../../e2e/support/mock/api.mjs';

jest.mock('next/headers', () => ({ headers: async () => new Headers() }));
jest.mock('next/navigation', () => ({
  ...jest.requireActual('next/navigation'),
  useRouter: () => ({ push: jest.fn(), replace: jest.fn(), prefetch: jest.fn() }),
  usePathname: () => '/',
  useSearchParams: () => new URLSearchParams(),
}));

beforeAll(() => {
  window.HTMLMediaElement.prototype.pause = () => {};
  window.HTMLMediaElement.prototype.load = () => {};
  if (!window.matchMedia) window.matchMedia = () => ({ matches: false, addEventListener() {}, removeEventListener() {} });
});

const realFetch = global.fetch;
let calls = [];
function useMock({ fail = [] } = {}) {
  const api = createMockApi({});
  calls = [];
  global.fetch = jest.fn(async (url) => {
    const u = String(url);
    calls.push(u);
    if (fail.some((f) => u.includes(f))) throw new Error('down');
    const out = api.handle({ method: 'GET', url: u });
    return { ok: out.status >= 200 && out.status < 300, status: out.status, json: async () => out.body, text: async () => JSON.stringify(out.body) };
  });
}
afterEach(() => { global.fetch = realFetch; });

const props = (slug, searchParams = {}) => ({ params: Promise.resolve({ slug }), searchParams: Promise.resolve(searchParams) });
const NOT_FOUND = expect.objectContaining({ digest: expect.stringMatching(/;404$/) });

describe.each([
  ['assessments', 'adhd-assessment', AssessmentPage, assessmentMetadata, 'ADHD assessment for children', 'ADHD Assessment for Children | Koott'],
  ['better-parenting', 'calm-mornings', BetterParentingPage, parentingMetadata, 'Calm mornings with young children', 'Calm Mornings | Better Parenting | Koott'],
])('/%s/<slug>', (section, slug, Page, metadataOf, h1, seoTitle) => {
  test('200: the CMS title as the one h1, the template root, the CMS words', async () => {
    useMock();
    render(await Page(props(slug)));
    expect(screen.getAllByRole('heading', { level: 1 }).map((h) => h.textContent)).toEqual([h1]);
    expect(document.querySelector('[data-k-skin="dec12"]')).not.toBeNull();
    expect(screen.getByText('How long does it take?')).toBeInTheDocument();
    expect(document.body.innerHTML).not.toMatch(/online-child-psychologist|\/conditions\//);
    expect(calls.some((u) => u.includes(`/${section}/${slug}?`))).toBe(true);
  });

  test('metadata: the CMS SEO title, its description, the canonical, the logo to share', async () => {
    useMock();
    const m = await metadataOf(props(slug));
    expect(m.title).toBe(seoTitle);
    expect(m.alternates.canonical).toBe(`https://www.koott.in/${section}/${slug}`);
    expect(m.openGraph.images[0].url).toBe('https://www.koott.in/og-image.jpg');
    expect(m.robots).toBeUndefined();
  });

  test('404 for an unknown slug', async () => {
    useMock();
    await expect(Page(props('no-such-page'))).rejects.toEqual(NOT_FOUND);
  });

  test('404 when koott-b is down (never a broken page)', async () => {
    useMock({ fail: [`/${section}/`] });
    await expect(Page(props(slug))).rejects.toEqual(NOT_FOUND);
  });
});

describe('preview', () => {
  test('a draft assessment is 404 without ?preview=1 and shown with it (noindex)', async () => {
    useMock();
    await expect(AssessmentPage(props('draft-assessment'))).rejects.toEqual(NOT_FOUND);
    render(await AssessmentPage(props('draft-assessment', { preview: '1' })));
    expect(screen.getByRole('heading', { level: 1 })).toHaveTextContent('A draft assessment');
    expect(calls.some((u) => u.includes('preview=1'))).toBe(true);
    expect((await assessmentMetadata(props('draft-assessment', { preview: '1' }))).robots).toEqual({ index: false, follow: false });
  });
});

describe('the assessment page keeps its card and therapists', () => {
  test('the Google Form link and the therapist cards with profile and Book links', async () => {
    useMock();
    render(await AssessmentPage(props('adhd-assessment')));
    expect(screen.getByRole('link', { name: /Book Assessment Now/ })).toHaveAttribute('href', expect.stringMatching(/^https:\/\/docs\.google\.com\/forms\//));
    const row = screen.getByRole('region', { name: 'Psychologists who run this assessment' });
    const hrefs = within(row).getAllByRole('link').map((a) => a.getAttribute('href'));
    expect(hrefs.some((h) => h.startsWith('/service-page/'))).toBe(true);
  });
});

describe.each([
  ['assessments', AssessmentsIndex, assessmentsIndexMetadata, 'Psychological assessments that point somewhere', 'Available assessments', '/assessments/adhd-assessment'],
  ['better-parenting', BetterParentingIndex, parentingIndexMetadata, 'Support for the part of parenting nobody hands you a manual for', 'Parenting programmes', '/better-parenting/calm-mornings'],
])('/%s (the index)', (section, Index, metadata, h1, listLabel, href) => {
  test('today\'s words, the h1, the published pages listed; metadata unchanged', async () => {
    useMock();
    render(await Index());
    expect(screen.getAllByRole('heading', { level: 1 }).map((h) => h.textContent)).toEqual([h1]);
    expect(screen.getByRole('heading', { level: 2, name: listLabel })).toBeInTheDocument();
    expect(screen.getByRole('list', { name: listLabel }).querySelectorAll('a')).toHaveLength(1);
    expect(screen.getByRole('list', { name: listLabel }).querySelector('a')).toHaveAttribute('href', href);
    expect(screen.queryByText(/draft/i)).toBeNull();
    expect(metadata.alternates).toEqual({ canonical: `/${section}` });
  });

  test('a failed list read leaves the list out', async () => {
    useMock({ fail: [`/${section}`] });
    render(await Index());
    expect(screen.getAllByRole('heading', { level: 1 })).toHaveLength(1);
    expect(screen.queryByRole('heading', { name: listLabel })).toBeNull();
  });
});

// Story 5.1: those addresses are the public assessments' own, which nothing on the site links to.
test('/assessments does not list a CMS page named like one of the three public assessments', async () => {
  const rows = ['big-five', 'dass-21', 'kalyana-raman', 'adhd-assessment'].map((slug) => ({ id: slug, slug, status: 'published', hero_title: `Page ${slug}` }));
  global.fetch = jest.fn(async () => ({ ok: true, status: 200, json: async () => ({ success: true, data: { assessments: rows } }) }));
  render(await AssessmentsIndex());
  const links = [...screen.getByRole('list', { name: 'Available assessments' }).querySelectorAll('a')];
  expect(links.map((a) => a.getAttribute('href'))).toEqual(['/assessments/adhd-assessment']);
});
