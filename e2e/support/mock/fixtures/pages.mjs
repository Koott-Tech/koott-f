// CMS page lists and job openings, as koott-b answers them with nothing published:
//   counsellingList()       GET /counselling        (counsellingController.getAllCounsellingServices)
//   assessmentList()        GET /assessments        (assessmentsController.getAllAssessments)
//   betterParentingList()   GET /better-parenting   (betterParentingController.getAllBetterParenting)
//   cmsPageBySlug(section, slug, { preview })  GET /assessments/:slug, /better-parenting/:slug (story 7.2)
// The /assessments, /better-parenting and /ads pages ask for these
// from the browser; the frame walk (frame.journey.mjs) only needs them answered.
// Jobs are fixtures/careers.mjs's (story 6.3).

const pagination = { page: 1, limit: 10, total: 0, totalPages: 0 };

/** GET /counselling → data */
export const counsellingList = () => ({ services: [], pagination });

/*
 * Story 7.2: one CMS page under each of /assessments and /better-parenting, as
 * koott-b's assessments / better_parenting rows (the builders' fields), plus an
 * assessment draft that only `?preview=1` gets. Words are invented for tests.
 */
const shared = {
  hero_image_url: '/design/service/step-visual.webp',
  benefits: [
    { title: 'A clear picture', description: 'Know where your child is strong and where they need support.' },
    { title: 'A plan you can use', description: 'Leave with next steps for home and school.' },
  ],
  types: [
    { title: 'Attention', description: 'Focus, impulsivity and restlessness.' },
    { title: 'Learning', description: 'Reading, writing and number skills.' },
  ],
  reviews: [
    { text: 'We finally understood what our son needed.', author: 'Anu, parent' },
    { text: 'Clear, kind and practical.', author: 'Rahul, parent' },
  ],
  faqs: [
    { question: 'How long does it take?', answer: 'Four sessions over two to three weeks.' },
    { question: 'Is it online?', answer: 'Yes, every session is on Google Meet.' },
  ],
  // A local file: tests never reach YouTube (YOUTUBE_PAGE has one, faked in the browser).
  videos: [{ url: '/hero-calm-mobile.mp4', title: 'What an assessment looks like' }],
  info_cards: [{ title: 'Not sure where to start?', description: 'Our care team can help you choose.', cta: 'Talk to us', ctaLink: '/get-in-touch' }],
};

export const CMS_PAGES = {
  assessments: [
    {
      id: 'as-1', slug: 'adhd-assessment', status: 'published', menu_order: 1,
      hero_title: 'ADHD assessment for children', hero_subtext: 'A structured look at attention and focus, online.',
      hero_point_1: 'Licensed child psychologists', hero_point_2: 'Four online sessions', hero_point_3: 'A written report',
      hero_cta_text: 'Book a free call to get started.',
      seo_title: 'ADHD Assessment for Children | Koott', seo_description: 'Online ADHD assessment for children with Malayali psychologists.',
      therapists_heading: 'Psychologists who run this assessment',
      benefits_title: 'Why this assessment?', types_title: 'What we evaluate',
      assessment_card_title: 'Assessment Overview',
      assessment_card_description: 'Four sessions with a consultant and a clinical psychologist.',
      assessment_card_sessions_info: 'You receive a detailed report after the last session.',
      ...shared,
    },
    { id: 'as-2', slug: 'draft-assessment', status: 'draft', hero_title: 'A draft assessment' },
  ],
  'better-parenting': [
    {
      id: 'bp-1', slug: 'calm-mornings', status: 'published', menu_order: 1,
      hero_title: 'Calm mornings with young children', hero_subtext: 'Practical help for the school-day rush.',
      seo_title: 'Calm Mornings | Better Parenting | Koott', seo_description: 'Parent coaching for calmer mornings.',
      therapists_heading: 'Child psychologists who can help', reviews_heading: 'What parents say',
      ...shared,
    },
  ],
};

/** Answered by its address only, in neither list, so no other page or picture changes: a page
    whose video is at YouTube (youtube.journey.mjs, story 6.2). */
export const YOUTUBE_PAGE = {
  ...CMS_PAGES.assessments[0],
  id: 'e2e-youtube', slug: 'e2e-youtube', hero_title: 'A page with a YouTube video',
  videos: [{ url: 'https://www.youtube.com/watch?v=e2ePage0001', title: 'What an assessment looks like' }],
};

const published = (section) => CMS_PAGES[section].filter((r) => r.status === 'published');

/** GET /assessments → data (published rows) */
export const assessmentList = () => ({ assessments: published('assessments'), pagination: { ...pagination, total: 1, totalPages: 1 } });

/** GET /better-parenting → data (published rows) */
export const betterParentingList = () => ({ pages: published('better-parenting'), pagination: { ...pagination, total: 1, totalPages: 1 } });

/** GET /assessments/:slug and /better-parenting/:slug → the row, or null (404). Drafts only with preview (assessments). */
export function cmsPageBySlug(section, slug, { preview = false } = {}) {
  const row = [...CMS_PAGES[section], YOUTUBE_PAGE].find((r) => r.slug === slug);
  if (!row) return null;
  if (row.status !== 'published' && !(preview && section === 'assessments')) return null;
  return row;
}

/** GET /careers → data */
