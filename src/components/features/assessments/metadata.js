import { bigFive } from './content/bigFive';
import { dass21 } from './content/dass21';
import { kalyanaRaman } from './content/kalyanaRaman';

const TITLES = Object.fromEntries([bigFive, dass21, kalyanaRaman].map((p) => [p.slug, p.title]));

/** Kept out of search results, as production keeps these three (noindex, nofollow). */
export const assessmentMetadata = (slug) => ({
  title: TITLES[slug],
  alternates: { canonical: `/assessments/${slug}` },
  robots: { index: false, follow: false, googleBot: { index: false, follow: false } },
});
