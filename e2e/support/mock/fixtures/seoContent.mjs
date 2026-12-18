// Blog posts, categories, authors, events and jobs for the SEO check only
// (createMockApi({ mode: 'seo' | 'seo-no-0041' }); story 15.2). The records are
// koott.in's published pages as koott-b serves them after migration 0042 and the
// Wix backup loader: e2e/seo/fixtures/content.json, built from koott-b's bundle
// by e2e/seo/fixtures/build-content-fixtures.mjs (text only; bodies cut short).
//
// The answers below copy koott-b's controllers (blogController.getBlogBySlug,
// blogContentController, eventPagesController, careerController): the same
// `{ success, message, data }` shapes, PostCard fields and ordering, and a 404
// `{ success: false, message }` for an unknown slug.
//
// The gate and the journeys see the blog's records only for a post, category or
// author story 6.2's fixture (fixtures/blog.mjs) does not have (the E6 parity
// journey); no screenshot shows them.

import { readFileSync } from 'node:fs';

let cache = null;
function content() {
  if (!cache) {
    const raw = JSON.parse(readFileSync(new URL('../../../seo/fixtures/content.json', import.meta.url), 'utf8'));
    cache = {
      ...raw,
      postBySlug: new Map(raw.posts.map((p) => [p.slug, p])),
      categoryBySlug: new Map(raw.categories.map((c) => [c.slug, c])),
      authorBySlug: new Map(raw.authors.map((a) => [a.slug, a])),
      eventBySlug: new Map(raw.events.map((e) => [e.slug, e])),
      jobBySlug: new Map(raw.jobs.map((j) => [j.slug, j])),
    };
  }
  return cache;
}

const newestFirst = (a, b) => String(b.published_at || '').localeCompare(String(a.published_at || ''));

/** A post as a list shows it (koott-b blogContentController.postCard). */
const postCard = (p) => ({
  id: p.id,
  slug: p.slug,
  title: p.title,
  excerpt: p.excerpt ?? null,
  featured_image_url: p.featured_image_url || null,
  author_name: p.author_name ?? null,
  author_slug: p.author_slug ?? null,
  tags: p.tags || [],
  categories: p.categories || [],
  read_time_minutes: p.read_time_minutes || 5,
  published_at: p.published_at || null,
  modified_at: p.modified_at ?? null,
  seo_title: p.seo_title ?? null,
  seo_description: p.seo_description ?? null,
});

const authorOut = ({ date_created: _skip, ...a }) => a;
const published = () => content().posts.filter((p) => p.status === 'published');
const postsOf = (pred) => published().filter(pred).sort(newestFirst).map(postCard);

/** GET /blogs/slug/:slug → the post with `author` and `category_refs`, or null. */
export function seoPostBySlug(slug) {
  const c = content();
  const p = c.postBySlug.get(slug);
  if (!p) return null;
  const { category_slugs: slugs, ...row } = p;
  const author = p.author_slug ? c.authorBySlug.get(p.author_slug) : null;
  return {
    ...row,
    author: author ? authorOut(author) : null,
    category_refs: slugs.map((s) => c.categoryBySlug.get(s)).filter(Boolean)
      .map((cat) => ({ slug: cat.slug, label: cat.label, path: cat.path })),
  };
}

/**
 * GET /blogs → { blogs, pagination }: published posts newest first, a page at a
 * time (koott-b blogController.getAllBlogs: `limit` 1–200, default 10).
 */
export function seoBlogList({ limit, page, editors_pick: pick } = {}) {
  const lim = Math.min(Math.max(parseInt(limit, 10) || 10, 1), 200);
  const pg = Math.max(parseInt(page, 10) || 1, 1);
  // koott-b 6.4's ?editors_pick=true: none of koott.in's posts is flagged.
  const all = pick === 'true' ? [] : published().sort(newestFirst);
  const blogs = all.slice((pg - 1) * lim, pg * lim).map((p) => ({
    id: p.id, slug: p.slug, title: p.title, excerpt: p.excerpt ?? null,
    featured_image_url: p.featured_image_url || null, author_name: p.author_name ?? null, status: p.status,
    tags: p.tags || [], categories: p.categories || [], read_time_minutes: p.read_time_minutes || 5,
    created_at: p.created_at, updated_at: p.updated_at, published_at: p.published_at,
  }));
  return { blogs, pagination: { page: pg, limit: lim, total: all.length, totalPages: Math.ceil(all.length / lim) } };
}

/** GET /blogs/categories */
export function seoCategories() {
  return {
    categories: content().categories.map((cat) => ({
      ...cat,
      post_count: published().filter((p) => p.category_slugs.includes(cat.slug)).length,
    })),
  };
}

/** GET /blogs/categories/:slug → { category, posts } or null. */
export function seoCategory(slug) {
  const cat = content().categoryBySlug.get(slug);
  if (!cat) return null;
  const posts = postsOf((p) => p.category_slugs.includes(slug));
  return { category: { ...cat, post_count: posts.length }, posts };
}

/** GET /blogs/authors (sorted by name, then slug). */
export function seoAuthors() {
  return {
    authors: content().authors.map((a) => ({ ...authorOut(a), post_count: published().filter((p) => p.author_slug === a.slug).length }))
      .sort((x, y) => x.name.localeCompare(y.name) || x.slug.localeCompare(y.slug)),
  };
}

/** GET /blogs/authors/:slug → { author, posts } or null. */
export function seoAuthor(slug) {
  const a = content().authorBySlug.get(slug);
  if (!a) return null;
  const posts = postsOf((p) => p.author_slug === slug);
  return { author: { ...authorOut(a), post_count: posts.length }, posts };
}

/** GET /event-pages/public/:slug → the event page row, or null. */
export const seoEventPage = (slug) => content().eventBySlug.get(slug) || null;

/** GET /event-pages/public → the published event page rows (an array). */
export const seoEventPages = () => content().events.filter((e) => e.status === 'published');

/** GET /careers → { careers, pagination } (open roles). */
export function seoCareers() {
  const careers = content().jobs.filter((j) => j.status === 'open');
  return { careers, pagination: { page: 1, limit: 50, total: careers.length } };
}

/** GET /careers/slug/:slug → the role, or null. */
export const seoCareer = (slug) => content().jobBySlug.get(slug) || null;

/** Raw content (tests). */
export const seoContent = () => content();
