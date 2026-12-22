/**
 * /assessments, the index (story 7.2 requirement 2): today's words on the
 * ServicePage template, rendered on the server, with the CMS's published
 * pages listed under them. The list is read on the server (tag `pages`); if
 * the read fails the list is left out and the page still answers 200.
 * Metadata unchanged.
 */
import { ServicePage } from '@/components/templates/ServicePage';
import { SERVICE_INDEXES } from '@/data/serviceIndexes';
import { publicApi } from '@/lib/api/public';
import { isPublicAssessment } from '@/lib/publicAssessments';
import { publishedRows, serviceIndexOf } from '@/lib/servicePage/cmsAdapter';

export const revalidate = 300;

export const metadata = {
  title: 'Psychometric Assessments', // root layout appends "| Koott"
  description: 'Structured psychological assessments with Malayali psychologists, online, with the results explained to you.',
  alternates: { canonical: '/assessments' },
};

export default async function AssessmentsIndex() {
  const json = await publicApi.cms.assessments({ revalidate, timeout: 5000 }).catch(() => null);
  const rows = json ? publishedRows(json).filter((r) => !isPublicAssessment(r.slug)) : null;
  return <ServicePage sections={serviceIndexOf(SERVICE_INDEXES['assessments'], rows).sections} />;
}
