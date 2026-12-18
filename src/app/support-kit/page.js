/**
 * /support-kit (D6.4b): the footer's Resources › Support Kit. The crisis card
 * (the footer's crisis notice and the site's existing helplines, data/screeners
 * CRISIS_LINES, each a call link), the free tools (Free Assessments, the
 * Self-Help guide, Articles, Conditions), self-help (/selfhelp), then the band.
 * Figma has no frame for it (lib/resources supportKitPageOf; words in
 * data/resources). No helpline number is new.
 */
import { ServicePage } from '@/components/templates/ServicePage';
import { SUPPORT_KIT } from '@/data/resources';
import { breadcrumbJsonLd } from '@/lib/experts';
import { buildMetadata, JsonLd, SITE_URL } from '@/lib/seo';
import { resourceBreadcrumb, supportKitPageOf, SUPPORT_KIT_PATH } from '@/lib/resources';

export const metadata = buildMetadata({ ...SUPPORT_KIT.seo, canonical: SUPPORT_KIT_PATH });

export default function SupportKit() {
  return (
    <>
      <JsonLd data={breadcrumbJsonLd(resourceBreadcrumb(SUPPORT_KIT.label), `${SITE_URL}${SUPPORT_KIT_PATH}`, SITE_URL)} />
      <ServicePage sections={supportKitPageOf().sections} />
    </>
  );
}
