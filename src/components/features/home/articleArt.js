/**
 * The cover each Latest articles card shows (D11.6): a soft, uncluttered
 * illustration that fits the post's topic, in place of the blog's stock photo.
 * The pictures are made for this (public/design/home6/articles/*.webp, 960 x
 * 620): calm shapes in soft colours, no people's faces. The topic is read from
 * the title, first match wins; anything else gets the calm one.
 */

const ART = '/design/home6/articles';

/** [name, words] in the order they are tried; the name is the file. */
export const ARTICLE_TOPICS = [
  ['family', /\b(teen|teenager|child|children|kid|kids|parent|parenting|adolescen\w*|school|exam|son|daughter)\b/i],
  ['sleep', /\b(sleep|insomnia|night|nightmares?)\b/i],
  ['couple', /\b(relationships?|couples?|marri\w*|partner|love|break-?up|divorce|wedding)\b/i],
  ['work', /\b(burnout|burn-out|work|workplace|job|career|office|stress)\b/i],
  ['anxiety', /\b(anxiety|anxious|panic|worry|worries|overthinking|fear|phobias?|ocd)\b/i],
  ['mood', /\b(depression|depressed|mood|seasonal|sad|sadness|lonel\w*|bipolar)\b/i],
  ['heal', /\b(grief|loss|trauma|ptsd|abuse|heal\w*|bereave\w*)\b/i],
];

/** The cover for a post titled `title`: a path under public/. */
export function articleArt(title = '') {
  const t = String(title || '');
  const hit = ARTICLE_TOPICS.find(([, words]) => words.test(t));
  return `${ART}/${hit ? hit[0] : 'calm'}.webp`;
}
