/**
 * DEMO — placeholder stories, articles, videos and podcasts for the therapist profile
 * (Koott 2.0), so the Media section, the videos rail and the avatar story ring can be
 * seen before therapists publish their own. Every asset is local: each thumbnail is a photo
 * fitting the item's topic (profileMediaImages.js, /public/design/profile-media; D11.15),
 * portrait clips from /public/demo, audio from /public/audio.
 *
 * Which profile gets what is fixed, so the demo looks the same on every load:
 *   index 0 in the public list   everything — stories, the videos rail and all three kinds
 *   index 1                      nothing (shows the empty state: no Media tab, no ring)
 *   index 2 and up               a mix, chosen by a random generator seeded with the slug
 *
 * The index is the therapist's place in /public/psychologists sorted by display_order,
 * then name — see orderedForDemo().
 *
 * Off with NEXT_PUBLIC_DEMO_MEDIA=false (on by default). Delete this file and its use in
 * TherapistProfile2 once real media exists.
 */

import { imagesFor } from './profileMediaImages';

export const DEMO_MEDIA_ON = String(process.env.NEXT_PUBLIC_DEMO_MEDIA ?? 'true').toLowerCase() !== 'false';

/* Portrait (9:16) placeholder clips, so a story fills the screen the way a real one will. */
const CLIP_A = '/demo/story-1.mp4';
const CLIP_B = '/demo/story-2.mp4';
const AUDIO = '/audio/voice-placeholder.m4a';

const CLIPS = [
  { title: 'A short hello', url: CLIP_A },
  { title: 'What a first session is like', url: CLIP_B },
  { title: 'When to reach out', url: CLIP_A },
  { title: 'One breathing exercise', url: CLIP_B },
];

const ARTICLES = [
  { title: 'Why overthinking gets louder at night, and three things that help', meta: '5 min read · Oct 2026' },
  { title: 'How to start therapy when your family does not believe in it', meta: '7 min read · Sep 2026' },
  { title: 'Five small habits that make low-mood days lighter', meta: '4 min read · Aug 2026' },
  { title: 'What to say in your first session (and what you can leave out)', meta: '6 min read · Jul 2026' },
  { title: 'Living abroad and missing home: naming the feeling', meta: '5 min read · Jun 2026' },
  { title: 'Arguments that loop: a gentler way out', meta: '8 min read · May 2026' },
];

const VIDEOS = [
  { title: 'Grounding in two minutes', meta: '2 min · Video' },
  { title: 'Is it stress or burnout?', meta: '4 min · Video' },
  { title: 'Talking to your parents about therapy', meta: '6 min · Video' },
  { title: 'Sleep and the racing mind', meta: '3 min · Video' },
];

const PODCASTS = [
  { title: 'Koott Conversations: anxiety in your twenties', meta: '24 min · Episode 12' },
  { title: 'Koott Conversations: relationships across distance', meta: '31 min · Episode 9' },
];

/** /public/psychologists in its stable order: display_order (missing last), then name. */
export function orderedForDemo(list) {
  const nm = (t) => `${t?.first_name || ''} ${t?.last_name || ''}`.trim().toLowerCase() || String(t?.name || '').toLowerCase();
  const ord = (t) => {
    const n = Number(t?.display_order);
    return Number.isFinite(n) && t?.display_order !== null && t?.display_order !== '' ? n : Infinity;
  };
  return [...(list || [])].sort((a, b) => (ord(a) - ord(b)) || nm(a).localeCompare(nm(b)));
}

/** A 32-bit FNV-1a hash of the slug: the seed for the mix. */
export function slugHash(slug) {
  let h = 0x811c9dc5;
  const s = String(slug || '');
  for (let i = 0; i < s.length; i += 1) {
    h ^= s.charCodeAt(i);
    h = Math.imul(h, 0x01000193) >>> 0;
  }
  return h >>> 0;
}

/** mulberry32: small, seeded, good enough to pick a demo mix. */
function seeded(seed) {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6D2B79F5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

const EMPTY = Object.freeze({ clips: [], media: [] });

/* Each item gets the photo of its topic, also as the clip's poster in the viewer. */
const withPhotos = (items, type) => {
  const pics = imagesFor(items.map((m) => ({ title: m.title, type: m.type || type })));
  return items.map((m, i) => ({ ...m, thumb: pics[i], ...(m.url && /\.mp4$/.test(m.url) ? { poster: pics[i] } : {}) }));
};

function build({ clips, articles, videos, podcasts }) {
  return {
    clips: withPhotos(CLIPS.slice(0, clips), 'story'),
    media: withPhotos([
      ...ARTICLES.slice(0, articles).map((m) => ({ ...m, type: 'article', url: '/blog' })),
      ...VIDEOS.slice(0, videos).map((m, i) => ({ ...m, type: 'video', url: i % 2 ? CLIP_B : CLIP_A })),
      ...PODCASTS.slice(0, podcasts).map((m) => ({ ...m, type: 'podcast', url: AUDIO })),
    ]),
  };
}

/**
 * The demo stories (clips, which also fill the videos rail) and media for the
 * therapist at `index` in orderedForDemo(). (`photo` is accepted but no longer used: every
 * thumbnail is a topic photo, D11.15.)
 */
export function demoMediaFor({ slug, index, enabled = DEMO_MEDIA_ON } = {}) {
  if (!enabled || !Number.isInteger(index) || index < 0) return EMPTY;
  if (index === 0) return build({ clips: 4, articles: 6, videos: 4, podcasts: 2 });
  if (index === 1) return EMPTY;
  const r = seeded(slugHash(slug));
  const pick = (max) => (r() < 0.5 ? 0 : 1 + Math.floor(r() * max));
  const mix = { clips: pick(3), articles: pick(4), videos: pick(3), podcasts: pick(2) };
  // A mix is never empty — that is what index 1 is for.
  if (!mix.articles && !mix.videos && !mix.podcasts) mix[['articles', 'videos', 'podcasts'][Math.floor(r() * 3)]] = 1 + Math.floor(r() * 2);
  return build(mix);
}
