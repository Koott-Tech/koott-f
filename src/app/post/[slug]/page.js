/**
 * /post/<slug>, a blog post on the 12 Dec design (story 6.2 requirement 2,
 * Figma "Article" 10312:11462), at koott.in's own address with a self canonical
 * (decision U1, story D6.1); the old /blog/<slug> answers one 308 here.
 *
 * Server-rendered from koott-b's post (with `author` and `category_refs` since
 * 0042, `verified_by`, `key_points`, `is_editors_pick` since 0050): its text is
 * in the HTML (lib/sanitizeHtml on the server), with its live title,
 * description, canonical, Open Graph and BlogPosting JSON-LD as before. An
 * unknown slug is a real 404; a backend that cannot answer throws (lib/api/public
 * pages), so the last good copy stays cached, or the site's error screen shows.
 * A slug typed with capitals (/post/ABUSE) answers one 308 to the post's own address, as
 * koott.in answers it (story 8.2), and only when there is such a post.
 * "Keep reading" is the two newest other posts of its first category (else the
 * newest posts), and goes when that read fails.
 */
import { notFound, permanentRedirect } from 'next/navigation';
import { Article } from '@/components/features/blog/Article';
import { primaryCategory } from '@/lib/blog/articleFields';
import { postHref } from '@/lib/blog/postHref';
import { decodeSlug } from '@/lib/decodeSlug';
import { coverFor } from '@/lib/blog/coverFor';
import { publicApi } from '@/lib/api/public';
import { buildMetadata, blogPostingJsonLd, JsonLd } from '@/lib/seo';

// Built once per post and kept for 5 minutes; nothing is built at `next build`.
export const revalidate = 300;
export async function generateStaticParams() { return []; }

async function loadPost(slug) {
  const data = await publicApi.pages.blogPost(slug);
  const post = data?.blog || data;
  return post?.title ? post : null;
}

/** No post at this slug: to the same slug without capitals when that is a post, else a 404. */
async function notHere(slug) {
  const small = decodeSlug(slug).toLowerCase();
  const post = small === decodeSlug(slug) ? null : await loadPost(small);
  if (post) permanentRedirect(postHref(post.slug));
  notFound();
}

/** Up to three posts to choose "Keep reading" from; [] when koott-b cannot say. */
async function loadRelated(post) {
  const others = (list) => (Array.isArray(list) ? list.filter((p) => p?.slug && p.slug !== post.slug) : []);
  const category = primaryCategory(post);
  if (category?.slug) {
    const data = await publicApi.pages.blogCategory(category.slug).catch(() => null);
    const posts = others(data?.posts);
    if (posts.length) return posts;
  }
  const json = await publicApi.blogs.list({ limit: 3, page: 1, revalidate: 300 }).catch(() => null);
  return others((json?.data ?? json)?.blogs);
}

export async function generateMetadata(props) {
  const params = await props.params;
  const post = await loadPost(params.slug);
  // Called here (before any HTML streams) so an unknown slug answers a real 404.
  if (!post) return notHere(params.slug);
  return buildMetadata({
    // koott.in's own SEO title, word for word; posts written here before it had one keep the old form.
    title: post.seo_title || `${post.title} | Koott`,
    description: post.seo_description || post.excerpt || '',
    canonical: postHref(post.slug),
    // The post's own image when it has one (what shares and image search already know), else its cover.
    image: post.featured_image_url || coverFor(post),
    type: 'article',
    publishedTime: post.published_at || post.created_at,
  });
}

export default async function BlogPostPage(props) {
  const params = await props.params;
  const post = await loadPost(params.slug);
  if (!post) return notHere(params.slug);
  const related = await loadRelated(post);
  return (
    <>
      <JsonLd data={blogPostingJsonLd(post, postHref(post.slug))} />
      <Article post={post} related={related} />
    </>
  );
}
