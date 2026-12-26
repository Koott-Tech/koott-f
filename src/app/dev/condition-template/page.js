import { notFound } from 'next/navigation';
import { ServicePage } from '@/components/templates/ServicePage';
import conditionPageTemplateSample from '@/data/conditionPageTemplateSample';
import { servicePageOf } from '@/lib/servicePage/adapters';
import { isDevPageOpen } from '../gate';

export const metadata = {
  title: 'Condition page template — preview',
  robots: { index: false, follow: false },
};

/**
 * Preview route for the condition page template (ServicePage, story 7.1).
 *
 * Renders the sample content through the same adapter the live pages use, with
 * no therapists and no posts (those sections drop), so the layout can be
 * reviewed without touching a live page. Nothing here is user-facing.
 */
export default function ConditionTemplatePreviewPage() {
  if (!isDevPageOpen('condition-template')) notFound();
  const page = servicePageOf({ slug: 'anxiety-treatment', content: conditionPageTemplateSample });
  return <ServicePage sections={page.sections} />;
}
