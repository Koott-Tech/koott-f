/**
 * /faq (story 6.1): the questions, in the reading column. The copy is what
 * staff published in the "Pages → FAQ" editor (site-config `site_faq`, read on
 * the server by lib/pageContent), over the built-in copy in data/faqContent.js
 * field by field. The page is the same for every visitor (no cookie is read).
 */
import { FaqPage } from '@/components/features/faq';
import { faqFromStored } from '@/data/faqContent';
import { readPageContent } from '@/lib/pageContent';
import { buildMetadata } from '@/lib/seo';

export const metadata = buildMetadata({
  title: 'FAQ | Online Counselling in Malayalam | Koott',
  description:
    'Answers about Koott — booking a Malayali psychologist, session length, rescheduling, fees, packages, refunds and confidentiality.',
  canonical: '/faq',
});

export default async function FAQ() {
  const stored = await readPageContent('site_faq');
  return <FaqPage content={faqFromStored(stored)} />;
}
