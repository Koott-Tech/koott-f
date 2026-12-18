// The blog on the 12 Dec design (story 6.2) for the gate and the journeys, in
// koott-b story 6.4's shapes (blogController / blogContentController after
// migration 0050): GET /blogs?page|editors_pick (cards with is_editors_pick and
// pagination), /blogs/topics, /blogs/topics/:slug, /blogs/categories(/:slug),
// /blogs/authors/:slug and /blogs/slug/:slug (author, verified_by, key_points,
// category_refs). 140 published posts make Figma's twelve pages ("1 2 3 … 12");
// the first five are the hub frame's (10312:11130) and the article is the
// article frame's (10312:11462), with its words, blocks, key points and people.
// Pictures are the site's own (/public), never another host. Example data for
// tests only: none of it is on the site.
//
// site.mjs's BLOGS (the three posts the landing page and service pages show)
// stays as it is: GET /blogs without `page` or `editors_pick` still answers it.
//
// Two slugs stand for a koott-b that fails (500): the topic `outage` and the
// post `outage-post` (the journeys' error states).

const IMG = {
  breathe: '/design/concerns/breathe.webp',
  window: '/design/concerns/monsoon-window.webp',
  hands: '/design/concerns/cloud-hands.webp',
  sofa: '/design/concerns/couple-sofa.webp',
  team: '/design/about/story-1.webp',
};

export const BLOG_AUTHORS = [
  { slug: 'adheeba-beevi-bk', name: 'Adheeba Beevi BK', title: 'Counselling Psychologist', bio: null, avatar_url: '/design/service/face-2.webp' },
  { slug: 'aswathy-usha-raman', name: 'Dr. Aswathy Usha Raman', title: 'Clinical Psychologist', bio: null, avatar_url: '/design/service/aswathy.webp' },
].map((a) => ({ ...a, profile_path: `/members-area/${a.slug}/profile` }));

export const BLOG_CATEGORIES = [
  ['anxiety', 'Anxiety'], ['low-mood', 'Depression'], ['ocd-and-intrusive-thoughts', 'OCD'], ['self-checks', 'Self-checks'],
  ['couples-and-family', 'Relationships'], ['stress', 'Stress'], ['sleep', 'Sleep'],
].map(([slug, label], i) => ({ slug, label, description: '', seo_title: null, seo_description: null, path: `/blog/categories/${slug}`, sort_order: i }));

export const BLOG_TOPICS = [
  ['anxiety-and-stress', 'Anxiety and stress', ['anxiety', 'stress']],
  ['depression-and-mood', 'Depression and mood', ['low-mood']],
  ['ocd', 'OCD', ['ocd-and-intrusive-thoughts']],
  ['relationships', 'Relationships', ['couples-and-family']],
  ['self-checks', 'Self-checks', ['self-checks']],
].map(([slug, label, categories], i) => ({ slug, label, sort_order: i, categories }));

const labelOf = (slug) => BLOG_CATEGORIES.find((c) => c.slug === slug)?.label;
const day = (n) => new Date(Date.UTC(2026, 11, 12, 5) - n * 86_400_000).toISOString(); // n days before 12 Dec 2026

/** The article frame's post (10312:11462): its words, as blocks. */
const ARTICLE = {
  slug: 'anxiety-vs-stress-whats-the-difference',
  title: "Anxiety vs stress: what's the difference, and when should you worry?",
  excerpt: "We call almost everything tension. Here's how to tell stress from anxiety, and when it's time to talk to someone.",
  image: IMG.team,
  cats: ['anxiety', 'stress'],
  author: 'adheeba-beevi-bk',
  verifier: 'aswathy-usha-raman',
  pick: true,
  at: '2026-11-30T05:00:00.000Z',
  key_points: [
    'Stress answers a clear demand and eases once it passes.',
    'Anxiety often stays after the trigger, or comes without one.',
    'If worry lasts weeks and affects sleep, work or relationships, talk to someone.',
  ],
  structured_content: [
    { type: 'paragraph', text: "Ask a Malayali how they are and you'll often hear one word: tension. Exam tension, bus tension, what-will-the-neighbours-say tension. It's a handy word. But when it covers everything from a power bill to a pounding chest at 3 a.m., something important gets lost." },
    { type: 'heading', level: 2, text: 'What is stress?' },
    { type: 'paragraph', text: 'Stress is a response to a demand you can point to: a deadline, an argument, a hospital visit, a wedding to organise. Your heart beats faster, your shoulders tighten, your sleep gets lighter. Once the exam is over or the report is in, your body slowly settles.' },
    { type: 'heading', level: 2, text: 'What is anxiety?' },
    { type: 'paragraph', text: 'Anxiety is also a threat response, but the threat is often in the future, or bigger than the facts. It can stay after the trigger has passed, or arrive with no trigger at all. Over time, people start avoiding people, places and tasks just to escape the feeling.' },
    { type: 'pull_quote', segments: [{ text: 'Stress asks, ' }, { text: 'how do I get through this?', accent: true }] },
    { type: 'pull_quote', segments: [{ text: 'Anxiety ' }, { text: 'keeps asking, what if?', accent: true }] },
    { type: 'heading', level: 2, text: 'When tension becomes a concern' },
    { type: 'paragraph', text: 'Feeling tense before your PSC exam or a big meeting is normal. Pay closer attention when:' },
    { type: 'checklist', items: [
      { title: 'It lasts for weeks', text: 'You worry most days, even with nothing in front of you.' },
      { title: "It's hard to switch off", text: 'Your mind keeps circling the same thoughts.' },
      { title: 'Your body stays on alert', text: "A racing heart or upset stomach, even when you're safe." },
      { title: 'You start avoiding things', text: 'Calls, meetings, travel or gatherings feel like too much.' },
      { title: 'Sleep and appetite change', text: 'Thoughts keep you up, or wake you early.' },
      { title: 'You keep brushing it off', text: "You tell yourself it's just tension, while it shapes your days." },
    ] },
    { type: 'cta' },
    { type: 'heading', level: 2, text: 'Small things that help' },
    { type: 'tips', items: [
      { title: 'Name the feeling', text: "Swap 'I'm stressed' for 'I'm worried the interview won't go well'." },
      { title: 'Breathe in for 4, out for 6', text: 'Two to five minutes, gently. Stop if you feel dizzy.' },
      { title: 'Question the what-ifs', text: 'How likely is it, really? What could you do if it happened?' },
      { title: 'Keep a 15-minute worry slot', text: 'Write worries down, and come back to them later.' },
      { title: 'Move a little', text: 'A 20-minute walk after dinner is enough.' },
      { title: 'Watch evening chaya', text: 'Notice whether caffeine late in the day keeps you restless.' },
      { title: 'Tell someone you trust', text: '"I\'m not okay. I think it\'s more than tension."' },
    ] },
    { type: 'heading', level: 2, text: 'When to get professional help' },
    { type: 'paragraph', text: 'If anxiety lasts several weeks, feels hard to control, or starts affecting your work, sleep or relationships, talk to a psychologist. If chest pain or breathing trouble is new, sudden or severe, get a medical check first.' },
    { type: 'disclaimer', text: "This article is for general education and isn't a substitute for a professional assessment." },
  ],
};

/** The hub frame's latest five (10312:11130), newest first. */
const LATEST = [
  ['phq-9-test-am-i-depressed', 'PHQ-9 test: am I depressed? A simple self-check', ['self-checks', 'low-mood'], IMG.window],
  ['how-to-stop-overthinking-and-break-the-loop', 'How to stop overthinking and break the loop', ['anxiety'], IMG.breathe],
  ['types-of-ocd-six-common-themes', 'Types of OCD: six common themes, with examples', ['ocd-and-intrusive-thoughts'], IMG.hands],
  ['types-of-depression-explained-simply', 'Types of depression, explained simply', ['low-mood'], IMG.window],
  ['ocd-or-just-being-neat-how-to-tell', 'OCD or just being neat? How to tell', ['ocd-and-intrusive-thoughts'], IMG.hands],
];

const MORE_TITLES = ['A short read on sleep', 'Talking to family about therapy', 'When exams feel too big', 'Small steps on low days', 'Arguments that go in circles', 'Worry at work'];
const MORE_CATS = [['sleep'], ['couples-and-family'], ['stress'], ['low-mood'], ['couples-and-family'], ['anxiety']];
const MORE_IMG = [IMG.breathe, IMG.sofa, IMG.window, IMG.hands];

function rows() {
  const out = LATEST.map(([slug, title, cats, image], i) => ({ slug, title, cats, image, at: day(i + 1), author: 'adheeba-beevi-bk' }));
  out.push(ARTICLE);
  for (let i = 0; out.length < 140; i += 1) {
    out.push({
      slug: `example-post-${i + 1}`,
      title: `${MORE_TITLES[i % MORE_TITLES.length]} (example ${i + 1})`,
      cats: MORE_CATS[i % MORE_CATS.length],
      image: MORE_IMG[i % MORE_IMG.length],
      at: day(20 + i),
      author: i % 2 ? 'aswathy-usha-raman' : 'adheeba-beevi-bk',
    });
  }
  return out.map((r, i) => ({ ...r, id: `blog-62-${String(i + 1).padStart(4, '0')}` }));
}

const ROWS = rows();
const authorOf = (slug) => BLOG_AUTHORS.find((a) => a.slug === slug) || null;

/** GET /blogs's card. */
const card = (r) => ({
  id: r.id, slug: r.slug, title: r.title, excerpt: r.excerpt || null, featured_image_url: r.image,
  author_name: authorOf(r.author)?.name || null, status: 'published', tags: [], categories: r.cats.map(labelOf),
  read_time_minutes: 5, created_at: r.at, updated_at: r.at, published_at: r.at, is_editors_pick: r.pick === true,
});
/** A category's, an author's or a topic's post card. */
const postCard = (r) => {
  const { status: _s, created_at: _c, updated_at: _u, is_editors_pick: _p, ...c } = card(r);
  return { ...c, author_slug: r.author, seo_title: null, seo_description: null, modified_at: r.at };
};

/** GET /blogs?page|editors_pick → { blogs, pagination } (limit 1–200, default 10). */
export function hubBlogList({ limit, page, editors_pick: pick } = {}) {
  const lim = Math.min(Math.max(parseInt(limit, 10) || 10, 1), 200);
  const pg = Math.max(parseInt(page, 10) || 1, 1);
  const all = ROWS.filter((r) => (pick === 'true' ? r.pick : true));
  return {
    blogs: all.slice((pg - 1) * lim, pg * lim).map(card),
    pagination: { page: pg, limit: lim, total: all.length, totalPages: Math.ceil(all.length / lim) },
  };
}

export const blogTopics = () => ({
  topics: BLOG_TOPICS.map((t) => ({ ...t, post_count: ROWS.filter((r) => r.cats.some((c) => t.categories.includes(c))).length })),
});

/** GET /blogs/topics/:slug → { topic, posts }, null for an unknown one, 'outage' for the failing one. */
export function blogTopic(slug) {
  if (slug === 'outage') return 'outage';
  const topic = blogTopics().topics.find((t) => t.slug === slug);
  return topic ? { topic, posts: ROWS.filter((r) => r.cats.some((c) => topic.categories.includes(c))).map(postCard) } : null;
}

export const blogCategories = () => ({
  categories: BLOG_CATEGORIES.map((c) => ({ ...c, post_count: ROWS.filter((r) => r.cats.includes(c.slug)).length })),
});

export function blogCategory(slug) {
  const cat = blogCategories().categories.find((c) => c.slug === slug);
  return cat ? { category: cat, posts: ROWS.filter((r) => r.cats.includes(slug)).map(postCard) } : null;
}

export function blogAuthor(slug) {
  const a = authorOf(slug);
  if (!a) return null;
  const posts = ROWS.filter((r) => r.author === slug).map(postCard);
  return { author: { ...a, post_count: posts.length }, posts };
}

/** GET /blogs/slug/:slug → the post with 6.4's fields; null for an unknown one; 'outage' for the failing one. */
export function blogPost(slug) {
  if (slug === 'outage-post') return 'outage';
  const r = ROWS.find((x) => x.slug === slug);
  if (!r) return null;
  return {
    ...card(r),
    content: r.structured_content ? '' : `<p>${r.excerpt || r.title}</p>`,
    structured_content: r.structured_content || [],
    seo_title: null, seo_description: null, author_slug: r.author, modified_at: r.at,
    author: authorOf(r.author),
    verified_by: r.verifier ? authorOf(r.verifier) : null,
    key_points: r.key_points || [],
    category_refs: r.cats.map((s) => BLOG_CATEGORIES.find((c) => c.slug === s)).map((c) => ({ slug: c.slug, label: c.label, path: c.path })),
  };
}
