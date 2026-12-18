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
 * without 0042, which has no such endpoint) → a real 404. Backend unreachable or
 * failing → throws (lib/api/public pages), so nothing broken is cached.
 */

import { notFound } from 'next/navigation';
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

async function loadAuthor(id) {
  const data = await publicApi.pages.blogAuthor(decodeSlug(id));
  if (!data?.author?.name) return null;
  return { author: data.author, posts: Array.isArray(data.posts) ? data.posts : [] };
}

export async function generateMetadata({ params }) {
  const { id } = await params;
  const found = await loadAuthor(id);
  // Called here (before any HTML streams) so an unknown author answers a real 404.
  if (!found) notFound();
  const { author } = found;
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
  const found = await loadAuthor(id);
  if (!found) notFound();
  const { author, posts } = found;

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
