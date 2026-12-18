/**
 * The Locations hub (D6.4a; decisions FT2, U4 of 18 Dec): /locations, the
 * footer's "View All Locations" (SEO doc 2b), from Figma 10457:8038
 * "Locations · hub". It lists every live city and country page
 * (data/koottStaticPages, group LOCATION; their addresses are unchanged),
 * grouped by country as the frame groups them: India (the Kerala pages first),
 * the UAE, Canada, the UK and the USA. The frame's Australia row has no page,
 * so it is not drawn (no link to a page that does not exist).
 *
 * koott.in has no copy for this page: the lines are the frame's marketing copy
 * and drafts from koott.in's own wording, each marked `// copy review` and
 * listed in _bmad-output/initiative-frontend-consistency/golive/copy-review-18dec-new-pages.md.
 */

import { FAQ } from '@/data/koottHomeContent';

const homeAnswer = (group, q) => (FAQ.groups[group] || []).find((f) => f.q === q)?.a || '';

export const LOCATIONS_SEO = {
  title: 'Online Counselling Locations: India and Worldwide | Koott', // copy review
  description: 'Find Koott’s Malayali psychologists for your city or country: Kerala, Kochi, Calicut, Bangalore, Chennai, the UAE, Canada, the UK and the USA. Online sessions.', // copy review
};

export const LOCATIONS_COPY = {
  home: 'Home', // copy review (breadcrumb)
  label: 'Locations', // copy review (breadcrumb)
  title: 'Mental Health Support Across India and Worldwide', // copy review (Figma 10457:8065)
  lead: 'Access professional therapy and psychiatric support from Koott, whether you are in India or living abroad. Support in Malayalam, English and Hindi.', // copy review (Figma 10457:8066; Hindi needs checking against the therapists' languages)
  book: 'Book a Session', // copy review
  explore: 'Explore Countries', // copy review
  promises: [
    'Support in Multiple Countries', // copy review
    'Malayalam, English and Hindi', // copy review (Hindi: check)
    'Qualified & Experienced Therapists', // copy review
    '100% Confidential', // copy review
  ],
  countriesTitle: 'Our Locations', // copy review
  countriesSubtitle: 'Get mental health support from India and key countries around the world.', // copy review
  servicesTitle: 'Our Mental Health Services', // copy review
  servicesSubtitle: 'A comprehensive range of therapy and mental health services, available across all our locations.', // copy review
  stepsTitle: 'How It Works', // copy review
  stepsSubtitle: 'Get support from our experts in a few simple steps.', // copy review
  steps: [
    { title: '1. Choose a Service', body: 'Select the type of support you need.' }, // copy review
    { title: '2. Select a Therapist', body: 'Explore profiles and find the right fit for you.' }, // copy review
    { title: '3. Book a Session', body: 'Pick a convenient date and time.' }, // copy review
    { title: '4. Attend Your Session', body: 'Join a 50-minute session from wherever you are.' }, // copy review (50 vs 60 min is on the review list)
  ],
  faqTitle: 'Frequently Asked Questions', // copy review
  faqMore: 'View All FAQs', // copy review
  ctaTitle: 'Get Professional Mental Health Support Today', // copy review
  ctaText: 'Book a session with a qualified therapist, from anywhere in the world.', // copy review
  ctaAction: 'Book a Session', // copy review
};

/**
 * The countries, in the frame's order. `pages` are the live location pages
 * (their slugs), with the words the hub shows for each. `tint` is the flag
 * tile's colour in the frame.
 */
export const LOCATION_GROUPS = [
  {
    id: 'india',
    name: 'India', // copy review
    flag: '🇮🇳',
    tint: 'lime',
    languages: 'Malayalam, English, Hindi', // copy review (Hindi: check)
    pages: [
      { slug: 'online-counseling-in-kerala', label: 'Kerala' }, // copy review
      { slug: 'best-psychologist-in-kochi', label: 'Kochi' }, // copy review
      { slug: 'best-online-psychologist-in-kozhikode', label: 'Calicut (Kozhikode)' }, // copy review
      { slug: 'best-psychologist-in-thiruvananthapuram', label: 'Thiruvananthapuram' }, // copy review
      { slug: 'online-malayali-psychologist-bangalore', label: 'Bangalore' }, // copy review
      { slug: 'malayali-psychologist-in-chennai', label: 'Chennai' }, // copy review
    ],
  },
  {
    id: 'uae',
    name: 'UAE', // copy review
    flag: '🇦🇪',
    tint: 'blue',
    languages: 'Malayalam, English', // copy review
    pages: [
      { slug: 'malayalam-online-counselling-in-dubai', label: 'Dubai' }, // copy review
      { slug: 'malayali-psychologist-abudhabi', label: 'Abu Dhabi' }, // copy review
      { slug: 'malayali-psychologist-sharjah', label: 'Sharjah' }, // copy review
    ],
  },
  {
    id: 'canada',
    name: 'Canada', // copy review
    flag: '🇨🇦',
    tint: 'violet',
    languages: 'Malayalam, English', // copy review
    pages: [
      { slug: 'malayali-psychologist-in-canada', label: 'Canada' }, // copy review
      { slug: 'malayali-psychologist-in-toronto', label: 'Toronto' }, // copy review
      { slug: 'brampton', label: 'Brampton' }, // copy review
    ],
  },
  {
    id: 'uk',
    name: 'UK', // copy review
    flag: '🇬🇧',
    tint: 'pink',
    languages: 'Malayalam, English', // copy review
    pages: [{ slug: 'malayali-psychologist-in-uk', label: 'United Kingdom' }], // copy review
  },
  {
    id: 'usa',
    name: 'USA', // copy review
    flag: '🇺🇸',
    tint: 'cream',
    languages: 'Malayalam, English', // copy review
    pages: [{ slug: 'malayali-psychologist-in-us', label: 'United States' }], // copy review
  },
];

/**
 * "Our Mental Health Services" (Figma 10457:8179): each tile links to its page
 * once that page is live (components/site/sitePages), else it is plain text.
 */
export const LOCATION_SERVICES = [
  { id: 'individualTherapy', label: 'Individual Therapy', tile: 'ring' }, // copy review
  { id: 'coupleTherapy', label: 'Couple Therapy', tile: 'half' }, // copy review
  { id: 'sexualCare', label: 'Sexual Health Support', tile: 'star' }, // copy review
  { id: 'psychiatryCare', label: 'Psychiatry', tile: 'circle' }, // copy review
  { id: 'childTeenCare', label: 'Child & Teen Counselling', tile: 'pill' }, // copy review
  { id: 'parentingSupport', label: 'Parenting Support', tile: 'ring' }, // copy review
  { id: 'elderlyCare', label: 'Elderly Care', tile: 'half' }, // copy review
];

/** Figma 10457:8323's five questions; answers drafted, or reused from the Home FAQ. */
export const LOCATIONS_FAQ = [
  { q: 'Can I access Koott from outside India?', a: homeAnswer('General', 'Is Koott available worldwide?') }, // copy review (answer reused from the Home FAQ)
  {
    q: 'Which languages are the sessions available in?', // copy review
    a: 'Every therapist on Koott speaks Malayalam and English, and each profile lists the languages they offer.', // copy review (the frame also names Hindi: check)
  },
  {
    q: 'How are the sessions conducted?', // copy review
    a: 'Sessions are online, by secure video or audio call on Google Meet. You receive the meeting link when you book.', // copy review
  },
  { q: 'Are the sessions confidential?', a: homeAnswer('Privacy', 'Is what I say confidential?') }, // copy review (answer reused from the Home FAQ; mentions HIPAA)
  { q: 'What is the session duration?', a: homeAnswer('Therapy', 'How long is a session?') }, // copy review (answer reused from the Home FAQ)
];
