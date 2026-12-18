/**
 * /locations (D6.4a; Figma 10457:8038 "Locations · hub"): the footer's "View
 * All Locations". Every live city and country page, by country (data/locations),
 * the services, How It Works, the FAQ and the band, drawn by the ServicePage
 * template from lib/locations locationsHubOf. Static: it reads nothing.
 */
import { ServicePage } from '@/components/templates/ServicePage';
import { LOCATIONS_SEO } from '@/data/locations';
import { breadcrumbJsonLd } from '@/lib/experts';
import { buildMetadata, JsonLd, SITE_URL } from '@/lib/seo';
import { locationsBreadcrumb, locationsHubOf, LOCATIONS_PATH } from '@/lib/locations';

export const metadata = buildMetadata({ ...LOCATIONS_SEO, canonical: LOCATIONS_PATH });

export default function LocationsHub() {
  const page = locationsHubOf();
  return (
    <>
      <JsonLd data={breadcrumbJsonLd(locationsBreadcrumb(), `${SITE_URL}${LOCATIONS_PATH}`, SITE_URL)} />
      <ServicePage sections={page.sections} />
    </>
  );
}
