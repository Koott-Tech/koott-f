/**
 * The three public assessments (story 5.1), each at its own folder in src/app/assessments,
 * which wins over a CMS page of the same name. They stay out of search and unlinked, so a CMS
 * row with one of these names is left out of the sitemap and of the list on /assessments; and
 * they hold health answers, so analytics/posthogEvents.js records no tap on them.
 */
const PUBLIC_ASSESSMENTS = ['big-five', 'dass-21', 'kalyana-raman'];

export const isPublicAssessment = (slug) => PUBLIC_ASSESSMENTS.includes(String(slug).toLowerCase());
