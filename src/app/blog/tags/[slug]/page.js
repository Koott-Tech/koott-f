/**
 * /blog/tags/<slug>, a blog tag at koott.in's own address (decision U2, story
 * D6.2): page 1 of the posts that carry it, 3 a page newest first, with the
 * numbered pages at /blog/tags/<slug>/page/N. noindex, follow, as live; a self
 * canonical. Data and metadata: components/features/blog/tagPage.
 */
import { notFound } from 'next/navigation';
import { BlogListPage } from '@/components/features/blog/BlogListPage';
import { loadTagPage, tagBase, tagListProps, tagMetadata } from '@/components/features/blog/tagPage';
import { BLOG_COPY } from '@/data/blogHub';

// Built once per tag and kept for 5 minutes; nothing is built at `next build`.
export const revalidate = 300;
export async function generateStaticParams() { return []; }

export async function generateMetadata({ params }) {
  const { slug } = await params;
  const found = await loadTagPage(slug, 1);
  // Called here (before any HTML streams) so an unknown tag answers a real 404.
  if (!found) notFound();
  return tagMetadata(found.tag, tagBase(found.tag.slug));
}

export default async function BlogTagPage({ params }) {
  const { slug } = await params;
  const found = await loadTagPage(slug, 1);
  if (!found) notFound();
  return <BlogListPage {...tagListProps(found)} empty={BLOG_COPY.authorEmpty} />;
}
