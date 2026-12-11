/**
 * Blog category landing pages — koott.in/blog/categories/<slug> (86 indexed on
 * the live site).
 *
 * The category and its posts come from koott-b (GET /api/blogs/categories/:slug,
 * migration 0042 and the koott.in backup, story 15.2). Title and description are
 * the live page's, word for word: its SEO title (the bare label for most, a
 * written one for 16) and its SEO description when it has one. The SEO check
 * holds them to e2e/seo/baseline.json.
 *
 * A koott-b without 0042 answers that endpoint 404 (or 5xx while its tables are
 * missing): the page then uses the categories in data/blogCategories.js, with
 * the posts fetched in the browser as before. Unreachable backend: throws
 * (lib/api/public pages), so nothing broken is cached.
 */

import { notFound } from 'next/navigation';
import BlogListing from '@/components/BlogListing';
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
  if (data?.category) {
    // Post cards show their date from created_at (the /blog list's field).
    const posts = (data.posts || []).map((p) => ({ ...p, created_at: p.created_at || p.published_at }));
    return { category: data.category, posts };
  }
  const cat = findBlogCategory(slug);
  return cat ? { category: { ...cat, static: true }, posts: null } : null;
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
  const { category: cat, posts } = found;

  return (
    // Header.jsx is position:fixed and reserves no space of its own.
    <div style={{ paddingTop: 64 }}>
      {posts ? (
        <BlogListing
          initialPosts={posts}
          postsOnly
          heading={{
            title: cat.label,
            subtitle: 'Mental Health Updates for Kerala',
            intro: cat.description || `Everything we have written on ${cat.label}.`,
          }}
        />
      ) : (
        <BlogListing
          initialCategory={cat.label}
          extraSlugs={cat.posts}
          heading={{
            title: cat.label,
            subtitle: 'Mental Health Updates for Kerala',
            intro: cat.description
              || `Everything we have written on ${cat.label}.`,
          }}
        />
      )}
    </div>
  );
}
