/**
 * GET /blog-feed.xml: the blog as an RSS feed, at koott.in's own address, so the readers and
 * services that follow it keep getting new posts (story 8.2; lib/blog/feed). The posts are
 * the blog hub's own read, kept for 5 minutes like the hub. When koott-b cannot be asked
 * the answer is a 503: a reader tries again, where an empty feed would drop every post.
 */
import { publicApi } from '@/lib/api/public';
import { FEED_POSTS, feedXml } from '@/lib/blog/feed';
import { newestFirst } from '@/lib/blog/page';
import { SITE_URL } from '@/lib/seo';

// Asked for, never built: `next build` has no koott-b.
export const dynamic = 'force-dynamic';
const TTL = 300;

export async function GET() {
  let posts = [];
  try {
    const json = await publicApi.blogs.list({ limit: FEED_POSTS, page: 1, revalidate: TTL });
    posts = ((json?.data ?? json)?.blogs || []).filter((p) => p?.slug && p.title).sort(newestFirst);
  } catch (err) {
    console.error('[blog-feed]', err);
  }
  if (!posts.length) return new Response('The feed is not available for the moment.', { status: 503, headers: { 'Retry-After': '300', 'Cache-Control': 'no-store' } });
  return new Response(feedXml(posts, { site: SITE_URL }), {
    headers: { 'Content-Type': 'text/xml; charset=UTF-8', 'Cache-Control': `public, max-age=${TTL}` },
  });
}
