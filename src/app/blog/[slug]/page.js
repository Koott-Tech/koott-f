import { notFound } from 'next/navigation';
import BlogArticle from '@/components/BlogArticle';
import { BLOG_SAMPLE_POSTS } from '@/data/blogSampleData';
import { getContent } from '@/lib/contentApi';
import { buildMetadata, blogPostingJsonLd, JsonLd } from '@/lib/seo';

// Built once per post and kept for 5 minutes; nothing is built at `next build`.
export const revalidate = 300;
export async function generateStaticParams() { return []; }

/**
 * Server-side lookup so title/description/OG are in the HTML, not painted in
 * after hydration (koott.in's /post/<slug> moves here with one 308). koott-b's
 * post answer, with `author` and `category_refs` since 0042 and without them
 * before. A post the backend does not have falls back to the sample posts while
 * the CMS is empty, else null (404). A backend that cannot answer throws
 * (lib/contentApi): nothing broken is cached.
 */
async function loadPost(slug) {
  const data = await getContent(`/blogs/slug/${encodeURIComponent(slug)}`);
  const post = data?.blog || data;
  if (post?.title) return post;
  return BLOG_SAMPLE_POSTS.find((p) => p.slug === slug) || null;
}

export async function generateMetadata(props) {
  const params = await props.params;
  const post = await loadPost(params.slug);
  // Called here (before any HTML streams) so an unknown slug answers a real 404.
  if (!post) notFound();
  return buildMetadata({
    // koott.in's own SEO title, word for word; posts written here before it had one keep the old form.
    title: post.seo_title || `${post.title} | Koott`,
    description: post.seo_description || post.excerpt || '',
    canonical: `/blog/${post.slug}`,
    image: post.featured_image_url || '/logo.png',
    type: 'article',
    publishedTime: post.published_at || post.created_at,
  });
}

export default async function BlogPostPage(props) {
  const params = await props.params;
  const post = await loadPost(params.slug);
  if (!post) notFound();
  return (
    <>
      <JsonLd data={blogPostingJsonLd(post, `/blog/${post.slug}`)} />
      {/* The post is already loaded here for the metadata and the JSON-LD.
          Handing it to the component renders the article in the first HTML
          instead of fetching the same row again after hydration. */}
      <BlogArticle slug={params.slug} post={post} />
    </>
  );
}
