/**
 * /blog, page 1 of the Blog hub (story 6.2 requirement 1; Figma "Blog"
 * 10312:11056). The hub itself is components/features/blog/BlogHubPage, shared
 * with koott.in's /blog/page/N (decision U2, story D6.2, app/blog/page/[n]).
 *
 * /blog?page=N was koott-f's own address for page N before D6.2: it answers one
 * 308 to /blog/page/N (page 1: /blog). /blog?topic=<slug>[&page=N] lists one of
 * koott-f's topics (an unknown topic is the plain hub).
 */
import { permanentRedirect } from 'next/navigation';
import { BlogHubPage, hubMetadata, loadHub } from '@/components/features/blog/BlogHubPage';
import { pagedHref, parsePage } from '@/lib/blog/page';
import { searchOf } from '@/lib/searchOf';

const one = (v) => (Array.isArray(v) ? v[0] : v);

const addressOf = async (props) => {
  const sp = (await props.searchParams) || {};
  const topic = one(sp.topic);
  return {
    topicSlug: typeof topic === 'string' && /^[a-z0-9-]{1,80}$/.test(topic) ? topic : null,
    requested: parsePage(sp.page),
    asked: one(sp.page) !== undefined,
    rest: searchOf(sp, ['page', 'topic']),
  };
};

/** The latest posts' old ?page=N address: one 308 to koott.in's /blog/page/N, with the rest of the query. */
function movedPage({ topicSlug, requested, asked, rest }) {
  if (!topicSlug && asked) permanentRedirect(`${pagedHref('/blog', requested)}${rest}`);
}

export async function generateMetadata(props) {
  const address = await addressOf(props);
  movedPage(address);
  return hubMetadata(await loadHub(address.topicSlug, address.topicSlug ? address.requested : 1));
}

export default async function BlogPage(props) {
  const address = await addressOf(props);
  movedPage(address);
  return <BlogHubPage hub={await loadHub(address.topicSlug, address.topicSlug ? address.requested : 1)} />;
}
