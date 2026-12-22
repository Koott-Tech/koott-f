import { CONDITION_SLUGS } from '@/data/conditions';
import { EXPERT_ROLES } from '@/data/experts';
import { SERVICE_PAGES } from '@/data/services';
import { APPROACHES } from '@/data/approaches';
import { KOOTT_STATIC_PAGES } from '@/data/koottStaticPages';
import { publicApi } from '@/lib/api/public';
import { isPublicAssessment } from '@/lib/publicAssessments';
import { postHref } from '@/lib/blog/postHref';
import { authorProfilePath } from '@/lib/seo';
import { slugForTherapist } from '@/lib/therapistLookup';
import { AGREEMENT_PATH, EVENTS_PATH, REFUND_PATH, eventCanonicalPath } from '@/lib/wixPaths';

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
    // aliases (/about, /contact-us) are not submitted twice.
    "/about-us",
    "/book-malayali-psychologists",
    "/counselling",
    "/get-in-touch",
    "/jobs",
    // /online-child-psychologist is a 308 to the listing with "Child & teen" (story 4.1).
    "/blog",
    "/faq",
    // koott.in's own paths (decision U1, story D6.1); /events, /therapy-agreement
    // and /refund-policy only 308 to them, so they are not submitted.
    EVENTS_PATH,
    "/plans-pricing",
    AGREEMENT_PATH,
    "/privacy-policy",
    "/terms-and-conditions",
    REFUND_PATH,
    // The Experts hub and its eight role pages (D6.4a).
    "/experts",
    ...EXPERT_ROLES.map((r) => `/experts/${r.slug}`),
    // The Locations hub (D6.4a); the city pages are listed with the ported pages below.
    "/locations",
    // The Services hub and its six service pages (D6.4b).
    "/services",
    ...SERVICE_PAGES.map((s) => `/services/${s.slug}`),
    // The five treatment-approach pages (D6.4b); there is no hub.
    ...APPROACHES.map((a) => `/treatment-approaches/${a.slug}`),
    // The Resources pages and the HTML sitemap (D6.4b).
    "/content-library",
    "/videos",
    "/support-kit",
    "/site-map",
  ].map(
    (route) => ({
      url: `${baseUrl}${route}`,
      changeFrequency: "monthly",
      priority: route === "" ? 1.0 : route === "/blog" ? 0.9 : 0.7,
    })
  );

  // An absolute URL as the page's canonical resolves (non-ASCII slugs such as
  // koott.in's "psychiatrist-—-part-time" come out percent-encoded, as there).
  const abs = (path) => {
    try {
      return new URL(path, `${baseUrl}/`).href;
    } catch {
      return `${baseUrl}${path}`;
    }
  };

  // One page of a koott-b list (lib/api/public, cached 10 minutes): the answer's
  // JSON, or null when the endpoint fails (a koott-b without migration 0042 has
  // no categories/authors). A failing kind is left out; the sitemap never fails.
  const CACHE = { revalidate: 600 };
  const getJson = (read) => read().catch(() => null);

  const listOf = (data, ...keys) => {
    for (const box of [data?.data, data?.message, data]) {
      for (const k of keys) if (Array.isArray(box?.[k])) return box[k];
    }
    return Array.isArray(data?.data) ? data.data : [];
  };

  // Every page of a paginated list (koott-b answers `pagination.totalPages`).
  async function fetchAll(list, keys, limit) {
    const items = [];
    for (let page = 1; page <= 50; page += 1) {
      const data = await getJson(() => list({ limit, page, ...CACHE }));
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

  async function fetchSlugs(list) {
    const data = await getJson(() => list({ limit: 100, ...CACHE }));
    const items = listOf(data, 'services', 'assessments', 'pages');
    // Each entry keeps its real last-edited date for <lastmod>.
    return withSlug(items, (item) => item.status === 'published')
      .map((item) => ({ slug: item.slug, lastModified: realDate(item.updated_at || item.published_at) }));
  }

  // All published posts (koott-b caps `limit` at 200 and pages the rest).
  async function fetchPosts() {
    const items = await fetchAll(publicApi.blogs.list, ['blogs'], 200);
    return withSlug(items, (p) => !p.status || p.status === 'published')
      .map((p) => ({ slug: p.slug, lastModified: realDate(p.modified_at || p.updated_at || p.published_at) }));
  }

  // Open roles (koott-b careers are 'open', not 'published').
  async function fetchJobs() {
    const items = await fetchAll(publicApi.careers.list, ['careers'], 100);
    return withSlug(items, (j) => !j.status || j.status === 'open')
      .map((j) => ({ slug: j.slug, lastModified: realDate(j.updated_at || j.published_at) }));
  }

  // Blog categories and authors (koott-b 0042; 404 without it → none listed).
  async function fetchCategories() {
    return withSlug(listOf(await getJson(() => publicApi.blogs.categories(CACHE)), 'categories')).map((c) => c.slug);
  }
  async function fetchAuthors() {
    return withSlug(listOf(await getJson(() => publicApi.blogs.authors(CACHE)), 'authors')).map((a) => a.slug);
  }

  // The events koott.in publishes (rows carrying `event`, from the koott.in
  // backup); editor-built event pages are not listed. Canonical as the page
  // sets it (lib/wixPaths eventCanonicalPath): its own canonical_url, else
  // koott.in's /event-details/<slug>.
  async function fetchEvents() {
    const rows = listOf(await getJson(() => publicApi.events.list({ limit: 100, ...CACHE })), 'pages', 'events');
    return withSlug(rows, (r) => r.event && (!r.status || r.status === 'published')).map((r) => ({
      url: abs(eventCanonicalPath(r)),
      lastModified: realDate(r.event?.modified_at || r.updated_at),
    }));
  }

  async function fetchPsychologists() {
    const data = await getJson(() => publicApi.therapists.list(CACHE));
    const psychologists = listOf(data, 'psychologists');
    // The slug /service-page/<slug> answers to (lib/therapistLookup).
    return [...new Set((Array.isArray(psychologists) ? psychologists : []).map(slugForTherapist).filter(Boolean))];
  }

  const [
    assessmentSlugs, parentingSlugs, blogSlugs, careerSlugs, psychologistSlugs,
    categorySlugs, authorSlugs, events,
  ] = await Promise.all([
    fetchSlugs(publicApi.cms.assessments),
    fetchSlugs(publicApi.cms.betterParenting),
    fetchPosts(),
    fetchJobs(),
    fetchPsychologists(),
    fetchCategories(),
    fetchAuthors(),
    fetchEvents(),
  ]);

  // A ported page that koott.in marks noindex, or whose canonical is another address, is not for Google.
  const listedPages = Object.values(KOOTT_STATIC_PAGES).filter((p) => !p.seo.noindex && !p.seo.canonical).map((p) => p.slug);

  const dynamicRoutes = [
    // Condition pages and the ported Wix landing/location pages live at /<slug>
    // (app/[conditionSlug]). /counselling/<slug> only 301s here, so it is not listed.
    ...[...new Set([...CONDITION_SLUGS, ...listedPages])].map((slug) => ({
      url: `${baseUrl}/${slug}`,
      changeFrequency: "monthly",
      priority: 0.8,
    })),
    ...assessmentSlugs.filter(({ slug }) => !isPublicAssessment(slug)).map(({ slug, lastModified }) => ({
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
      url: abs(postHref(slug)),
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
    // koott.in's events, at their own /event-details/<slug>.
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
