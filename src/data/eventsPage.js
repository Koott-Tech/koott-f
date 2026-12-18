/**
 * /events (story 6.3 requirement 4): live koott.in's /event-list page moved here
 * with one 308, so its title, description, Open Graph and h1 come with it word
 * for word; only the canonical is /events, the page's own address.
 * The h1 is live's ("Upcoming Mental Health Workshops"), visually hidden under
 * Figma's visible headline "Events by Koott" (Figma 10355:7671).
 */
const SITE = 'https://www.koott.in';

export const EVENTS_METADATA = {
  title: { absolute: 'Events | Koott' },
  description:
    'Upcoming mental health workshops from Koott — pre-marital, marital conflict and positive parenting sessions, run online by Malayali psychologists.',
  alternates: { canonical: `${SITE}/events` },
  openGraph: {
    title: 'Events | Koott',
    description: 'Upcoming mental health workshops from Koott.',
    url: `${SITE}/events`,
    type: 'website',
    siteName: 'Koott',
    images: [{ url: `${SITE}/logo.png`, width: 1200, height: 630, alt: 'Koott' }],
  },
};

export const EVENTS_COPY = {
  h1: 'Upcoming Mental Health Workshops',
  headline: 'Events by Koott',
  tabsLabel: 'Events',
  upcoming: 'Upcoming',
  past: 'Past',
  upcomingEmpty: 'No workshops are scheduled right now. Please check back soon.',
  pastEmpty: 'No past events yet.',
  moreInfo: 'More info',
  details: 'Details',
  online: 'Online',
  place: 'Google Meet',
  cancelled: 'Cancelled',
  /** "By Aswathy Usha Raman" (Figma's host line). */
  by: 'By',
  organiser: 'Events by Koott',
};
