/** @jest-environment jsdom */
/**
 * Story 16.3d req 3: the event page editor's preview is 6.3's public event
 * page (EventDetail, registration off) with the draft, in ServicePage's root
 * and the dec12 skin, with no .board-root (and so no BoardUI type reset or
 * kit class) between the page and the shell's <main>. The editor's bar and
 * panel are their own BoardRoots, beside it.
 */
import '@testing-library/jest-dom';
import { render, screen } from '@testing-library/react';
import fixture from '../../../../../../e2e/support/fixtures/editors/events.json';
import EventBuilderLayout from '../EventBuilderLayout';
import EventPreview from '../EventPreview';

jest.mock('next/navigation', () => ({
  useRouter: () => ({ push: jest.fn(), replace: jest.fn(), prefetch: jest.fn() }),
  usePathname: () => '/admin/events-cms/ep-rich/edit',
  useSearchParams: () => new URLSearchParams(),
}));

const RICH = fixture.record;

function renderInMain() {
  return render(
    <main id="admin-main" className="board-legacy">
      <EventBuilderLayout
        slug={RICH.slug}
        backHref="/admin/events-cms"
        liveHref={`/event-details/${RICH.slug}`}
        saveButton={<button type="button">Save changes</button>}
        editor={<form aria-label="editor" />}
        preview={<EventPreview row={RICH} cms={RICH.cms_data} revision={1} />}
      />
    </main>,
  );
}

const noBoardRootUpTo = (start, main) => {
  for (let el = start; el && el !== main; el = el.parentElement) {
    if (el.classList.contains('board-root')) return false;
  }
  return true;
};

describe('EventPreview', () => {
  it("draws the public event page's own markers with no .board-root up to main", () => {
    const { container } = renderInMain();
    const main = container.querySelector('main');
    const skin = container.querySelector('[data-k-skin="dec12"]');
    expect(skin).toBeInTheDocument();
    const article = skin.querySelector('article[data-event-state]');
    expect(article).toBeInTheDocument();
    const h1 = screen.getByRole('heading', { level: 1 });
    expect(h1).toHaveTextContent(RICH.cms_data.topic);
    expect(article).toContainElement(h1);
    // The hero: the poster as the cover.
    const cover = article.querySelector(`img[src="${RICH.cms_data.posterUrl}"]`);
    expect(cover).toBeInTheDocument();
    for (const start of [skin, article, h1, cover]) expect(noBoardRootUpTo(start, main)).toBe(true);
    expect(article.closest('[data-public-preview]')).not.toBeNull();
    // Registration is off in the preview: no register form.
    expect(container.querySelector('form[data-event-register]')).toBeNull();
  });

  it("keeps the staff chrome in BoardRoots beside it, with the old words", () => {
    const { container } = renderInMain();
    const article = container.querySelector('article[data-event-state]');
    expect(screen.getByText('Event page builder')).toBeInTheDocument();
    expect(screen.getByText(`/event-details/${RICH.slug}`)).toBeInTheDocument();
    expect(screen.getByRole('link', { name: 'View live' })).toHaveAttribute('href', `/event-details/${RICH.slug}`);
    expect(screen.getByRole('link', { name: 'Back to list' })).toHaveAttribute('href', '/admin/events-cms');
    for (const chrome of [screen.getByRole('link', { name: 'View live' }), screen.getByRole('complementary', { name: 'Event page builder' })]) {
      const root = chrome.closest('.board-root');
      expect(root).not.toBeNull();
      expect(root).not.toContainElement(article);
    }
  });
});
