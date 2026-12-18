/**
 * /blog, the Blog hub on the 12 Dec design (story 6.2 requirement 1, Figma
 * "Blog" 10312:11056): the blue hero with the search, "Browse by topic" (koott-b
 * 6.4's topics, "View more" opening every category), "Editor's pick" (a post
 * koott-b flags), "Latest articles" twelve to a page, the WhatsApp nudge and the
 * self-check band.
 *
 * Rendered on the server from koott-b (lib/api/public, tag `blog`, 5 minutes);
 * the search and "View more" are the client islands. Pages: /blog is page 1,
 * /blog?page=N the others (canonical to themselves, never in the sitemap; a bad
 * number shows page 1, one past the end the last page). /blog?topic=<slug>
 * lists a topic's posts the same way (an unknown topic is the plain hub). The
 * page keeps live koott.in's title, description and canonical (PAGE_SEO.blog)
 * and its h1, the wordmark line, visually hidden over Figma's wordmark.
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
import { PER_PAGE, clampPage, pageHref, parsePage } from '@/lib/blog/page';
import { publicApi } from '@/lib/api/public';
import { whatsappUrl } from '@/lib/contact';
import { buildMetadata, PAGE_SEO } from '@/lib/seo';

const TTL = 300;
const body = (json) => json?.data ?? json ?? null;
const one = (v) => (Array.isArray(v) ? v[0] : v);

/** The latest posts of one page: { posts, page, totalPages } (clamped to the last page), or null when koott-b fails. */
async function latestPage(page) {
  try {
    const read = async (p) => body(await publicApi.blogs.list({ limit: PER_PAGE, page: p, revalidate: TTL }));
    let data = await read(page);
    const total = Number(data?.pagination?.totalPages) || Math.ceil((Number(data?.pagination?.total) || 0) / PER_PAGE) || 1;
    const shown = clampPage(page, total);
    if (shown !== page) data = await read(shown);
    return { posts: Array.isArray(data?.blogs) ? data.blogs : [], page: shown, totalPages: total };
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
    const totalPages = Math.max(1, Math.ceil(all.length / PER_PAGE));
    const shown = clampPage(page, totalPages);
    return { topic: data.topic, posts: all.slice((shown - 1) * PER_PAGE, shown * PER_PAGE), page: shown, totalPages };
  } catch {
    return 'failed';
  }
}

/** Everything the hub shows for one address; shared by the metadata and the page. */
const loadHub = cache(async (topicSlug, requested) => {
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

const addressOf = async (props) => {
  const sp = (await props.searchParams) || {};
  const topic = one(sp.topic);
  return { topicSlug: typeof topic === 'string' && /^[a-z0-9-]{1,80}$/.test(topic) ? topic : null, requested: parsePage(sp.page) };
};

export async function generateMetadata(props) {
  const { topicSlug, requested } = await addressOf(props);
  const hub = await loadHub(topicSlug, requested);
  const topic = hub.topic ? hub.topic.slug : null;
  const page = hub.latest?.page || 1;
  return buildMetadata({ ...PAGE_SEO.blog, canonical: pageHref('/blog', page, { topic }) });
}

export default async function BlogPage(props) {
  const { topicSlug, requested } = await addressOf(props);
  const { topics, categories, pick, latest, topic } = await loadHub(topicSlug, requested);
  const chat = whatsappUrl();
  const extra = { topic: topic?.slug || null };

  return (
    <div className={base.root} data-k-skin="dec12" data-page="blog-hub">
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
        {pick && !topic && (latest?.page || 1) === 1 ? (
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
            <Pagination current={latest.page} total={latest.totalPages} hrefFor={(n) => pageHref('/blog', n, extra)} />
          </div>
        ) : null}
      </BlogHub>
      <WhatsAppNudge title={HUB_COPY.nudgeTitle} text={HUB_COPY.nudgeText} action={{ label: HUB_COPY.nudgeAction, href: chat }} />
      <SelfCheckBand title={HUB_COPY.selfCheckTitle} text={HUB_COPY.selfCheckText} items={SELF_CHECKS} link={SELF_CHECK_LINK} />
    </div>
  );
}
