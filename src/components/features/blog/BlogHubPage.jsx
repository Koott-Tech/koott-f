/**
 * The Blog hub on the 12 Dec design (story 6.2 requirement 1, Figma "Blog"
 * 10312:11056), shared by /blog (page 1) and koott.in's /blog/page/N (decision
 * U2, story D6.2): the blue hero with the search, "Browse by topic" (koott-b
 * 6.4's topics, "View more" opening every category), "Editor's pick" (a post
 * koott-b flags, page 1 only), "Latest articles" 20 to a page newest first as
 * koott.in has them (170 posts → 9 pages), the WhatsApp nudge and the self-check
 * band.
 *
 * Rendered on the server from koott-b (lib/api/public, tag `blog`, 5 minutes);
 * the search and "View more" are the client islands. Every page keeps live
 * koott.in's title and description (PAGE_SEO.blog) with a self canonical
 * (/blog, /blog/page/N), <link rel="prev|next"> to its neighbours, and live's
 * h1, the wordmark line, visually hidden over Figma's wordmark. A page past the
 * end is a 404 (the page decides, from `latest.outOfRange`).
 *
 * /blog?topic=<slug> (koott-f's own topics) lists a topic's posts a page at a
 * time with ?page=N (an unknown topic is the plain hub).
 *
 * A read that fails hides its section (topics, pick) or shows the error line
 * with Try again (the latest posts); nothing made up stands in.
 */
import { cache } from 'react';
import { StateBlock } from '@/components/composites/StateBlock';
import { BlogHub } from '@/components/features/blog/BlogHub';
import { RetryRead } from '@/components/features/blog/RetryRead';
import { TopicsMore } from '@/components/features/blog/TopicsMore';
import { toPick, toRows } from '@/components/features/blog/cards';
import styles from '@/components/features/blog/Blog.module.css';
import { EditorsPickCard } from '@/components/sections/EditorsPickCard';
import { Pagination } from '@/components/sections/Pagination';
import { PostList } from '@/components/sections/PostList';
import { SelfCheckBand } from '@/components/sections/SelfCheckBand';
import { TopicGroup } from '@/components/sections/TopicRow';
import { WhatsAppNudge } from '@/components/sections/WhatsAppNudge';
import base from '@/components/templates/ServicePage/ServicePage.module.css';
import { BLOG_COPY, categoryRows, topicRows } from '@/data/blogHub';
import { HUB_COPY, SELF_CHECKS, SELF_CHECK_LINK } from '@/data/concernsHub';
import { isEditorsPick } from '@/lib/blog/articleFields';
import { HUB_PER_PAGE, clampPage, pageCount, pageHref, pagedHref, prevNext } from '@/lib/blog/page';
import { publicApi } from '@/lib/api/public';
import { whatsappUrl } from '@/lib/contact';
import { buildMetadata, PAGE_SEO } from '@/lib/seo';

const TTL = 300;
const HUB = '/blog';
const body = (json) => json?.data ?? json ?? null;

/**
 * One page of the latest posts: { posts, page, totalPages }, { outOfRange: true }
 * past the end (page 1 is never out of range), or null when koott-b fails.
 */
async function latestPage(page) {
  try {
    const data = body(await publicApi.blogs.list({ limit: HUB_PER_PAGE, page, revalidate: TTL }));
    const total = Number(data?.pagination?.total);
    const totalPages = Number(data?.pagination?.totalPages)
      || (Number.isFinite(total) ? pageCount(total, HUB_PER_PAGE) : 1);
    if (page > 1 && page > totalPages) return { outOfRange: true };
    return { posts: Array.isArray(data?.blogs) ? data.blogs : [], page, totalPages: Math.max(1, totalPages) };
  } catch {
    return null;
  }
}

/** A topic's posts, a page at a time ({ topic, posts, page, totalPages }); null for an unknown topic; 'failed' on an outage. */
async function topicPage(slug, page) {
  try {
    const data = await publicApi.pages.blogTopic(slug);
    if (!data?.topic) return null;
    const all = Array.isArray(data.posts) ? data.posts : [];
    const totalPages = pageCount(all.length, HUB_PER_PAGE);
    const shown = clampPage(page, totalPages);
    return { topic: data.topic, posts: all.slice((shown - 1) * HUB_PER_PAGE, shown * HUB_PER_PAGE), page: shown, totalPages };
  } catch {
    return 'failed';
  }
}

/** Everything the hub shows for one address; shared by the metadata and the page. */
export const loadHub = cache(async (topicSlug, requested) => {
  const [topics, categories, pick, topic] = await Promise.all([
    publicApi.blogs.topics({ revalidate: TTL }).then((j) => body(j)?.topics).catch(() => null),
    publicApi.blogs.categories({ revalidate: TTL }).then((j) => body(j)?.categories).catch(() => null),
    publicApi.blogs.list({ editorsPick: true, limit: 1, revalidate: TTL }).then((j) => body(j)?.blogs?.find(isEditorsPick) || null).catch(() => null),
    topicSlug ? topicPage(topicSlug, requested) : null,
  ]);
  const byTopic = topic && topic !== 'failed' ? topic : null;
  const latest = byTopic || (topic === 'failed' ? null : await latestPage(requested));
  return { topics: topicRows(topics || []), categories: categoryRows(categories || []), pick, latest, topic: byTopic?.topic || null };
});

/** A hub page's own address: /blog/page/N for the latest posts, the query form for a topic. */
export const hubHref = (page, topic) => (topic ? pageHref(HUB, page, { topic }) : pagedHref(HUB, page));

/** The hub's metadata: live's title and description, a self canonical. */
export function hubMetadata(hub) {
  const topic = hub.topic ? hub.topic.slug : null;
  const page = hub.latest?.page || 1;
  return buildMetadata({ ...PAGE_SEO.blog, canonical: hubHref(page, topic) });
}

export function BlogHubPage({ hub }) {
  const { topics, categories, pick, latest, topic } = hub;
  const chat = whatsappUrl();
  const page = latest?.page || 1;
  const hrefFor = (n) => hubHref(n, topic?.slug || null);
  const { prev, next } = latest ? prevNext(HUB, page, latest.totalPages) : { prev: null, next: null };

  return (
    <div className={base.root} data-k-skin="dec12" data-page="blog-hub">
      {/* React hoists these into <head>; a topic list keeps its query pages. */}
      {!topic && prev ? <link rel="prev" href={prev} /> : null}
      {!topic && next ? <link rel="next" href={next} /> : null}
      <h1 className={styles.visuallyHidden}>{BLOG_COPY.h1}</h1>
      <BlogHub copy={BLOG_COPY} art={{ src: '/design/blog/reading-table.webp', alt: '' }}>
        {topics.length ? (
          <div className={`${styles.section} ${styles.topics}`}>
            <TopicGroup id="blog" look="tile" headingLevel={2} title={BLOG_COPY.topicsTitle} rows={topics}>
              {categories.length ? (
                <TopicsMore label={BLOG_COPY.viewMore}>
                  <TopicGroup id="blog-categories" rows={categories} />
                </TopicsMore>
              ) : null}
            </TopicGroup>
          </div>
        ) : null}
        {pick && !topic && page === 1 ? (
          <section className={styles.section} aria-labelledby="blog-pick-title">
            <h2 id="blog-pick-title" className={styles.heading}>{BLOG_COPY.pickTitle}</h2>
            <EditorsPickCard post={toPick(pick)} />
          </section>
        ) : null}
        <section id="latest" className={`${styles.section} ${styles.latest}`} aria-labelledby="blog-latest-title">
          <h2 id="blog-latest-title" className={styles.heading}>{topic?.label || BLOG_COPY.latestTitle}</h2>
          {!latest ? <RetryRead />
            : latest.posts.length ? <PostList posts={toRows(latest.posts)} />
              : <StateBlock state="empty" empty={{ icon: 'file-06', text: BLOG_COPY.authorEmpty }} />}
        </section>
        {latest && latest.totalPages > 1 ? (
          <div className={styles.pagination}>
            <Pagination current={page} total={latest.totalPages} hrefFor={hrefFor} />
          </div>
        ) : null}
      </BlogHub>
      <WhatsAppNudge title={HUB_COPY.nudgeTitle} text={HUB_COPY.nudgeText} action={{ label: HUB_COPY.nudgeAction, href: chat }} />
      <SelfCheckBand title={HUB_COPY.selfCheckTitle} text={HUB_COPY.selfCheckText} items={SELF_CHECKS} link={SELF_CHECK_LINK} />
    </div>
  );
}
