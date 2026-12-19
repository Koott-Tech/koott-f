/**
 * The cover each Latest articles card shows (D11.6), by title. Since D11.11 the
 * blog's one topic-to-cover mapping lives in lib/blog/coverFor (used by the
 * blog's cards, the article hero and Home); this stays for callers by title.
 */
import { coverFor, COVER_TOPICS } from '@/lib/blog/coverFor';

export const ARTICLE_TOPICS = COVER_TOPICS;

/** The cover for a post titled `title`: a path under public/. */
export const articleArt = (title = '') => coverFor(String(title || ''));
