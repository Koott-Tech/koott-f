/** @jest-environment jsdom */
/**
 * H153 (16.3b): the blog editor's Category field suggests the site's category
 * names, and its settings open without throwing (it used a BLOG_CATEGORIES
 * constant that nothing defined).
 */
import '@testing-library/jest-dom';
import { render, screen } from '@testing-library/react';
import { BLOG_CATEGORY_PAGES } from '@/data/blogCategories';
import BlogEditor from '@/components/BlogEditor';
import { BLOG_CATEGORY_SUGGESTIONS, categorySuggestions } from '../blogForm';

describe('categorySuggestions', () => {
  it('lists each category page label once, in the file order', () => {
    expect(categorySuggestions([
      { label: 'Anxiety' },
      { label: 'Mental Health' },
      { label: 'mental  health ' },
      { label: '' },
      { label: 'Grief' },
      { label: 'Anxiety' },
    ])).toEqual(['Anxiety', 'Mental Health', 'Grief']);
  });

  it('suggests every label of the site’s category pages', () => {
    const lower = new Set(BLOG_CATEGORY_SUGGESTIONS.map((c) => c.toLowerCase()));
    for (const page of BLOG_CATEGORY_PAGES) expect(lower.has(page.label.replace(/\s+/g, ' ').trim().toLowerCase())).toBe(true);
    expect(new Set(BLOG_CATEGORY_SUGGESTIONS).size).toBe(BLOG_CATEGORY_SUGGESTIONS.length);
    expect(BLOG_CATEGORY_SUGGESTIONS).toContain('Stress Management');
    expect(BLOG_CATEGORY_SUGGESTIONS).not.toContain('All Posts');
  });
});

describe('the editor’s Category field', () => {
  it('renders with the settings open and offers the suggestions', () => {
    const blog = { title: '', excerpt: '', content: '', categories: [], tags: [], meta_keywords: [], status: 'draft' };
    const { container } = render(<BlogEditor blog={blog} onChange={() => {}} showSidebar />);
    expect(screen.getByPlaceholderText('Add category')).toHaveAttribute('list', 'bec-category-options');
    const options = [...container.querySelectorAll('#bec-category-options option')].map((o) => o.value);
    expect(options).toEqual(BLOG_CATEGORY_SUGGESTIONS);
  });
});
