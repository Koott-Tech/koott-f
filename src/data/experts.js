/**
 * The Experts pages (D6.4a; decisions FT2, U4, F2 of 18 Dec): the /experts hub
 * (Figma 10456:8052) and the eight role pages the footer's Experts column
 * links to (SEO doc 2a), each at the address components/site/sitePages
 * reserves for it.
 *
 * koott.in has no copy for these pages. Every line below is a draft written
 * from koott.in's own wording (the condition and about pages, the Home FAQ),
 * the Experts frame's marketing copy and koott-b's role names, with no
 * clinical claim and no number that is not already in approved copy. Each
 * string carries `// copy review`, and the whole list is in
 * _bmad-output/initiative-frontend-consistency/golive/copy-review-18dec-new-pages.md.
 *
 * Which therapists a page lists is the rule in lib/experts (expertMatches):
 * `match.roles` / `match.categories` for the five roles koott-b names
 * (qualifications.roles, specialist_category), `match.topic` for the three it
 * does not (sexual, parenting, elderly: the topic rule koott-b's service prices
 * use, utils/serviceFromPrices TOPICS).
 */

import { FAQ } from '@/data/koottHomeContent';

const homeAnswer = (group, q) => (FAQ.groups[group] || []).find((f) => f.q === q)?.a || '';

/** Shared lines of the Experts template (hub and role pages). */
export const EXPERTS_COPY = {
  hubLabel: 'Experts', // copy review (breadcrumb)
  home: 'Home', // copy review (breadcrumb)
  hubTitle: 'Mental Health Experts at Koott', // copy review (Figma 10456:8078)
  hubLead: 'A multidisciplinary team of mental health professionals offering personalised and evidence-based care for different emotional, behavioural and relationship concerns.', // copy review (Figma 10456:8079)
  book: 'Book a Session', // copy review
  explore: 'Explore Our Experts', // copy review
  promises: [
    'Different specialists for different needs', // copy review
    'Qualified & experienced professionals', // copy review
    'Online & accessible', // copy review
    'Support in Malayalam', // copy review
    '100% confidential', // copy review
  ],
  cardsTitle: 'Our Experts & What They Do', // copy review
  cardsSubtitle: 'Choose the right professional for your needs. Each expert brings specialised training and experience to support your mental well-being.', // copy review
  priceLabel: 'Starting from', // copy review
  perSession: ' / session', // copy review
  learnMore: 'Learn More', // copy review
  stepsTitle: 'How It Works', // copy review
  stepsSubtitle: 'Getting support from the right expert is simple, private and completely online.', // copy review
  steps: [
    { title: '1. Choose an Expert', body: 'Select the type of professional based on your needs.' }, // copy review
    { title: '2. Pick a Professional', body: 'Explore profiles, qualifications and areas of expertise.' }, // copy review
    { title: '3. Book a Session', body: 'Choose a convenient date and time.' }, // copy review
    { title: '4. Join Online', body: 'Have a 50-minute session on Google Meet.' }, // copy review (50 vs 60 min is on the review list)
  ],
  whyTitle: 'Why Choose Koott?', // copy review
  whySubtitle: 'Trusted, accessible and Malayalam-friendly mental health support.', // copy review
  why: [
    { icon: 'shield-tick', label: 'Experienced & verified professionals' }, // copy review
    { icon: 'laptop', label: 'Online from anywhere' }, // copy review
    { icon: 'translate', label: 'Support in Malayalam' }, // copy review
    { icon: 'lock', label: '100% confidential' }, // copy review
    { icon: 'users', label: 'Care for all life stages' }, // copy review
  ],
  faqTitle: 'Frequently Asked Questions', // copy review
  faqMore: 'View All FAQs', // copy review
  ctaTitle: 'Not sure which expert is right for you?', // copy review
  ctaText: 'Tell us a bit about what you’re going through, and we’ll help you find the right support.', // copy review
  ctaAction: 'Get Guidance', // copy review (opens WhatsApp)
  // Role pages
  aboutTitle: (role) => `What does a ${role} do?`, // copy review
  aboutOnline: 'At Koott, every session is online, in Malayalam or English, with the professional you choose.', // copy review
  helpsTitle: 'Concerns they can help with', // copy review
  helpsSubtitle: 'Read more about each concern, or book a session when you are ready.', // copy review
  helpsMore: 'and more', // copy review
  therapistsTitle: (plural) => `Our ${plural}`, // copy review
  therapistsSubtitle: 'Qualified Malayali professionals, in booking order. Open a profile to see their experience, languages and next free time.', // copy review
  therapistsMore: (plural) => `See all ${plural}`, // copy review
  noMatchText: (plural) => `There are no ${plural.toLowerCase()} to show here right now. Every therapist on Koott can be booked online, and you can filter the list by what you need.`, // copy review
  noMatchAction: 'See all therapists', // copy review
  allExperts: 'See all experts', // copy review
};

/** /experts' title and description (SEO doc: every new page has its own). */
export const EXPERTS_SEO = {
  title: 'Mental Health Experts Online in Malayalam | Koott', // copy review
  description: 'Meet Koott’s mental health experts: psychologists, psychiatrists, couple, child, parenting, sexual health and elderly care specialists, online in Malayalam.', // copy review
};

/** The hub's FAQ (Figma 10456:8475's five questions; answers drafted or reused from the Home FAQ). */
export const EXPERTS_FAQ = [
  {
    q: 'What is the difference between a psychologist and a psychiatrist?', // copy review
    a: 'A psychologist offers counselling, psychotherapy and psychological assessments. A psychiatrist is a medical doctor who can assess and diagnose mental health conditions and, where needed, prescribe medication.', // copy review
  },
  {
    q: 'How do I choose the right expert for my concern?', // copy review
    a: 'Start with what you would like help with: each expert page explains who that professional supports. If you are still unsure, message us on WhatsApp and we will help you find the right support.', // copy review
  },
  { q: 'Are the sessions confidential?', a: homeAnswer('Privacy', 'Is what I say confidential?') }, // copy review (answer reused from the Home FAQ; mentions HIPAA)
  {
    q: 'Can I change my therapist if needed?', // copy review
    a: 'Yes. Each session is booked with the therapist you choose, so you can book your next session with someone else from the listing at any time.', // copy review
  },
  {
    q: 'Do you provide support in Malayalam?', // copy review
    a: 'Yes. Every therapist on Koott speaks Malayalam and English, and each profile lists the languages they offer.', // copy review (from the Home FAQ's "all of them speak Malayalam and English")
  },
];

/**
 * The eight role pages, in the footer's order (SEO doc 2a). Per role:
 *   id         its SITE_PAGES key (components/site/sitePages)
 *   slug       its address under /experts
 *   label      the footer's words; singular / plural the page's "What does a …" / "Our …" words
 *   card       the hub card (Figma 10456:8139): title, note, text, tile
 *   hubOrder   its place on the hub (Figma's order)
 *   match      who it lists (lib/experts expertMatches)
 *   listing    the listing link: { qualification } (a koott-b role, D5.1) or { q } (a search word)
 *   priceKey   GET /public/services/prices key for the hub card's "Starting from" (else the
 *              lowest price of the matched therapists)
 *   helps      live condition pages it links to
 */
export const EXPERT_ROLES = [
  {
    id: 'consultantPsychologist',
    slug: 'consultant-psychologist',
    label: 'Consultant Psychologist',
    singular: 'Consultant Psychologist', // copy review
    plural: 'Consultant Psychologists', // copy review
    hubOrder: 0,
    card: {
      title: 'Consultant Psychologist', // copy review
      text: 'Provides counselling and psychotherapy for emotional, behavioural and life challenges such as stress, anxiety and relationship concerns.', // copy review (Figma 10456:8146)
      tile: 'ring',
    },
    match: { roles: ['Consultant Psychologist'], categories: ['consultant-psychologist'] },
    listing: { qualification: 'role-consultant-psychologist' },
    priceKey: null,
    h1: 'Online Consultant Psychologist in Malayalam', // copy review
    lead: 'Talk to a consultant psychologist at Koott about stress, anxiety, low mood, relationships or life changes, online and in your own language.', // copy review
    about: [
      'A consultant psychologist provides counselling and psychotherapy for emotional, behavioural and life challenges such as stress, anxiety and relationship concerns.', // copy review
    ],
    helps: ['anxiety-treatment', 'depression-treatment', 'burnout-recovery', 'grief-counselling', 'improve-communication-in-relationship', 'career-coaching-in-kerala'],
    seo: {
      title: 'Online Consultant Psychologist in Malayalam | Koott', // copy review
      description: 'Book an online consultant psychologist at Koott for stress, anxiety, low mood and relationship concerns. Confidential sessions in Malayalam and English.', // copy review
    },
    faq: [
      { q: 'When should I see a consultant psychologist?', a: 'When stress, worry, low mood, a relationship or a life change is weighing on you and you would like to talk it through with a professional.' }, // copy review
    ],
  },
  {
    id: 'clinicalPsychologist',
    slug: 'clinical-psychologist',
    label: 'Clinical Psychologist',
    singular: 'Clinical Psychologist', // copy review
    plural: 'Clinical Psychologists', // copy review
    hubOrder: 1,
    card: {
      title: 'Clinical Psychologist', // copy review
      text: 'Specialises in psychological assessments, diagnosis and evidence-based treatment for conditions like mood disorders, OCD, trauma and more.', // copy review (Figma 10456:8166)
      tile: 'half',
    },
    match: { roles: ['Clinical Psychologist'], categories: ['clinical-psychologist'] },
    listing: { qualification: 'role-clinical-psychologist' },
    priceKey: null,
    h1: 'Online Clinical Psychologist in Malayalam', // copy review
    lead: 'See a clinical psychologist at Koott for psychological assessment and evidence-based therapy, online and in Malayalam or English.', // copy review
    about: [
      'A clinical psychologist specialises in psychological assessments, diagnosis and evidence-based treatment for conditions like mood disorders, OCD, trauma and more.', // copy review
    ],
    helps: ['mood-disorder-treatment', 'ocd-treatment', 'counselling-for-trauma', 'ptsd-treatment', 'personality-disorder-management', 'eating-disorder-treatment'],
    seo: {
      title: 'Online Clinical Psychologist in Malayalam | Koott', // copy review
      description: 'Book an online clinical psychologist at Koott for psychological assessment and evidence-based therapy for mood disorders, OCD, trauma and more.', // copy review
    },
    faq: [
      { q: 'Can a clinical psychologist do a psychological assessment?', a: 'Yes. Assessment is a core part of a clinical psychologist’s work. You can also see the assessments Koott offers on our assessments page.' }, // copy review
    ],
  },
  {
    id: 'coupleTherapist',
    slug: 'couple-therapist',
    label: 'Couple Therapist',
    singular: 'Couple Therapist', // copy review
    plural: 'Couple Therapists', // copy review
    hubOrder: 3,
    card: {
      title: 'Couple Therapist', // copy review
      text: 'Helps couples improve communication, resolve conflicts, rebuild trust and strengthen their relationship.', // copy review (Figma 10456:8202)
      tile: 'circle',
    },
    match: { roles: ['Couples Therapist'], categories: ['couples-therapist'] },
    listing: { qualification: 'role-couples-therapist' },
    priceKey: 'couple',
    h1: 'Online Couple Therapist in Malayalam', // copy review
    lead: 'Work through communication, conflict and trust with a couple therapist at Koott, together, online and in Malayalam or English.', // copy review
    about: [
      'A couple therapist helps couples improve communication, resolve conflicts, rebuild trust and strengthen their relationship.', // copy review
    ],
    helps: ['online-couples-therapy', 'marital-counseling', 'pre-marital-counselling', 'improve-communication-in-relationship', 'divorce-counselling', 'newlywed-counseling'],
    seo: {
      title: 'Online Couple Therapist in Malayalam | Koott', // copy review
      description: 'Book an online couple therapist at Koott to work on communication, conflict and trust together. Confidential sessions in Malayalam and English.', // copy review
    },
    faq: [
      { q: 'Do both partners need to join the session?', a: 'Couple sessions are for both partners together. If your partner is not ready to join, you can start with an individual session.' }, // copy review
      { q: 'How long is a couple session?', a: homeAnswer('Therapy', 'How long is a session?') }, // copy review (answer reused from the Home FAQ)
    ],
  },
  {
    id: 'psychiatrists',
    slug: 'psychiatrists',
    label: 'Psychiatrists',
    singular: 'Psychiatrist', // copy review
    plural: 'Psychiatrists', // copy review
    hubOrder: 2,
    card: {
      title: 'Psychiatrist', // copy review
      text: 'A medical doctor who can assess, diagnose and treat mental health conditions, provide medication (if needed) and support long-term management.', // copy review (Figma 10456:8184)
      tile: 'star',
    },
    match: { roles: ['Psychiatrist'], categories: ['psychiatrist'] },
    listing: { qualification: 'role-psychiatrist' },
    priceKey: 'psychiatry',
    h1: 'Online Psychiatrists in Malayalam', // copy review
    lead: 'Consult a psychiatrist at Koott online for assessment, diagnosis and, where needed, medication, with follow-up in Malayalam or English.', // copy review
    about: [
      'A psychiatrist is a medical doctor who can assess, diagnose and treat mental health conditions, provide medication (if needed) and support long-term management.', // copy review
    ],
    helps: ['depression-treatment', 'anxiety-treatment', 'mood-disorder-treatment', 'adhd-treatment', 'schizophrenia-treatment', 'sleep-disorder-treatment'],
    seo: {
      title: 'Online Psychiatrists in Malayalam | Koott', // copy review
      description: 'Consult an online psychiatrist at Koott for assessment, diagnosis and medication where needed. Confidential consultations in Malayalam and English.', // copy review
    },
    faq: [
      { q: 'Can a psychiatrist prescribe medication online?', a: 'A psychiatrist decides during the consultation whether medication is right for you and explains the next steps.' }, // copy review (legal check: online prescribing)
    ],
  },
  {
    id: 'sexIntimacySpecialist',
    slug: 'sex-and-intimacy-specialist',
    label: 'Sex & Intimacy Specialist',
    singular: 'Sex & Intimacy Specialist', // copy review
    plural: 'Sex & Intimacy Specialists', // copy review
    hubOrder: 7,
    card: {
      title: 'Sexual & Intimacy Support', // copy review
      text: 'A safe and non-judgemental space to talk about sexual concerns, intimacy, performance anxiety and relationship-related sexual challenges.', // copy review (Figma 10456:8275)
      tile: 'star',
    },
    match: { topic: 'sexual' },
    listing: { q: 'sexual' },
    priceKey: 'sexual',
    h1: 'Sex & Intimacy Specialist Online in Malayalam', // copy review
    lead: 'Talk to a Koott professional about sexual concerns and intimacy in a safe, private and non-judgemental space, online and in Malayalam or English.', // copy review
    about: [
      'A sex and intimacy specialist offers a safe and non-judgemental space to talk about sexual concerns, intimacy, performance anxiety and relationship-related sexual challenges.', // copy review
    ],
    helps: ['sexual-intimacy-issues', 'male-sexual-concerns', 'female-sexual-concerns', 'intimacy-counselling', 'vaginismus', 'sexual-trauma'],
    seo: {
      title: 'Sex & Intimacy Specialist Online in Malayalam | Koott', // copy review
      description: 'Talk to a sex and intimacy specialist at Koott about sexual concerns, intimacy and performance anxiety. Private online sessions in Malayalam and English.', // copy review
    },
    faq: [
      { q: 'Can I talk about this without my partner?', a: 'Yes. You can book a session on your own, and bring your partner later if you both wish.' }, // copy review
    ],
  },
  {
    id: 'childPsychologists',
    slug: 'child-psychologists',
    label: 'Child Psychologists',
    singular: 'Child Psychologist', // copy review
    plural: 'Child Psychologists', // copy review
    hubOrder: 4,
    card: {
      title: 'Child Psychologist', // copy review
      text: 'Supports children and teens with emotional, behavioural and learning concerns, including anxiety, ADHD and social challenges.', // copy review (Figma 10456:8220)
      tile: 'pill',
    },
    match: { roles: ['Child Psychologist'], categories: ['child-psychologist', 'child_specialist'] },
    listing: { qualification: 'role-child-psychologist' },
    priceKey: 'child',
    h1: 'Online Child Psychologists in Malayalam', // copy review
    lead: 'Support for children and teens with emotional, behavioural and learning concerns, from a Koott child psychologist, online and in Malayalam or English.', // copy review
    about: [
      'A child psychologist supports children and teens with emotional, behavioural and learning concerns, including anxiety, ADHD and social challenges.', // copy review
    ],
    helps: ['adhd-treatment', 'anxiety-treatment', 'autistic-spectrum-treatment', 'emotional-self-regulation', 'behavioral-health-therapist', 'parental-counselling'],
    seo: {
      title: 'Online Child Psychologists in Malayalam | Koott', // copy review
      description: 'Book an online child psychologist at Koott for children and teens with emotional, behavioural and learning concerns. Sessions in Malayalam and English.', // copy review
    },
    faq: [
      { q: 'Can a parent join the session?', a: 'Yes. A parent can join, and the psychologist will suggest when it helps to speak with the child or teen on their own.' }, // copy review
    ],
  },
  {
    id: 'parentingSpecialists',
    slug: 'parenting-specialists',
    label: 'Parenting Specialists',
    singular: 'Parenting Specialist', // copy review
    plural: 'Parenting Specialists', // copy review
    hubOrder: 5,
    card: {
      title: 'Parenting Support', // copy review
      text: 'Guides parents in understanding their child’s needs, managing behavioural challenges and building a positive parent-child relationship.', // copy review (Figma 10456:8238)
      tile: 'ring',
    },
    match: { topic: 'parenting' },
    listing: { q: 'parent' },
    priceKey: 'parenting',
    h1: 'Parenting Specialists Online in Malayalam', // copy review
    lead: 'Guidance for parents from a Koott parenting specialist on understanding your child’s needs and managing everyday challenges, online and in Malayalam or English.', // copy review
    about: [
      'A parenting specialist guides parents in understanding their child’s needs, managing behavioural challenges and building a positive parent-child relationship.', // copy review
    ],
    helps: ['parental-counselling', 'family-counselling', 'postpartum-depression-treatment', 'emotional-self-regulation'],
    seo: {
      title: 'Parenting Specialists Online in Malayalam | Koott', // copy review
      description: 'Talk to a parenting specialist at Koott about your child’s needs, behaviour and your relationship with them. Online sessions in Malayalam and English.', // copy review
    },
    faq: [
      { q: 'Does my child need to attend?', a: 'No. Parenting sessions are for you as a parent. If your child would benefit from their own sessions, see our child psychologists.' }, // copy review
    ],
  },
  {
    id: 'geriatricSpecialist',
    slug: 'geriatric-specialist',
    label: 'Geriatric (Elderly) Specialist',
    singular: 'Geriatric Specialist', // copy review
    plural: 'Geriatric (Elderly) Specialists', // copy review
    hubOrder: 6,
    card: {
      title: 'Elderly Care', // copy review
      note: '(Emotional Support)', // copy review
      text: 'Provides emotional and psychological support for older adults dealing with loneliness, life transitions, health concerns or mood changes.', // copy review (Figma 10456:8257)
      tile: 'half',
    },
    match: { topic: 'elderly' },
    listing: { q: 'geriatric' },
    priceKey: 'elderly',
    h1: 'Geriatric (Elderly) Specialist Online in Malayalam', // copy review
    lead: 'Emotional and psychological support for older adults from a Koott professional, online from home and in Malayalam or English.', // copy review
    about: [
      'A geriatric specialist provides emotional and psychological support for older adults dealing with loneliness, life transitions, health concerns or mood changes.', // copy review
    ],
    helps: ['depression-treatment', 'grief-counselling', 'chronic-illness-counseling', 'sleep-disorder-treatment', 'anxiety-treatment'],
    seo: {
      title: 'Geriatric (Elderly) Specialist Online in Malayalam | Koott', // copy review
      description: 'Emotional support for older adults from a Koott geriatric specialist: loneliness, life changes, health worries and mood. Online in Malayalam and English.', // copy review
    },
    faq: [
      { q: 'Can a family member help set up the session?', a: 'Yes. A family member can book the session and help with the video call, and then leave the room if the older adult prefers.' }, // copy review
    ],
  },
];

/** A role page by its slug, or null. */
export function findExpertRole(slug) {
  return EXPERT_ROLES.find((r) => r.slug === String(slug || '').toLowerCase()) || null;
}
