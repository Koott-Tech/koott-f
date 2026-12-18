/**
 * /experts (D6.4a; Figma 10456:8052 "Experts · hub"): the eight kinds of
 * professional at Koott, each card with its live "Starting from" (H5) and a
 * link to its role page (/experts/<slug>), then How It Works, Why Choose
 * Koott, the FAQ and the WhatsApp band. Drawn by the ServicePage template from
 * lib/experts expertsHubOf; the words are data/experts (copy review).
 *
 * Read on the server and rebuilt at most once a minute: the listing (for the
 * prices of the two roles koott-b's prices have no key for) and the services'
 * prices. A failed read only hides prices.
 */
import { ServicePage } from '@/components/templates/ServicePage';
import { EXPERTS_SEO } from '@/data/experts';
import { buildMetadata, JsonLd, SITE_URL } from '@/lib/seo';
import { breadcrumbJsonLd, expertBreadcrumb, expertsHubOf, EXPERTS_PATH } from '@/lib/experts';
import { getListingTherapists } from '@/lib/listingTherapists';
import { pricesOf, PRICES_TTL_S } from '@/lib/homeSections';
import { publicApi } from '@/lib/api/public';

export const revalidate = 60;

export const metadata = buildMetadata({ ...EXPERTS_SEO, canonical: EXPERTS_PATH });

export default async function ExpertsHub() {
  const [listing, pricesJson] = await Promise.all([
    getListingTherapists().catch(() => null),
    publicApi.services.prices({ revalidate: PRICES_TTL_S, timeout: 5000 }).catch(() => null),
  ]);
  const page = expertsHubOf({ listing, prices: pricesOf(pricesJson) });
  return (
    <>
      <JsonLd data={breadcrumbJsonLd(expertBreadcrumb(), `${SITE_URL}${EXPERTS_PATH}`, SITE_URL)} />
      <ServicePage sections={page.sections} />
    </>
  );
}
