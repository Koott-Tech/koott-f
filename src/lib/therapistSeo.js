/**
 * Metadata and structured data for a therapist page, /service-page/<slug>
 * (story 15.1, R2: own title, description and canonical; Person and Service
 * JSON-LD). Server-safe; no personal data, only the public record.
 *
 * Title and description, first that exists:
 *   1. seo_title / seo_description on the record (koott-b migration 0041);
 *   2. TEMPORARY: the live koott.in copy for that URL (data/therapistSeo.js),
 *      for backends without 0041; goes once pending-migrations.md shows 0041
 *      applied on demo and production;
 *   3. "{Name} | Koott" and the record's short description.
 * The canonical is always the requested URL's own.
 */

import { THERAPIST_SEO } from '@/data/therapistSeo';
import { SITE_URL, buildMetadata } from '@/lib/seo';

const nameOf = (t) => (t?.name || `${t?.first_name || ''} ${t?.last_name || ''}`).replace(/\s+/g, ' ').trim();
const photoOf = (t) => t?.profile_picture_url || t?.cover_image_url || '';
const absolute = (u) => (!u ? '' : /^https?:\/\//i.test(u) ? u : `${SITE_URL}${u.startsWith('/') ? '' : '/'}${u}`);
const clip = (s, n = 160) => {
  const v = String(s || '').replace(/\s+/g, ' ').trim();
  return v.length > n ? `${v.slice(0, n - 1).replace(/\s+\S*$/, '')}…` : v;
};

/** { title, description, canonical, name, image } for a therapist page. */
export function therapistSeo(slug, t) {
  const live = THERAPIST_SEO[slug] || {};
  const name = nameOf(t);
  const title = t?.seo_title || live.title || (name ? `${name} | Koott` : 'Therapist | Koott');
  const description = t?.seo_description || live.description
    || clip(t?.short_description || t?.description)
    || (name ? `Book an online session with ${name} at Koott.` : '');
  return { title, description, canonical: `/service-page/${slug}`, name, image: photoOf(t) };
}

/** Next metadata for a therapist page. */
export function therapistMetadata(slug, t) {
  const s = therapistSeo(slug, t);
  return buildMetadata({
    title: s.title,
    description: s.description,
    canonical: s.canonical,
    ...(s.image ? { image: absolute(s.image) } : {}),
    type: 'profile',
  });
}

/** Person, Service and the photo's ImageObject (koott.in has the last two) for a therapist page. */
export function therapistJsonLd(slug, t) {
  const s = therapistSeo(slug, t);
  const url = `${SITE_URL}${s.canonical}`;
  const image = absolute(s.image);
  const person = {
    '@type': 'Person',
    '@id': `${url}#person`,
    name: s.name,
    jobTitle: t?.designation || undefined,
    url,
    image: image || undefined,
    knowsLanguage: Array.isArray(t?.languages) && t.languages.length ? t.languages : undefined,
    worksFor: { '@type': 'Organization', name: 'Koott', url: SITE_URL },
  };
  const service = {
    '@type': 'Service',
    '@id': `${url}#service`,
    name: s.name,
    serviceType: t?.designation ? `Online counselling with a ${t.designation}` : 'Online counselling',
    description: s.description,
    url,
    provider: { '@id': `${url}#person` },
    areaServed: 'Worldwide',
    availableChannel: { '@type': 'ServiceChannel', serviceUrl: url },
  };
  // koott.in describes each profile's photo; without one, the logo stands in.
  const picture = image || `${SITE_URL}/logo.png`;
  const photo = { '@type': 'ImageObject', contentUrl: picture, url: picture, name: s.title };
  return { '@context': 'https://schema.org', '@graph': [person, service, photo] };
}
