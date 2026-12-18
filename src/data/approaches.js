/**
 * The Treatment Approaches pages (D6.4b; decisions FT2, U4 of 18 Dec): the
 * five pages the footer's Treatment Approaches column links to (SEO doc 2d),
 * on the service template (Figma 10455:8062, lib/services templateSectionsOf),
 * each at the address components/site/sitePages reserves. Neither the footer
 * nor Figma has a Treatment Approaches hub, so there is none.
 *
 * koott.in has no copy for these pages. Every line below is a draft written
 * from the listing's Approaches vocabulary (koott-b 0020 tag_options, kind
 * 'method') and the Services pages' wording (data/services), describing what
 * each way of working is, with no clinical claim (no "proven", no outcome) and
 * no number. Each string carries `// copy review`; the whole list is in
 * _bmad-output/initiative-frontend-consistency/golive/copy-review-18dec-new-pages.md.
 *
 * Which therapists a page lists (lib/approaches approachMatches): a therapist
 * whose Approaches (therapy_methods, the listing's Approaches pane) hold one of
 * `methods`, or a method whose words match `text`. "See all therapists" opens
 * the listing with those methods ticked in its Approaches pane (?approach=).
 */

/** Shared lines of the approach pages (the rest are data/services SERVICES_COPY). */
export const APPROACHES_COPY = {
  home: 'Home', // copy review (breadcrumb)
  firstStep: 'Select the type of support you need.', // copy review
  ctaText: 'Book a session with a therapist at Koott who works in a way that suits you.', // copy review
  therapistsSubtitle: (label) => `Therapists at Koott who use ${label.toLowerCase()} in their work.`, // copy review
};

/** The question every approach page ends with, before the service pages' shared ones. */
export const APPROACH_FAQ = [
  {
    q: 'Do I need to choose an approach myself?', // copy review
    a: 'No. Your therapist will talk with you about what you would like help with and suggest a way of working that suits you. You can always ask why they use a particular approach.', // copy review
  },
];

/**
 * The five pages, in the footer's order. Per page:
 *   id, slug      its SITE_PAGES key and its address under /treatment-approaches
 *   label         the footer's words (and the breadcrumb's); name the page's own words
 *   methods       koott-b 'method' values (0020) it lists therapists for
 *   text          a pattern for method words outside the vocabulary
 *   h1, lead, what, tiles, whoLead, who, helps, seo, faq   as data/services SERVICE_PAGES
 */
export const APPROACHES = [
  {
    id: 'evidenceBased',
    slug: 'evidence-based-psychotherapy',
    label: 'Evidence-Based Psychotherapy',
    name: 'Evidence-Based Psychotherapy',
    methods: ['cbt', 'dbt', 'act', 'rebt', 'solution-focused', 'gottman'],
    text: /\b(cbt|dbt|act|rebt|cognitive|dialectical|acceptance|solution[- ]focused|gottman)\b/i,
    h1: 'Evidence-Based Psychotherapy', // copy review
    lead: 'Structured talking therapies such as CBT, DBT and ACT, with a Koott therapist, online and in Malayalam or English.', // copy review
    what: 'Evidence-based psychotherapy means talking therapies that have been studied in research, such as Cognitive Behavioural Therapy (CBT). They are usually structured, with clear goals, and often include skills you practise between sessions.', // copy review
    tiles: ['Cognitive Behavioural Therapy (CBT)', 'Dialectical Behaviour Therapy (DBT)', 'Acceptance & Commitment Therapy (ACT)', 'Solution-Focused Brief Therapy'], // copy review (the Approaches vocabulary's words)
    whoLead: 'It can suit anyone who likes a clear structure and practical tools to work with.', // copy review
    who: [
      'If you want practical skills for worry, stress or low mood', // copy review
      'If you notice thought patterns that keep you stuck', // copy review
      'If strong emotions are hard to manage', // copy review
      'If you like clear goals and steps', // copy review
      'If you want to practise between sessions', // copy review
    ],
    helps: ['anxiety-treatment', 'depression-treatment', 'ocd-treatment', 'panic-attack-treatment', 'emotional-self-regulation', 'sleep-disorder-treatment'],
    seo: {
      title: 'Evidence-Based Psychotherapy Online (CBT, DBT, ACT) | Koott', // copy review
      description: 'Structured talking therapies such as CBT, DBT and ACT with a Malayali therapist at Koott. Online sessions in Malayalam and English.', // copy review
    },
    faq: [
      { q: 'What is CBT?', a: 'Cognitive Behavioural Therapy looks at how thoughts, feelings and actions affect one another, and helps you practise new ways of responding.' }, // copy review
    ],
  },
  {
    id: 'traumaInformed',
    slug: 'trauma-informed-care',
    label: 'Trauma-Informed & Trauma-Focused Care',
    name: 'Trauma-Informed Care',
    methods: ['emdr'],
    text: /\b(emdr|trauma[- ]?(informed|focused))\b/i,
    h1: 'Trauma-Informed & Trauma-Focused Care', // copy review
    lead: 'Care that puts your safety and choice first, with therapists who work with trauma, online and in Malayalam or English.', // copy review
    what: 'Trauma-informed care means the therapist keeps in mind how past experiences can affect you today, and puts safety, trust and your choices first. Trauma-focused therapies, such as EMDR, work more directly with difficult memories, at a pace you agree on.', // copy review
    tiles: ['Safety and trust first', 'Your pace, your choices', 'EMDR', 'Trauma-focused therapy'], // copy review
    whoLead: 'It can help anyone affected by a frightening, painful or overwhelming experience, recent or long ago.', // copy review
    who: [
      'If a past experience still feels present', // copy review
      'If you feel on edge, numb or easily startled', // copy review
      'If memories or dreams keep coming back', // copy review
      'If you avoid places or people that remind you of what happened', // copy review
      'If you want to talk at a pace that feels safe', // copy review
    ],
    helps: ['counselling-for-trauma', 'ptsd-treatment', 'abuse-counselling', 'sexual-trauma', 'grief-counselling', 'anxiety-treatment'],
    seo: {
      title: 'Trauma-Informed & Trauma-Focused Care Online | Koott', // copy review
      description: 'Therapy that puts safety and choice first, with Malayali therapists who work with trauma, including EMDR. Online sessions in Malayalam and English.', // copy review
    },
    faq: [
      { q: 'Will I have to talk about what happened?', a: 'Not before you are ready. You and your therapist decide together what to talk about and when.' }, // copy review
    ],
  },
  {
    id: 'psychodynamic',
    slug: 'psychodynamic-and-integrative',
    label: 'Psychodynamic & Integrative Approaches',
    name: 'Psychodynamic & Integrative Therapy',
    methods: ['psychodynamic', 'person-centred', 'family-systems'],
    text: /\b(psychodynamic|integrative|person[- ]cent(red|ered)|family[- ]systems|humanistic)\b/i,
    h1: 'Psychodynamic & Integrative Approaches', // copy review
    lead: 'Therapy that explores how your past and your relationships shape how you feel today, online and in Malayalam or English.', // copy review
    what: 'Psychodynamic therapy explores patterns from your past and your relationships that may shape how you feel and act today. Integrative therapists draw on more than one approach, such as person-centred or family systems work, to fit what you need.', // copy review
    tiles: ['Psychodynamic therapy', 'Person-centred therapy', 'Family systems', 'Fitted to you'], // copy review (the Approaches vocabulary's words)
    whoLead: 'It can suit anyone who wants to understand themselves more deeply, not only to change a single habit.', // copy review
    who: [
      'If the same patterns keep repeating in your relationships', // copy review
      'If you want to understand where your feelings come from', // copy review
      'If family relationships weigh on you', // copy review
      'If you prefer open conversation to set exercises', // copy review
      'If you want a space to reflect over time', // copy review
    ],
    helps: ['depression-treatment', 'personality-disorder-management', 'family-counselling', 'improve-communication-in-relationship', 'grief-counselling', 'anxiety-treatment'],
    seo: {
      title: 'Psychodynamic & Integrative Therapy Online | Koott', // copy review
      description: 'Explore patterns from your past and relationships with a Malayali therapist at Koott: psychodynamic, person-centred and family systems work, online.', // copy review
    },
    faq: [
      { q: 'What does integrative mean?', a: 'An integrative therapist draws on more than one approach and chooses what fits you, rather than following one method for everyone.' }, // copy review
    ],
  },
  {
    id: 'mindfulness',
    slug: 'mindfulness-and-body-based',
    label: 'Mindfulness & Body-Based Approaches',
    name: 'Mindfulness & Body-Based Therapy',
    methods: ['mindfulness'],
    text: /\b(mindful\w*|somatic|body[- ]based|relaxation|grounding)\b/i,
    h1: 'Mindfulness & Body-Based Approaches', // copy review
    lead: 'Ways of working that bring attention to the present moment and to your body, with a Koott therapist, online and in Malayalam or English.', // copy review
    what: 'Mindfulness-based therapy helps you notice thoughts, feelings and body sensations in the present moment without judging them. Body-based approaches use breathing, grounding and body awareness to help you feel steadier.', // copy review
    tiles: ['Mindfulness-based therapy', 'Breathing and grounding', 'Body awareness', 'Skills for daily life'], // copy review
    whoLead: 'It can suit anyone who wants calmer, more present ways of meeting stress and strong feelings.', // copy review
    who: [
      'If your mind races or will not switch off', // copy review
      'If stress shows up in your body', // copy review
      'If you want simple practices for daily life', // copy review
      'If you feel disconnected from yourself', // copy review
      'If sleep is hard to come by', // copy review
    ],
    helps: ['anxiety-treatment', 'burnout-recovery', 'sleep-disorder-treatment', 'panic-attack-treatment', 'depression-treatment', 'emotional-self-regulation'],
    seo: {
      title: 'Mindfulness & Body-Based Therapy Online | Koott', // copy review
      description: 'Mindfulness-based and body-based ways of working with a Malayali therapist at Koott: breathing, grounding and awareness. Online in Malayalam and English.', // copy review
    },
    faq: [
      { q: 'Do I need to know how to meditate?', a: 'No. Your therapist will guide you through any practice step by step, and you can go at your own pace.' }, // copy review
    ],
  },
  {
    id: 'creative',
    slug: 'creative-and-expressive',
    label: 'Creative & Expressive Therapies',
    name: 'Creative & Expressive Therapy',
    methods: ['play-therapy', 'narrative'],
    text: /\b(play[- ]therapy|narrative|art[- ]therapy|music[- ]therapy|drama[- ]therapy|expressive)\b/i,
    h1: 'Creative & Expressive Therapies', // copy review
    lead: 'Play, stories and other creative ways to express what is hard to put into words, with a Koott therapist, online.', // copy review
    what: 'Creative and expressive therapies use play, stories and other creative activities alongside talking. Play therapy helps children express themselves, and narrative therapy helps you look at the stories you tell about your life.', // copy review
    tiles: ['Play therapy', 'Narrative therapy', 'Creative expression', 'For children and adults'], // copy review (the Approaches vocabulary's words)
    whoLead: 'It can suit children, and adults, who find it easier to show or tell a story than to talk directly.', // copy review
    who: [
      'If feelings are hard to put into words', // copy review
      'If your child expresses more through play', // copy review
      'If you want to look at your life story differently', // copy review
      'If talking alone has not felt enough', // copy review
      'If you enjoy creative ways of working', // copy review
    ],
    helps: ['emotional-self-regulation', 'autistic-spectrum-treatment', 'adhd-treatment', 'counselling-for-trauma', 'grief-counselling', 'depression-treatment'],
    seo: {
      title: 'Creative & Expressive Therapies Online | Koott', // copy review
      description: 'Play therapy, narrative therapy and creative ways of working with a Malayali therapist at Koott, for children and adults. Online sessions.', // copy review
    },
    faq: [
      { q: 'Do I need to be creative?', a: 'No. There is no skill needed and nothing is judged. The activities are only a way to help you express yourself.' }, // copy review
    ],
  },
];

/** An approach page by its slug, or null. */
export function findApproach(slug) {
  return APPROACHES.find((a) => a.slug === String(slug || '').toLowerCase()) || null;
}
