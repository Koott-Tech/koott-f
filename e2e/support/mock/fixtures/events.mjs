// One editor-built event page (GET /event-pages/public/:slug), for the workshop
// registration journey (story 12.2): the page today's event form is on. The SEO modes
// answer this path from seoContent.mjs first; here, any other slug is a 404, as before.
// Only the parts the form needs are stored; the page fills the rest from its defaults
// (data/workshopEventPageCms.js). The date is far ahead, so the page never reads "Event ended".

export const WORKSHOP_EVENT_SLUG = 'e2e-family-workshop';

const WORKSHOP_EVENT = {
  id: 'e2e-event-1',
  slug: WORKSHOP_EVENT_SLUG,
  status: 'published',
  seo_title: 'Family workshop | Koott',
  seo_description: 'An interactive online workshop for parents and children.',
  cms_data: {
    registerEventSlug: WORKSHOP_EVENT_SLUG,
    eventListCard: { scheduleText: 'Sat, 6 March 2032 at 11:00 AM IST' },
    ticketCard: { datetimeLine: 'Sat, 6 March 2032 · 11:00 AM IST · Online' },
  },
};

/** The page row for a slug, or null (404). */
export const workshopEventPage = (slug) => (slug === WORKSHOP_EVENT_SLUG ? WORKSHOP_EVENT : null);
