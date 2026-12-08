// Site-wide content: GET /blogs (the landing page's "From our blog") and
// GET /site-config/:key (the footer reads site_footer; nothing stored → its default).

export const BLOGS = [
  {
    id: 'blog-0001',
    slug: 'why-overthinking-gets-louder-at-night',
    title: 'Why overthinking gets louder at night, and three things that help',
    excerpt: 'The quiet makes room for every worry at once. Here is what helps.',
    cover_image_url: '/design/cta-1.webp',
    published_at: '2026-11-30T05:00:00.000Z',
  },
  {
    id: 'blog-0002',
    slug: 'starting-therapy-when-family-does-not-believe-in-it',
    title: 'How to start therapy when your family does not believe in it',
    excerpt: 'You can look after yourself without winning the argument first.',
    cover_image_url: '/design/cta-2.webp',
    published_at: '2026-11-21T05:00:00.000Z',
  },
  {
    id: 'blog-0003',
    slug: 'small-habits-for-low-mood-days',
    title: 'Five small habits that make low-mood days lighter',
    excerpt: 'None of them needs energy you do not have.',
    cover_image_url: '/design/cta-3.webp',
    published_at: '2026-11-12T05:00:00.000Z',
  },
];

/** GET /blogs?limit=n → data */
export const blogList = ({ limit = 200 } = {}) => ({
  blogs: BLOGS.slice(0, Number(limit) || BLOGS.length),
  pagination: { page: 1, limit: Number(limit) || 200, total: BLOGS.length },
});

/** GET /site-config/:key → data: nothing stored, so each part keeps its shipped default. */
export const siteConfig = (key) => ({ key, data: null });
