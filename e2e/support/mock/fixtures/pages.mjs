// CMS page lists and job openings, as koott-b answers them with nothing published:
//   counsellingList()       GET /counselling        (counsellingController.getAllCounsellingServices)
//   assessmentList()        GET /assessments        (assessmentsController.getAllAssessments)
//   betterParentingList()   GET /better-parenting   (betterParentingController.getAllBetterParenting)
//   careerList()            GET /careers            (careerController.getAllCareers)
// The /assessments, /better-parenting, /jobs, /career and /ads pages ask for these
// from the browser; the frame walk (frame.journey.mjs) only needs them answered.
// The SEO check's content (fixtures/seoContent.mjs, SEO_CONTENT_ROUTES) still
// answers /careers first in its own modes.

const pagination = { page: 1, limit: 10, total: 0, totalPages: 0 };

/** GET /counselling → data */
export const counsellingList = () => ({ services: [], pagination });

/** GET /assessments → data */
export const assessmentList = () => ({ assessments: [], pagination });

/** GET /better-parenting → data */
export const betterParentingList = () => ({ pages: [], pagination });

/** GET /careers → data */
export const careerList = () => ({ careers: [], pagination });
