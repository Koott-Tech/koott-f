/**
 * The Resources pages (D6.4b; decisions FT2, U4 of 18 Dec): the footer's
 * Resources column (SEO doc 2g) and its Links' Sitemap (2h):
 *
 *   /content-library   a hub linking Articles, Videos, Free Assessments, Support Kit and Events
 *   /videos            the therapists' own videos (their profile's intro and video media)
 *   /support-kit       crisis helplines, the free assessments and self-help
 *   /site-map          every public page group, as links (the footer's "Sitemap"; not /sitemap, Next's metadata route)
 *
 * Figma has no frame for any of them (the marketing templates 10441:7731 and
 * the templates section 10337:7463 hold none), so they use the marketing hubs'
 * pieces on the ServicePage template: the hub hero, the tiles, the FAQ and the
 * band. koott.in has no copy for them either: every line is a short factual
 * draft from the repo's own wording. The helpline numbers are the site's
 * existing ones (data/screeners CRISIS_LINES, the footer's crisis notice); no
 * number is new. Each string carries `// copy review`; the whole list is in
 * _bmad-output/initiative-frontend-consistency/golive/copy-review-18dec-new-pages.md.
 */

export const RESOURCES_COPY = {
  home: 'Home', // copy review (breadcrumb)
  book: 'Book a Session', // copy review
  findTherapist: 'Find a Therapist', // copy review
  ctaTitle: 'Ready to talk to someone?', // copy review
  ctaText: 'Book a session with a Malayali therapist, online, at a time that suits you.', // copy review
};

/** /content-library */
export const LIBRARY = {
  label: 'Content Library', // copy review (the footer's words)
  h1: 'Content Library', // copy review
  lead: 'Articles, videos, free assessments, a support kit and events from Koott, to help you understand your mental health in your own time.', // copy review
  tilesTitle: 'Explore by type', // copy review
  tilesSubtitle: 'Pick where you would like to start.', // copy review
  // Each tile is its SITE_PAGES key: shown as a link only while that page is live.
  tiles: [
    { id: 'articles', label: 'Articles', tile: 'ring' }, // copy review
    { id: 'videos', label: 'Videos', tile: 'half' }, // copy review
    { id: 'freeAssessments', label: 'Free Assessments', tile: 'star' }, // copy review (the footer's words); D11.16: no free page yet, so a plain tile
    { id: 'supportKit', label: 'Support Kit', tile: 'circle' }, // copy review
    { id: 'events', label: 'Events', tile: 'pill' }, // copy review
  ],
  seo: {
    title: 'Mental Health Content Library: Articles, Videos and More | Koott', // copy review
    description: 'Koott’s mental health articles, therapist videos, free assessments, support kit and events, in one place. Read and watch in your own time.', // copy review
  },
};

/** /videos */
export const VIDEOS = {
  label: 'Videos', // copy review
  h1: 'Videos from Our Therapists', // copy review
  lead: 'Short videos from Koott’s therapists: meet them, and hear how they work, before you book.', // copy review
  gridTitle: 'Watch', // copy review
  gridSubtitle: 'Tap a video to play it. Swipe up for the next one.', // copy review (the viewer's own hint)
  watch: (title) => `Watch ${title}`, // copy review (a tile's accessible name)
  intro: (first) => `Meet ${first}`, // copy review (the profile's own words for the intro video)
  emptyTitle: 'Videos are on their way', // copy review
  emptyText: 'Our therapists are recording their videos. Until then, you can watch Koott on YouTube or meet the therapists on their profiles.', // copy review
  youtube: 'Koott on YouTube', // copy review
  therapists: 'Meet our therapists', // copy review
  seo: {
    title: 'Mental Health Videos from Malayali Therapists | Koott', // copy review
    description: 'Watch short videos from Koott’s Malayali psychologists: meet them and hear how they work before you book an online session.', // copy review
  },
};

/** /support-kit */
export const SUPPORT_KIT = {
  label: 'Support Kit', // copy review (the footer's words)
  h1: 'Support Kit', // copy review
  lead: 'Helplines for a crisis, free assessments and self-help, gathered in one place.', // copy review
  crisisTitle: 'If you need help right now', // copy review
  crisisLead: 'Call a free helpline. They are national, toll-free and open around the clock:', // copy review (from data/screeners' note on the lines)
  // The crisis card's lead paragraph is the footer's crisis notice (data/footerConfig, live).
  toolsTitle: 'Free tools to start with', // copy review
  toolsSubtitle: 'Understand what you are going through, at your own pace.', // copy review
  tools: [
    { id: 'freeAssessments', label: 'Free Assessments', tile: 'star' }, // copy review (the footer's words); D11.16: no free page yet, so a plain tile
    { id: null, href: '/selfhelp', label: 'Self-Help Guide', tile: 'ring' }, // copy review (/selfhelp, a ported koott.in page)
    { id: 'articles', label: 'Articles', tile: 'half' }, // copy review
    { id: 'conditions', label: 'Conditions We Treat', tile: 'circle' }, // copy review
  ],
  selfHelpTitle: 'Self-help', // copy review
  selfHelpText: 'Our self-help guide has topics you can work on by yourself, and points you to a counsellor when you would like support.', // copy review
  selfHelpAction: 'Open the self-help guide', // copy review
  seo: {
    title: 'Mental Health Support Kit: Helplines and Self-Help | Koott', // copy review
    description: 'Crisis helplines in India, free mental health assessments and self-help from Koott. Find support now, or book a session with a Malayali therapist.', // copy review
  },
};

/** /site-map (the footer's "Sitemap"; the XML for search engines stays at /sitemap.xml). */
export const SITEMAP = {
  label: 'Sitemap', // copy review
  h1: 'Sitemap', // copy review
  lead: 'Every page on Koott, by section.', // copy review
  xml: 'Sitemap for search engines (XML)', // copy review
  links: {
    home: 'Home', // copy review
    listing: 'Find a Therapist', // copy review
    pricing: 'Plans & Pricing', // copy review
    experts: 'All Experts', // copy review
    services: 'All Services', // copy review
    conditions: 'All Conditions', // copy review
    locations: 'All Locations', // copy review
    events: 'Events', // copy review
  },
  groups: {
    main: 'Koott', // copy review
    experts: 'Experts', // copy review
    services: 'Services', // copy review
    approaches: 'Treatment Approaches', // copy review
    conditions: 'Conditions', // copy review
    locations: 'Locations', // copy review
    resources: 'Resources', // copy review
    about: 'About Koott', // copy review
    legal: 'Policies', // copy review
  },
  seo: {
    title: 'Sitemap | Koott', // copy review
    description: 'All of Koott’s pages in one list: experts, services, treatment approaches, conditions, locations, resources and policies.', // copy review
  },
};
