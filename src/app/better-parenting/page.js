/**
 * /better-parenting, the index (story 7.2 requirement 2): today's words on the
 * ServicePage template, rendered on the server, with the CMS's published
 * pages listed under them. The list is read on the server (tag `pages`); if
 * the read fails the list is left out and the page still answers 200.
 * Metadata unchanged.
 */
import { ServicePage } from '@/components/templates/ServicePage';
import { SERVICE_INDEXES } from '@/data/serviceIndexes';
import { publicApi } from '@/lib/api/public';
import { publishedRows, serviceIndexOf } from '@/lib/servicePage/cmsAdapter';

export const revalidate = 300;

export const metadata = {
  title: 'Better Parenting', // root layout appends "| Koott"
  description: 'Online parenting support from Malayali child psychologists — behaviour, boundaries, routines and connection.',
  alternates: { canonical: '/better-parenting' },
};

export default async function BetterParentingIndex() {
  const json = await publicApi.cms.betterParenting({ revalidate, timeout: 5000 }).catch(() => null);
  const rows = json ? publishedRows(json) : null;
  return <ServicePage sections={serviceIndexOf(SERVICE_INDEXES['better-parenting'], rows).sections} />;
}
