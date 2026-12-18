/**
 * The Assessment page builder's form (story 16.3c), moved verbatim from
 * AssessmentsPageBuilder.jsx: the empty page, the loaded row's mapping and the
 * empty row each list's Add puts in. A save sends this form as it stands
 * (cms/builder/builderForm.js savePayload), so the keys and their order here
 * are the request body's (left_image_url joins a new page's form when its
 * image is set, after the others, as before).
 */
import { normalizeInfoCards } from '@/components/admin/cms/builder/builderForm';

const DEFAULT_CONDITION_BOXES = () => [
  { title: 'ADHD', description: 'Support for attention and focus challenges', link: '/assessments/adhd-vanderbilt' },
  { title: 'Anxiety', description: 'Help managing worry and stress', link: '/assessments/spence-anxiety-scale' },
  { title: 'Depression', description: 'Support for mood and emotional wellbeing', link: '/assessments/child-depression-inventory' },
];

/** The three info cards a page starts with. */
const DEFAULT_INFO_CARDS = () => [
  { icon: 'speech-bubble', iconColor: 'purple', title: "Find licensed therapist to support your child's bigger emotions", description: "Child therapy provides a safe and nurturing space where children can express their feelings, build coping skills, and navigate challenges like anxiety, behavior issues, or school stress.", cta: 'Find a therapist', ctaLink: '/counselling', link: '/counselling' },
  { icon: 'pill', iconColor: 'green', title: "Get clarity with experts for your child's needs and strengths", description: "Understanding your child’s strengths and challenges is the key to giving the right support. Child Assessments help identify learning, attention, or emotional concerns like ADHD or autism.", cta: 'Book an assessment', ctaLink: '/assessments', link: '/assessments' },
  { icon: 'combination', iconColor: 'blue', title: "Learn strategies and tools to be a better parent that you always wanted to be", description: "Parenting doesn’t come with a manual—but with supportive parenting counseling, you can learn effective ways to manage behaviour, communicate better, and understand your child’s emotions.", cta: 'Start parent coaching', ctaLink: '/better-parenting', link: '/better-parenting' },
];

/** A new page's form. */
export const emptyAssessment = () => ({
  slug: '',
  status: 'draft',
  category: '',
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
  hero_point_1: '',
  hero_point_2: '',
  hero_point_3: '',
  therapists_heading: '',
  benefits: [],
  types: [],
  types_title: '',
  faqs: [],
  benefits_title: '',
  benefits_image_url: '',
  right_image_url: '',
  mobile_image_url: '',
  condition_boxes: DEFAULT_CONDITION_BOXES(),
  info_cards: normalizeInfoCards(DEFAULT_INFO_CARDS()),
  videos: [],
  reviews: [],
  assigned_doctor_ids: [],
  allow_cash_payment: false,
});

/** The form for a loaded page (GET /assessments/admin/:id). */
export const assessmentFormValues = (initialData) => ({
  slug: initialData.slug || '',
  status: initialData.status || 'draft',
  category: initialData.category || '',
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
  hero_point_1: initialData.hero_point_1 || '',
  hero_point_2: initialData.hero_point_2 || '',
  hero_point_3: initialData.hero_point_3 || '',
  therapists_heading: initialData.therapists_heading || '',
  benefits: initialData.benefits || [],
  types: initialData.types || [],
  types_title: initialData.types_title || '',
  faqs: initialData.faqs || [],
  benefits_title: initialData.benefits_title || '',
  benefits_image_url: initialData.benefits_image_url || '',
  right_image_url: initialData.right_image_url || '',
  left_image_url: initialData.left_image_url || '',
  mobile_image_url: initialData.mobile_image_url || '',
  condition_boxes: initialData.condition_boxes || DEFAULT_CONDITION_BOXES(),
  info_cards: normalizeInfoCards(initialData.info_cards || DEFAULT_INFO_CARDS()),
  videos: initialData.videos || [],
  reviews: initialData.reviews || [],
  assigned_doctor_ids: initialData.assigned_doctor_ids || [],
  allow_cash_payment: initialData.allow_cash_payment || false,
});

/** The row each list's Add puts in. */
export const ASSESSMENT_NEW_ITEMS = {
  benefits: { title: '', description: '', iconUrl: '' },
  types: { title: '', description: '' },
  faqs: { question: '', answer: '' },
  videos: { title: '', url: '', thumbnailUrl: '' },
  reviews: { author: '', text: '' },
  info_cards: { title: '', description: '', icon: '', iconColor: '', cta: '', ctaLink: '', link: '' },
};

/** The Menu Category choices. */
export const ASSESSMENT_CATEGORIES = [
  { value: '', label: 'Select Category' },
  { value: 'adhd', label: 'ADHD' },
  { value: 'ebs', label: 'Emotional & Behavioral Screening' },
  { value: 'intelligence', label: 'Intelligence Test' },
  { value: 'projective', label: 'Projective Tests' },
];

/** Who may be assigned: at most two doctors (the old rule: keep the first, add the new one). */
export const MAX_DOCTORS = 2;
export const toggleDoctor = (current = [], id, on) =>
  on ? [...current.slice(0, 1), id].slice(0, MAX_DOCTORS) : current.filter((d) => d !== id);
