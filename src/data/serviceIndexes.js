/**
 * The words of /assessments and /better-parenting (story 7.2 requirement 2):
 * today's words, moved here from the pages when they left ServiceLanding.
 * The pages read their published CMS pages on the server and list them
 * (lib/servicePage/cmsAdapter serviceIndexOf).
 */
import { LISTING_PATH } from '@/lib/filters/listingUrl';

const TALK = { label: 'Talk to us first', href: '/get-in-touch' };

export const SERVICE_INDEXES = {
  assessments: {
    section: 'assessments',
    eyebrow: 'Assessments',
    title: 'Psychological assessments that point somewhere',
    lead: 'Structured assessments, administered online by trained Malayali psychologists, with the results walked through with you — not just handed over as a score.',
    points: [
      { title: 'Done with a psychologist', body: 'Every assessment is run and scored by a trained psychologist, in English or Malayalam.' },
      { title: 'Explained, not just reported', body: 'You get time to go through what the results mean and what could help next.' },
      { title: 'A report you keep', body: 'A written summary you can take to a doctor, a school or your own therapist.' },
    ],
    stepsTitle: 'How it works',
    steps: [
      'Tell us what you want to understand — attention, mood, learning, or something else.',
      'Book a session with a psychologist who runs that assessment.',
      'Complete the assessment online, in one or more sittings.',
      'Go through the results together and decide on next steps.',
    ],
    cta: { label: 'Book an assessment', href: LISTING_PATH },
    secondary: TALK,
    listLabel: 'Available assessments',
  },
  'better-parenting': {
    section: 'better-parenting',
    eyebrow: 'Better Parenting',
    title: 'Support for the part of parenting nobody hands you a manual for',
    lead: 'Practical, judgement-free guidance from Malayali child psychologists — for one parent or both, online, at a time that works around your family.',
    points: [
      { title: 'Behaviour and boundaries', body: 'Ways to respond to tantrums, defiance and screen battles that hold up in real life.' },
      { title: 'Routines that stick', body: 'Sleep, study and daily rhythms built around your child rather than against them.' },
      { title: 'Connection', body: 'Understanding what your child is feeling, and building a home where they can say it.' },
    ],
    stepsTitle: 'How it works',
    steps: [
      'Tell us what is happening at home and how old your child is.',
      'Meet a child psychologist who works with families like yours.',
      'Leave each session with something concrete to try that week.',
      'Come back to see what worked and adjust together.',
    ],
    cta: { label: 'Start parent coaching', href: LISTING_PATH },
    secondary: TALK,
    listLabel: 'Parenting programmes',
  },
};
