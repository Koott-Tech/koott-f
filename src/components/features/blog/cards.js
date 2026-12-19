/**
 * koott-b's post cards (GET /blogs, a category's or an author's posts) as the
 * blog's sections draw them (story 6.2). Pure.
 */
import { cardDate, cardTag } from '@/lib/blog/articleFields';
import { formatBlogDate } from '@/lib/blog/date';
import { coverFor } from '@/lib/blog/coverFor';

/**
 * A card → PostList's post ({ slug, title, tag, image }). Cards without a slug or
 * title are dropped. `image` is the post's soft topic cover (lib/blog/coverFor, D11.11).
 */
export const toRow = (card) => ({
  slug: card.slug,
  title: card.title,
  tag: cardTag(card),
  image: coverFor(card),
});

export const toRows = (cards) => (Array.isArray(cards) ? cards : []).filter((c) => c?.slug && c?.title).map(toRow);

/** A card → EditorsPickCard's post. */
export const toPick = (card) => ({
  ...toRow(card),
  excerpt: card.excerpt || null,
  author: card.author_name || null,
  date: formatBlogDate(cardDate(card)),
});
