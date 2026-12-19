/**
 * /event-list (story 6.3 requirement 4), at live koott.in's own address with a
 * self canonical (decision U1, story D6.1): its title, description, Open Graph
 * and h1 are live's, word for word. The old /events answers one 308 here.
 * The h1 is live's ("Upcoming Mental Health Workshops"), visually hidden under
 * Figma's visible headline "Events by Koott" (Figma 10355:7671).
 */
import { EVENTS_PATH } from '@/lib/wixPaths';

const SITE = 'https://www.koott.in';

export const EVENTS_METADATA = {
  title: { absolute: 'Events | Koott' },
  description:
    'Upcoming mental health workshops from Koott — pre-marital, marital conflict and positive parenting sessions, run online by Malayali psychologists.',
  alternates: { canonical: `${SITE}${EVENTS_PATH}` },
  openGraph: {
    title: 'Events | Koott',
    description: 'Upcoming mental health workshops from Koott.',
    url: `${SITE}${EVENTS_PATH}`,
    type: 'website',
    siteName: 'Koott',
    images: [{ url: `${SITE}/og-image.jpg`, width: 1200, height: 630, alt: 'Koott' }],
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

/**
 * An event's page (story 6.3 requirement 7; Figma 10359:7619 and the states
 * 10359:8100). Figma's lines word for word; the lines marked new are not in
 * Figma (each is on the copy-review list).
 */
export const EVENT_COPY = {
  status: {
    upcoming: 'Upcoming',
    registered: 'You’re registered',
    live: 'Live now',
    ended: 'Past event',
    cancelled: 'Cancelled',
  },
  endedBadge: 'Event ended',
  online: 'Online',
  hostedBy: (name) => `Hosted by ${name}`,
  organiser: 'Events by Koott',
  place: 'Google Meet',
  registration: 'Registration',
  confirmsLine: 'The host confirms each spot.',
  free: 'Free',
  requestToJoin: 'Request to join',
  joining: 'Sending your request…', // new
  registeredTitle: 'You’re registered',
  registeredLine: 'Your Google Meet link will be shared before the event.',
  addToCalendar: 'Add to calendar',
  cancelRegistration: 'Cancel registration',
  cancelConfirm: 'Cancel your spot at this event?', // new
  cancelYes: 'Yes, cancel', // new
  cancelNo: 'Keep my spot', // new
  liveTitle: 'Happening now',
  startedAt: (time) => `Started at ${time}`,
  joinMeet: 'Join on Google Meet',
  seeUpcoming: 'See upcoming events',
  cancelledTitle: 'This event has been cancelled',
  seeOther: 'See other events',
  tryAgain: 'Try again', // new here (the app's line)
  /** A refusal with no line of koott-b's own (new). */
  failed: 'We couldn’t do that just now. Please try again.',
  aboutTitle: 'About the event',
  showMore: 'Show More',
  showLess: 'Show Less', // new
  hostTitle: 'Hosted by',
  reviewsTitle: ['Loved by Malayalees', 'worldwide'],
  shareTitle: 'Share this event',
  shareX: 'Share event on X',
  shareLinkedIn: 'Share event on LinkedIn',
};
