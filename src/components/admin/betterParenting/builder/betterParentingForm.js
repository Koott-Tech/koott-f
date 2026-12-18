/**
 * The Better Parenting builder's form (story 16.3c), moved verbatim from
 * BetterParentingPageBuilder.jsx: the empty page, the loaded row's mapping,
 * the empty row each list's Add puts in, and the therapists it previews. A
 * save sends this form as it stands (cms/builder/builderForm.js savePayload),
 * so the keys and their order here are the request body's.
 */
import { normalizeInfoCards } from '@/components/admin/cms/builder/builderForm';

const DEFAULT_CONDITION_BOXES = () => [
  { title: 'ADHD', description: 'Support for attention and focus challenges', link: '/assessments/adhd-vanderbilt' },
  { title: 'Anxiety', description: 'Help managing worry and stress', link: '/counselling/anxiety-sadness' },
  { title: 'Depression', description: 'Support for mood and emotional wellbeing', link: '/counselling/anxiety-sadness' },
];

/** A new page's form. */
export const emptyBetterParenting = () => ({
  slug: '',
  status: 'draft',
  menu_order: 0,
  seo_title: '',
  seo_description: '',
  seo_keywords: '',
  og_title: '',
  og_description: '',
  og_image: '',
  canonical_url: '',
  robots: 'index,follow',
  schema_enabled: true,
  schema_service_type: '',
  hero_title: '',
  hero_subtext: '',
  hero_cta_text: '',
  hero_image_url: '',
  benefits_title: '',
  benefits: [],
  benefits_image_url: '',
  types_title: '',
  types: [],
  right_image_url: '',
  mobile_image_url: '',
  faqs: [],
  condition_boxes: DEFAULT_CONDITION_BOXES(),
  therapists_heading: '',
  info_cards: normalizeInfoCards([]),
  videos: [],
  reviews: [],
  videos_heading: '',
  videos_subheading: '',
  videos_featured_index: 2,
  reviews_heading: '',
  blog_teaser_enabled: true,
  blog_teaser_tag: '',
});

/** The form for a loaded page (GET /better-parenting/admin/:id). */
export const betterParentingFormValues = (initialData) => ({
  slug: initialData.slug || '',
  status: initialData.status || 'draft',
  menu_order: initialData.menu_order || 0,
  seo_title: initialData.seo_title || '',
  seo_description: initialData.seo_description || '',
  seo_keywords: initialData.seo_keywords || '',
  og_title: initialData.og_title || '',
  og_description: initialData.og_description || '',
  og_image: initialData.og_image || '',
  canonical_url: initialData.canonical_url || '',
  robots: initialData.robots || 'index,follow',
  schema_enabled: initialData.schema_enabled !== false,
  schema_service_type: initialData.schema_service_type || '',
  hero_title: initialData.hero_title || '',
  hero_subtext: initialData.hero_subtext || '',
  hero_cta_text: initialData.hero_cta_text || '',
  hero_image_url: initialData.hero_image_url || '',
  benefits_title: initialData.benefits_title || '',
  benefits: initialData.benefits || [],
  benefits_image_url: initialData.benefits_image_url || '',
  types_title: initialData.types_title || '',
  types: initialData.types || [],
  right_image_url: initialData.right_image_url || '',
  mobile_image_url: initialData.mobile_image_url || '',
  faqs: initialData.faqs || [],
  condition_boxes: initialData.condition_boxes || DEFAULT_CONDITION_BOXES(),
  therapists_heading: initialData.therapists_heading || '',
  info_cards: normalizeInfoCards(initialData.info_cards || []),
  videos: initialData.videos || [],
  reviews: initialData.reviews || [],
  videos_heading: initialData.videos_heading || '',
  videos_subheading: initialData.videos_subheading || '',
  videos_featured_index: typeof initialData.videos_featured_index === 'number' ? initialData.videos_featured_index : 2,
  reviews_heading: initialData.reviews_heading || '',
  blog_teaser_enabled: initialData.blog_teaser_enabled !== false,
  blog_teaser_tag: initialData.blog_teaser_tag || '',
});

/** The row each list's Add puts in. */
export const BETTER_PARENTING_NEW_ITEMS = {
  benefits: { title: '', description: '', iconUrl: '' },
  types: { title: '', description: '' },
  faqs: { question: '', answer: '' },
  videos: { title: '', url: '', thumbnailUrl: '' },
  reviews: { author: '', text: '', avatarUrl: '' },
  info_cards: { title: '', description: '', icon: '', iconColor: '', cta: '', ctaLink: '', link: '' },
};

/** The therapist list without the free-assessment specialist (unless that leaves none), the first six. */
export const removeAssessmentSpecialist = (docs = []) => {
  const assessmentEmail = (process.env.NEXT_PUBLIC_FREE_ASSESSMENT_PSYCHOLOGIST_EMAIL || 'assessment.koott@gmail.com').toLowerCase();
  const filtered = docs.filter((doc) => (doc?.email || '').toLowerCase() !== assessmentEmail);
  return filtered.length > 0 ? filtered : docs;
};
