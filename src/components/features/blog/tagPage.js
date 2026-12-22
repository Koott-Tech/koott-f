/**
 * Blog tag pages, koott.in/blog/tags/<slug> and /blog/tags/<slug>/page/N
 * (decision U2, story D6.2): the posts that carry a tag, 3 a page newest first
 * as koott.in has them. Tag pages are noindex, follow (as live), with a self
 * canonical; the title is live's form, "<label> | Koott", or live's own words for
 * the 11 tags that have some (data/blogTagSeo.js, story 8.2). The page draws
 * components/features/blog/BlogListPage.
 *
 * Which posts carry a tag is lib/blog/tags (koott-b's tag labels, and the posts
 * each live tag lists, data/blogTags.js). The published posts come from GET
 * /blogs, every page of 200. A slug no tag answers to, or a tag none of whose
 * posts koott-b has, is a 404. Unreachable backend: throws, so nothing broken
 * is cached.
 */
import { cache } from 'react';
import { publicApi } from '@/lib/api/public';
import { LIST_PER_PAGE, newestFirst, pageOf } from '@/lib/blog/page';
import { postsWithTag, resolveTag } from '@/lib/blog/tags';
import { decodeSlug } from '@/lib/decodeSlug';
import { buildMetadata } from '@/lib/seo';
import { BLOG_HASHTAGS } from '@/data/blogHashtags';
import { BLOG_TAG_SEO } from '@/data/blogTagSeo';

const TTL = 300;
const MAX_PAGES = 20;

/** Every published post (card fields, with their tags), from GET /blogs 200 at a time. */
const allPosts = cache(async () => {
  const out = [];
  for (let page = 1; page <= MAX_PAGES; page += 1) {
    const json = await publicApi.blogs.list({ limit: 200, page, revalidate: TTL });
    const data = json?.data ?? json;
    const rows = Array.isArray(data?.blogs) ? data.blogs : [];
    out.push(...rows);
    const totalPages = Number(data?.pagination?.totalPages) || 1;
    if (!rows.length || page >= totalPages) break;
  }
  return out;
});

/** A tag's own address (page 1). */
export const tagBase = (slug) => `/blog/tags/${slug}`;

/**
 * One page of a tag: { tag, list } with list { items, page, totalPages },
 * { outOfRange: true } past the end, or null for a slug with no tag or no posts.
 */
export const loadTagPage = cache(async (rawSlug, page) => {
  const slug = decodeSlug(rawSlug);
  const posts = await allPosts();
  const tag = resolveTag(slug, posts);
  if (!tag) return null;
  const tagged = postsWithTag(posts, tag);
  if (!tagged.length) return null;
  const list = pageOf(tagged, page, LIST_PER_PAGE);
  return list ? { tag, list } : { outOfRange: true };
});

/** Live's own words, else its form: "<label> | Koott"; noindex but followed (followed only once indexing is on). */
export function tagMetadata(tag, canonical) {
  const live = BLOG_TAG_SEO[tag.slug];
  const meta = buildMetadata({
    title: live?.title || `${tag.label} | Koott`,
    description: live?.description || `Articles tagged ${tag.label} from Koott — mental health writing in Malayalam and English.`,
    canonical,
  });
  meta.robots = noindexFollow();
  return meta;
}

function noindexFollow() {
  const follow = process.env.NEXT_PUBLIC_ALLOW_INDEXING === 'true';
  return { index: false, follow, googleBot: { index: false, follow } };
}

/** The list page's props for BlogListPage. */
export const tagListProps = ({ tag, list }) => ({
  page: 'blog-tag',
  base: tagBase(tag.slug),
  label: tag.label,
  lead: `Everything we have written tagged ${tag.label}.`,
  list,
});

/** One of the two hashtag pages (data/blogHashtags.js) as BlogListPage's props; null for any other, or with none of its posts here. */
export async function loadHashtagPage(hashtag) {
  const slugs = Object.hasOwn(BLOG_HASHTAGS, hashtag) ? BLOG_HASHTAGS[hashtag] : null;
  if (!slugs) return null;
  const list = pageOf((await allPosts()).filter((p) => slugs.includes(p.slug)).sort(newestFirst), 1, LIST_PER_PAGE);
  if (!list.items.length) return null;
  const label = `#${hashtag}`;
  return { page: 'blog-tag', base: `/blog/hashtags/${hashtag}`, label, lead: `Everything we have written tagged ${label}.`, list };
}

/** As koott.in has it: the hashtag as the title and no description. */
export function hashtagMetadata(hashtag) {
  const meta = buildMetadata({ title: `#${hashtag}`, canonical: `/blog/hashtags/${hashtag}` });
  meta.robots = noindexFollow();
  return meta;
}
