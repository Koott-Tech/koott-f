/**
 * /members-area/<id>/profile — a blog author's page, as koott.in serves it
 * (story 15.2, criterion 4; epic Decision 2026-12-08: the 25 live URLs answer
 * 200 as the author's page). Live: title "Member Page | Koott", no description,
 * the author's name as the one h1, ProfilePage + ImageObject JSON-LD, and the
 * author's posts. Here the same on the 12 Dec frame (story 6.2 requirement 4):
 * their role over their name (the h1) and their bio, then their posts as the
 * Blog hub's rows.
 *
 * Data: GET /api/blogs/authors/:slug (koott-b migration 0042 and the koott.in
 * backup); the id in the URL is the author's slug. Unknown author (or a koott-b
 * without 0042, which has no such endpoint) → a real 404; the number of a member who is no
 * author → one 308 to the blog. Backend unreachable or failing → throws (lib/api/public pages), so nothing broken is cached.
 */

import { notFound, permanentRedirect } from 'next/navigation';
import { toRows } from '@/components/features/blog/cards';
import styles from '@/components/features/blog/Blog.module.css';
import { StateBlock } from '@/components/composites/StateBlock';
import { PageHead } from '@/components/sections/PageHead';
import { PostList } from '@/components/sections/PostList';
import base from '@/components/templates/ServicePage/ServicePage.module.css';
import { BLOG_COPY, authorLead } from '@/data/blogHub';
import { publicApi } from '@/lib/api/public';
import { decodeSlug } from '@/lib/decodeSlug';
import { authorProfileJsonLd, authorProfilePath, buildMetadata, JsonLd } from '@/lib/seo';

// Built once per author and kept for 5 minutes; nothing is built at `next build`.
export const revalidate = 300;
export async function generateStaticParams() { return []; }

/** Wix's own number of a member, sometimes with a few digits more. */
const MEMBER_NUMBER = /^[0-9a-f]{8}(-[0-9a-f]{4}){3}-[0-9a-f]{12}\d*$/i;

async function loadAuthor(id) {
  const data = await publicApi.pages.blogAuthor(decodeSlug(id));
  if (!data?.author?.name) return null;
  return { author: data.author, posts: Array.isArray(data.posts) ? data.posts : [] };
}

/** Is this the number of a member who is no author? False when koott-b has no list of authors (before 0042). */
async function isOtherMember(id) {
  if (!MEMBER_NUMBER.test(id)) return false;
  const json = await publicApi.blogs.authors({ revalidate: 300 }).catch((e) => {
    if (e?.status === 404) return null;
    throw e;
  });
  const authors = json?.data?.authors;
  return Array.isArray(authors) && authors.length > 0 && !authors.some((a) => a.slug === id);
}

/** The author, or one 308 to the blog for a member who never wrote, or a 404. The page and its metadata both ask. */
async function authorOrAway(id) {
  const found = await loadAuthor(id);
  if (found) return found;
  // Wix gave every member such a page, and Google knows some of them.
  if (await isOtherMember(id)) permanentRedirect('/blog');
  return notFound();
}

export async function generateMetadata({ params }) {
  const { id } = await params;
  // Called here (before any HTML streams) so an unknown author answers a real 404.
  const { author } = await authorOrAway(id);
  return buildMetadata({
    // koott.in's own title for every member page, word for word; it has no description.
    title: 'Member Page | Koott',
    description: null,
    canonical: authorProfilePath(author.slug),
    image: author.avatar_url || '/logo.png',
    type: 'profile',
  });
}

export default async function MemberProfilePage({ params }) {
  const { id } = await params;
  const { author, posts } = await authorOrAway(id);

  return (
    <>
      <JsonLd data={authorProfileJsonLd(author, posts)} />
      <div className={base.root} data-k-skin="dec12" data-page="blog-author">
        <div className={`${styles.column} ${styles.listHead}`}>
          <PageHead overline={author.title || undefined} title={author.name} lead={author.bio || authorLead(author.name)} />
        </div>
        <div className={`${styles.column} ${styles.listBody}`}>
          {posts.length ? <PostList posts={toRows(posts)} />
            : <StateBlock state="empty" empty={{ icon: 'file-06', text: BLOG_COPY.authorEmpty }} />}
        </div>
      </div>
    </>
  );
}
