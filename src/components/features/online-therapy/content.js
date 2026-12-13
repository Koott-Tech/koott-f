/**
 * The words on /ad-malayalipsychologist (story 3.10): Figma "Online therapy · v2"
 * (10312:9165), and Koott's own words where the frame draws a section but not
 * every line in it. Every line here is on the copy-review list in the story's
 * Status (X3); the rules (reschedule, refund) come from lib/policy.
 *
 * Marked in the comments:
 *   Figma   drawn in 10312:9165 word for word
 *   site    today's koott-f copy (data/koottHomeContent FAQ, Home), lightly fitted
 *   new     written for this build where the frame has no text; copy review
 */

import { CANCELLATION_RULE, REFUND_RULE } from '@/lib/policy';

// Figma
export const HERO = {
  title: 'Therapy in Malayalam, wherever you live',
  body: 'Talk to a licensed Malayali psychologist over video, audio or chat. Most people get a slot the same day or the next.',
  cta: 'Find my therapist',
  ticks: ['Sessions from ₹749', 'Switch therapist for free', 'Nothing is ever recorded'],
};

// Figma (Trust is the same block Home draws; its review cards are 3.13's curated reviews)
export const TRUST_POINTS = [
  { key: 'clinical', title: 'Expert clinical care', body: 'Qualified and checked by our clinical team.' },
  { key: 'private', title: 'Only you and your therapist', body: 'What you share stays between you two.' },
  { key: 'language', title: 'In your language', body: 'Malayalam, English and more.' },
];
export const TRUST_STATS = { sessions: '30,000+', sessionsLabel: 'sessions so far', rating: '4.9 / 5', ratingLabel: 'Google rating' };

// Figma; the sub-line "Filters" is the FilterChipRow (Q4).
export const THERAPISTS = { title: 'Therapists who get it', more: 'See all therapists' };

/* "Therapy can help with": the chips are Figma's; only the Anxiety card is drawn.
   The other four cards follow its pattern (new), each opening its condition page. */
export const TOPICS_HEAD = {
  title: 'Therapy can help with',
  body: 'Pick a topic to see how a Koott therapist works with it.',
};
export const TOPICS = [
  {
    id: 'anxiety',
    chip: 'Anxiety',
    title: 'Quiet the overthinking',
    body: 'Work out what sets off the worry, learn to slow racing thoughts, and build calm you can come back to on hard days.',
    cta: 'Explore anxiety support',
    href: '/anxiety-treatment',
  },
  {
    id: 'low-mood', // new
    chip: 'Low mood',
    title: 'Find your way back to yourself',
    body: 'Talk through the heaviness, notice what drains you, and take small steps that bring back energy and interest.',
    cta: 'Explore depression support',
    href: '/depression-treatment',
  },
  {
    id: 'relationships', // new
    chip: 'Relationships',
    title: 'Talk it through, together or alone',
    body: 'Understand the patterns behind the arguments, say what you need, and listen in a way that brings you closer.',
    cta: 'Explore couples therapy',
    href: '/online-couples-therapy',
  },
  {
    id: 'stress', // new
    chip: 'Stress',
    title: 'Ease the pressure',
    body: 'Sort what is in your hands from what is not, set limits at work and home, and recover before you burn out.',
    cta: 'Explore burnout support',
    href: '/burnout-recovery',
  },
  {
    id: 'sleep', // new
    chip: 'Sleep',
    title: 'Rest that comes more easily',
    body: 'Find what keeps you up, settle a racing mind at night, and build habits that help your body wind down.',
    cta: 'Explore sleep support',
    href: '/sleep-disorder-treatment',
  },
];

/* Figma. The 2×2 grid repeats its two numbers (a Figma placeholder), built as drawn
   and flagged for the copy review. */
export const OUTCOMES_HEAD = { title: 'What people tell us', body: 'From feedback shared by Koott clients.' };
export const OUTCOMES = [
  { key: 'a', tone: 'lime', value: '9 in 10', label: 'felt understood from the very first session' },
  { key: 'b', tone: 'violet', value: '92%', label: 'felt lighter within three to four sessions' },
  { key: 'c', tone: 'violet', value: '92%', label: 'felt lighter within three to four sessions' },
  { key: 'd', tone: 'lime', value: '9 in 10', label: 'felt understood from the very first session' },
];

// Figma (Home's three steps, the same words)
export const HOW_TITLE = 'How it works';
export const STEPS = [
  { n: 'STEP 1', title: 'Choose a therapist', body: 'Filter by concern, language and price.', visual: 'faces' },
  { n: 'STEP 2', title: 'Pick a time', body: 'Book a slot that suits you, in your time zone.', visual: 'days' },
  { n: 'STEP 3', title: 'Start talking', body: 'Video, audio or chat. Your therapist checks in between sessions.', visual: 'video' },
];

// Figma (Q3: named quotes, as copy, for the copy review)
export const STORIES_TITLE = 'In their words';
export const STORIES = [
  { key: 'lijo', tone: 'lime', quote: 'I was restless and kept overthinking for months. I started feeling better after a few sessions.', by: 'Lijo, 29, Alappuzha' },
  { key: 'nimisha', tone: 'violet', quote: 'Social gatherings made me anxious. Step by step, I feel at ease now.', by: 'Nimisha, 29, UK' },
  { key: 'reshma', tone: 'cream', quote: 'She gave me space to say my worries out loud, and helped me sort helpful thoughts from unhelpful ones.', by: 'Reshma, 24, Sharjah' },
];

// Figma (the same nudge Home draws)
export const HELP = {
  title: 'Not sure who to choose?',
  body: 'Ask our care team on WhatsApp.',
  cta: 'Chat',
  message: 'Hi Koott, I am not sure which therapist to choose.',
};

/* "Questions, answered". Figma draws the tabs and the Getting started questions,
   with the first answer. The other answers are site copy; the Your therapist and
   Cost questions are site copy too (Figma draws only the first tab). */
export const FAQ_TITLE = 'Questions, answered';
export const FAQ_TABS = [
  {
    id: 'start',
    label: 'Getting started',
    items: [
      // Figma
      { q: 'How does online therapy work?', a: 'You book a time, get a Google Meet link, and talk to your therapist on video or audio. If your network is weak, you can switch to WhatsApp chat.' },
      // Figma question; site answer
      { q: 'Can I talk in Malayalam?', a: 'Yes. Every therapist on Koott speaks Malayalam and English, and each card shows the languages they work in.' },
      { q: 'Can I book from outside India?', a: 'Yes. Sessions are online, so you can book from Kerala, the Gulf, Europe, North America or anywhere else. Slots are offered in your local time.' },
      // Figma question; new answer (from Home's "Is online therapy right for me?")
      { q: 'Is it as effective as meeting in person?', a: 'For most everyday struggles, yes. If you are thinking about ending your life, need urgent medical care, or your symptoms make daily life feel unsafe, please get help in person.' },
      // Figma question; site answer (Home)
      { q: 'Is what I share private?', a: 'Yes. What you say stays between you and your therapist. Nobody else at Koott reads your session notes, and sessions are never recorded.' },
      { q: 'How soon can I start?', a: 'Many of our therapists have slots the same day or the next. Availability is shown on each therapist card before you book.' },
    ],
  },
  {
    id: 'therapist',
    label: 'Your therapist',
    items: [
      // site
      { q: 'Who are the psychologists on Koott?', a: 'Every therapist on Koott is a qualified, RCI-licensed mental health professional. Most hold an M.Phil or PhD, and all of them speak Malayalam and English.' },
      { q: 'What if my therapist isn’t the right fit?', a: 'Tell us and we will move you to someone else. You can switch therapist from your account up to 24 hours before a session, and the sessions left in your pack come with you.' },
      { q: 'Can I stay with the same therapist?', a: 'Yes, and we encourage it. Continuity is a large part of what makes therapy work.' },
      { q: 'How many sessions will I need?', a: 'That depends on what you are working through. Many people start to feel a difference within three to four sessions, and your therapist will discuss a plan with you.' },
    ],
  },
  {
    id: 'cost',
    label: 'Cost',
    items: [
      // site
      { q: 'What does a session cost?', a: 'Sessions start from ₹749. The exact fee depends on the therapist you choose and is shown on their profile before you book.' },
      { q: 'Do you offer packages?', a: 'Yes. Packs of sessions cost less per session than booking one at a time.' },
      { q: 'Can I reschedule or cancel?', a: `Yes. Move or cancel a session from your account. ${CANCELLATION_RULE} ${REFUND_RULE} Closer to the time, our care team settles it with you.` },
    ],
  },
];
