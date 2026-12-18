/** @jest-environment jsdom */
// Story 7.2: the admin builders preview the real ServicePage template with the
// draft (the public page's mapping); each section still opens its editor; the
// save request is the builder's form, unchanged. Story 16.3c: the builders
// moved to components/admin/{assessmentPages,betterParenting}/builder, same props.
import '@testing-library/jest-dom';
import { act, fireEvent, render, screen } from '@testing-library/react';
import AssessmentsPageBuilder from '@/components/admin/assessmentPages/builder/AssessmentBuilder';
import BetterParentingPageBuilder from '@/components/admin/betterParenting/builder/BetterParentingBuilder';
import { previewSections } from '@/components/features/cms-builder/CmsPagePreview';
import { servicePageFromCms } from '@/lib/servicePage/cmsAdapter';
import { createMockApi } from '../../../../../e2e/support/mock/api.mjs';
import { CMS_PAGES } from '../../../../../e2e/support/mock/fixtures/pages.mjs';

jest.mock('next/navigation', () => ({
  useRouter: () => ({ push: jest.fn(), replace: jest.fn(), prefetch: jest.fn(), back: jest.fn() }),
  usePathname: () => '/admin',
  useSearchParams: () => new URLSearchParams(),
}));

const realFetch = global.fetch;
beforeAll(() => {
  window.HTMLMediaElement.prototype.pause = () => {};
  window.HTMLMediaElement.prototype.load = () => {};
  Element.prototype.scrollTo = function scrollTo() {};
  if (!window.ResizeObserver) window.ResizeObserver = class { observe() {} unobserve() {} disconnect() {} };
  if (!window.matchMedia) window.matchMedia = () => ({ matches: false, addEventListener() {}, removeEventListener() {} });
});
beforeEach(() => {
  const api = createMockApi({});
  global.fetch = jest.fn(async (url) => {
    const out = api.handle({ method: 'GET', url: String(url) });
    return { ok: out.status < 300, status: out.status, json: async () => out.body, text: async () => JSON.stringify(out.body) };
  });
});
afterEach(() => { global.fetch = realFetch; });

const [assessment] = CMS_PAGES.assessments;
const [parenting] = CMS_PAGES['better-parenting'];

describe.each([
  ['assessments', AssessmentsPageBuilder, { assessmentId: 'as-1' }, assessment],
  ['better-parenting', BetterParentingPageBuilder, { pageId: 'bp-1' }, parenting],
])('%s builder', (section, Builder, ids, row) => {
  test('the preview is the template with the draft: its h1, the template root, the FAQ', async () => {
    await act(async () => { render(<Builder {...ids} initialData={row} onSubmit={jest.fn()} onCancel={jest.fn()} />); });
    const root = document.querySelector('[data-k-skin="dec12"]');
    expect(root).not.toBeNull();
    expect(screen.getByRole('heading', { level: 1, name: row.hero_title })).toBeInTheDocument();
    expect(screen.getByText('How long does it take?')).toBeInTheDocument();
    // The same sections the public page draws (the therapist cards aside: the builder's own list).
    const drawn = [...root.querySelectorAll('[data-section]')].map((n) => n.dataset.section);
    const posts = drawn.includes('teasers') ? [{ href: '/blog/a', title: 'A' }] : null;
    const expected = servicePageFromCms(row, { section, therapists: [{ row: {} }], posts }).sections.map((s) => s.kind);
    expect(drawn).toEqual(expected);
  });

  test('a click on a section opens its editor', async () => {
    await act(async () => { render(<Builder {...ids} initialData={row} onSubmit={jest.fn()} onCancel={jest.fn()} />); });
    fireEvent.click(screen.getByRole('heading', { level: 1, name: row.hero_title }));
    expect(screen.getByText(/Edit Hero/i)).toBeInTheDocument();
  });

  test('save sends the form as before (the loaded row\'s fields, the slug kept out on edit)', async () => {
    const onSubmit = jest.fn();
    await act(async () => { render(<Builder {...ids} initialData={row} onSubmit={onSubmit} onCancel={jest.fn()} />); });
    fireEvent.click(screen.getAllByRole('button', { name: /Save Changes/ })[0]);
    expect(onSubmit).toHaveBeenCalledTimes(1);
    const body = onSubmit.mock.calls[0][0];
    expect(body).not.toHaveProperty('slug');
    expect(body).toMatchObject({ hero_title: row.hero_title, hero_subtext: row.hero_subtext, faqs: row.faqs, reviews: row.reviews, benefits: row.benefits });
  });
});

test('previewSections: better parenting leaves the assessment specialist out; three cards', () => {
  const rows = [{ id: 1, email: 'assessment.koott@gmail.com' }, { id: 2 }, { id: 3 }, { id: 4 }, { id: 5 }];
  const t = (section) => previewSections(parenting, { section, therapists: rows }).find((s) => s.kind === 'therapists').props.therapists;
  expect(t('better-parenting').map((c) => c.row.id)).toEqual([2, 3, 4]);
  expect(t('assessments').map((c) => c.row.id)).toEqual([1, 2, 3]);
});
