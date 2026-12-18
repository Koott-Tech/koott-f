/**
 * Blog category landing pages, koott.in/blog/categories/<slug> (86 indexed on
 * the live site), on the 12 Dec frame (story 6.2 requirement 3): page 1 of the
 * category's posts, 3 a page newest first as koott.in has them, with the
 * numbered pages at /blog/categories/<slug>/page/N (decision U2, story D6.2).
 * The data, metadata and koott-b fallbacks are in
 * components/features/blog/categoryPage; the page is BlogListPage. The SEO
 * check and the E6 parity fixture hold title and description to live.
 */
import { notFound } from 'next/navigation';
import { BlogListPage } from '@/components/features/blog/BlogListPage';
import { categoryBase, categoryListProps, categoryMetadata, loadCategoryPage } from '@/components/features/blog/categoryPage';
import { BLOG_COPY } from '@/data/blogHub';

// Built once per category and kept for 5 minutes; nothing is built at `next build`.
export const revalidate = 300;
export async function generateStaticParams() { return []; }

export async function generateMetadata({ params }) {
  const { slug } = await params;
  const found = await loadCategoryPage(slug, 1);
  // Called here (before any HTML streams) so an unknown slug answers a real 404.
  if (!found) notFound();
  return categoryMetadata(found.category, categoryBase(found.category.slug));
}

export default async function BlogCategoryPage({ params }) {
  const { slug } = await params;
  const found = await loadCategoryPage(slug, 1);
  if (!found) notFound();
  return <BlogListPage {...categoryListProps(found)} empty={BLOG_COPY.categoryEmpty} />;
}
