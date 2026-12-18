/**
 * /blog/tags/<slug>/page/N, page N of a blog tag at koott.in's own address
 * (decision U2, story D6.2): 3 posts a page, newest first; noindex, follow; a
 * self canonical and <link rel="prev|next">.
 *
 * /page/1 answers one 308 to the tag; an unknown tag, a page past the end or an
 * N that is not a page number is a 404.
 */
import { notFound, permanentRedirect } from 'next/navigation';
import { BlogListPage } from '@/components/features/blog/BlogListPage';
import { loadTagPage, tagBase, tagListProps, tagMetadata } from '@/components/features/blog/tagPage';
import { BLOG_COPY } from '@/data/blogHub';
import { pagedHref, parsePathPage } from '@/lib/blog/page';

export const revalidate = 300;
export async function generateStaticParams() { return []; }

async function pageFor(params) {
  const { slug, n } = await params;
  const page = parsePathPage(n);
  if (!page) notFound();
  const found = await loadTagPage(slug, page);
  if (!found || found.outOfRange) notFound();
  if (page === 1) permanentRedirect(tagBase(found.tag.slug));
  return found;
}

export async function generateMetadata({ params }) {
  const found = await pageFor(params);
  return tagMetadata(found.tag, pagedHref(tagBase(found.tag.slug), found.list.page));
}

export default async function BlogTagPageN({ params }) {
  return <BlogListPage {...tagListProps(await pageFor(params))} empty={BLOG_COPY.authorEmpty} />;
}
