/**
 * /experts/<slug> (D6.4a): the eight role pages the footer's Experts column
 * links to (SEO doc 2a), one template built from the Experts frame (Figma
 * 10456:8052): the hub's hero with the role's words, what the role does, the
 * concerns it helps with, the therapists who match it (lib/experts
 * expertMatches, in booking order, with "See all …" to the listing filtered
 * the same way), then How It Works, Why Choose Koott, the FAQ and the band.
 * When no therapist matches, the page says so and links to the whole listing:
 * never an empty grid.
 *
 * Only the eight slugs exist (dynamicParams false: any other is a 404).
 * Rebuilt at most once a minute so the therapists stay current.
 */
import { notFound } from 'next/navigation';
import { ServicePage } from '@/components/templates/ServicePage';
import { EXPERT_ROLES, findExpertRole } from '@/data/experts';
import { buildMetadata, JsonLd, SITE_URL } from '@/lib/seo';
import { breadcrumbJsonLd, expertBreadcrumb, expertPageOf, expertPath } from '@/lib/experts';
import { getListingTherapists } from '@/lib/listingTherapists';

export const revalidate = 60;
export const dynamicParams = false;

export function generateStaticParams() {
  return EXPERT_ROLES.map((r) => ({ role: r.slug }));
}

export async function generateMetadata({ params }) {
  const { role } = await params;
  const expert = findExpertRole(role);
  if (!expert) return { title: 'Page not found | Koott' };
  return buildMetadata({ ...expert.seo, canonical: expertPath(expert) });
}

export default async function ExpertRolePage({ params }) {
  const { role } = await params;
  const expert = findExpertRole(role);
  if (!expert) notFound();
  const listing = await getListingTherapists().catch(() => null);
  const page = expertPageOf(expert, { listing: listing?.list ? listing : null });
  return (
    <>
      <JsonLd data={breadcrumbJsonLd(expertBreadcrumb(expert), `${SITE_URL}${expertPath(expert)}`, SITE_URL)} />
      <ServicePage sections={page.sections} />
    </>
  );
}
