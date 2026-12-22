import { DASS_ITEMS, DASS_SCALE } from './assessmentQuestions';
import { CONSENT_NOTE, CONSENT_SECTIONS, CONSENT_SUBTITLE, CONSENT_TITLE } from './dassConsent';

/** /assessments/dass-21, in production's words (story 5.1; the test holds them to it). */
export const dass21 = {
  slug: 'dass-21',
  title: 'Depression Anxiety Stress Scales (DASS-21)',
  consent: { title: CONSENT_TITLE, subtitle: CONSENT_SUBTITLE, sections: CONSENT_SECTIONS, note: CONSENT_NOTE },
  intro: [
    <>The DASS-21 is a short questionnaire of <b>21 statements</b> about how you have been feeling <b>over the past week</b>. It takes about five minutes. It gives separate scores for depression, anxiety and stress.</>,
    <>It is a screening measure, not a diagnosis, and there are no right or wrong answers. Your psychologist will go through the results with you.</>,
  ],
  questionLead: 'Over the past week…',
  questions: DASS_ITEMS.map((it) => ({ key: String(it.n), text: it.text })),
  options: DASS_SCALE.map((label, value) => ({ value, label })),
  doneMessage: 'The DASS-21 is a screening measure, not a diagnosis — your psychologist will go through the results with you.',
};
