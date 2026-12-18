/**
 * /services/<slug> (D6.4b): the six service pages the footer's Services column
 * links to (SEO doc 2c), one template built from the Individual Therapy frame
 * (Figma 10455:8062): the hero with the round art, "What is …?", "Who should
 * take …?", the concerns it supports, the therapists who match it (lib/services
 * serviceMatches, in booking order, "See all therapists" to the listing
 * filtered the same way), then How It Works, Why Choose Koott, the FAQ and the
 * band. When nobody matches, the first therapists of the whole listing are
 * shown instead: never an empty grid.
 *
 * Only the six slugs exist (dynamicParams false: any other is a 404).
 * Rebuilt at most once a minute so the therapists stay current.
 */
import { notFound } from 'next/navigation';
import { ServicePage } from '@/components/templates/ServicePage';
import { findServicePage, SERVICE_PAGES } from '@/data/services';
import { breadcrumbJsonLd } from '@/lib/experts';
import { buildMetadata, JsonLd, SITE_URL } from '@/lib/seo';
import { serviceBreadcrumb, servicePageOf, servicePath } from '@/lib/services';
import { getListingTherapists } from '@/lib/listingTherapists';

export const revalidate = 60;
export const dynamicParams = false;

export function generateStaticParams() {
  return SERVICE_PAGES.map((s) => ({ service: s.slug }));
}

export async function generateMetadata({ params }) {
  const { service } = await params;
  const s = findServicePage(service);
  if (!s) return { title: 'Page not found | Koott' };
  return buildMetadata({ ...s.seo, canonical: servicePath(s) });
}

export default async function ServiceDetailPage({ params }) {
  const { service } = await params;
  const s = findServicePage(service);
  if (!s) notFound();
  const listing = await getListingTherapists().catch(() => null);
  const page = servicePageOf(s, { listing: listing?.list ? listing : null });
  return (
    <>
      <JsonLd data={breadcrumbJsonLd(serviceBreadcrumb(s), `${SITE_URL}${servicePath(s)}`, SITE_URL)} />
      <ServicePage sections={page.sections} />
    </>
  );
}
