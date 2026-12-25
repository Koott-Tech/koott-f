import { CAREER_SAMPLE_JOBS } from '@/data/careerSampleData';
import { publicApi } from '@/lib/api/public';
import { decodeSlug } from '@/lib/decodeSlug';
import { buildMetadata } from '@/lib/seo';

/**
 * A job slug with koott.in's en/em dash made plain ("psychiatrist-—-part-time" →
 * "psychiatrist-part-time"): the slug a role written here is stored under. Used by
 * the job page and by /career/<dashed slug> (app/career/[slug]/route.js, story U1).
 */
export function cleanJobSlug(slug) {
  return String(slug || '').toLowerCase().replace(/[–—]/g, '-').replace(/-{2,}/g, '-').replace(/^-|-$/g, '');
}

/**
 * One opening by slug, for the job page's HTML and metadata: koott-b's
 * GET /api/careers/slug/:slug (the koott.in jobs since the story 15.2 backup,
 * whose slugs keep the live page's dash: "psychiatrist-—-part-time"). A role the
 * backend does not have falls back to the sample roles while the CMS is empty,
 * else null (404). A backend that cannot answer throws (lib/api/public pages), so
 * nothing broken is cached.
 *
 * @returns {Promise<object|null>} the role; `sample: true` on a sample role
 */
export async function loadJob(rawSlug) {
  const slug = decodeSlug(rawSlug);
  const data = await publicApi.pages.career(slug);
  const job = data?.career || data;
  if (job?.title && job?.slug) return job;
  const sample = CAREER_SAMPLE_JOBS.find((j) => j.slug === slug);
  return sample ? { ...sample, sample: true } : null;
}

/**
 * Roles of the past that Google still knows (Search Console, read 22 Dec 2026). Their address opens
 * the careers page, but only while no role has it: one that opens again has its page again.
 */
const CLOSED = new Set(['client-wellness-coordinator', 'customer-success-manager', 'psychologist', 'seo-intern', 'social-mediaholic']);

/** Was this a role that is closed? Only asked once none was found there. */
export const isClosedJob = (slug) => CLOSED.has(String(slug || '').toLowerCase());

/** The job page's metadata; `job` as loadJob gives it. */
export function jobMetadata(job) {
  // koott.in's own title and description, word for word (the role's title and
  // its "About the Role" text); roles written here before keep the old form.
  const where = job.location ? ` — ${job.location}` : '';
  return buildMetadata({
    title: job.seo_title || `${job.title} | Careers at Koott`,
    description: job.seo_description || `Apply for ${job.title}${where} at Koott, Kerala's online mental health platform.`,
    canonical: `/jobs/${job.slug}`,
  });
}
