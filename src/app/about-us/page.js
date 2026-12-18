/**
 * /about-us (story 6.1): About v3 (Figma 10183:13858). The copy is v3's, with
 * what staff published in the "Pages → About" editor (site-config
 * `site_about`, read on the server by lib/pageContent) laid over the blocks
 * that have a field (lib/aboutContent). The page is the same for every
 * visitor (no cookie is read). Metadata is live koott.in's, unchanged.
 */
import { AboutPage } from '@/components/features/about';
import { aboutFromStored } from '@/lib/aboutContent';
import { readPageContent } from '@/lib/pageContent';
import { buildMetadata, PAGE_SEO } from '@/lib/seo';

export const metadata = buildMetadata(PAGE_SEO.about);

export default async function AboutUs() {
  const stored = await readPageContent('site_about');
  return <AboutPage content={aboutFromStored(stored)} />;
}
