/**
 * The two CMS page routes (app/assessments/[slug], app/better-parenting/[slug];
 * story 7.2 requirement 3), one implementation: read the page from koott-b
 * (no cache: staff see a change at once, and `?preview=1` passes through for a
 * draft, as before), its metadata by today's rule, and its sections
 * (cmsAdapter). Through src/lib/api only.
 */
import { publicApi } from '@/lib/api/public';
import { cmsRowOf, slugWords } from '@/lib/servicePage/cmsAdapter';

const SITE = 'https://www.koott.in';
const SHARE_IMAGE = `${SITE}/og-image.jpg`;

/** Today's words where the CMS has none, per section. */
const FALLBACK = {
  assessments: {
    title: (slug) => (slug ? `${slugWords(slug)} - Koott` : 'Assessment - Koott'),
    description: 'Professional assessments to better understand children’s needs and strengths.',
  },
  'better-parenting': {
    title: (slug) => (slug ? `${slugWords(slug)} - Better Parenting | Koott` : 'Better Parenting - Koott'),
    description: 'Gentle, practical coaching to help parents support their child’s emotional and behavioural needs.',
  },
};

export const isPreview = (searchParams) => searchParams?.preview === '1' || searchParams?.preview === 'true';

/** GET /<section>/:slug → the row, or null (not found, unpublished, or the read failed). `forwardedFor`: the visitor's X-Forwarded-For. */
export async function fetchCmsPage(section, slug, { preview = false, forwardedFor } = {}) {
  try {
    if (section === 'assessments') {
      const res = await publicApi.cms.assessment(slug, { preview, cache: 'no-store', forwardedFor });
      if (!res?.ok) return null;
      return cmsRowOf(await res.json());
    }
    return cmsRowOf(await publicApi.cms.betterParentingPage(slug, { preview, cache: 'no-store', forwardedFor }));
  } catch {
    return null;
  }
}

/** Today's metadata rule: the CMS's SEO title or hero title, its description, the canonical, the logo to share. */
export function cmsMetadata(section, slug, row, { preview = false } = {}) {
  const fb = FALLBACK[section];
  const canonical = `${SITE}/${section}/${slug}`;
  const robots = preview ? { robots: { index: false, follow: false } } : {};
  if (!row) return { title: fb.title(slug), description: fb.description, alternates: { canonical }, ...robots };
  const title = row.seo_title || row.hero_title || fb.title(slug);
  const description = row.seo_description || row.hero_subtext || fb.description;
  return {
    title,
    description,
    openGraph: {
      title,
      description,
      type: 'website',
      siteName: 'Koott',
      url: canonical,
      images: [{ url: SHARE_IMAGE, width: 1200, height: 630, alt: 'Koott logo' }],
    },
    twitter: { card: 'summary_large_image', title, description, images: [SHARE_IMAGE] },
    alternates: { canonical },
    ...robots,
  };
}
