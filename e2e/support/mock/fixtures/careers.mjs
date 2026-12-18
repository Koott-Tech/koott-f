// Jobs in koott-b 6.4's shape (story 6.3): GET /careers, GET /careers/slug/:slug, and
// the two applications, POST /careers/slug/:slug/apply and POST /careers/apply.
// The five roles Figma's Careers v2 (10312:10072) lists, with their teams; a role not
// here is looked up in koott.in's recorded jobs (fixtures/seoContent.mjs), so the E6
// parity journey reads every live /jobs/<slug> from the journeys' server; else 404.
// What the forms sent is in the mock's request log (the browser's page.route).

import { seoCareer } from './seoContent.mjs';

const DESCRIPTION = (role) => [
  '## About the role',
  '',
  `As a ${role} at Koott, you will give clients thoughtful, high-quality care and help shape what it feels like to be cared for here.`,
  '',
  "## What you'll do",
  '',
  '- Hold one-to-one sessions with Malayali clients.',
  '- Keep clear, professional notes.',
  '',
  '## What you bring',
  '',
  '- Comfort working in Malayalam and English.',
].join('\n');

const job = (n, slug, title, team, type, place) => ({
  id: `e2e-job-${n}`,
  slug,
  title,
  description: DESCRIPTION(title.toLowerCase()),
  location: place,
  employment_type: type,
  min_experience_years: null,
  max_experience_years: null,
  team,
  status: 'open',
  seo_title: null,
  seo_description: null,
  created_at: '2026-11-0' + n + 'T09:00:00.000Z',
  updated_at: '2026-11-0' + n + 'T09:00:00.000Z',
});

export const JOBS = [
  job(1, 'e2e-consultant-psychologist', 'Consultant Psychologist', 'clinical', 'Full-time', 'Remote'),
  job(2, 'e2e-clinical-psychologist-rci', 'Clinical Psychologist (RCI)', 'clinical', 'Full-time', 'Remote'),
  job(3, 'e2e-child-psychologist', 'Child Psychologist', 'clinical', 'Part-time', 'Remote'),
  job(4, 'e2e-care-team-associate', 'Care Team Associate, Malayalam', 'care', 'Full-time', 'Kochi'),
  job(5, 'e2e-performance-marketer', 'Performance Marketer', 'builders', 'Full-time', 'Kochi'),
];

/** A role with no team (journeys: it shows under All only). */
export const NO_TEAM_JOB = job(6, 'e2e-operations-intern', 'Operations Intern', null, 'Internship', 'Remote');

const pagination = (n) => ({ page: 1, limit: 100, total: n, totalPages: 1 });

/** GET /careers → data (careerController.getAllCareers). */
export const careerList = (jobs = JOBS) => ({ careers: jobs, pagination: pagination(jobs.length) });

/** GET /careers/slug/:slug → data, or null (404). */
export const careerBySlug = (slug) => JOBS.find((j) => j.slug === slug) || (NO_TEAM_JOB.slug === slug ? NO_TEAM_JOB : null) || seoCareer(slug);

/** koott-b's limiter line (applyLimiter, shared by both applications). */
export const APPLY_RATE_LIMITED = 'Too many requests, please try again later.';
export const APPLY_INVALID = 'Your name and a valid email are needed.';

const valid = (b) => b && typeof b.name === 'string' && b.name.trim() && /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(String(b.email || ''));

/** POST /careers/apply (6.4, Q25) and /careers/slug/:slug/apply: 201 { received: true } (no message, as koott-b). */
export function applyToJob(ctx) {
  if (ctx.state.switches.applyRateLimited) return ctx.raw(429, { success: false, message: APPLY_RATE_LIMITED });
  if (!valid(ctx.body)) return ctx.raw(400, { success: false, message: APPLY_INVALID });
  if (ctx.params.slug && !careerBySlug(ctx.params.slug)) return ctx.raw(404, { success: false, message: 'Career not found' });
  return ctx.raw(201, { success: true, data: { received: true } });
}
