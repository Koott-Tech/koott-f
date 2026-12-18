/**
 * The Services pages (D6.4b; decisions FT2, U4, H5 of 18 Dec): the /services
 * hub (Figma 10454:8075) and the six service pages the footer's Services column
 * links to (SEO doc 2c), on one template built from the Individual Therapy
 * frame (10455:8062), each at the address components/site/sitePages reserves.
 * Couple Therapy (/online-couples-therapy) and Psychological Assessments
 * (/assessments) already exist: the hub has a card for each, linking there.
 *
 * koott.in has no copy for these pages. Every line below is a draft written
 * from the Services frames' marketing copy, the Experts pages' wording
 * (data/experts) and the Home FAQ, with no clinical claim and no number that is
 * not already in approved copy. Each string carries `// copy review`, and the
 * whole list is in
 * _bmad-output/initiative-frontend-consistency/golive/copy-review-18dec-new-pages.md.
 *
 * Prices are never written here: "Starting from ₹…" is GET
 * /public/services/prices under `priceKey` (H5), hidden when null.
 *
 * Which therapists a page lists (lib/services serviceMatches): `expert` names
 * the data/experts role whose rule it shares (Psychiatry = Psychiatrist role,
 * Child & Teen = Child Psychologist, Sexual / Parenting / Elderly = the topic
 * rules); Individual Therapy (`expert: null`) lists every therapist who is not
 * a psychiatrist.
 */

import { FAQ } from '@/data/koottHomeContent';

const homeAnswer = (group, q) => (FAQ.groups[group] || []).find((f) => f.q === q)?.a || '';

/** Shared lines of the Services hub and the service template. */
export const SERVICES_COPY = {
  home: 'Home', // copy review (breadcrumb)
  hubLabel: 'Services', // copy review (breadcrumb)
  hubTitle: 'Online Counselling and Mental Health Services', // copy review (Figma 10454:8076)
  hubLead: 'Personalised, professional and confidential support for individuals, couples, children, families and every life stage.', // copy review (Figma 10454:8076)
  book: 'Book a Session', // copy review
  howItWorks: 'Learn How It Works', // copy review
  talk: 'Talk to a Therapist', // copy review (opens WhatsApp)
  cardsTitle: 'Our Services', // copy review
  cardsSubtitle: 'A range of online mental health services to support your emotional well-being, relationships and life goals.', // copy review (Figma 10454:8146)
  byLabel: 'Conducted by:', // copy review
  sessionLabel: 'Session:', // copy review
  session: '50 minutes', // copy review (Figma; the Home FAQ's length, on the review list)
  priceLabel: 'Starting from', // copy review
  perSession: ' / session', // copy review
  stepsTitle: 'How It Works', // copy review
  stepsSubtitle: 'Getting support is simple, private and completely online.', // copy review (Figma 10455:8545)
  hubFirstStep: 'Select the type of support you need.', // copy review
  firstStep: (label) => `Select ${label}.`, // copy review (Figma: "Select Individual Therapy.")
  steps: [
    { title: '1. Choose a Service', body: '' }, // copy review (body: hubFirstStep / firstStep)
    { title: '2. Pick a Therapist', body: 'Explore profiles, qualifications and areas of expertise.' }, // copy review
    { title: '3. Book a Session', body: 'Choose a convenient date and time.' }, // copy review
    { title: '4. Join Online', body: 'Have a 50-minute session on Google Meet.' }, // copy review (50 vs 60 min is on the review list)
  ],
  whyTitle: 'Why Choose Koott?', // copy review
  whySubtitle: 'Trusted, accessible and Malayalam-friendly mental health support.', // copy review
  why: [
    { icon: 'shield-tick', label: 'Experienced & verified therapists' }, // copy review
    { icon: 'laptop', label: 'Online from anywhere' }, // copy review
    { icon: 'translate', label: 'Support in Malayalam' }, // copy review
    { icon: 'lock', label: '100% confidential' }, // copy review
    { icon: 'users', label: 'Care for every life stage' }, // copy review
  ],
  countriesTitle: 'Where We’re Available', // copy review (Figma 10454:8409)
  countriesSubtitle: 'Online counselling for Malayalis across India and around the world.', // copy review
  faqTitle: 'Frequently Asked Questions', // copy review
  faqMore: 'View All FAQs', // copy review
  hubCtaTitle: 'Ready to take care of your mental health?', // copy review (Figma 10454:8652)
  hubCtaText: 'Book a session with a therapist who understands you.', // copy review
  // The service template
  whatTitle: (label) => `What is ${label}?`, // copy review
  whoTitle: (label) => `Who Should Take ${label}?`, // copy review
  concernsTitle: (label) => `Concerns We Support in ${label}`, // copy review
  concernsSubtitle: 'We can help you with a wide range of emotional, behavioural and life concerns, including:', // copy review (Figma 10455:8190)
  concernsMore: 'And More', // copy review
  therapistsTitle: 'Meet Our Therapists', // copy review
  therapistsSubtitle: (name) => `Work with experienced and compassionate therapists who specialise in ${name.toLowerCase()}.`, // copy review (Figma 10455:8224)
  therapistsMore: 'See all therapists', // copy review
  noMatchSubtitle: 'Every therapist on Koott can be booked online. Open a profile to see their experience, languages and next free time.', // copy review (shown when nobody matches the page)
  ctaTitle: 'Take the first step towards feeling better.', // copy review (Figma 10455:8829)
  ctaText: (label) => `Book your ${label.toLowerCase()} session with a trusted therapist at Koott.`, // copy review
};

/** /services' title and description. */
export const SERVICES_SEO = {
  title: 'Online Counselling & Mental Health Services in Malayalam | Koott', // copy review
  description: 'Koott’s online services: individual and couple therapy, psychiatry, child and teen counselling, sexual health, parenting and elderly support, in Malayalam.', // copy review
};

/** The hub's FAQ (Figma 10454:8577's four questions; answers drafted or reused from the Home FAQ). */
export const SERVICES_FAQ = [
  {
    q: 'How do I choose the right service for me?', // copy review
    a: 'Start with what you would like help with: each service page explains who it is for. If you are still unsure, message us on WhatsApp and we will help you find the right support.', // copy review
  },
  { q: 'How long is a therapy session?', a: homeAnswer('Therapy', 'How long is a session?') }, // copy review (answer reused from the Home FAQ)
  { q: 'Are the sessions confidential?', a: homeAnswer('Privacy', 'Is what I say confidential?') }, // copy review (answer reused from the Home FAQ; mentions HIPAA)
  { q: 'Can I book a session from outside India?', a: homeAnswer('General', 'Is Koott available worldwide?') }, // copy review (answer reused from the Home FAQ)
];

/** The questions every service page ends with (Figma 10455:8754's last three). */
export const SERVICE_FAQ = [
  { q: 'How many sessions will I need?', a: homeAnswer('Therapy', 'How many sessions will I need?') }, // copy review (answer reused from the Home FAQ)
  { q: 'Are the sessions confidential?', a: homeAnswer('Privacy', 'Is what I say confidential?') }, // copy review (answer reused from the Home FAQ; mentions HIPAA)
  {
    q: 'Can I choose my own therapist?', // copy review
    a: 'Yes. You choose the therapist when you book, and you can book your next session with someone else from the listing at any time.', // copy review
  },
];

/** The four tiles under "What is …?" (Figma 10455:8138): their shape, in Figma's order. */
export const FEATURE_TILES = ['ring', 'half', 'star', 'circle'];

/**
 * The hub's cards (Figma 10454:8143), in Figma's order, then Assessments (not
 * in the frame; the footer's Services column has it, so the hub links to it).
 * Per card:
 *   id        its SITE_PAGES key (the page it opens)
 *   priceKey  GET /public/services/prices key
 *   page      the service page below (data for the six new pages), or null
 *   card      title, note, text, tile, by (Conducted by), session (else SERVICES_COPY.session;
 *             null: none), action (the button's words)
 *   expert    data/experts role slug whose therapists it books (the button's listing link)
 */
export const SERVICE_CARDS = [
  {
    id: 'individualTherapy',
    priceKey: 'individual',
    expert: null,
    card: {
      title: 'Individual Therapy', // copy review
      text: 'For anyone who feels overwhelmed, anxious, low, or stuck, or wants support to manage emotions, build coping skills and feel more in control.', // copy review (Figma 10454:8154)
      tile: 'ring',
      by: 'Licensed Psychologists & Therapists', // copy review ("licensed" is on the review list)
      action: 'Book Individual Therapy', // copy review
    },
  },
  {
    id: 'coupleTherapy',
    priceKey: 'couple',
    expert: 'couple-therapist',
    card: {
      title: 'Couple Therapy', // copy review
      text: 'Support for couples who want to improve communication, resolve recurring conflicts, rebuild trust and strengthen their relationship.', // copy review (Figma 10454:8183)
      tile: 'half',
      by: 'Relationship Therapists', // copy review
      session: '1 hour 20 minutes', // copy review (the Home FAQ's couple session; Figma says 50 minutes)
      action: 'Book Couple Therapy', // copy review
    },
  },
  {
    id: 'sexualCare',
    priceKey: 'sexual',
    expert: 'sex-and-intimacy-specialist',
    card: {
      title: 'Sexual Health Support', // copy review
      text: 'A safe and non-judgemental space to talk about sexual concerns, intimacy, performance anxiety, and related emotional challenges.', // copy review (Figma 10454:8210)
      tile: 'star',
      by: 'Trained Therapists (Sexual Health)', // copy review
      action: 'Book Sexual Health Support', // copy review
    },
  },
  {
    id: 'psychiatryCare',
    priceKey: 'psychiatry',
    expert: 'psychiatrists',
    card: {
      title: 'Psychiatry (Online)', // copy review
      text: 'Evaluation, diagnosis and medication management for conditions like depression, anxiety, mood disorders and more, along with continuing support.', // copy review (Figma 10454:8237)
      tile: 'circle',
      by: 'Psychiatrist', // copy review (D8: no degree stated; the data may not hold one, 2 demo psychiatrists have none)
      action: 'Book Psychiatry', // copy review
    },
  },
  {
    id: 'childTeenCare',
    priceKey: 'child',
    expert: 'child-psychologists',
    card: {
      title: 'Child & Teen Counselling', // copy review
      note: '(4 – 16 years)', // copy review (age range from Figma: confirm)
      text: 'Support for children and teenagers with emotional, behavioural, academic or social challenges, including ADHD, anxiety and confidence issues.', // copy review (Figma 10454:8265)
      tile: 'pill',
      by: 'Child & Adolescent Therapists', // copy review
      action: 'Book Child & Teen Therapy', // copy review
    },
  },
  {
    id: 'parentingSupport',
    priceKey: 'parenting',
    expert: 'parenting-specialists',
    card: {
      title: 'Parenting Support', // copy review
      text: 'Guidance for parents to better understand their child’s needs, manage behavioural challenges and build a positive parent-child relationship.', // copy review (Figma 10454:8292)
      tile: 'ring',
      by: 'Parenting & Child Therapists', // copy review
      action: 'Book Parenting Support', // copy review
    },
  },
  {
    id: 'elderlyCare',
    priceKey: 'elderly',
    expert: 'geriatric-specialist',
    card: {
      title: 'Elderly Care', // copy review
      note: '(Emotional Support)', // copy review
      text: 'Emotional support for older adults dealing with loneliness, life transitions, health concerns or mood changes, with a focus on dignity and well-being.', // copy review (Figma 10454:8320)
      tile: 'half',
      by: 'Experienced Therapists', // copy review
      action: 'Book Elderly Care', // copy review
    },
  },
  {
    id: 'assessments',
    priceKey: 'assessment',
    expert: null,
    card: {
      title: 'Psychological Assessments', // copy review (the footer's words; not in the Figma frame)
      text: 'Structured psychological assessments with Malayali psychologists, online, with the results explained to you.', // copy review (the /assessments description, live)
      tile: 'star',
      by: 'Psychologists', // copy review
      session: null, // no length: assessments vary
      action: 'See Assessments', // copy review (opens /assessments)
    },
  },
];

/**
 * The six service pages (one template, Figma 10455:8062), in the footer's
 * order. Per page:
 *   id, slug    its SITE_PAGES key and its address under /services
 *   label       the footer's words (and the breadcrumb's)
 *   name        the page's own words for the service ("What is …?", the steps)
 *   expert      data/experts role slug whose matching rule it uses (null: Individual Therapy)
 *   h1, lead    the hero
 *   what        the "What is …?" line; tiles: its four tile labels
 *   whoLead     the "Who should take …?" line; who: the checklist
 *   helps       live condition pages for the concern chips (lib/experts helpsOf drops the rest)
 *   seo, faq    title, description; the page's own first question(s)
 */
export const SERVICE_PAGES = [
  {
    id: 'individualTherapy',
    slug: 'individual-therapy',
    label: 'Individual Therapy',
    name: 'Individual Therapy',
    expert: null,
    h1: 'Individual Therapy', // copy review (Figma 10455:8089)
    lead: 'A safe and supportive space to talk about your thoughts, feelings and life challenges with a trained professional.', // copy review (Figma 10455:8090)
    what: 'Individual therapy is a one-on-one, confidential session with a licensed psychologist or therapist. It helps you understand your thoughts, manage emotions, build coping skills and bring positive changes in your life.', // copy review (Figma 10455:8137)
    tiles: ['One-on-one support', 'Confidential and safe', 'Personalised care', '50-minute online session'], // copy review (Figma 10455:8138)
    whoLead: 'It can be helpful for anyone who is feeling overwhelmed, stuck, emotionally drained or wants support to feel more in control and improve their overall well-being.', // copy review (Figma 10455:8160)
    who: [
      'If you often feel anxious, stressed or low', // copy review
      'If you’re finding it hard to manage your emotions', // copy review
      'If you feel stuck in repeating patterns', // copy review
      'If you want to build self-confidence and clarity', // copy review
      'If you simply want a space to talk and feel heard', // copy review
    ],
    helps: ['anxiety-treatment', 'depression-treatment', 'burnout-recovery', 'mood-disorder-treatment', 'panic-attack-treatment'],
    seo: {
      title: 'Online Individual Therapy in Malayalam | Koott', // copy review
      description: 'One-on-one, confidential online therapy with a Malayali psychologist at Koott, for stress, anxiety, low mood and life challenges. Sessions in Malayalam.', // copy review
    },
    faq: [
      { q: 'How long is an individual therapy session?', a: homeAnswer('Therapy', 'How long is a session?') }, // copy review (answer reused from the Home FAQ)
    ],
  },
  {
    id: 'psychiatryCare',
    slug: 'psychiatry-care',
    label: 'Psychiatry Care',
    name: 'Psychiatry Care',
    expert: 'psychiatrists',
    h1: 'Online Psychiatry Care', // copy review
    lead: 'Consult a psychiatrist online for evaluation, diagnosis and, where needed, medication, with continuing support in Malayalam or English.', // copy review
    what: 'Psychiatry care is a consultation with a psychiatrist, a medical doctor who can assess and diagnose mental health conditions and, where needed, prescribe medication, along with follow-up over time.', // copy review (from the Experts psychiatrist lines)
    tiles: ['Evaluation and diagnosis', 'Medication if needed', 'Continuing support', 'Online consultation'], // copy review
    whoLead: 'It can help when symptoms are strong, last a long time or get in the way of daily life, or when you want to know whether medication could help.', // copy review
    who: [
      'If low mood, worry or panic have lasted for weeks', // copy review
      'If sleep, appetite or energy have changed a lot', // copy review
      'If you want a diagnosis or a second opinion', // copy review
      'If you are on medication and need a review', // copy review
      'If your therapist has suggested seeing a psychiatrist', // copy review
    ],
    helps: ['depression-treatment', 'anxiety-treatment', 'mood-disorder-treatment', 'adhd-treatment', 'schizophrenia-treatment', 'sleep-disorder-treatment'],
    seo: {
      title: 'Online Psychiatry Care in Malayalam | Koott', // copy review
      description: 'Consult a psychiatrist online at Koott for evaluation, diagnosis and medication where needed, with follow-up in Malayalam and English.', // copy review
    },
    faq: [
      { q: 'Can a psychiatrist prescribe medication online?', a: 'A psychiatrist decides during the consultation whether medication is right for you and explains the next steps.' }, // copy review (legal check: online prescribing; same answer as /experts/psychiatrists)
    ],
  },
  {
    id: 'childTeenCare',
    slug: 'child-and-teen-care',
    label: 'Child & Teen Care',
    name: 'Child & Teen Counselling',
    expert: 'child-psychologists',
    h1: 'Online Child & Teen Counselling', // copy review
    lead: 'Support for children and teenagers with emotional, behavioural, academic or social challenges, from a Koott child psychologist, online.', // copy review
    what: 'Child and teen counselling is support for children and teenagers with emotional, behavioural, academic or social challenges, including ADHD, anxiety and confidence issues, with parents involved where it helps.', // copy review (from the Figma hub card)
    tiles: ['Child-friendly sessions', 'Parents kept involved', 'Confidential and safe', 'Online from home'], // copy review
    whoLead: 'It can help when a child or teen is struggling and the usual ways of helping are not working.', // copy review
    who: [
      'If your child seems anxious, sad or withdrawn', // copy review
      'If there are frequent outbursts or behaviour concerns', // copy review
      'If focus, learning or school are a struggle', // copy review
      'If your teen finds friendships or confidence hard', // copy review
      'If you would like a professional’s view on your child’s needs', // copy review
    ],
    helps: ['adhd-treatment', 'anxiety-treatment', 'autistic-spectrum-treatment', 'emotional-self-regulation', 'behavioral-health-therapist', 'parental-counselling'],
    seo: {
      title: 'Online Child & Teen Counselling in Malayalam | Koott', // copy review
      description: 'Online counselling for children and teenagers at Koott: emotional, behavioural, learning and social concerns, with a child psychologist in Malayalam.', // copy review
    },
    faq: [
      { q: 'Can a parent join the session?', a: 'Yes. A parent can join, and the psychologist will suggest when it helps to speak with the child or teen on their own.' }, // copy review (same answer as /experts/child-psychologists)
    ],
  },
  {
    id: 'sexualCare',
    slug: 'sexual-care',
    label: 'Sexual Care',
    name: 'Sexual Health Support',
    expert: 'sex-and-intimacy-specialist',
    h1: 'Online Sexual Health Support', // copy review
    lead: 'A safe, private and non-judgemental space to talk about sexual concerns and intimacy, online and in Malayalam or English.', // copy review
    what: 'Sexual health support is a confidential space to talk with a trained professional about sexual concerns, intimacy, performance anxiety and the emotional challenges around them.', // copy review (from the Figma hub card)
    tiles: ['Non-judgemental space', 'Private and confidential', 'Individual or with a partner', 'Online session'], // copy review
    whoLead: 'It can help anyone who finds sex or intimacy a source of worry, pain or distance, alone or in a relationship.', // copy review
    who: [
      'If intimacy has become difficult or distant', // copy review
      'If you feel anxious about sexual performance', // copy review
      'If you have questions you have never been able to ask', // copy review
      'If sexual concerns are affecting your relationship', // copy review
      'If a past experience still affects you', // copy review
    ],
    helps: ['sexual-intimacy-issues', 'male-sexual-concerns', 'female-sexual-concerns', 'intimacy-counselling', 'vaginismus', 'sexual-trauma'],
    seo: {
      title: 'Online Sexual Health Support in Malayalam | Koott', // copy review
      description: 'Talk privately about sexual concerns, intimacy and performance anxiety with a trained professional at Koott. Online sessions in Malayalam and English.', // copy review
    },
    faq: [
      { q: 'Can I talk about this without my partner?', a: 'Yes. You can book a session on your own, and bring your partner later if you both wish.' }, // copy review (same answer as /experts/sex-and-intimacy-specialist)
    ],
  },
  {
    id: 'parentingSupport',
    slug: 'parenting-support',
    label: 'Parenting Support',
    name: 'Parenting Support',
    expert: 'parenting-specialists',
    h1: 'Online Parenting Support', // copy review
    lead: 'Guidance for parents on understanding your child’s needs and managing everyday challenges, online and in Malayalam or English.', // copy review
    what: 'Parenting support is guidance for parents to better understand their child’s needs, manage behavioural challenges and build a positive parent-child relationship.', // copy review (from the Figma hub card)
    tiles: ['Guidance for parents', 'Practical strategies', 'Confidential and safe', 'Online session'], // copy review
    whoLead: 'It can help any parent who feels stuck, tired or unsure about how to respond to their child.', // copy review
    who: [
      'If you are unsure how to handle your child’s behaviour', // copy review
      'If home feels tense or full of conflict', // copy review
      'If you and your partner disagree on parenting', // copy review
      'If your family is going through a big change', // copy review
      'If you want to feel more confident as a parent', // copy review
    ],
    helps: ['parental-counselling', 'family-counselling', 'postpartum-depression-treatment', 'emotional-self-regulation'],
    seo: {
      title: 'Online Parenting Support in Malayalam | Koott', // copy review
      description: 'Guidance for parents at Koott on your child’s needs, behaviour and your relationship with them. Online sessions in Malayalam and English.', // copy review
    },
    faq: [
      { q: 'Does my child need to attend?', a: 'No. Parenting sessions are for you as a parent. If your child would benefit from their own sessions, see our child and teen counselling.' }, // copy review (from /experts/parenting-specialists)
    ],
  },
  {
    id: 'elderlyCare',
    slug: 'elderly-care',
    label: 'Elderly Care',
    name: 'Elderly Care',
    expert: 'geriatric-specialist',
    h1: 'Online Elderly Care (Emotional Support)', // copy review
    lead: 'Emotional support for older adults, online from home and in Malayalam or English.', // copy review
    what: 'Elderly care at Koott is emotional support for older adults dealing with loneliness, life transitions, health concerns or mood changes, with a focus on dignity and well-being.', // copy review (from the Figma hub card)
    tiles: ['Emotional support', 'Dignity and respect', 'Family can help set up', 'Online from home'], // copy review
    whoLead: 'It can help older adults, and the families who care for them, through the changes that come later in life.', // copy review
    who: [
      'If loneliness has become hard to bear', // copy review
      'If retirement or a move has changed daily life', // copy review
      'If health worries are affecting mood', // copy review
      'If grief or loss is weighing on you', // copy review
      'If you would like someone to talk to', // copy review
    ],
    helps: ['depression-treatment', 'grief-counselling', 'chronic-illness-counseling', 'sleep-disorder-treatment', 'anxiety-treatment'],
    seo: {
      title: 'Online Elderly Care and Emotional Support in Malayalam | Koott', // copy review
      description: 'Emotional support for older adults at Koott: loneliness, life changes, health worries and mood. Online from home, in Malayalam and English.', // copy review
    },
    faq: [
      { q: 'Can a family member help set up the session?', a: 'Yes. A family member can book the session and help with the video call, and then leave the room if the older adult prefers.' }, // copy review (same answer as /experts/geriatric-specialist)
    ],
  },
];

/** A service page by its slug, or null. */
export function findServicePage(slug) {
  return SERVICE_PAGES.find((s) => s.slug === String(slug || '').toLowerCase()) || null;
}
