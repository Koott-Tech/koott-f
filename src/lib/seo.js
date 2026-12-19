/**
 * Per-page SEO metadata for the pages ported from koott.in.
 *
 * Titles and descriptions are the ones the live site serves, so search equity
 * carries over when DNS moves. Titles are `absolute` on purpose — the root
 * layout applies a "%s | Koott" template, and these already carry their own
 * brand suffix.
 *
 * Canonicals point at the URL the live site canonicalises to, so our alias
 * routes (/about, /career, /contact-us) consolidate rather than compete:
 *   /about        -> /about-us
 *   /career       -> /jobs
 *   /contact-us   -> /get-in-touch
 */

import { postHref } from './blog/postHref';

export const SITE_URL = (
  process.env.NEXT_PUBLIC_SITE_URL ||
  process.env.NEXT_PUBLIC_APP_URL ||
  'https://www.koott.in'
).replace(/\/+$/, '');

const OG_IMAGE = '/og-image.jpg';

/**
 * Build a Next.js metadata object.
 * @param {{title:string, description:string, canonical:string, image?:string,
 *          type?:string, publishedTime?:string, noIndex?:boolean}} opts
 */
export function buildMetadata({
  title, description, canonical, image = OG_IMAGE, type = 'website',
  publishedTime, noIndex = false,
}) {
  const meta = {
    title: { absolute: title },
    description,
    alternates: { canonical },
    openGraph: {
      title,
      description,
      type,
      siteName: 'Koott',
      url: canonical,
      images: [{ url: image, width: 1200, height: 630, alt: title }],
      ...(publishedTime ? { publishedTime } : {}),
    },
    twitter: {
      card: 'summary_large_image',
      title,
      description,
      images: [image.startsWith('http') ? image : `${SITE_URL}${image}`],
    },
  };
  if (noIndex) meta.robots = { index: false, follow: false };
  return meta;
}

/**
 * Copy taken from the equivalent live koott.in pages, word for word (the SEO
 * check, npm run seo:check, compares them with e2e/seo/baseline.json).
 */
export const PAGE_SEO = {
  home: {
    title: 'Online Counselling in Malayalam | Koott',
    description:
      'Struggling with stress, anxiety, relationship issues, or low mood? Talk to experienced Malayali psychologists at Koott. Private online counselling in Malayalam.',
    canonical: '/',
  },
  about: {
    title: 'About Us | Mental Health Kerala',
    description:
      "Meet Koott's Passionate Team! Discover the stories of our passion project and our mission for the Mental health of Kerala. Like to join us?",
    canonical: '/about-us',
  },
  blog: {
    title: 'Blog | കൂട്ടക്ഷരങ്ങൾ | Mental Health Updates for Kerala | Koott',
    description:
      "Koott calls our blogs as 'കൂട്ടക്ഷരങ്ങൾ' our goal is to bring constant updates on Mental Health from Kerala for Kerala.",
    canonical: '/blog',
  },
  contact: {
    title: 'Talk to Koott | No. 1 platform for Malayalee mental health care | Jobs | Partnerships',
    description:
      'Talk to Koott, the #1 platform for Malayalee mental health. Get confidential support in Malayalam from psychologists & counsellors or for Jobs, Partnerships.',
    canonical: '/get-in-touch',
  },
  careers: {
    title: 'Hiring Psychologists, Psychiatrists | Internship with Koott',
    description:
      "Join Koott's Mental Health Team! We're hiring qualified psychologists & psychiatrists in Kerala. Consider our internship program too! Make a difference in Malayali mental health",
    canonical: '/jobs',
  },
  therapists: {
    title: 'Malayali Psychologist (List) | Koott',
    description:
      'Meet certified Malayali psychologists at Koott. Get private, online counselling in Malayalam with care and understanding.',
    canonical: '/book-malayali-psychologists',
  },
  // The ad landing (story 3.10): koott.in's title, and no description, as live.
  adLanding: {
    title: 'AD - Landing Page | Koott',
    description: undefined,
    canonical: '/ad-malayalipsychologist',
  },
};

/** Organization, LocalBusiness and WebSite JSON-LD for the home page. */
export function organizationJsonLd() {
  return {
    '@context': 'https://schema.org',
    '@graph': [
      {
        '@type': 'Organization',
        '@id': `${SITE_URL}/#organization`,
        name: 'Koott',
        url: SITE_URL,
        logo: `${SITE_URL}/logo.png`,
        description:
          'Online counselling in Malayalam with licensed Malayali psychologists and psychiatrists.',
        areaServed: 'Worldwide',
        contactPoint: [{
          '@type': 'ContactPoint',
          telephone: '+91-95671-61611',
          contactType: 'customer service',
          email: 'admin@koott.in',
          availableLanguage: ['Malayalam', 'English'],
        }],
      },
      // As koott.in's home page has it (Wix's business info: Kozhikode, Kerala).
      {
        '@type': 'LocalBusiness',
        '@id': `${SITE_URL}/#localbusiness`,
        name: 'Koott',
        url: SITE_URL,
        image: `${SITE_URL}/logo.png`,
        telephone: '+918606040400',
        address: {
          '@type': 'PostalAddress',
          addressCountry: 'IN',
          addressLocality: 'Kozhikode',
          addressRegion: 'KL',
        },
        parentOrganization: { '@id': `${SITE_URL}/#organization` },
      },
      {
        '@type': 'WebSite',
        '@id': `${SITE_URL}/#website`,
        url: SITE_URL,
        name: 'Koott',
        publisher: { '@id': `${SITE_URL}/#organization` },
      },
    ],
  };
}

/** An absolute URL for a site path or a backend image path; absolute URLs stay as they are. */
const absolute = (u) => (!u ? undefined : /^https?:\/\//i.test(u) ? u : `${SITE_URL}${u.startsWith('/') ? '' : '/'}${u}`);

/** The /members-area/<slug>/profile path of a blog author (koott.in's author page). */
export const authorProfilePath = (slug) => `/members-area/${encodeURIComponent(slug)}/profile`;

/**
 * BlogPosting JSON-LD for a blog post, in the shape koott.in's post pages carry
 * (story 15.2): headline = the SEO title, the author's profile page as the
 * author's url when there is one, ItemPage as mainEntityOfPage. Works with the
 * post shape before koott-b 0042 too (no `author`: the author's name only).
 */
export function blogPostingJsonLd(post, canonical) {
  const url = `${SITE_URL}${canonical}`;
  const name = post.author?.name || post.author_name || 'Koott';
  const authorSlug = post.author?.slug || null;
  const image = absolute(post.featured_image_url);
  return {
    '@context': 'https://schema.org',
    '@type': 'BlogPosting',
    headline: post.seo_title || post.title,
    description: post.seo_description || post.excerpt || undefined,
    url,
    mainEntityOfPage: { '@type': 'ItemPage', '@id': url, url },
    datePublished: post.published_at || post.created_at || undefined,
    dateModified: post.modified_at || post.updated_at || post.published_at || post.created_at || undefined,
    author: {
      '@type': 'Person',
      name,
      ...(authorSlug ? { url: `${SITE_URL}${authorProfilePath(authorSlug)}` } : {}),
    },
    ...(image ? { image: { '@type': 'ImageObject', url: image } } : {}),
    publisher: {
      '@type': 'Organization',
      name: 'Koott',
      url: SITE_URL,
      logo: { '@type': 'ImageObject', url: `${SITE_URL}/logo.png` },
    },
  };
}

/**
 * ProfilePage JSON-LD for a blog author's page (/members-area/<slug>/profile),
 * as koott.in has it: the person, their posts as parts, and each post's cover
 * as an ImageObject.
 */
export function authorProfileJsonLd(author, posts = []) {
  const url = `${SITE_URL}${authorProfilePath(author.slug)}`;
  const avatar = absolute(author.avatar_url);
  const covers = posts.filter((p) => p.featured_image_url).map((p) => ({
    '@type': 'ImageObject',
    url: absolute(p.featured_image_url),
    name: p.title,
  }));
  return {
    '@context': 'https://schema.org',
    '@graph': [
      {
        '@type': 'ProfilePage',
        url,
        mainEntity: {
          '@type': 'Person',
          name: author.name,
          url,
          ...(avatar ? { image: avatar } : {}),
          ...(author.title ? { description: author.title } : {}),
        },
        hasPart: posts.map((p) => ({
          '@type': 'Article',
          headline: p.title,
          url: `${SITE_URL}${postHref(p.slug)}`,
          datePublished: p.published_at || undefined,
        })),
      },
      ...covers,
    ],
  };
}

/**
 * Event JSON-LD for an event backed up from koott.in (`event` of
 * /api/event-pages/public/:slug, koott-b 0042), as the live event page has it.
 */
export function eventJsonLd(event, canonical) {
  const url = `${SITE_URL}${canonical}`;
  const loc = event.location || {};
  const image = absolute(event.image_url);
  return {
    '@context': 'https://schema.org',
    '@type': 'Event',
    name: event.title,
    description: event.description || undefined,
    startDate: event.start || undefined,
    endDate: event.end || undefined,
    eventStatus: event.event_status || 'https://schema.org/EventScheduled',
    eventAttendanceMode: event.attendance_mode || undefined,
    location: loc.online
      ? { '@type': 'VirtualLocation', url, ...(loc.name ? { name: loc.name } : {}) }
      : { '@type': 'Place', name: loc.name || undefined, address: loc.address || undefined },
    ...(image ? { image: { '@type': 'ImageObject', url: image } } : {}),
    organizer: { '@type': 'Organization', name: 'Koott', url: SITE_URL },
    url,
  };
}

/** JobPosting JSON-LD for a career detail page. */
export function jobPostingJsonLd(job, canonical) {
  return {
    '@context': 'https://schema.org',
    '@type': 'JobPosting',
    title: job.title,
    description: job.description || '',
    datePosted: job.created_at || undefined,
    employmentType: (job.employment_type || '').toUpperCase().replace(/[^A-Z]/g, '_') || undefined,
    hiringOrganization: {
      '@type': 'Organization',
      name: 'Koott',
      sameAs: SITE_URL,
      logo: `${SITE_URL}/logo.png`,
    },
    jobLocationType: /remote/i.test(job.location || '') ? 'TELECOMMUTE' : undefined,
    applicantLocationRequirements: /remote/i.test(job.location || '')
      ? { '@type': 'Country', name: 'India' } : undefined,
    jobLocation: /remote/i.test(job.location || '') ? undefined : {
      '@type': 'Place',
      address: { '@type': 'PostalAddress', addressLocality: job.location, addressCountry: 'IN' },
    },
    url: `${SITE_URL}${canonical}`,
  };
}

/**
 * JSON for inside a <script type="application/ld+json">. JSON.stringify alone
 * lets CMS text close the script: a title holding "</script><script>…" would end
 * the block and run what follows. `<`, `>` and `&` become \u003c, \u003e and
 * \u0026, and U+2028 / U+2029 (line breaks to old JavaScript parsers) become
 * \u2028 / \u2029. The result is still the same JSON to any JSON parser.
 * Every JSON-LD block on the site goes through this (or <JsonLd>).
 */
export function jsonLdString(data) {
  return JSON.stringify(data ?? null)
    .replace(/</g, '\\u003c')
    .replace(/>/g, '\\u003e')
    .replace(/&/g, '\\u0026')
    .replace(/\u2028/g, '\\u2028')
    .replace(/\u2029/g, '\\u2029');
}

/** Renders a JSON-LD block, escaped by jsonLdString. Server-safe. */
export function JsonLd({ data }) {
  return (
    <script
      type="application/ld+json"
      dangerouslySetInnerHTML={{ __html: jsonLdString(data) }}
    />
  );
}
