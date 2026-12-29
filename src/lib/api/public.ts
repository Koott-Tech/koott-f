/**
 * The `public` section (AD-5, AD-6, story 1.2): koott-b reads and posts that
 * carry no credentials, callable from server components and the browser.
 *
 * Each function sends exactly what its caller sent before the client was
 * unified (same path, query, method, headers, body), so koott-b sees no change.
 * What it resolves to is the JSON body, as the callers read it; a failure is an
 * ApiError (lib/api/errors), which callers that fell back to a default still
 * catch. Server reads pass `{ revalidate }` (or `{ cache }`) and are tagged from
 * lib/api/tags, so POST /api/revalidate can expire them.
 *
 * A call that sends the visitor's token when there is one (the slot reads, the
 * analytics beacon) is in the `client` section, because what it sends depends on
 * who is signed in.
 */

import { ApiError } from './errors';
import { read } from './read';
import { request, type RequestOptions } from './request';
import { TAG, type Tag } from './tags';
import type {
  BlogPagination, BlogPost, BlogTopic, Career, CuratedReviews, Envelope, EventPage, PlanList, TagOptions, TherapistDetails, TherapistList, TherapistOrder, TherapistPackages,
} from './types';

/** How a server component wants a read cached (all optional; the browser passes nothing). */
export interface ReadOptions {
  /** Next data cache lifetime, seconds; the read is tagged when this is set. */
  revalidate?: number;
  cache?: RequestCache;
  /** Give up after this many ms. */
  timeout?: number;
  headers?: Record<string, string>;
}

/** The visitor whose request is passed on: their X-Forwarded-For as it arrived (lib/relayHeaders), so koott-b counts them. */
export interface Visitor { forwardedFor?: string | null }

const enc = encodeURIComponent;

/** The fetch options of a read: Next cache (with the tag) and timeout. */
function readOptions(o: ReadOptions | undefined, tag: Tag): RequestOptions {
  const out: RequestOptions = {};
  if (!o) return out;
  if (o.revalidate !== undefined) out.next = { revalidate: o.revalidate, tags: [tag] };
  if (o.cache) out.cache = o.cache;
  if (o.timeout) out.timeout = o.timeout;
  if (o.headers) out.headers = o.headers;
  return out;
}

const ACCEPT_JSON = { Accept: 'application/json' };
const SEND_JSON = { 'Content-Type': 'application/json' };

// ---- therapists ---------------------------------------------------------------

/** GET /public/psychologists — the public list. Resolves to the body. */
const therapistList = read('public', '/public/psychologists', (o?: ReadOptions) =>
  request<Envelope<TherapistList>>('/public/psychologists', readOptions(o, TAG.therapists)));

/*
 * The browser's therapist reads (were lib/backendApi publicApi): the 'app' profile
 * (timeouts, two read retries, in-flight de-duplication, the old error wording);
 * the session cookie goes along as with every call (story 10.2), but koott-b answers these from its public cache keyed on the URL alone
 * (utils/cache cachePublic), so the answer never depended on who was signed in,
 * and the shared SWR cache may hold it for everyone (AD-5).
 */
const APP_PUBLIC: RequestOptions = { profile: 'app' };

/** GET /public/psychologists (browser). Key for useApi: ['public', '/public/psychologists', null]. */
const allTherapists = read('public', '/public/psychologists', () =>
  request<Envelope<TherapistList>>('/public/psychologists', APP_PUBLIC));

export const therapists = {
  list: therapistList,
  all: allTherapists,
  /** GET /public/psychologists/:id/details (browser). */
  detailsOf: (id: string) => request<Envelope<TherapistDetails>>(`/public/psychologists/${id}/details`, APP_PUBLIC),
  /** GET /public/psychologists/:id/packages (browser). */
  packagesOf: (id: string) => request<Envelope<TherapistPackages>>(`/public/psychologists/${id}/packages`, APP_PUBLIC),

  /** GET /public/psychologists, the body whatever the status (null when not JSON). */
  listBody: (o?: ReadOptions) =>
    request<Envelope<TherapistList> | null>('/public/psychologists', { ...readOptions(o, TAG.therapists), profile: 'body' }),

  /** GET /public/psychologists/order?list= — card order and next free start. */
  order: read('public', '/public/psychologists/order', ({ list = 'default', ...o }: ReadOptions & { list?: string } = {}) =>
    request<Envelope<TherapistOrder>>('/public/psychologists/order', { ...readOptions(o, TAG.therapists), query: { list } })),

  /** The same, the body whatever the status. */
  orderBody: (list = 'default') =>
    request<Envelope<TherapistOrder> | null>('/public/psychologists/order', { query: { list }, profile: 'body' }),

  /**
   * GET /public/psychologists/by-slug/:slug (koott-b 0041). Resolves to the
   * record, null on a 404, undefined when it could not be asked (network, 5xx).
   */
  async bySlug(slug: string, o?: ReadOptions) {
    try {
      return (await request<Envelope<{ psychologist?: unknown }>>(
        `/public/psychologists/by-slug/${enc(slug)}`, readOptions(o, TAG.therapists),
      ))?.data?.psychologist || null;
    } catch (e) {
      if (e instanceof ApiError && e.status === 404) return null;
      return undefined;
    }
  },

  /** GET /public/psychologists/:id/details, the body whatever the status. */
  details: (id: string) =>
    request<Envelope<TherapistDetails> | null>(`/public/psychologists/${id}/details`, { profile: 'body' }),

  /**
   * GET /public/psychologists/:id/details on the server, cached (tag `therapists`),
   * the body whatever the status (D6.4b: /videos reads each therapist's videos).
   */
  detailsRead: (id: string, o?: ReadOptions) =>
    request<Envelope<TherapistDetails> | null>(`/public/psychologists/${enc(id)}/details`, { ...readOptions(o, TAG.therapists), profile: 'body' }),

  /** GET /public/psychologists/:id/packages — throws on a non-2xx answer. */
  packages: read('public', '/public/psychologists/:id/packages', (id: string) =>
    request<Envelope<TherapistPackages>>(`/public/psychologists/${id}/packages`)),

  /** The same, the body whatever the status. */
  packagesBody: (id: string) =>
    request<Envelope<TherapistPackages> | null>(`/public/psychologists/${id}/packages`, { profile: 'body' }),

  /** The same on the server, cached (tag `therapists`): the profile's first paint. */
  packagesRead: (id: string, o?: ReadOptions) =>
    request<Envelope<TherapistPackages> | null>(`/public/psychologists/${enc(id)}/packages`, { ...readOptions(o, TAG.therapists), profile: 'body' }),

  /** GET /public/psychologists/cache-version — the listing's local-cache key. */
  cacheVersion: () => request<Envelope<{ cache_version?: number }>>('/public/psychologists/cache-version'),
};

// ---- tag vocabulary and curated reviews (koott-b 3.13; read by Home, story 3.15) ----

export const tags = {
  /**
   * GET /tags — every tag kind's rows (condition, language, method, type, mode,
   * expertise); the Expertise rows carry `conditions`. Tagged `therapists`: a tag
   * save in koott-b clears it.
   */
  options: read('public', '/tags', (o?: ReadOptions) =>
    request<Envelope<TagOptions>>('/tags', readOptions(o, TAG.therapists))),
};

export const reviews = {
  /**
   * GET /public/reviews — the curated reviews (initials only), at most 20, in
   * their order. Tagged `pages`: a review write in koott-b clears it.
   */
  list: read('public', '/public/reviews', (o?: ReadOptions) =>
    request<Envelope<CuratedReviews>>('/public/reviews', readOptions(o, TAG.pages))),
};

// ---- plans (koott-b 8.1, migration 0047; read by /plans-pricing) ----------------

export const plans = {
  /**
   * GET /plans — the plans on sale, in the page's order, each with koott-b's
   * `buyable` (`{ ready, plans }`; `ready: false` and no plans before 0047).
   * Tagged `plans`: every staff create, change and retire clears it.
   * Server pages read it through lib/plans (readPlans), with { revalidate: 300 }.
   */
  list: read('public', '/plans', (o?: ReadOptions) =>
    request<Envelope<PlanList>>('/plans', readOptions(o, TAG.plans))),
};

// ---- GST on a booking (koott-b 3.14; read by Booking's Review, story 3.3) ----------

/** What GET /public/tax answers: the GST setting every order is charged under. */
export interface TaxSetting {
  /** 'off' (no GST line), 'included' (in the price) or 'added' (on top). */
  mode: 'off' | 'included' | 'added';
  /** Percent, 0 when the mode is off. */
  ratePercent: number;
}

export const tax = {
  /**
   * GET /public/tax — { mode, ratePercent }, the same setting create-order charges
   * under (koott-b utils/tax.js). Booking shows the line from it and adds nothing of
   * its own; the order's amount is still decided by koott-b.
   */
  setting: read('public', '/public/tax', () =>
    request<Envelope<TaxSetting>>('/public/tax', APP_PUBLIC)),
};

// ---- service prices (koott-b D0.2; read by Home's Our Services, D2.4) ---------

/** The services GET /public/services/prices prices, in Home's card order. */
export const SERVICE_KEYS = ['individual', 'couple', 'psychiatry', 'child', 'sexual', 'parenting', 'elderly', 'assessment'] as const;
export type ServiceKey = (typeof SERVICE_KEYS)[number];

/** What it answers: the lowest active therapist's price per service, in rupees; null when nobody offers it. */
export interface ServicePrices {
  currency: 'INR';
  prices: Record<ServiceKey, number | null>;
}

export const services = {
  /**
   * GET /public/services/prices — `{ currency: 'INR', prices: { individual, couple, … } }`
   * (decision H5). koott-b caches it for 10 minutes. Tagged `therapists`: a price is a
   * therapist's, so a listing change clears it with the list.
   */
  prices: read('public', '/public/services/prices', (o?: ReadOptions) =>
    request<Envelope<ServicePrices>>('/public/services/prices', readOptions(o, TAG.therapists))),
};

// ---- blog ---------------------------------------------------------------------

const blogRows = (json: any): BlogPost[] => {
  const rows = json?.data?.blogs || json?.blogs
    || (Array.isArray(json?.data) ? json.data : null)
    || (Array.isArray(json) ? json : []);
  return Array.isArray(rows) ? rows : [];
};

export const blogs = {
  /**
   * GET /blogs?status&limit&page&editors_pick — the body. Each is sent only
   * when given, in that order (as each caller sent them). `editors_pick: true`
   * asks for the flagged published posts only (koott-b story 6.4, 0050).
   */
  list: ({ status, limit, page, editorsPick, headers, ...o }: ReadOptions & { status?: string; limit?: number; page?: number; editorsPick?: boolean } = {}) =>
    request<Envelope<{ blogs: BlogPost[]; pagination?: BlogPagination }>>('/blogs', {
      ...readOptions({ ...o, headers }, TAG.blog),
      query: { status, limit, page, editors_pick: editorsPick ? 'true' : undefined },
    }),

  /**
   * GET /blogs/topics (story 6.4): `{ topics: [{ slug, label, sort_order,
   * post_count, categories }] }` by sort order; `[]` before 0050.
   */
  topics: (o?: ReadOptions) => request<Envelope<{ topics: BlogTopic[] }>>('/blogs/topics', readOptions(o, TAG.blog)),

  /** Published posts, newest first; [] on any failure (was lib/blogApi list). */
  async posts({ limit = 200 }: { limit?: number } = {}): Promise<BlogPost[]> {
    try {
      // The list honours `limit` and returns card fields only (no bodies).
      return blogRows(await request('/blogs', { headers: ACCEPT_JSON, query: { limit: Math.max(1, Math.min(200, limit)) } }));
    } catch (err) {
      console.error('[blogApi.list]', err);
      return [];
    }
  },

  /** One post by slug, or null if missing or unreachable (was lib/blogApi bySlug). */
  async post(slug: string): Promise<BlogPost | null> {
    try {
      const json: any = await request(`/blogs/slug/${enc(slug)}`, { headers: ACCEPT_JSON });
      return json?.data?.blog || json?.data || json?.blog || null;
    } catch (err) {
      console.error('[blogApi.bySlug]', err);
      return null;
    }
  },

  /** GET /blogs/categories (sitemap). */
  categories: (o?: ReadOptions) => request('/blogs/categories', readOptions(o, TAG.blog)),
  /** GET /blogs/authors (sitemap). */
  authors: (o?: ReadOptions) => request('/blogs/authors', readOptions(o, TAG.blog)),
};

// ---- careers ------------------------------------------------------------------

const careerRows = (json: any): Career[] => {
  const rows = json?.data?.careers || json?.careers
    || (Array.isArray(json?.data) ? json.data : null)
    || (Array.isArray(json) ? json : []);
  return Array.isArray(rows) ? rows : [];
};

export const careers = {
  /** GET /careers?limit&page — the body (sitemap). */
  list: ({ limit, page, ...o }: ReadOptions & { limit?: number; page?: number } = {}) =>
    request('/careers', { ...readOptions(o, TAG.careers), query: { limit, page } }),

  /** Published openings; [] on any failure (was lib/careerApi list). */
  async openings(): Promise<Career[]> {
    try {
      return careerRows(await request('/careers', { headers: ACCEPT_JSON }));
    } catch (err) {
      console.error('[careerApi.list]', err);
      return [];
    }
  },

  /** One opening by slug, or null; scans the list when there is no by-slug answer (was lib/careerApi bySlug). */
  async opening(slug: string): Promise<Career | null> {
    try {
      const json: any = await request(`/careers/slug/${enc(slug)}`, { headers: ACCEPT_JSON });
      const one = json?.data?.career || json?.data || json?.career || null;
      if (one && one.slug) return one;
    } catch {
      /* fall through to the list scan below */
    }
    const rows = await careers.openings();
    return rows.find((r) => r.slug === slug) || null;
  },

  /** POST /careers/slug/:slug/apply — the Response (the form reads status and message). */
  apply: (slug: string, form: unknown) =>
    request<Response>(`/careers/slug/${enc(slug)}/apply`, { method: 'POST', headers: SEND_JSON, body: JSON.stringify(form), profile: 'response' }),

  /**
   * POST /careers/apply (koott-b 6.4, Q25): an application with no role, "Don't see
   * your role?" on /jobs. The same body as `apply`; 201 `{ received: true }`,
   * 400 / 429 with koott-b's line. The Response, as `apply`.
   */
  applyGeneral: (form: unknown) =>
    request<Response>('/careers/apply', { method: 'POST', headers: SEND_JSON, body: JSON.stringify(form), profile: 'response' }),
};

// ---- content pages for SEO (story 15.2) --------------------------------------

/**
 * One rule for every content page:
 *   200    the record (`data`)
 *   404    null: no such record (or a koott-b without migration 0042)
 *   other  throws ApiError(code 'content_unavailable', status; 0 = no answer),
 *          so ISR keeps its last good copy
 */
async function content(path: string, tag: Tag, revalidate = 300): Promise<any | null> {
  let res: Response;
  try {
    res = await request<Response>(path, { headers: ACCEPT_JSON, next: { revalidate, tags: [tag] }, profile: 'response' });
  } catch (err: any) {
    throw new ApiError(`Content unavailable for ${path}: ${err?.message || err}`, { status: 0, code: 'content_unavailable' });
  }
  if (res.status === 404) return null;
  if (!res.ok) {
    throw new ApiError(`Content unavailable for ${path}: HTTP ${res.status}`, { status: res.status, code: 'content_unavailable' });
  }
  const json: any = await res.json().catch(() => undefined);
  if (json === undefined) {
    throw new ApiError(`Content unavailable for ${path}: not JSON`, { status: res.status, code: 'content_unavailable' });
  }
  if (json?.success === false) return null;
  return json?.data ?? null;
}

export const pages = {
  blogPost: (slug: string) => content(`/blogs/slug/${enc(slug)}`, TAG.blog),
  blogCategory: (slug: string) => content(`/blogs/categories/${enc(slug)}`, TAG.blog),
  blogAuthor: (id: string) => content(`/blogs/authors/${enc(id)}`, TAG.blog),
  /** GET /blogs/topics/:slug (story 6.4): `{ topic, posts }`; null for an unknown topic. */
  blogTopic: (slug: string) => content(`/blogs/topics/${enc(slug)}`, TAG.blog),
  career: (slug: string) => content(`/careers/slug/${enc(slug)}`, TAG.careers),
  eventPage: (slug: string, { revalidate = 300 }: { revalidate?: number } = {}) =>
    content(`/event-pages/public/${enc(slug)}`, TAG.events, revalidate),
};

// ---- events -------------------------------------------------------------------

export const events = {
  /** GET /event-pages/public?limit — the body. */
  list: ({ limit, ...o }: ReadOptions & { limit?: number } = {}) =>
    request<Envelope<EventPage[]>>('/event-pages/public', { ...readOptions(o, TAG.events), query: { limit } }),

  /**
   * POST /events/workshop-register (app/api/events/workshop-register relays the form): the Response.
   */
  register: (form: unknown, { forwardedFor }: Visitor = {}) =>
    request<Response>('/events/workshop-register', {
      method: 'POST', headers: SEND_JSON, forwardedFor, body: JSON.stringify(form), cache: 'no-store', profile: 'response',
    }),
};

// ---- CMS pages: counselling services, assessments, better parenting -----------

const cmsList = (path: string) => ({ status, limit, ...o }: ReadOptions & { status?: string; limit?: number } = {}) =>
  request<any>(path, { ...readOptions(o, TAG.pages), query: { status, limit } });

export const cms = {
  counselling: cmsList('/counselling'),
  assessments: cmsList('/assessments'),
  betterParenting: cmsList('/better-parenting'),
  /** GET /:list (a CMS list a landing page names, e.g. 'assessments'). */
  listByName: (name: 'counselling' | 'assessments' | 'better-parenting') => request<any>(`/${name}`),

  /** GET /assessments/:slug?t=&preview=1 — the Response (the page reads status and text). */
  assessment: (slug: string, { preview = false, cache, forwardedFor }: Visitor & { preview?: boolean; cache?: RequestCache } = {}) =>
    request<Response>(`/assessments/${slug}?t=${Date.now()}${preview ? '&preview=1' : ''}`, { cache, forwardedFor, profile: 'response' }),

  /** GET /better-parenting/:slug?t=&preview=1 — the body; throws on a non-2xx answer. */
  betterParentingPage: (slug: string, { preview = false, cache, forwardedFor }: Visitor & { preview?: boolean; cache?: RequestCache } = {}) =>
    request<any>(`/better-parenting/${slug}?t=${Date.now()}${preview ? '&preview=1' : ''}`, { cache, forwardedFor }),
};

// ---- site config (footer, page copy edited in the admin) ----------------------

export const siteConfig = {
  /** GET /site-config/:key — the body; throws on a non-2xx answer (or after `timeout` ms). */
  get: (key: string, init: ReadOptions = {}) =>
    request<any>(`/site-config/${key}`, readOptions(init, TAG.pages)),
};

// ---- forms relayed by koott-f's own routes (server) ---------------------------

export const relay = {
  /** POST /leads/inbound (app/api/contact), 5 s at most: the Response. */
  inboundLead: (lead: unknown, { forwardedFor }: Visitor) =>
    request<Response>('/leads/inbound', {
      method: 'POST', headers: SEND_JSON, forwardedFor, body: JSON.stringify(lead), timeout: 5000, profile: 'response',
    }),

  /**
   * POST /newsletter/subscribe (app/api/newsletter/subscribe, the old same-site
   * address production's blog box posts to; story U1): the body as the visitor sent
   * it (a string, unchanged): the Response.
   */
  newsletter: (body: string, { forwardedFor }: Visitor) =>
    request<Response>('/newsletter/subscribe', {
      method: 'POST', headers: SEND_JSON, forwardedFor, body, cache: 'no-store', profile: 'response',
    }),

  /** POST /payment/webhook (app/api/payment/result, which anybody can call): the Response. */
  paymentWebhook: (event: unknown, { forwardedFor }: Visitor) =>
    request<Response>('/payment/webhook', { method: 'POST', headers: SEND_JSON, forwardedFor, body: JSON.stringify(event), profile: 'response' }),
};

// ---- newsletter (story 11.2) ------------------------------------------------

export const newsletter = {
  /**
   * POST /newsletter/subscribe { email, consent: true } — koott-b keeps the sign-up
   * (koott-f holds no database key; SF-10). Resolves the body (`{ success, message,
   * data: { subscribed } }`, the same whether or not the address was already there);
   * throws an ApiError with koott-b's code: 400 INVALID_EMAIL / CONSENT_REQUIRED,
   * 429 RATE_LIMITED (the 6th try in an hour from one address). Called from the
   * browser, so the limit sees the visitor's address. 6.2 wires the blog form to it.
   */
  subscribe: ({ email, consent }: { email: string; consent: boolean }) =>
    request<Envelope<{ subscribed: boolean }>>('/newsletter/subscribe', {
      method: 'POST', headers: SEND_JSON, body: JSON.stringify({ email, consent }), cache: 'no-store',
    }),
};

// ---- public assessments (story 5.1) -------------------------------------------

export const assessmentReports = {
  /**
   * POST /assessment-reports/:slug ('big-five' | 'dass-21' | 'kalyana-raman'): a finished
   * assessment. HEALTH DATA. Called from the browser, so koott-b's limit (20 an hour) counts the
   * visitor. Signed out: no session cookie goes along. The Response: the page reads the status and
   * koott-b's `message` / `errors`; no answer within 30 s throws. No retry here: the page keeps
   * one request_key per finished form and the visitor tries again.
   */
  submit: (slug: string, body: unknown) =>
    request<Response>(`/assessment-reports/${enc(slug)}`, {
      method: 'POST', headers: SEND_JSON, body: JSON.stringify(body), credentials: 'omit', cache: 'no-store', timeout: 30000, profile: 'response',
    }),
};

export const publicApi = { therapists, tags, reviews, plans, tax, services, blogs, careers, pages, events, cms, siteConfig, relay, newsletter, assessmentReports };
export default publicApi;
