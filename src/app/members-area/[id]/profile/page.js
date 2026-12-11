/**
 * /members-area/<id>/profile — a blog author's page, as koott.in serves it
 * (story 15.2, criterion 4; epic Decision 2026-12-08: the 25 live URLs answer
 * 200 as the author's page). Live: title "Member Page | Koott", no description,
 * the author's name as the one h1, ProfilePage + ImageObject JSON-LD, and the
 * author's posts. Here the same, with the blog's own listing (no new design):
 * the name and role in its heading, the posts as its cards.
 *
 * Data: GET /api/blogs/authors/:slug (koott-b migration 0042 and the koott.in
 * backup); the id in the URL is the author's slug. Unknown author (or a koott-b
 * without 0042, which has no such endpoint) → a real 404. Backend unreachable or
 * failing → throws (lib/api/public pages), so nothing broken is cached.
 */

import { notFound } from 'next/navigation';
import BlogListing from '@/components/BlogListing';
import { publicApi } from '@/lib/api/public';
import { decodeSlug } from '@/lib/decodeSlug';
import { authorProfileJsonLd, authorProfilePath, buildMetadata, JsonLd } from '@/lib/seo';

// Built once per author and kept for 5 minutes; nothing is built at `next build`.
export const revalidate = 300;
export async function generateStaticParams() { return []; }

async function loadAuthor(id) {
  const data = await publicApi.pages.blogAuthor(decodeSlug(id));
  if (!data?.author?.name) return null;
  // Post cards show their date from created_at (the /blog list's field).
  const posts = (data.posts || []).map((p) => ({ ...p, created_at: p.created_at || p.published_at }));
  return { author: data.author, posts };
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
      {/* Header.jsx is position:fixed and reserves no space of its own. */}
      <div style={{ paddingTop: 64 }}>
        <BlogListing
          initialPosts={posts}
          postsOnly
          emptyText="No posts yet."
          heading={{
            title: author.name,
            subtitle: author.title || undefined,
            intro: author.bio || `Everything ${author.name} has written for Koott.`,
          }}
        />
      </div>
    </>
  );
}
