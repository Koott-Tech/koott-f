import { notFound } from 'next/navigation';
import CareerDetail from '@/components/CareerDetail';
import { loadJob, jobMetadata } from '@/lib/careerSeo';
import { jobPostingJsonLd, JsonLd } from '@/lib/seo';

// /career/<slug> is an alias of /jobs/<slug> (its canonical).
export async function generateMetadata(props) {
  const params = await props.params;
  const job = await loadJob(params.slug);
  // Called here (before any HTML streams) so an unknown slug answers a real 404.
  if (!job) notFound();
  return jobMetadata(job);
}

export default async function JobPage(props) {
  const params = await props.params;
  const job = await loadJob(params.slug);
  if (!job) notFound();
  return (
    <>
      <JsonLd data={jobPostingJsonLd(job, `/jobs/${job.slug}`)} />
      <CareerDetail slug={job.slug} job={job} />
    </>
  );
}
