import { CONDITION_SLUGS } from '@/data/conditions';
import { KOOTT_STATIC_PAGES } from '@/data/koottStaticPages';
import { authorProfilePath } from '@/lib/seo';
import { slugForTherapist } from '@/lib/therapistLookup';

function backendOrigin() {
  const raw = process.env.NEXT_PUBLIC_BACKEND_URL || process.env.NEXT_PUBLIC_API_URL || '';
  const withApi = raw || 'http://localhost:5001/api';
  return withApi.replace(/\/?api\/?$/, '') || 'http://localhost:5001';
}

// A real date for <lastmod>, or none (an always-"now" date tells Google nothing).
function realDate(v) {
  const d = v ? new Date(v) : null;
  return d && !Number.isNaN(d.getTime()) ? d : undefined;
}

export default async function sitemap() {
  // Nothing is listed until launch (same NEXT_PUBLIC_ALLOW_INDEXING flag as app/robots.js).
  if (process.env.NEXT_PUBLIC_ALLOW_INDEXING !== 'true') return [];

  const baseUrl =
    process.env.NEXT_PUBLIC_SITE_URL || process.env.NEXT_PUBLIC_APP_URL || "https://www.koott.in";

  const staticRoutes = [
    "",
    // Routes ported from koott.in — listed at their canonical URL so the
    // aliases (/about, /career, /contact-us) are not submitted twice.
    "/about-us",
    "/book-malayali-psychologists",
    "/counselling",
    "/get-in-touch",
    "/jobs",
    "/online-child-psychologist",
    "/blog",
    "/faq",
    "/events",
    "/event-list",
    "/plans-pricing",
    "/therapy-agreement", 
    "/privacy-policy", 
    "/terms-and-conditions", 
    "/refund-policy"
  ].map(
    (route) => ({
      url: `${baseUrl}${route}`,
      changeFrequency: "monthly",
      priority: route === "" ? 1.0 : route === "/blog" || route === "/online-child-psychologist" ? 0.9 : 0.7,
    })
  );

  const apiBase = backendOrigin();
  // An absolute URL as the page's canonical resolves (non-ASCII slugs such as
  // koott.in's "psychiatrist-—-part-time" come out percent-encoded, as there).
  const abs = (path) => {
    try {
      return new URL(path, `${baseUrl}/`).href;
    } catch {
      return `${baseUrl}${path}`;
    }
  };

  // One page of a koott-b list: the answer's JSON, or null when the endpoint
  // fails (a koott-b without migration 0042 has no categories/authors). A
  // failing kind is left out; the sitemap itself never fails.
  async function getJson(path) {
    try {
      const res = await fetch(`${apiBase}${path}`, { next: { revalidate: 600 } });
      if (!res.ok) return null;
      return await res.json();
    } catch {
      return null;
    }
  }

  const listOf = (data, ...keys) => {
    for (const box of [data?.data, data?.message, data]) {
      for (const k of keys) if (Array.isArray(box?.[k])) return box[k];
    }
    return Array.isArray(data?.data) ? data.data : [];
  };

  // Every page of a paginated list (koott-b answers `pagination.totalPages`).
  async function fetchAll(path, keys, limit) {
    const items = [];
    for (let page = 1; page <= 50; page += 1) {
      const sep = path.includes('?') ? '&' : '?';
      const data = await getJson(`${path}${sep}limit=${limit}&page=${page}`);
      if (!data) break;
      const batch = listOf(data, ...keys);
      items.push(...batch);
      const p = data?.data?.pagination || data?.pagination;
      const pages = Number(p?.totalPages) || 1;
      if (page >= pages || batch.length < limit) break;
    }
    return items;
  }

  const withSlug = (items, keep = () => true) => {
    const seen = new Set();
    return (items || []).filter((item) => {
      if (!item?.slug || !keep(item) || seen.has(item.slug)) return false;
      seen.add(item.slug);
      return true;
    });
  };

  async function fetchSlugs(path) {
    const data = await getJson(`${path}?limit=100`);
    const items = listOf(data, 'services', 'assessments', 'pages');
    // Each entry keeps its real last-edited date for <lastmod>.
    return withSlug(items, (item) => item.status === 'published')
      .map((item) => ({ slug: item.slug, lastModified: realDate(item.updated_at || item.published_at) }));
  }

  // All published posts (koott-b caps `limit` at 200 and pages the rest).
  async function fetchPosts() {
    const items = await fetchAll('/api/blogs', ['blogs'], 200);
    return withSlug(items, (p) => !p.status || p.status === 'published')
      .map((p) => ({ slug: p.slug, lastModified: realDate(p.modified_at || p.updated_at || p.published_at) }));
  }

  // Open roles (koott-b careers are 'open', not 'published').
  async function fetchJobs() {
    const items = await fetchAll('/api/careers', ['careers'], 100);
    return withSlug(items, (j) => !j.status || j.status === 'open')
      .map((j) => ({ slug: j.slug, lastModified: realDate(j.updated_at || j.published_at) }));
  }

  // Blog categories and authors (koott-b 0042; 404 without it → none listed).
  async function fetchCategories() {
    return withSlug(listOf(await getJson('/api/blogs/categories'), 'categories')).map((c) => c.slug);
  }
  async function fetchAuthors() {
    return withSlug(listOf(await getJson('/api/blogs/authors'), 'authors')).map((a) => a.slug);
  }

  // The events koott.in publishes (rows carrying `event`, from the koott.in
  // backup); editor-built event pages are not listed. Canonical as the page
  // sets it: its own canonical_url, else /events/<slug>.
  async function fetchEvents() {
    const rows = listOf(await getJson('/api/event-pages/public?limit=100'), 'pages', 'events');
    return withSlug(rows, (r) => r.event && (!r.status || r.status === 'published')).map((r) => ({
      url: /^https?:\/\//.test(r.canonical_url || '') ? r.canonical_url : abs(`/events/${r.slug}`),
      lastModified: realDate(r.event?.modified_at || r.updated_at),
    }));
  }

  async function fetchPsychologists() {
    const data = await getJson('/api/public/psychologists');
    const psychologists = listOf(data, 'psychologists');
    // The slug /service-page/<slug> answers to (lib/therapistLookup).
    return [...new Set((Array.isArray(psychologists) ? psychologists : []).map(slugForTherapist).filter(Boolean))];
  }

  const [
    assessmentSlugs, parentingSlugs, blogSlugs, careerSlugs, psychologistSlugs,
    categorySlugs, authorSlugs, events,
  ] = await Promise.all([
    fetchSlugs("/api/assessments"),
    fetchSlugs("/api/better-parenting"),
    fetchPosts(),
    fetchJobs(),
    fetchPsychologists(),
    fetchCategories(),
    fetchAuthors(),
    fetchEvents(),
  ]);

  const dynamicRoutes = [
    // Condition pages and the ported Wix landing/location pages live at /<slug>
    // (app/[conditionSlug]). /counselling/<slug> only 301s here, so it is not listed.
    ...[...new Set([...CONDITION_SLUGS, ...Object.keys(KOOTT_STATIC_PAGES || {})])].map((slug) => ({
      url: `${baseUrl}/${slug}`,
      changeFrequency: "monthly",
      priority: 0.8,
    })),
    ...assessmentSlugs.map(({ slug, lastModified }) => ({
      url: `${baseUrl}/assessments/${slug}`,
      changeFrequency: "weekly",
      priority: 0.8,
      lastModified,
    })),
    ...parentingSlugs.map(({ slug, lastModified }) => ({
      url: `${baseUrl}/better-parenting/${slug}`,
      changeFrequency: "weekly",
      priority: 0.8,
      lastModified,
    })),
    ...blogSlugs.map(({ slug, lastModified }) => ({
      url: abs(`/blog/${slug}`),
      changeFrequency: "weekly",
      priority: 0.7,
      lastModified,
    })),
    // Blog categories, at their canonical /blog/categories/<slug>.
    ...categorySlugs.map((slug) => ({
      url: abs(`/blog/categories/${slug}`),
      changeFrequency: "weekly",
      priority: 0.6,
    })),
    // Authors' pages, at koott.in's /members-area/<id>/profile (lib/seo authorProfilePath).
    ...authorSlugs.map((slug) => ({
      url: abs(authorProfilePath(slug)),
      changeFrequency: "monthly",
      priority: 0.5,
    })),
    // koott.in's events (its /event-details/<slug> 308s to /events/<slug>).
    ...events.map(({ url, lastModified }) => ({
      url,
      changeFrequency: "monthly",
      priority: 0.6,
      lastModified,
    })),
    // Job detail pages, submitted at their canonical /jobs/<slug> URL.
    ...careerSlugs.map(({ slug, lastModified }) => ({
      url: abs(`/jobs/${slug}`),
      changeFrequency: "weekly",
      priority: 0.6,
      lastModified,
    })),
    // Therapist profiles, at the URL koott.in uses for them.
    ...psychologistSlugs.map((slug) => ({
      url: `${baseUrl}/service-page/${slug}`,
      changeFrequency: "monthly",
      priority: 0.9,
    })),
  ];

  // Each URL once.
  const seen = new Set();
  return [...staticRoutes, ...dynamicRoutes].filter((e) => !seen.has(e.url) && seen.add(e.url));
}
