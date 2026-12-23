'use client';

/**
 * A public assessment (story 5.1): /assessments/big-five, /dass-21 and /kalyana-raman.
 * One flow for the three, so they cannot drift apart:
 *
 *   before you begin (intro, consent, email) → your details → one question at a time
 *   → review with a way back to each → the result
 *
 * The words are production's (./content). koott-b takes the finished form
 * (publicApi.assessmentReports), scores it and mails the report to Koott; the client is
 * shown koott-b's message and is promised no copy.
 *
 * HEALTH DATA. The answers and the details live in this component's state only: not in
 * storage, not in the address, not in the console, and in no `data-track`
 * (analytics/posthogEvents.js keeps PostHog from telling which option was tapped). So leaving
 * the page loses them, and the browser asks first (useAskBeforeLeaving).
 *
 *   <AssessmentFlow slug="dass-21" />
 */
import { useEffect, useId, useRef, useState } from 'react';
import { UNSAFE_PortalProvider } from 'react-aria';
import { Button } from '@/components/primitives/Button';
import { Checkbox } from '@/components/primitives/Checkbox';
import { useFormErrors } from '@/components/primitives/Field/useFormErrors';
import { Icon } from '@/components/primitives/Icon';
import { Input } from '@/components/primitives/Input';
import { OptionCard, OptionGroup } from '@/components/primitives/OptionCard';
import { Select } from '@/components/primitives/Select';
import { TextArea } from '@/components/primitives/TextArea';
import { publicApi } from '@/lib/api/public';
import { newRequestKey } from '@/lib/requestKey';
import { useAskBeforeLeaving } from '@/lib/useAskBeforeLeaving';
import { ConsentSheet } from './ConsentSheet';
import { bigFive } from './content/bigFive';
import { dass21 } from './content/dass21';
import { kalyanaRaman } from './content/kalyanaRaman';
import {
  EMPTY_FORM, SEXES, STEPS, STEP_FIELDS, UNCLEAR,
  answerError, answerErrors, detailErrors, hasAnswers, isAnswered, readOutcome, requestBody, stepOf, tooLong,
} from './submission';
import styles from './AssessmentFlow.module.css';

const PAGES = { 'big-five': bigFive, 'dass-21': dass21, 'kalyana-raman': kalyanaRaman };
const SEX_ITEMS = SEXES.map((s) => ({ id: s, label: s }));
/** As production: a tapped option shows as chosen for a moment, then the next question comes. */
const ADVANCE_MS = 140;
/** The second tap of a slow double tap must not answer the question that has just come. */
const SETTLE_MS = 400;

/** A useFormErrors field on an OptionGroup: the focus goes to its first radio. */
const onGroup = ({ inputRef, ...field }) => ({ ...field, ref: (el) => inputRef(el?.querySelector('input') ?? null) });

export function AssessmentFlow({ slug }) {
  const page = PAGES[slug];
  const { questions, options } = page;
  const total = questions.length;

  const [form, setForm] = useState(EMPTY_FORM);
  const [view, setView] = useState({ step: 'intro', index: 0, toHeading: false });
  const [notice, setNotice] = useState('');
  const [sending, setSending] = useState(false);
  const [received, setReceived] = useState('');
  const [consentOpen, setConsentOpen] = useState(false);
  const { errors, field, check, clear } = useFormErrors();

  const root = useRef(null);
  const heading = useRef(null);
  const requestKey = useRef(null); // one per finished form; null = the next send makes one
  const busy = useRef(false); // a send is under way (state alone lets a fast second tap through)
  const byPointer = useRef(false);
  const movedAt = useRef(0); // when the page last moved on by itself
  const tooSoon = useRef(false); // the tap under way began within SETTLE_MS of that
  const advance = useRef(null);
  const textId = useId();

  const { step, index } = view;
  const question = questions[index];
  const answeredCount = questions.filter((q) => isAnswered(page, form.answers[q.key])).length;
  const allAnswered = answeredCount === total;
  useAskBeforeLeaving(hasAnswers(form));

  /** Every move: the new step's heading takes the focus, or its first wrong field when `toHeading` is false. */
  const go = (next, at = 0, { toHeading = true, say = '' } = {}) => {
    clearTimeout(advance.current);
    setNotice(say);
    setView({ step: next, index: at, toHeading });
  };
  useEffect(() => () => clearTimeout(advance.current), []);
  useEffect(() => {
    if (!view.toHeading) return;
    window.scrollTo(0, 0);
    heading.current?.focus({ preventScroll: true });
  }, [view]);

  // A changed detail or answer is another form, so it needs another key.
  const set = (key) => (value) => {
    requestKey.current = null;
    setForm((f) => ({ ...f, [key]: value ?? '' }));
    clear(key);
  };
  const setAnswer = (value) => {
    requestKey.current = null;
    setForm((f) => ({ ...f, answers: { ...f.answers, [question.key]: value } }));
    clear(`answers.${question.key}`);
  };
  /** The time is part of the consent's record; it does not make the form another one. */
  const setAgreed = (yes) => {
    setForm((f) => ({ ...f, agreedAt: yes ? new Date().toISOString() : null }));
    clear('consent');
  };
  const choose = (value) => {
    if (byPointer.current && tooSoon.current) return;
    setAnswer(Number(value));
    // Only a tap moves on by itself: with the arrow keys every option passed is "chosen".
    if (byPointer.current && index < total - 1) {
      clearTimeout(advance.current);
      advance.current = setTimeout(() => { movedAt.current = Date.now(); go('questions', index + 1); }, ADVANCE_MS);
    }
  };

  /** Shows `found`, on the first step that has one of them, with the focus on its first field. */
  const showErrors = (found, say) => {
    const at = STEPS.find((s) => Object.keys(found).some((key) => stepOf(key) === s));
    const first = questions.findIndex((q) => found[`answers.${q.key}`]);
    go(at, at === 'questions' ? first : index, { toHeading: false, say });
    check(found);
  };
  /** This step's fields only; what koott-b said about a later step stays for that step. */
  const stepIsFine = (found) => {
    const mine = Object.fromEntries(Object.entries(found).filter(([key]) => STEP_FIELDS[step].includes(key)));
    const others = Object.fromEntries(Object.entries(errors).filter(([key]) => !STEP_FIELDS[step].includes(key)));
    check({ ...others, ...mine });
    return Object.keys(mine).length === 0;
  };

  const next = () => {
    const key = `answers.${question.key}`;
    const wrong = answerError(page, form.answers[question.key]);
    if (wrong) check({ ...errors, [key]: wrong });
    else if (index < total - 1) go('questions', index + 1);
    else go('review');
  };

  const submit = async () => {
    if (busy.current) return;
    const missing = answerErrors(page, form.answers);
    const found = { ...detailErrors(form, page), ...missing };
    if (Object.keys(found).length) {
      showErrors(found, allAnswered ? '' : `Please answer every question — ${total - answeredCount} still to go.`);
      return;
    }
    busy.current = true;
    setSending(true);
    setNotice('');
    requestKey.current ??= newRequestKey();
    let outcome = UNCLEAR;
    try {
      const res = await publicApi.assessmentReports.submit(slug, requestBody(page, form, requestKey.current));
      outcome = readOutcome(res.status, await res.json().catch(() => null));
    } catch { /* no answer: UNCLEAR, the same key */ }
    busy.current = false;
    setSending(false);
    if (outcome.newKey) requestKey.current = null;
    if (outcome.done) {
      setReceived(outcome.done);
      setForm(EMPTY_FORM);
      go('done');
    } else if (outcome.errors) showErrors(outcome.errors, outcome.notice);
    else setNotice(outcome.notice);
  };

  const onSubmit = (e) => {
    e.preventDefault();
    if (step === 'intro') { if (stepIsFine(detailErrors(form, page))) go('details'); }
    else if (step === 'details') {
      if (!stepIsFine(detailErrors(form, page))) return;
      if (allAnswered) go('review');
      else go('questions', questions.findIndex((q) => !isAnswered(page, form.answers[q.key])));
    } else if (step === 'questions') next();
    else submit();
  };

  const text = (key, props) => <Input {...field(key)} value={form[key]} onChange={set(key)} isRequired {...props} />;
  const title = (words) => <h2 ref={heading} tabIndex={-1} className={styles.stepTitle}>{words}</h2>;
  const alert = notice ? (
    <p className={styles.error} role="alert"><Icon name="alert-circle" size={20} tone="current" /><span>{notice}</span></p>
  ) : null;

  return (
    <UNSAFE_PortalProvider getContainer={() => root.current}>
      <div className={styles.root} data-k-skin="dec12" ref={root}>
        <h1 className={styles.title}>{page.title}</h1>

        {step === 'done' ? (
          <div className={styles.card}>
            <div className={styles.sent}>
              <span className={styles.sentIcon} aria-hidden="true"><Icon name="check-circle" size={24} tone="current" /></span>
              {title('Thank you')}
              <p className={styles.line}>{received}</p>
              <p className={styles.line}>{page.doneMessage}</p>
            </div>
          </div>
        ) : (
          <form key={`${step}${index}`} className={styles.card} onSubmit={onSubmit} noValidate>
            {step === 'intro' ? (
              <>
                {title('Before you begin')}
                {page.intro.map((p, n) => <p key={n} className={styles.line}>{p}</p>)}
                {page.askPartner ? (
                  <OptionGroup {...onGroup(field('partner'))} label="I am completing this as" layout="grid" value={form.partner} onChange={set('partner')} isRequired>
                    <OptionCard value="A" title="Partner A" />
                    <OptionCard value="B" title="Partner B" />
                  </OptionGroup>
                ) : null}
                <div className={styles.consent}>
                  <Checkbox {...field('consent')} isSelected={Boolean(form.agreedAt)} onChange={setAgreed} isRequired>
                    I have read and agree to the Informed Consent.
                  </Checkbox>
                  <Button kind="secondary" size="lg" onPress={() => setConsentOpen(true)}>Read the Informed Consent</Button>
                </div>
                {text('email', { label: 'Email ID', type: 'email', inputMode: 'email', autoComplete: 'email', placeholder: 'you@example.com', description: 'So your psychologist can reach you about this assessment.' })}
                {alert}
                <Button type="submit" size="lg" fullWidth>Continue</Button>
              </>
            ) : null}

            {step === 'details' ? (
              <>
                {title('Your details')}
                <p className={styles.line}>Thank you. Please add your details so the report can be identified correctly. All fields are required.</p>
                {text('name', { label: 'Name', autoComplete: 'name' })}
                {text('phone', { label: 'Mobile number', type: 'tel', inputMode: 'tel', autoComplete: 'tel', description: 'Outside India, start with your country code, such as +971.' })}
                {text('dob', { label: 'Date of birth', type: 'date', min: '1900-01-01', autoComplete: 'bday' })}
                <Select {...field('sex')} label="Sex" placeholder="Select" items={SEX_ITEMS} selectedKey={form.sex} onSelectionChange={set('sex')} isRequired />
                <p className={styles.line}>Your psychologist will go through the results with you in your session.</p>
                {alert}
                <div className={styles.actions}>
                  <Button kind="secondary" size="lg" onPress={() => go('intro')}>Back</Button>
                  <Button type="submit" size="lg">{allAnswered ? 'Review my answers' : answeredCount ? 'Continue' : 'Start assessment'}</Button>
                </div>
              </>
            ) : null}

            {step === 'questions' ? (
              <>
                <div className={styles.progress}>
                  <span className={styles.track} aria-hidden="true"><span className={styles.bar} style={{ width: `${(answeredCount / total) * 100}%` }} /></span>
                  <span className={styles.small}>{answeredCount} of {total} answered</span>
                </div>
                <h2 ref={heading} tabIndex={-1} className={styles.question}>
                  <span className={styles.eyebrow}>Question {index + 1} of {total}</span>{' '}
                  {question.group ? <span className={styles.eyebrow}>{Number(question.key.split('.')[0]) + 1} of 10 · {question.group}</span> : null}
                  {page.questionLead ? <span className={styles.lead}>{page.questionLead}</span> : null}{' '}
                  <span id={textId}>{question.text}</span>
                </h2>
                {alert}
                {options ? (
                  <div
                    onPointerDownCapture={() => { byPointer.current = true; tooSoon.current = Date.now() - movedAt.current < SETTLE_MS; }}
                    onKeyDownCapture={() => { byPointer.current = false; }}
                  >
                    <OptionGroup {...onGroup(field(`answers.${question.key}`))} aria-labelledby={textId} value={form.answers[question.key]?.toString() ?? null} onChange={choose} isRequired>
                      {options.map((o) => (
                        <OptionCard key={o.value} value={String(o.value)}>
                          <span className={styles.option}><b className={styles.value}>{o.value}</b> {o.label}</span>
                        </OptionCard>
                      ))}
                    </OptionGroup>
                  </div>
                ) : (
                  <TextArea
                    {...withLimit(field(`answers.${question.key}`), form.answers[question.key])}
                    label="Your answer"
                    aria-labelledby={textId}
                    description="Up to 5,000 characters, on up to 100 lines."
                    placeholder={page.placeholder}
                    rows={7}
                    value={form.answers[question.key] ?? ''}
                    onChange={setAnswer}
                    isRequired
                  />
                )}
                <div className={styles.actions}>
                  <Button kind="secondary" size="lg" onPress={() => (index ? go('questions', index - 1) : go('details'))}>Previous</Button>
                  <Button type="submit" size="lg" softDisabled={!isAnswered(page, form.answers[question.key])}>
                    {index < total - 1 ? 'Next' : 'Review my answers'}
                  </Button>
                </div>
                {allAnswered && index < total - 1 ? <Button kind="secondary" size="lg" fullWidth onPress={() => go('review')}>Review my answers</Button> : null}
              </>
            ) : null}

            {step === 'review' ? (
              <>
                {title('Review your answers')}
                <p className={styles.line}>Tap any question to change your answer.</p>
                <ol className={styles.review}>
                  {questions.map((q, n) => (
                    <li key={q.key}>
                      <button type="button" className={styles.jump} disabled={sending} onClick={() => go('questions', n)}>
                        <span className={styles.number}>{n + 1}</span>{' '}
                        <span className={styles.asked}>{q.text}</span>{' '}
                        <span className={styles.given}>{shown(page, form.answers[q.key])}</span>
                      </button>
                    </li>
                  ))}
                </ol>
                {alert}
                <div className={styles.actions}>
                  <Button kind="secondary" size="lg" isDisabled={sending} onPress={() => go('details')}>Change my details</Button>
                  <Button type="submit" size="lg" loading={sending}>Submit</Button>
                </div>
              </>
            ) : null}

            {step === 'questions' ? null : <p className={styles.fine}>Your responses are used to produce a report for your psychologist.</p>}
          </form>
        )}
        <ConsentSheet consent={page.consent} isOpen={consentOpen} onOpenChange={setConsentOpen} />
      </div>
    </UNSAFE_PortalProvider>
  );
}

/** A written answer that is already too long says so while it is typed, not only on Next. */
function withLimit(fieldProps, value) {
  const errorMessage = fieldProps.errorMessage ?? tooLong(value) ?? undefined;
  return { ...fieldProps, errorMessage, isInvalid: Boolean(errorMessage) };
}

function shown(page, value) {
  if (!isAnswered(page, value)) return 'Not answered';
  if (page.options) return `${value} · ${page.options.find((o) => o.value === value).label}`;
  return value.length > 70 ? `${value.slice(0, 70)}…` : value;
}

export default AssessmentFlow;
