/**
 * The cover Home's Latest articles draws for a post (D11.17): a calm, minimal
 * Unsplash photo for the post's topic, on Home only. The topic comes from the
 * blog's one mapping (lib/blog/coverFor's coverTopic), so a post reads the same
 * topic everywhere; /blog, the post pages and the service pages keep the
 * illustrated covers. A topic without a photo here falls back to coverFor.
 *
 * Photos: public/design/home-articles, 800 x 520 webp (CREDITS.md there).
 */
import { coverFor, coverTopic } from '@/lib/blog/coverFor';

const DIR = '/design/home-articles';

/** The topics with a photo; every name matches a coverFor topic. */
export const HOME_COVER_TOPICS = [
  'ocd', 'focus', 'grief', 'addiction', 'anger', 'women', 'family', 'brain', 'body', 'sleep',
  'couple', 'esteem', 'work', 'anxiety', 'stress', 'mood', 'heal', 'mindful', 'calm',
];

export const HOME_COVERS = Object.fromEntries(HOME_COVER_TOPICS.map((t) => [t, `${DIR}/${t}.webp`]));

/** Home's cover for a post (or a title): a path under public/. */
export const homeCoverFor = (post) => HOME_COVERS[coverTopic(post)] || coverFor(post);
