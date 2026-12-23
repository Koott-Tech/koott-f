/**
 * /better-parenting/<slug>, a CMS page (story 7.2 requirement 3): rendered on the server
 * through the ServicePage template from koott-b's row (lib/servicePage/cmsAdapter),
 * with the therapists in the listing's booking order. Uncached, as before:
 * staff see a saved change at once, and `?preview=1` shows a draft (the
 * preview is noindex). An unknown or unpublished slug answers 404. The HTML
 * does not depend on who is signed in (AD-5).
 */
import { headers } from 'next/headers';
import { notFound } from 'next/navigation';
import { ServicePage } from '@/components/templates/ServicePage';
import { servicePageFromCms } from '@/lib/servicePage/cmsAdapter';
import { cmsMetadata, fetchCmsPage, isPreview } from '@/lib/servicePage/cmsRoute';
import { getCmsPageData } from '@/lib/servicePageData';

const SECTION = 'better-parenting';

export const revalidate = 0;
export const dynamic = 'force-dynamic';
export const fetchCache = 'force-no-store';
export const dynamicParams = true;

/** Whom koott-b counts an unknown address against. */
const visitor = async () => (await headers()).get('x-forwarded-for');

export async function generateMetadata(props) {
  const [{ slug }, searchParams] = await Promise.all([props.params, props.searchParams]);
  const preview = isPreview(searchParams);
  return cmsMetadata(SECTION, slug, await fetchCmsPage(SECTION, slug, { preview, forwardedFor: await visitor() }), { preview });
}

export default async function BetterParentingPage(props) {
  const [{ slug }, searchParams, forwardedFor] = await Promise.all([props.params, props.searchParams, visitor()]);
  const [row, data] = await Promise.all([
    fetchCmsPage(SECTION, slug, { preview: isPreview(searchParams), forwardedFor }),
    getCmsPageData(SECTION),
  ]);
  if (!row) notFound();
  return <ServicePage sections={servicePageFromCms(row, { section: SECTION, ...data }).sections} />;
}
