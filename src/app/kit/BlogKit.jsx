/* Story 6.2: the blog's parts with sample words, on the service pages' base
   inside data-k-skin="dec12": HubHero in its blue look with the wordmark,
   TopicGroup's tile rows (every tile Figma draws), EditorsPickCard, PostList
   (rows, cards, the loading shapes), Pagination, ArticleHero (both chips),
   ArticleToc, KeyPoints, ArticleBody's article look with every block, and
   AuthorBioCard. e2e/journeys/kit.journey.mjs checks them at 390 and 1280. */
import { ArticleBody } from '@/components/sections/ArticleBody';
import { ArticleHero } from '@/components/sections/ArticleHero';
import { ArticleToc } from '@/components/sections/ArticleToc';
import { AuthorBioCard } from '@/components/sections/AuthorBioCard';
import { EditorsPickCard } from '@/components/sections/EditorsPickCard';
import { HubHero } from '@/components/sections/HubHero';
import { KeyPoints } from '@/components/sections/KeyPoints';
import { Pagination } from '@/components/sections/Pagination';
import { PostList, PostListSkeleton } from '@/components/sections/PostList';
import { TOPIC_TILES, TopicGroup } from '@/components/sections/TopicRow';
import base from '@/components/templates/ServicePage/ServicePage.module.css';
import blog from '@/components/features/blog/Blog.module.css';
import styles from './kit.module.css';

const TILE_ROWS = Object.entries(TOPIC_TILES).flatMap(([shape, colours]) => colours.map((colour) => ({
  slug: `${shape}-${colour}`, label: `${shape} · ${colour} (example)`, shape, colour, href: '#blog-parts',
})));

const POSTS = [
  { slug: 'kit-post-1', title: 'A post title (example)', tag: 'A category', image: '/design/concerns/breathe.webp', href: '#blog-parts' },
  { slug: 'kit-post-2', title: 'A longer post title that runs onto a second line (example)', tag: 'Another', image: '/design/concerns/monsoon-window.webp', href: '#blog-parts' },
  { slug: 'kit-post-3', title: 'A post with no picture (example)', tag: null, image: null, href: '#blog-parts' },
];

const PERSON = { name: 'A writer (example)', avatarUrl: '/design/service/face-1.webp', href: '#blog-parts' };
const REVIEWER = { name: 'A reviewer (example)', avatarUrl: null, href: null };

const BLOCKS = [
  { type: 'p', parts: ['A paragraph with ', { text: 'a link (example)', href: '#blog-parts' }, '.'] },
  { type: 'h2', text: 'An article heading (example)', id: 'kit-article-heading' },
  { type: 'ul', items: [['A list item (example)'], ['Another one']] },
  { type: 'pull_quote', segments: [{ text: 'A pull quote, ', accent: false }, { text: 'part of it in amber (example)', accent: true }] },
  { type: 'checklist', items: [{ title: 'A numbered item (example)', text: 'Its line.' }, { title: 'Another', text: 'Its line.' }] },
  { type: 'tips', items: [{ title: 'A tip card (example)', text: 'Its line.' }, { title: 'The last one is lime', text: 'Its line.' }] },
  { type: 'disclaimer', text: 'A disclaimer line (example).' },
];

export function BlogKit() {
  return (
    <section className={styles.servicePageKit} id="blog-parts" aria-label="Blog parts" data-testid="blog-parts-kit">
      <div className={base.root} data-k-skin="dec12">
        <HubHero
          tone="blue"
          headingLevel={2}
          titleId="kit-blog-hero-title"
          title="കൂട്ടക്ഷരങ്ങൾ"
          wordmark={{ src: '/design/blog/koottaksharangal.svg', width: 207.515, height: 39.497 }}
          kicker="A kicker line (example)"
          lead="A line under the wordmark."
          art={{ src: '/design/blog/reading-table.webp', alt: '' }}
        />
        <div className={`${blog.section} ${blog.topics}`}>
          <TopicGroup id="kit-blog-topics" look="tile" title="Tile rows (example)" rows={TILE_ROWS} />
        </div>
        <div className={blog.section}>
          <EditorsPickCard post={{ ...POSTS[0], title: "An editor's pick (example)", excerpt: 'Its excerpt.', author: 'A writer', date: '30 Nov 2026' }} />
          <PostList posts={POSTS} />
          <PostListSkeleton count={2} />
          <Pagination current={1} total={12} hrefFor={(n) => `#blog-page-${n}`} label="Pages (example)" />
        </div>
        <ArticleHero
          crumbs={[{ label: 'Blog', href: '#blog-parts' }, { label: 'A category', href: '#blog-parts' }]}
          title="An article title (example)"
          headingLevel={2}
          author={PERSON}
          reviewer={REVIEWER}
          image="/design/about/story-1.webp"
        />
        <div className={`${blog.column} ${blog.body}`}>
          <ArticleToc items={[{ id: 'kit-article-heading', text: 'An article heading (example)' }, { id: 'blog-parts', text: 'Back to the parts' }]} />
          <KeyPoints points={['A key point (example)', 'Another key point']} />
          <ArticleBody look="article" blocks={BLOCKS} />
          <AuthorBioCard person={PERSON} line="A line about them (example)." />
          <AuthorBioCard label="Verified by" person={REVIEWER} line="A line about them (example)." />
        </div>
        <div className={blog.related}>
          <div className={`${blog.column} ${blog.relatedInner}`}>
            <PostList look="card" posts={POSTS.slice(0, 2)} />
          </div>
        </div>
      </div>
    </section>
  );
}

export default BlogKit;
