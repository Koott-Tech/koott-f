/**
 * /treatment-approaches/<slug> (D6.4b): the five pages the footer's Treatment
 * Approaches column links to (SEO doc 2d), on the service template (Figma
 * 10455:8062): what the approach is, who it can suit, the concerns it is used
 * for, the therapists whose Approaches include it (lib/approaches
 * approachMatches; the first of the whole listing when nobody does), then How
 * It Works, Why Choose Koott, the FAQ and the band. There is no hub page: the
 * footer and Figma have none.
 *
 * Only the five slugs exist (dynamicParams false: any other is a 404).
 * Rebuilt at most once a minute so the therapists stay current.
 */
import { notFound } from 'next/navigation';
import { ServicePage } from '@/components/templates/ServicePage';
import { APPROACHES, findApproach } from '@/data/approaches';
import { breadcrumbJsonLd } from '@/lib/experts';
import { buildMetadata, JsonLd, SITE_URL } from '@/lib/seo';
import { approachBreadcrumb, approachPageOf, approachPath } from '@/lib/approaches';
import { getListingTherapists } from '@/lib/listingTherapists';

export const revalidate = 60;
export const dynamicParams = false;

export function generateStaticParams() {
  return APPROACHES.map((a) => ({ approach: a.slug }));
}

export async function generateMetadata({ params }) {
  const { approach } = await params;
  const a = findApproach(approach);
  if (!a) return { title: 'Page not found | Koott' };
  return buildMetadata({ ...a.seo, canonical: approachPath(a) });
}

export default async function ApproachPage({ params }) {
  const { approach } = await params;
  const a = findApproach(approach);
  if (!a) notFound();
  const listing = await getListingTherapists().catch(() => null);
  const page = approachPageOf(a, { listing: listing?.list ? listing : null });
  return (
    <>
      <JsonLd data={breadcrumbJsonLd(approachBreadcrumb(a), `${SITE_URL}${approachPath(a)}`, SITE_URL)} />
      <ServicePage sections={page.sections} />
    </>
  );
}
