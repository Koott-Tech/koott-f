/** @jest-environment jsdom */
import '@testing-library/jest-dom';
import { render, screen, within } from '@testing-library/react';
import { Article } from '../Article';
import { createMockApi } from '../../../../../e2e/support/mock/api.mjs';

// D8: a post shows its tags after its text, as koott.in does, each a link to
// its /blog/tags/<slug> page.

const recordedPost = (slug) => createMockApi({ mode: 'seo' }).handle({ url: `/api/blogs/slug/${slug}` }).body.data;

test('ocd-self-test lists koott.in\'s five tags as links to their tag pages', () => {
  render(<Article post={recordedPost('ocd-self-test')} />);
  const nav = screen.getByRole('navigation', { name: 'Tags' });
  const links = within(nav).getAllByRole('link');
  expect(links.map((a) => [a.textContent, a.getAttribute('href')])).toEqual([
    ['Mental Health', '/blog/tags/mental-health-with-koott'],
    ['OCD', '/blog/tags/ocd'],
    ['OCD Symptoms', '/blog/tags/ocd-symptoms'],
    ['OCD Treatment', '/blog/tags/ocd-treatment'],
    ['Self-Assessment', '/blog/tags/self-assessment'],
  ]);
});

test('a post with no tags draws no Tags block', () => {
  render(<Article post={{ slug: 'untagged-post', title: 'Untagged', content: '<p>Hello</p>', tags: [] }} />);
  expect(screen.queryByRole('navigation', { name: 'Tags' })).toBeNull();
});
