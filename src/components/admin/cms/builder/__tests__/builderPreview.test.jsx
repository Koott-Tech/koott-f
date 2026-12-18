/** @jest-environment jsdom */
/**
 * Story 16.3c req 3: each page builder's preview draws 7.2's ServicePage
 * template with the editors' richest fixture (its own section markers, in the
 * public page's order), with no .board-root (and so no BoardUI type reset or
 * kit class) between the template and the page's <main>; only the bar and the
 * panel are staff chrome.
 */
import '@testing-library/jest-dom';
import { act, fireEvent, render, screen } from '@testing-library/react';
import AssessmentBuilder from '@/components/admin/assessmentPages/builder/AssessmentBuilder';
import BetterParentingBuilder from '@/components/admin/betterParenting/builder/BetterParentingBuilder';
import { servicePageFromCms } from '@/lib/servicePage/cmsAdapter';
import { createMockApi } from '../../../../../../e2e/support/mock/api.mjs';
import assessments from '../../../../../../e2e/support/fixtures/editors/assessments.json';
import betterParenting from '../../../../../../e2e/support/fixtures/editors/betterParenting.json';

jest.mock('next/navigation', () => ({
  useRouter: () => ({ push: jest.fn(), replace: jest.fn(), prefetch: jest.fn(), back: jest.fn() }),
  usePathname: () => '/admin/better-parenting/edit/bp-rich',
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

const BUILDERS = [
  ['assessments', AssessmentBuilder, { assessmentId: 'as-rich' }, assessments.record, 'Page Builder'],
  ['better-parenting', BetterParentingBuilder, { pageId: 'bp-rich' }, betterParenting.record, 'Better Parenting - Page Builder'],
];

async function renderInMain(Builder, props, row) {
  let out;
  await act(async () => {
    out = render(
      <main id="admin-main" className="board-legacy">
        <Builder {...props} initialData={row} onSubmit={jest.fn()} onCancel={jest.fn()} />
      </main>,
    );
  });
  return out;
}

describe.each(BUILDERS)('the %s builder', (section, Builder, props, row, panelTitle) => {
  test('the preview is the ServicePage template with the page, no .board-root between it and main', async () => {
    const { container } = await renderInMain(Builder, props, row);
    const root = container.querySelector('[data-k-skin="dec12"]');
    expect(root).not.toBeNull();
    expect(screen.getByRole('heading', { level: 1, name: row.hero_title })).toBeInTheDocument();

    // ServicePage's own section markers, in the public page's order.
    const markers = [...root.querySelectorAll('[data-section]')];
    const drawn = markers.map((n) => n.dataset.section);
    expect(drawn).toEqual(expect.arrayContaining(['hero', 'faq']));
    const posts = drawn.includes('teasers') ? [{ href: '/blog/a', title: 'A' }] : null;
    expect(drawn).toEqual(servicePageFromCms(row, { section, therapists: [{ row: {} }], posts }).sections.map((s) => s.kind));

    const main = container.querySelector('main');
    for (const start of [root, ...markers]) {
      for (let el = start; el && el !== main; el = el.parentElement) {
        expect(el.classList.contains('board-root')).toBe(false);
      }
    }
    expect(root.closest('[data-public-preview]')).not.toBeNull();

    // The panel and the bar are staff chrome, and hold no part of the preview.
    const panel = screen.getByRole('complementary', { name: panelTitle }).closest('.board-root');
    const bar = screen.getByRole('button', { name: 'Hide Editor' }).closest('.board-root');
    for (const chrome of [panel, bar]) {
      expect(chrome).not.toBeNull();
      expect(chrome).not.toContainElement(root);
    }
  });

  test('a click on a section in Preview opens its editor; Close Editor goes back to the list', async () => {
    await renderInMain(Builder, props, row);
    fireEvent.click(screen.getByRole('heading', { level: 1, name: row.hero_title }));
    expect(screen.getByRole('heading', { level: 3, name: 'Edit Hero Section' })).toHaveFocus();
    fireEvent.click(screen.getByRole('button', { name: 'Close Editor' }));
    expect(screen.getByRole('button', { name: 'Hero Section' })).toHaveFocus();
  });

  test('in Edit mode a click on the preview opens nothing', async () => {
    await renderInMain(Builder, props, row);
    fireEvent.click(screen.getByRole('radio', { name: 'Edit' }));
    fireEvent.click(screen.getByRole('heading', { level: 1, name: row.hero_title }));
    expect(screen.queryByRole('heading', { name: 'Edit Hero Section' })).toBeNull();
  });
});
