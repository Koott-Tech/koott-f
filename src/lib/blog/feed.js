/**
 * The blog's RSS feed, /blog-feed.xml, as koott.in serves it (story 8.2): the same channel
 * words, the 20 newest posts, and in each the same fields in the same order. Pure, so Jest
 * can test it.
 *
 * `guid` is how a reader's app knows a post it has already shown. koott-b gives it as
 * `wix_post_id`: the id koott.in's own feed uses, or null for a post written after the move,
 * whose own address is then its id. No guid is sent when the id of an old post is not known:
 * another value would show every follower that post again as new. That is a post without the
 * field (a koott-b or a database that does not have it yet), and one that says null though
 * koott.in had it already: the ids were not loaded.
 */
import { postHref } from './postHref';

/** Posts in the feed, as koott.in has them. */
export const FEED_POSTS = 20;

/** Every post published before this was in koott.in's own feed (read on 23 December 2026) and has a Wix id. */
const WRITTEN_IN_WIX_BEFORE = Date.parse('2026-12-24T00:00:00Z');

const TITLE = 'Koott Care™ ';
const DESCRIPTION = 'Experienced psychologists, counsellors & psychiatrists—Koott brings trusted mental health care to Malayalees, online and in your language. Talk to us!';

const cdata = (s) => `<![CDATA[${String(s ?? '').replace(/]]>/g, ']]]]><![CDATA[>')}]]>`;
const escape = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&apos;' })[c]);
const rfcDate = (d) => new Date(d).toUTCString();

/** A cover as koott.in's feed gives it: Wix makes a PNG of at most 1000 px; any other file as it is. */
function enclosure(url, site) {
  if (!url) return '';
  const wix = url.match(/^https:\/\/static\.wixstatic\.com\/media\/[^/]+/);
  if (wix) return `<enclosure url="${escape(wix[0])}/v1/fit/w_1000,h_1000,al_c,q_80/file.png" length="0" type="image/png"/>`;
  const type = { jpg: 'jpeg', jpeg: 'jpeg', webp: 'webp', avif: 'avif', gif: 'gif' }[url.split(/[?#]/)[0].split('.').pop().toLowerCase()] || 'png';
  return `<enclosure url="${escape(new URL(url, site).href)}" length="0" type="image/${type}"/>`;
}

function guid(post, link) {
  if (post.wix_post_id) return `<guid isPermaLink="false">${escape(post.wix_post_id)}</guid>`;
  const writtenHere = post.wix_post_id === null && new Date(post.published_at || post.created_at) >= WRITTEN_IN_WIX_BEFORE;
  return writtenHere ? `<guid isPermaLink="true">${link}</guid>` : '';
}

function item(post, site) {
  const link = escape(site + postHref(post.slug));
  return ['<item>',
    `<title>${cdata(post.title)}</title>`,
    `<description>${cdata(post.excerpt)}</description>`,
    `<link>${link}</link>`,
    guid(post, link),
    ...(post.categories || []).map((c) => `<category>${cdata(c)}</category>`),
    `<pubDate>${rfcDate(post.published_at || post.created_at)}</pubDate>`,
    enclosure(post.featured_image_url, site),
    post.author_name ? `<dc:creator>${escape(post.author_name)}</dc:creator>` : '',
    '</item>'].join('');
}

/** The whole feed. `posts` newest first, as GET /blogs lists them. */
export function feedXml(posts, { site, now = new Date() }) {
  return `<?xml version="1.0" encoding="UTF-8"?><rss xmlns:dc="http://purl.org/dc/elements/1.1/" xmlns:content="http://purl.org/rss/1.0/modules/content/" xmlns:atom="http://www.w3.org/2005/Atom" version="2.0"><channel>`
    + `<title>${cdata(TITLE)}</title><description>${cdata(DESCRIPTION)}</description><link>${escape(site)}/blog</link><generator>Koott</generator><lastBuildDate>${rfcDate(now)}</lastBuildDate>`
    + `<atom:link href="${escape(site)}/blog-feed.xml" rel="self" type="application/rss+xml"/>${posts.slice(0, FEED_POSTS).map((p) => item(p, site)).join('')}</channel></rss>`;
}
