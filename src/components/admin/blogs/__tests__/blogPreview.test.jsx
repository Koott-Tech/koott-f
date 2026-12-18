/** @jest-environment jsdom */
/**
 * Story 16.3b req 3: the editor's preview draws 6.2's public article as the
 * post page does, with no .board-root (and so no BoardUI type reset or kit
 * class) between the article's body and the page's <main>; only the bar above
 * it is staff chrome. Escape and Close preview close it.
 */
import '@testing-library/jest-dom';
import { fireEvent, render, screen } from '@testing-library/react';
import fixture from '../../../../../e2e/support/fixtures/editors/blogs.json';
import BlogPreview, { previewPost } from '../BlogPreview';

jest.mock('next/navigation', () => ({
  useRouter: () => ({ push: jest.fn(), replace: jest.fn(), prefetch: jest.fn() }),
  usePathname: () => '/admin/blogs/bl-rich/edit',
  useSearchParams: () => new URLSearchParams(),
}));

const RICH = fixture.record;

function renderInMain(post, onClose = () => {}) {
  return render(
    <main id="admin-main" className="board-legacy">
      <BlogPreview post={post} onClose={onClose} />
    </main>,
  );
}

describe('BlogPreview', () => {
  it('draws the public article with no .board-root between its body and main', () => {
    const { container } = renderInMain(previewPost(RICH));
    const article = container.querySelector('article[data-page="blog-post"]');
    expect(article).toBeInTheDocument();
    expect(screen.getByRole('heading', { level: 1, name: RICH.title })).toBeInTheDocument();
    const body = screen.getByRole('heading', { level: 2, name: 'Signs to watch for' });
    expect(article).toContainElement(body);

    const main = container.querySelector('main');
    for (const start of [article, body]) {
      for (let el = start; el && el !== main; el = el.parentElement) {
        expect(el.classList.contains('board-root')).toBe(false);
      }
    }
    expect(article.closest('[data-public-preview]')).not.toBeNull();
    // Only the bar is staff chrome.
    const chrome = screen.getByRole('button', { name: 'Close preview' }).closest('.board-root');
    expect(chrome).not.toBeNull();
    expect(chrome).not.toContainElement(article);
  });

  it('keeps the old words, and closes on Close preview and on Escape', () => {
    const onClose = jest.fn();
    renderInMain(previewPost({ ...RICH, status: 'draft' }), onClose);
    expect(screen.getByRole('dialog', { name: 'Post preview' })).toHaveTextContent(
      'Preview — how this post will look on the site · draft, not live yet',
    );
    expect(screen.getByRole('button', { name: 'Close preview' })).toHaveFocus();
    fireEvent.click(screen.getByRole('button', { name: 'Close preview' }));
    fireEvent.keyDown(window, { key: 'Escape' });
    expect(onClose).toHaveBeenCalledTimes(2);
  });

  it('draws nothing while there is no post', () => {
    const { container } = renderInMain(null);
    expect(container.querySelector('[role="dialog"]')).toBeNull();
  });

  it('previews what the editor holds: its body, the uploaded picture, a date', () => {
    const post = previewPost({ ...RICH, published_at: null, created_at: null }, { content: '<p>Now</p>', featuredImagePreview: '/x.webp' });
    expect(post.content).toBe('<p>Now</p>');
    expect(post.featured_image_url).toBe('/x.webp');
    expect(Number.isNaN(Date.parse(post.created_at))).toBe(false);
    expect(previewPost(RICH).content).toBe(RICH.content);
  });
});
