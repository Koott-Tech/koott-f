import { BFI_ITEMS, BFI_SCALE } from './assessmentQuestions';
import { CONSENT_NOTE, CONSENT_SECTIONS, CONSENT_SUBTITLE, CONSENT_TITLE } from './big5Consent';

/** /assessments/big-five, in production's words (story 5.1; the test holds them to it). */
export const bigFive = {
  slug: 'big-five',
  title: 'Big Five Personality Inventory (BFI-44)',
  consent: { title: CONSENT_TITLE, subtitle: CONSENT_SUBTITLE, sections: CONSENT_SECTIONS, note: CONSENT_NOTE },
  intro: [
    <>The BFI-44 is a questionnaire of <b>44 short statements</b> about how you usually are. It takes about ten minutes and gives scores on five personality traits: extraversion, agreeableness, conscientiousness, neuroticism and openness.</>,
    <>There are no right or wrong answers and no good or bad results — it describes style, not ability. Your psychologist will go through the results with you.</>,
  ],
  questionLead: 'I see myself as someone who…',
  questions: BFI_ITEMS.map((it) => ({ key: String(it.n), text: it.text })),
  // 1 to 5, unlike DASS-21, which starts at 0.
  options: BFI_SCALE.map((label, i) => ({ value: i + 1, label })),
  doneMessage: 'The BFI-44 describes personality style rather than ability, and no result is good or bad — your psychologist will go through it with you.',
};
