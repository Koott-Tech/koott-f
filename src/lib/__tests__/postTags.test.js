/** @jest-environment node */
import { postHasTag, resolveTag, tagsOfPost } from '@/lib/blog/tags';
import { seoContent } from '../../../e2e/support/mock/fixtures/seoContent.mjs';

// D8: a post lists its tags as koott.in does ("Tags:" under the post, each a
// link to /blog/tags/<slug>).

const recorded = (slug) => seoContent().postBySlug.get(slug);

test('ocd-self-test: koott.in\'s five tags, in its order, with its slugs', () => {
  // As https://www.koott.in/post/ocd-self-test shows them (18 Dec).
  expect(tagsOfPost(recorded('ocd-self-test'))).toEqual([
    { slug: 'mental-health-with-koott', label: 'Mental Health', href: '/blog/tags/mental-health-with-koott' },
    { slug: 'ocd', label: 'OCD', href: '/blog/tags/ocd' },
    { slug: 'ocd-symptoms', label: 'OCD Symptoms', href: '/blog/tags/ocd-symptoms' },
    { slug: 'ocd-treatment', label: 'OCD Treatment', href: '/blog/tags/ocd-treatment' },
    { slug: 'self-assessment', label: 'Self-Assessment', href: '/blog/tags/self-assessment' },
  ]);
});

test('a label koott.in never had goes to its own slug; one whose slug is another tag\'s is left out; each once', () => {
  expect(tagsOfPost({ slug: 'new-post', tags: ['Sleep Hygiene Tips', 'Sleep Hygiene Tips', { label: 'Exam Stress' }] }).map((t) => t.slug))
    .toEqual(['sleep-hygiene-tips', 'exam-stress']);
  // "adhd" is koott.in's "ADHD": a lower-case "adhd" label is not that tag.
  expect(tagsOfPost({ slug: 'new-post', tags: ['adhd'] })).toEqual([]);
});

test('a post with no tags, or none at all: nothing', () => {
  expect(tagsOfPost(null)).toEqual([]);
  expect(tagsOfPost({ slug: 'new-post' })).toEqual([]);
});

test('every recorded post links only to tag pages that list it', () => {
  const posts = seoContent().posts;
  const wrong = [];
  for (const post of posts) {
    for (const t of tagsOfPost(post)) {
      if (!postHasTag(post, resolveTag(t.slug, posts))) wrong.push(`${post.slug} → ${t.href}`);
    }
  }
  expect(wrong).toEqual([]);
});
