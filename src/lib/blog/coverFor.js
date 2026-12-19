/**
 * The cover every blog post shows (D11.11): a soft, uncluttered illustration
 * for the post's topic, in place of the blog's imported stock photo (or none).
 * Used by the blog's cards (components/features/blog/cards), the article hero,
 * Home's Latest articles and the service pages' posts, so the same post looks
 * the same everywhere, with no database change.
 *
 * The pictures are made for this, 960 x 620 webp, calm shapes in soft colours,
 * no text and no faces: Home's eight (public/design/home6/articles, D11.6) and
 * eleven more topics (public/design/blog/covers). The topic is read from the
 * title first, then the post's categories and tags; first match wins, in the
 * order below (the specific before the general); anything else gets the calm one.
 *
 * Open Graph and JSON-LD keep the post's own featured_image_url (an image
 * search and old shares already know it); a post without one shares its cover.
 */

const HOME = '/design/home6/articles';
const BLOG = '/design/blog/covers';

/** Each cover's path under public/. */
export const COVERS = {
  ocd: `${BLOG}/ocd.webp`,
  focus: `${BLOG}/focus.webp`,
  grief: `${BLOG}/grief.webp`,
  addiction: `${BLOG}/addiction.webp`,
  anger: `${BLOG}/anger.webp`,
  women: `${BLOG}/women.webp`,
  family: `${HOME}/family.webp`,
  brain: `${BLOG}/brain.webp`,
  body: `${BLOG}/body.webp`,
  sleep: `${HOME}/sleep.webp`,
  couple: `${HOME}/couple.webp`,
  esteem: `${BLOG}/esteem.webp`,
  work: `${HOME}/work.webp`,
  anxiety: `${HOME}/anxiety.webp`,
  stress: `${BLOG}/stress.webp`,
  mood: `${HOME}/mood.webp`,
  heal: `${HOME}/heal.webp`,
  mindful: `${BLOG}/mindful.webp`,
  calm: `${HOME}/calm.webp`,
};

export const DEFAULT_COVER = 'calm';

/** [cover, words] in the order they are tried. */
export const COVER_TOPICS = [
  ['ocd', /\b(ocd|obsess\w*|compulsi\w*|perfectionis\w*)\b/i],
  ['focus', /\b(adhd|attention[- ]deficit|procrastinat\w*|concentrat\w*|focus\w*)\b/i],
  ['grief', /\b(grief|griev\w*|bereave\w*|mourn\w*|loss of a loved|losing a loved)\b/i],
  ['addiction', /\b(addict\w*|alcohol\w*|substance|drugs?|smok\w*|digital detox|digital well-?being|screen[- ]time|social media|phones?|gaming|porn\w*|doom-?scroll\w*)\b/i],
  ['anger', /\b(anger|angry|rage|irritab\w*|temper)\b/i],
  ['women', /\b(women|woman|women’s|women's|superwoman|pcos|pregnan\w*|postpartum|menstrua\w*|menopaus\w*|hormon\w*)\b/i],
  ['family', /\b(teens?|teenagers?|child|children|childhood|kids?|parent\w*|adolescen\w*|school|exams?|students?|sons?|daughters?|toddlers?|little care)\b/i],
  ['brain', /\b(alzheimer\w*|dementia|memory|brain|neuro\w*|cognitive)\b/i],
  ['body', /\b(eating|food|diet|gut|nutrition|vitamin|weight|body image|psychosomatic|somatic|exercise|sports?|physical health|andropause)\b/i],
  ['sleep', /\b(sleep\w*|insomnia|nightmares?)\b/i],
  ['couple', /\b(relationships?|couples?|marri\w*|partners?|love|break-?ups?|heartbreak|divorce|wedding|dating|sex\w*|intimacy|boundar\w*)\b/i],
  ['esteem', /\b(self-?esteem|confiden\w*|self-?worth|self-?doubt|imposter|impostor|people[- ]pleas\w*|personality|insecur\w*|self-?image)\b/i],
  ['work', /\b(burn-?out|work(place|-life|load)?|jobs?|careers?|office|employ\w*|productiv\w*)\b/i],
  ['anxiety', /\b(anxiety|anxious|panic|worr\w*|overthink\w*|fears?|phobi\w*|nervous)\b/i],
  ['stress', /\b(stress\w*|overwhelm\w*|pressure)\b/i],
  ['mood', /\b(depress\w*|mood|seasonal|sad|sadness|lonel\w*|bipolar|suicid\w*|hopeless\w*)\b/i],
  ['heal', /\b(trauma\w*|ptsd|abuse\w*|heal\w*|abandon\w*)\b/i],
  ['mindful', /\b(mindful\w*|meditat\w*|self-?care|breath\w*|gratitude|happiness|habits?|wellness|well-?being|positive)\b/i],
];

const words = (v) => (Array.isArray(v) ? v : [])
  .map((x) => (typeof x === 'string' ? x : x?.name || x?.label || x?.slug || ''))
  .join(' · ');

const topicOf = (text) => COVER_TOPICS.find(([, re]) => re.test(text))?.[0] || null;

/** The cover's name for a post ({ title, categories?, category_refs?, tags? }) or a title. */
export function coverTopic(post) {
  const p = typeof post === 'string' ? { title: post } : post || {};
  return topicOf(String(p.title || ''))
    || topicOf(`${words(p.categories)} · ${words(p.category_refs)} · ${words(p.tags)}`)
    || DEFAULT_COVER;
}

/** The cover for a post (or a title): a path under public/. */
export const coverFor = (post) => COVERS[coverTopic(post)];
