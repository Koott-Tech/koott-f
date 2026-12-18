/**
 * /blog/page/N, page N of the Blog hub at koott.in's own address (decision U2,
 * story D6.2): 20 posts a page, newest first, as koott.in has them, with a self
 * canonical and <link rel="prev|next">. The hub is
 * components/features/blog/BlogHubPage, shared with /blog.
 *
 * /blog/page/1 answers one 308 to /blog; a page past the end, or an N that is
 * not a page number, is a 404. Built once per page and kept for 5 minutes;
 * nothing is built at `next build`. An unreachable koott-b throws, so nothing
 * broken is cached.
 */
import { notFound, permanentRedirect } from 'next/navigation';
import { BlogHubPage, hubMetadata, loadHub } from '@/components/features/blog/BlogHubPage';
import { parsePathPage } from '@/lib/blog/page';

export const revalidate = 300;
export async function generateStaticParams() { return []; }

/** The hub for page N, or a 404 / the move to /blog. */
async function hubFor(params) {
  const { n } = await params;
  const page = parsePathPage(n);
  if (!page) notFound();
  if (page === 1) permanentRedirect('/blog');
  const hub = await loadHub(null, page);
  if (!hub.latest) throw new Error(`blog page ${page}: koott-b did not answer`);
  if (hub.latest.outOfRange) notFound();
  return hub;
}

export async function generateMetadata({ params }) {
  // Called here (before any HTML streams) so a page past the end answers a real 404.
  return hubMetadata(await hubFor(params));
}

export default async function BlogHubPageN({ params }) {
  return <BlogHubPage hub={await hubFor(params)} />;
}
