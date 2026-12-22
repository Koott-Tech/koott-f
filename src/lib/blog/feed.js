/**
 * The blog's RSS feed, /blog-feed.xml, as koott.in serves it (story 8.2): the same channel
 * words, the 20 newest posts, and in each the same fields in the same order. Pure, so Jest
 * can test it.
 *
 * `guid` is how a reader's app knows a post it has already shown. koott.in's is the post's
 * Wix id, which koott-b does not keep yet: it is written when a post carries `wix_post_id`,
 * and left out when it does not. Never another value: every follower would get all the old
 * posts again as new.
 */
import { postHref } from './postHref';

/** Posts in the feed, as koott.in has them. */
export const FEED_POSTS = 20;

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

function item(post, site) {
  return ['<item>',
    `<title>${cdata(post.title)}</title>`,
    `<description>${cdata(post.excerpt)}</description>`,
    `<link>${escape(site + postHref(post.slug))}</link>`,
    post.wix_post_id ? `<guid isPermaLink="false">${escape(post.wix_post_id)}</guid>` : '',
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
