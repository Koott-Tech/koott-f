/**
 * Blog category pages, koott.in/blog/categories/<slug> and its numbered pages
 * /blog/categories/<slug>/page/N (86 categories indexed on the live site; story
 * 6.2 requirement 3, decision U2, story D6.2): the data and metadata both
 * routes share. The page draws components/features/blog/BlogListPage.
 *
 * The category and its posts come from koott-b (GET /api/blogs/categories/:slug,
 * migration 0042 and the koott.in backup, story 15.2), newest first, 3 a page as
 * koott.in has them. Title and description are the live page's, word for word:
 * its SEO title (the bare label for most, a written one for 16) and its SEO
 * description when it has one, on every page; the canonical is the page's own.
 * Its h1 is live's wordmark line, visually hidden (the label shows as the h2).
 *
 * A koott-b without 0042 answers that endpoint 404 (or 5xx while its tables are
 * missing): the page then uses the categories in data/blogCategories.js, with
 * the posts picked on the server from GET /blogs (by the category's post slugs
 * and its label). Unreachable backend: throws (lib/api/public pages), so nothing
 * broken is cached.
 */
import { cache } from 'react';
import { categoryLead } from '@/data/blogHub';
import { findBlogCategory } from '@/data/blogCategories';
import { isApiError } from '@/lib/api/errors';
import { publicApi } from '@/lib/api/public';
import { LIST_PER_PAGE, newestFirst, pageOf } from '@/lib/blog/page';
import { decodeSlug } from '@/lib/decodeSlug';
import { buildMetadata } from '@/lib/seo';

/**
 * { category, posts } from koott-b; { category, posts: null } from the static
 * list when koott-b has no categories yet; null when neither knows the slug.
 */
async function loadCategory(rawSlug) {
  const slug = decodeSlug(rawSlug);
  let data = null;
  try {
    data = await publicApi.pages.blogCategory(slug);
  } catch (err) {
    // Unreachable (fetch threw) stays an outage; an HTTP error from this
    // endpoint is what a koott-b without 0042's tables answers.
    if (!isApiError(err) || err.code !== 'content_unavailable' || !(err.status >= 500)) throw err;
  }
  if (data?.category) return { category: data.category, posts: Array.isArray(data.posts) ? data.posts : [] };
  const cat = findBlogCategory(slug);
  return cat ? { category: { ...cat, static: true }, posts: null } : null;
}

/** Without 0042: the category's posts from GET /blogs (its listed slugs, or its label among a post's categories); null on failure. */
async function staticPosts(cat) {
  try {
    const json = await publicApi.blogs.list({ limit: 200, page: 1, revalidate: 300 });
    const all = (json?.data ?? json)?.blogs || [];
    const slugs = new Set(cat.posts || []);
    const label = String(cat.label).toLowerCase();
    return all.filter((p) => slugs.has(p.slug) || (p.categories || []).some((c) => String(c).toLowerCase() === label));
  } catch {
    return null;
  }
}

/** The category's own address (page 1). */
export const categoryBase = (slug) => `/blog/categories/${slug}`;

/**
 * One page of a category: { category, list } with list { items, page,
 * totalPages } (null when its posts could not be read), { outOfRange: true }
 * past the end, or null for an unknown slug.
 */
export const loadCategoryPage = cache(async (rawSlug, page) => {
  const found = await loadCategory(rawSlug);
  if (!found) return null;
  const posts = found.posts ?? await staticPosts(found.category);
  if (!posts) {
    if (page > 1) throw new Error(`blog category ${found.category.slug} page ${page}: its posts could not be read`);
    return { category: found.category, list: null };
  }
  const list = pageOf([...posts].sort(newestFirst), page, LIST_PER_PAGE);
  return list ? { category: found.category, list } : { outOfRange: true };
});

/** Live's title and description for the category, on every page; the canonical is the page's own. */
export function categoryMetadata(cat, canonical) {
  return buildMetadata({
    // koott.in's title for the category: its SEO title, else the bare label.
    title: cat.seo_title || cat.label,
    description: cat.seo_description || cat.description
      || `Articles on ${cat.label} from Koott — mental health writing in Malayalam and English.`,
    canonical,
  });
}

/** The list page's props for BlogListPage. */
export const categoryListProps = ({ category, list }) => ({
  page: 'blog-category',
  base: categoryBase(category.slug),
  label: category.label,
  lead: category.description || categoryLead(category.label),
  list,
});
