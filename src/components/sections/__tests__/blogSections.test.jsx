/** @jest-environment jsdom */
import '@testing-library/jest-dom';
import { render, screen } from '@testing-library/react';
import { ArticleBody } from '../ArticleBody';
import { ArticleHero } from '../ArticleHero';
import { ArticleToc } from '../ArticleToc';
import { AuthorBioCard } from '../AuthorBioCard';
import { Breadcrumb } from '../Breadcrumb';
import { EditorsPickCard } from '../EditorsPickCard';
import { KeyPoints } from '../KeyPoints';
import { PageHead } from '../PageHead';
import { Pagination } from '../Pagination';
import { PostList } from '../PostList';
import { TopicGroup } from '../TopicRow';

// Story 6.2: the blog's parts, props only.
describe('blog parts', () => {
  test('TopicGroup look="tile": a tile per row (Figma files, the pill in CSS), one link each, and its children', () => {
    const { container } = render(
      <TopicGroup look="tile" id="t" title="Browse by topic" headingLevel={2} rows={[
        { slug: 'a', label: 'Anxiety and stress', href: '/blog?topic=a', shape: 'ring', colour: 'lime' },
        { slug: 'b', label: 'Self-checks', href: '/blog?topic=b', shape: 'pill', colour: 'amber' },
      ]}><button type="button">View more</button></TopicGroup>,
    );
    expect(screen.getByRole('heading', { level: 2, name: 'Browse by topic' })).toBeInTheDocument();
    expect(screen.getAllByRole('link').map((a) => a.getAttribute('href'))).toEqual(['/blog?topic=a', '/blog?topic=b']);
    expect(container.querySelector('img[src="/design/blog/topic-ring-lime.svg"]')).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'View more' })).toBeInTheDocument();
  });

  test('PostList: rows with their tag, cards without; nothing without posts', () => {
    const posts = [{ slug: 'a', title: 'A', tag: 'Anxiety', image: '/x.webp' }, { slug: 'b c', title: 'B', tag: null, image: null }];
    const { rerender, container } = render(<PostList posts={posts} />);
    expect(screen.getAllByRole('link').map((a) => a.getAttribute('href'))).toEqual(['/blog/a', '/blog/b%20c']);
    expect(screen.getByText('Anxiety')).toBeInTheDocument();
    rerender(<PostList look="card" posts={posts} />);
    expect(screen.queryByText('Anxiety')).toBeNull();
    rerender(<PostList posts={[]} />);
    expect(container.firstChild).toBeNull();
  });

  test('Pagination: first, last, around the current one, gaps; current marked; none for one page', () => {
    const { rerender, container } = render(<Pagination current={1} total={12} hrefFor={(n) => (n > 1 ? `/blog?page=${n}` : '/blog')} />);
    expect(screen.getAllByRole('link').map((a) => a.textContent)).toEqual(['1', '2', '3', '12']);
    expect(screen.getByRole('link', { name: 'Page 1' })).toHaveAttribute('aria-current', 'page');
    expect(screen.getByRole('link', { name: 'Page 1' })).toHaveAttribute('href', '/blog');
    rerender(<Pagination current={1} total={1} hrefFor={() => '/blog'} />);
    expect(container.firstChild).toBeNull();
  });

  test("EditorsPickCard: one link with the tag, title as a heading, excerpt and byline", () => {
    render(<EditorsPickCard post={{ slug: 'a', title: 'Anxiety vs stress', tag: 'Anxiety', excerpt: 'Ex', author: 'Asha', date: '30 Nov 2026' }} />);
    expect(screen.getByRole('link')).toHaveAttribute('href', '/blog/a');
    expect(screen.getByRole('heading', { level: 3, name: 'Anxiety vs stress' })).toBeInTheDocument();
    expect(screen.getByText('By Asha, 30 Nov 2026')).toBeInTheDocument();
  });

  test('ArticleHero: crumbs with a linked last item, one h1, the chips only for named people', () => {
    const { rerender } = render(
      <ArticleHero crumbs={[{ label: 'Blog', href: '/blog' }, { label: 'Anxiety', href: '/blog/categories/anxiety' }]} title="T" author={{ name: 'Asha Nair', href: '/members-area/asha/profile' }} reviewer={null} />,
    );
    expect(screen.getByRole('heading', { level: 1, name: 'T' })).toBeInTheDocument();
    expect(screen.getByRole('link', { name: 'Anxiety' })).toHaveAttribute('href', '/blog/categories/anxiety');
    expect(screen.getByRole('link', { name: 'Anxiety' })).not.toHaveAttribute('aria-current');
    expect(screen.getByText('Written by')).toBeInTheDocument();
    expect(screen.queryByText('Verified by')).toBeNull();
    expect(screen.getByText('AN')).toBeInTheDocument();
    rerender(<ArticleHero crumbs={[]} title="T" author={null} reviewer={{ name: 'V', avatarUrl: '/v.webp' }} />);
    expect(screen.getByText('Verified by')).toBeInTheDocument();
    expect(screen.queryByText('Written by')).toBeNull();
  });

  test('ArticleToc (two headings or more), KeyPoints (points only), AuthorBioCard', () => {
    const { container, rerender } = render(<ArticleToc items={[{ id: 'a', text: 'A' }]} />);
    expect(container.firstChild).toBeNull();
    rerender(<ArticleToc items={[{ id: 'a', text: 'A' }, { id: 'b', text: 'B' }]} />);
    expect(screen.getByRole('navigation', { name: 'This article includes' })).toBeInTheDocument();
    expect(screen.getByRole('link', { name: 'B' })).toHaveAttribute('href', '#b');
    rerender(<KeyPoints points={[]} />);
    expect(container.firstChild).toBeNull();
    rerender(<KeyPoints points={['One', 'Two']} />);
    expect(screen.getAllByRole('listitem')).toHaveLength(2);
    rerender(<AuthorBioCard person={{ name: 'Asha', href: '/members-area/asha/profile' }} line="Writes." />);
    expect(screen.getByRole('link', { name: 'Written by Asha' })).toHaveAttribute('href', '/members-area/asha/profile');
  });

  test('ArticleBody look="article": the post blocks, sanitised HTML, links by kind', () => {
    const { container, rerender } = render(
      <ArticleBody look="article" blocks={[
        { type: 'p', parts: ['See ', { text: 'FAQ', href: '/faq' }, ' or ', { text: 'x', href: 'https://x.org' }] },
        { type: 'h2', text: 'Signs', id: 'signs' },
        { type: 'pull_quote', segments: [{ text: 'a ', accent: false }, { text: 'b', accent: true }] },
        { type: 'checklist', items: [{ title: 'One', text: 'one' }, { title: 'Two', text: '' }] },
        { type: 'tips', items: [{ title: 'Tip', text: 't' }] },
        { type: 'disclaimer', text: 'Not advice.' },
        { type: 'cta' },
      ]} />,
    );
    expect(screen.getByRole('link', { name: 'FAQ' })).toHaveAttribute('href', '/faq');
    expect(screen.getByRole('link', { name: 'x' })).toHaveAttribute('target', '_blank');
    expect(screen.getByRole('heading', { level: 2, name: 'Signs' })).toHaveAttribute('id', 'signs');
    expect(container.querySelectorAll('ol li')).toHaveLength(2);
    expect(screen.getByText('Not advice.')).toBeInTheDocument();
    rerender(<ArticleBody look="article" blocks={[{ type: 'pull_quote', lines: [[{ text: 'One', accent: false }], [{ text: 'Two', accent: true }]] }]} />);
    expect(container.querySelectorAll('blockquote')).toHaveLength(1);
    expect(container.querySelectorAll('blockquote p')).toHaveLength(2);
    rerender(<ArticleBody look="article" html="<p>Hi</p>" />);
    expect(container.firstChild.innerHTML).toBe('<p>Hi</p>');
  });

  test('Breadcrumb lastIsPage and PageHead headingLevel', () => {
    render(<><Breadcrumb items={[{ label: 'Blog', href: '/blog' }, { label: 'ADHD' }]} /><PageHead headingLevel={2} title="ADHD" /></>);
    expect(screen.getByText('ADHD', { selector: 'span' })).toHaveAttribute('aria-current', 'page');
    expect(screen.getByRole('heading', { level: 2, name: 'ADHD' })).toBeInTheDocument();
    expect(screen.queryByRole('heading', { level: 1 })).toBeNull();
  });
});
