import { notFound, permanentRedirect } from 'next/navigation';
import { JobPage as JobView } from '@/components/features/careers/JobPage';
import { decodeSlug } from '@/lib/decodeSlug';
import { cleanJobSlug, isClosedJob, loadJob, jobMetadata } from '@/lib/careerSeo';
import { jobPostingJsonLd, JsonLd } from '@/lib/seo';

// Built once per role and kept for 5 minutes; nothing is built at `next build`.
export const revalidate = 300;
export async function generateStaticParams() { return []; }

// koott.in's job URLs put an em/en dash in the slug ("psychiatrist-—-part-time"),
// and the koott.in jobs keep it (story 15.2): they answer at that URL. A role
// stored with a plain-hyphen slug is reached from a dashed URL by one 308
// (cleanJobSlug, lib/careerSeo).

/** The role at `slug`, or one 308 to the plain-hyphen slug it is stored under (or to the careers page, for a closed one), or null. */
async function jobOrRedirect(rawSlug) {
  const slug = decodeSlug(rawSlug);
  const job = await loadJob(slug);
  if (job) return job;
  const clean = cleanJobSlug(slug);
  if (clean && clean !== slug && (await loadJob(clean))) permanentRedirect(`/jobs/${clean}`);
  if (isClosedJob(slug)) permanentRedirect('/jobs');
  return null;
}

export async function generateMetadata(props) {
  const params = await props.params;
  const job = await jobOrRedirect(params.slug);
  // Called here (before any HTML streams) so an unknown slug answers a real 404.
  if (!job) notFound();
  return jobMetadata(job);
}

export default async function JobPage(props) {
  const params = await props.params;
  const job = await jobOrRedirect(params.slug);
  if (!job) notFound();
  return (
    <>
      <JsonLd data={jobPostingJsonLd(job, `/jobs/${job.slug}`)} />
      {/* The role is drawn on the server (story 6.3): its title (the page's one
          h1) and body are in the first HTML. */}
      <JobView job={job} />
    </>
  );
}
