/**
 * /blog/hashtags/<hashtag>, the two of koott.in's hashtag pages with no equal here (story
 * 8.2; data/blogHashtags.js): the posts koott.in lists under it, on the blog list page. As
 * live: the title is the hashtag, there is no description, the page is noindex with a self
 * canonical, and the hashtag's capitals are part of its address. Any other one is a 404.
 */
import { notFound } from 'next/navigation';
import { BlogListPage } from '@/components/features/blog/BlogListPage';
import { hashtagMetadata, loadHashtagPage } from '@/components/features/blog/tagPage';
import { BLOG_COPY } from '@/data/blogHub';

// Built once per hashtag and kept for 5 minutes; nothing is built at `next build`.
export const revalidate = 300;
export async function generateStaticParams() { return []; }

export async function generateMetadata({ params }) {
  const { tag } = await params;
  // Called here (before any HTML streams) so an unknown hashtag answers a real 404.
  if (!(await loadHashtagPage(tag))) notFound();
  return hashtagMetadata(tag);
}

export default async function BlogHashtagPage({ params }) {
  const { tag } = await params;
  const props = await loadHashtagPage(tag);
  if (!props) notFound();
  return <BlogListPage {...props} empty={BLOG_COPY.authorEmpty} />;
}
