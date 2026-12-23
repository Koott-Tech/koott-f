'use client';

/**
 * The application form (story 6.3 requirement 3), on the E1 primitives: today's
 * fields in today's order (CareerDetail's ApplyForm), each with its label shown.
 * Name and a valid email are needed; a link, when given, must be a full one;
 * the few lines are at most 4,000 characters.
 * Validation is on send: each field that fails shows its line, focus goes to
 * the first, the button stays enabled.
 *
 * `send(form)` posts it (a Response: publicApi.careers.apply / applyGeneral);
 * a refusal shows koott-b's line (400, 429) or today's fallback above the
 * button, with everything typed kept. Sent: today's thanks line and Close.
 *
 *   <ApplyForm send={(form) => publicApi.careers.apply(slug, jobApplyBody(form))} onDone={close} />
 */
import { useRef, useState } from 'react';
import { Button } from '@/components/primitives/Button';
import { Icon } from '@/components/primitives/Icon';
import { Input } from '@/components/primitives/Input';
import { TextArea } from '@/components/primitives/TextArea';
import { APPLY_COPY } from '@/data/careersPage';
import { EMPTY_APPLICATION, applyErrors, applyFailure } from '@/lib/careers/apply';
import styles from './Careers.module.css';

const ORDER = ['name', 'email', 'resume_url', 'linkedin_url', 'cover_note'];

export function ApplyForm({ send, onDone, idPrefix = 'apply' }) {
  const [form, setForm] = useState(EMPTY_APPLICATION);
  const [errors, setErrors] = useState({});
  const [state, setState] = useState({ status: 'idle', note: '' });
  const nameRef = useRef(null);
  const emailRef = useRef(null);
  const resumeRef = useRef(null);
  const linkedinRef = useRef(null);
  const noteRef = useRef(null);
  const set = (key) => (value) => {
    setForm((f) => ({ ...f, [key]: value ?? '' }));
    if (errors[key]) setErrors((e) => ({ ...e, [key]: undefined }));
  };

  async function onSubmit(e) {
    e.preventDefault();
    if (state.status === 'sending') return;
    const found = applyErrors(form);
    setErrors(found);
    const first = ORDER.find((k) => found[k]);
    if (first) {
      setState({ status: 'idle', note: '' });
      ({ name: nameRef, email: emailRef, resume_url: resumeRef, linkedin_url: linkedinRef, cover_note: noteRef })[first].current?.focus();
      return;
    }
    setState({ status: 'sending', note: '' });
    try {
      const res = await send(form);
      const json = await res.json().catch(() => ({}));
      if (!res.ok || json?.success === false) setState({ status: 'error', note: applyFailure(json) });
      else setState({ status: 'sent', note: APPLY_COPY.sent });
    } catch {
      setState({ status: 'error', note: APPLY_COPY.failed });
    }
  }

  if (state.status === 'sent') {
    return (
      <div className={styles.sent} role="status">
        <span className={styles.sentIcon} aria-hidden="true"><Icon name="check-circle" size={24} tone="current" /></span>
        <p className={styles.sentLine}>{state.note}</p>
        {onDone ? <Button kind="secondary" fullWidth onPress={onDone}>{APPLY_COPY.done}</Button> : null}
      </div>
    );
  }

  const id = (key) => `${idPrefix}-${key}`;
  return (
    <form className={styles.form} onSubmit={onSubmit} noValidate data-apply-form="">
      <Input id={id('name')} label={APPLY_COPY.name} autoComplete="name" value={form.name} onChange={set('name')} errorMessage={errors.name} inputRef={nameRef} isRequired />
      <Input id={id('email')} label={APPLY_COPY.email} type="email" autoComplete="email" value={form.email} onChange={set('email')} errorMessage={errors.email} inputRef={emailRef} isRequired />
      <Input id={id('phone')} label={APPLY_COPY.phone} type="tel" inputMode="tel" autoComplete="tel" value={form.phone} onChange={set('phone')} />
      <Input id={id('resume')} label={APPLY_COPY.resume} type="url" inputMode="url" value={form.resume_url} onChange={set('resume_url')} errorMessage={errors.resume_url} inputRef={resumeRef} />
      <Input id={id('linkedin')} label={APPLY_COPY.linkedin} type="url" inputMode="url" value={form.linkedin_url} onChange={set('linkedin_url')} errorMessage={errors.linkedin_url} inputRef={linkedinRef} />
      <TextArea id={id('note')} label={APPLY_COPY.note} rows={4} value={form.cover_note} onChange={set('cover_note')} errorMessage={errors.cover_note} inputRef={noteRef} />
      {state.status === 'error' ? <p className={styles.formError} role="alert">{state.note}</p> : null}
      <Button type="submit" size="lg" fullWidth loading={state.status === 'sending'}>
        {state.status === 'sending' ? APPLY_COPY.sending : APPLY_COPY.send}
      </Button>
    </form>
  );
}

export default ApplyForm;
