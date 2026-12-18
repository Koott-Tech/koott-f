/**
 * /blog/categories/<slug>/page/N, page N of a blog category at koott.in's own
 * address (decision U2, story D6.2): 3 posts a page, newest first, a self
 * canonical and <link rel="prev|next">; title and description are the
 * category's live ones, as on page 1 (components/features/blog/categoryPage).
 *
 * /page/1 answers one 308 to the category; an unknown category, a page past the
 * end or an N that is not a page number is a 404. Unreachable backend: throws,
 * so nothing broken is cached.
 */
import { notFound, permanentRedirect } from 'next/navigation';
import { BlogListPage } from '@/components/features/blog/BlogListPage';
import { categoryBase, categoryListProps, categoryMetadata, loadCategoryPage } from '@/components/features/blog/categoryPage';
import { BLOG_COPY } from '@/data/blogHub';
import { pagedHref, parsePathPage } from '@/lib/blog/page';

export const revalidate = 300;
export async function generateStaticParams() { return []; }

async function pageFor(params) {
  const { slug, n } = await params;
  const page = parsePathPage(n);
  if (!page) notFound();
  const found = await loadCategoryPage(slug, page);
  if (!found || found.outOfRange) notFound();
  if (page === 1) permanentRedirect(categoryBase(found.category.slug));
  return found;
}

export async function generateMetadata({ params }) {
  const found = await pageFor(params);
  return categoryMetadata(found.category, pagedHref(categoryBase(found.category.slug), found.list.page));
}

export default async function BlogCategoryPageN({ params }) {
  return <BlogListPage {...categoryListProps(await pageFor(params))} empty={BLOG_COPY.categoryEmpty} />;
}
