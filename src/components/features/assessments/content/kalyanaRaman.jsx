import { KR_DOMAINS } from './assessmentQuestions';
import { CONSENT_NOTE, CONSENT_SECTIONS, CONSENT_SUBTITLE, CONSENT_TITLE } from './kalyanaConsent';

/**
 * /assessments/kalyana-raman, in production's words (story 5.1; the test holds them to it).
 * Thirty written answers, keyed '<area>.<question>' from 0. Each partner fills in their own;
 * there is no couple code field (user, 22 Dec 2026).
 */
export const kalyanaRaman = {
  slug: 'kalyana-raman',
  title: 'Kalyana Raman: Pre-Marital Readiness Assessment',
  consent: { title: CONSENT_TITLE, subtitle: CONSENT_SUBTITLE, sections: CONSENT_SECTIONS, note: CONSENT_NOTE },
  intro: [
    <>This assessment has <b>30 open questions</b> across <b>10 areas</b> of married life — expectations, communication, money, intimacy, family, children and more. It usually takes 30–45 minutes.</>,
    <>Please answer <b>on your own, without discussing your answers with your partner beforehand</b>. Write as much or as little as you like — there are no right or wrong answers. Your answers are not shared with your partner without your consent.</>,
  ],
  askPartner: true,
  questions: KR_DOMAINS.flatMap((area, a) => area.questions.map((text, q) => ({ key: `${a}.${q}`, text, group: area.title }))),
  placeholder: 'Your answer…',
  doneMessage: 'A qualified psychologist will review your responses, meet you for an individual interview, and discuss them with you. Your answers are not shared with your partner without your consent.',
};
