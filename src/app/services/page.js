/**
 * /services (D6.4b; Figma 10454:8075 "Services · hub"): the services Koott
 * offers, each card with its live "Starting from" (H5), its page and a button
 * to book it, then How It Works, Where We're Available, Why Choose Koott, the
 * FAQ and the band. Drawn by the ServicePage template from lib/services
 * servicesHubOf; the words are data/services (copy review).
 *
 * Read on the server and rebuilt at most once a minute: the services' prices.
 * A failed read only hides prices.
 */
import { ServicePage } from '@/components/templates/ServicePage';
import { SERVICES_SEO } from '@/data/services';
import { breadcrumbJsonLd } from '@/lib/experts';
import { buildMetadata, JsonLd, SITE_URL } from '@/lib/seo';
import { serviceBreadcrumb, servicesHubOf, SERVICES_PATH } from '@/lib/services';
import { pricesOf, PRICES_TTL_S } from '@/lib/homeSections';
import { publicApi } from '@/lib/api/public';

export const revalidate = 60;

export const metadata = buildMetadata({ ...SERVICES_SEO, canonical: SERVICES_PATH });

export default async function ServicesHub() {
  const pricesJson = await publicApi.services.prices({ revalidate: PRICES_TTL_S, timeout: 5000 }).catch(() => null);
  const page = servicesHubOf({ prices: pricesOf(pricesJson) });
  return (
    <>
      <JsonLd data={breadcrumbJsonLd(serviceBreadcrumb(), `${SITE_URL}${SERVICES_PATH}`, SITE_URL)} />
      <ServicePage sections={page.sections} />
    </>
  );
}
