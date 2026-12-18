/**
 * Blog category landing pages, koott.in/blog/categories/<slug> (86 indexed on
 * the live site), on the 12 Dec frame (story 6.2 requirement 3): "Blog /
 * {label}", the label and its line, the category's posts as the hub's rows.
 *
 * The category and its posts come from koott-b (GET /api/blogs/categories/:slug,
 * migration 0042 and the koott.in backup, story 15.2). Title and description are
 * the live page's, word for word: its SEO title (the bare label for most, a
 * written one for 16) and its SEO description when it has one; its h1 is live's
 * wordmark line, visually hidden (the label shows as the page's h2). The SEO
 * check and the E6 parity fixture hold them to live.
 *
 * A koott-b without 0042 answers that endpoint 404 (or 5xx while its tables are
 * missing): the page then uses the categories in data/blogCategories.js, with
 * the posts picked on the server from GET /blogs (by the category's post slugs
 * and its label). Unreachable backend: throws (lib/api/public pages), so nothing
 * broken is cached.
 */

import { notFound } from 'next/navigation';
import { RetryRead } from '@/components/features/blog/RetryRead';
import { toRows } from '@/components/features/blog/cards';
import styles from '@/components/features/blog/Blog.module.css';
import { StateBlock } from '@/components/composites/StateBlock';
import { Breadcrumb } from '@/components/sections/Breadcrumb';
import { PageHead } from '@/components/sections/PageHead';
import { PostList } from '@/components/sections/PostList';
import base from '@/components/templates/ServicePage/ServicePage.module.css';
import { BLOG_COPY, POST_COPY, categoryLead } from '@/data/blogHub';
import { findBlogCategory } from '@/data/blogCategories';
import { isApiError } from '@/lib/api/errors';
import { publicApi } from '@/lib/api/public';
import { decodeSlug } from '@/lib/decodeSlug';
import { buildMetadata } from '@/lib/seo';

// Built once per category and kept for 5 minutes; nothing is built at `next build`.
export const revalidate = 300;
export async function generateStaticParams() { return []; }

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

export async function generateMetadata({ params }) {
  const { slug } = await params;
  const found = await loadCategory(slug);
  // Called here (before any HTML streams) so an unknown slug answers a real 404.
  if (!found) notFound();
  const cat = found.category;
  return buildMetadata({
    // koott.in's title for the category: its SEO title, else the bare label.
    title: cat.seo_title || cat.label,
    description: cat.seo_description || cat.description
      || `Articles on ${cat.label} from Koott — mental health writing in Malayalam and English.`,
    canonical: `/blog/categories/${cat.slug}`,
  });
}

export default async function BlogCategoryPage({ params }) {
  const { slug } = await params;
  const found = await loadCategory(slug);
  if (!found) notFound();
  const cat = found.category;
  const posts = found.posts ?? await staticPosts(cat);

  return (
    <div className={base.root} data-k-skin="dec12" data-page="blog-category">
      <h1 className={styles.visuallyHidden}>{BLOG_COPY.h1}</h1>
      <div className={`${styles.column} ${styles.listHead}`}>
        <Breadcrumb items={[{ label: POST_COPY.blog, href: '/blog' }, { label: cat.label }]} />
        <PageHead headingLevel={2} title={cat.label} lead={cat.description || categoryLead(cat.label)} />
      </div>
      <div className={`${styles.column} ${styles.listBody}`}>
        {!posts ? <RetryRead />
          : posts.length ? <PostList posts={toRows(posts)} />
            : <StateBlock state="empty" empty={{ icon: 'file-06', text: BLOG_COPY.categoryEmpty }} />}
      </div>
    </div>
  );
}
