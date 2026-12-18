'use client';

/**
 * Contact's form (story 6.1; Flow 5; the Phase 1 contact mock-up's FormCard):
 * written for someone asking for help. Name, phone, email, what it is about
 * and "Your message"; "Position (If Career)" and the attachment only when the
 * reason is "Careers".
 *
 * Validation is on send: each field that fails shows its line under it (linked
 * by aria-describedby), focus moves to the first one, and the button stays
 * enabled. The send posts to /api/contact with today's body exactly (same keys,
 * same order, the same analytics context); a hidden Position is sent as '' and
 * a hidden attachment as null, as today when they were left empty. The file
 * itself is still not sent (held H33).
 *
 * Sent: the form is replaced by today's thanks line and "Chat with us"
 * (WhatsApp, lib/contact). Not sent: an error block above the button with the
 * route's line (a 429 shows koott-b's own line) and care@koott.in; everything
 * typed is kept.
 */

import { useRef, useState } from 'react';
import { analyticsContext } from '@/analytics';
import { Button } from '@/components/primitives/Button';
import { Icon } from '@/components/primitives/Icon';
import { Input } from '@/components/primitives/Input';
import { PhoneField, digitsFor } from '@/components/primitives/PhoneField';
import { Select } from '@/components/primitives/Select';
import { TextArea } from '@/components/primitives/TextArea';
import { SUPPORT_EMAIL, whatsappUrl } from '@/lib/contact';
import styles from './ContactForm.module.css';

export const REASONS = ['General enquiry', 'Book a session', 'Careers', 'Partnership', 'Feedback'];
export const POSITIONS = ['Not applicable', 'Psychologist', 'Psychiatrist', 'Intern', 'Operations', 'Engineering', 'Marketing'];
/** The reason that shows Position and the attachment. */
export const CAREER_REASON = 'Careers';
export const MAX_UPLOAD_MB = 15;

/** Today's lines (ContactPage before story 6.1), word for word. */
export const SENT_LINE = 'Thanks — we’ll get back to you shortly.';
export const FAILED_LINE = `We couldn’t send that just now. Please email ${SUPPORT_EMAIL}.`;
export const NETWORK_LINE = `Network problem. Please email ${SUPPORT_EMAIL}.`;
const fileTooBig = () => `That file is over ${MAX_UPLOAD_MB}MB. Please attach a smaller one.`;

/** The field lines (story 6.1; the phone's is Flow 5's). */
export const FIELD_ERRORS = {
  name: 'Enter your name.',
  phone: (digits) => `Enter a ${digits}-digit mobile number.`,
  email: 'Enter an email like name@example.com.',
  reason: 'Choose an option.',
  message: 'Enter your message.',
};

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const items = (list) => list.map((label) => ({ id: label, label }));
const EMPTY = { name: '', phone: '', email: '', reason: '', position: '', message: '' };

/** What the visitor typed, as /api/contact received it before story 6.1. */
export function contactBody(form, { country = '+91', file = null, analytics = null } = {}) {
  const career = form.reason === CAREER_REASON;
  return {
    name: form.name,
    phone: country === '+91' ? form.phone : `${country} ${form.phone}`,
    email: form.email,
    reason: form.reason,
    position: career ? form.position : '',
    message: form.message,
    fileName: career ? file?.name || null : null,
    analytics,
  };
}

/** The field lines for a send, in the form's order (empty when it may go). */
export function contactErrors(form, country = '+91') {
  const errors = {};
  if (!form.name.trim()) errors.name = FIELD_ERRORS.name;
  if (form.phone.replace(/\D/g, '').length !== digitsFor(country)) errors.phone = FIELD_ERRORS.phone(digitsFor(country));
  if (!EMAIL_RE.test(form.email.trim())) errors.email = FIELD_ERRORS.email;
  if (!form.reason) errors.reason = FIELD_ERRORS.reason;
  if (!form.message.trim()) errors.message = FIELD_ERRORS.message;
  return errors;
}

/** The line to show when /api/contact did not take the message. */
export function failureLine(status, json) {
  const said = typeof json?.message === 'string' ? json.message.trim() : '';
  if (!said) return FAILED_LINE;
  if (status === 429 || said.includes(SUPPORT_EMAIL)) return said;
  return `${said} Please email ${SUPPORT_EMAIL}.`;
}

export function ContactForm({ title = 'We will be happy to get back to you.' }) {
  const [form, setForm] = useState(EMPTY);
  const [country, setCountry] = useState('+91');
  const [file, setFile] = useState(null);
  const [errors, setErrors] = useState({});
  const [state, setState] = useState({ status: 'idle', note: '' });
  const nameRef = useRef(null);
  const phoneRef = useRef(null);
  const emailRef = useRef(null);
  const reasonRef = useRef(null);
  const messageRef = useRef(null);

  const career = form.reason === CAREER_REASON;
  const set = (key) => (value) => {
    setForm((f) => ({ ...f, [key]: value ?? '' }));
    if (errors[key]) setErrors((e) => ({ ...e, [key]: undefined }));
  };

  const onFile = (e) => {
    const f = e.target.files?.[0] || null;
    if (f && f.size > MAX_UPLOAD_MB * 1024 * 1024) {
      setErrors((x) => ({ ...x, file: fileTooBig() }));
      e.target.value = '';
      return;
    }
    setFile(f);
    setErrors((x) => ({ ...x, file: undefined }));
  };

  async function onSubmit(e) {
    e.preventDefault();
    if (state.status === 'sending') return;
    const found = contactErrors(form, country);
    setErrors(found);
    const first = Object.keys(found)[0];
    if (first) {
      setState({ status: 'idle', note: '' });
      ({ name: nameRef, phone: phoneRef, email: emailRef, reason: reasonRef, message: messageRef })[first].current?.focus();
      return;
    }
    setState({ status: 'sending', note: '' });
    let analytics = null;
    try { analytics = analyticsContext(); } catch { analytics = null; }
    try {
      const res = await fetch('/api/contact', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(contactBody(form, { country, file, analytics })),
      });
      const json = await res.json().catch(() => ({}));
      if (res.ok) setState({ status: 'sent', note: SENT_LINE });
      else setState({ status: 'error', note: failureLine(res.status, json) });
    } catch {
      setState({ status: 'error', note: NETWORK_LINE });
    }
  }

  if (state.status === 'sent') {
    return (
      <div className={styles.card}>
        <div className={styles.sent} role="status">
          <span className={styles.sentIcon} aria-hidden="true"><Icon name="check-circle" size={24} tone="current" /></span>
          <p className={styles.sentLine}>{state.note}</p>
          <Button kind="secondary" size="lg" href={whatsappUrl()} target="_blank" rel="noopener noreferrer">Chat with us</Button>
        </div>
      </div>
    );
  }

  return (
    <div className={styles.card}>
      <h2 className={styles.title}>{title}</h2>
      <form className={styles.form} onSubmit={onSubmit} noValidate>
        <Input id="c-name" label="Name" autoComplete="name" value={form.name} onChange={set('name')} errorMessage={errors.name} inputRef={nameRef} isRequired />
        <PhoneField id="c-phone" label="Phone" value={form.phone} onChange={set('phone')} country={country} onCountryChange={setCountry} errorMessage={errors.phone} inputRef={phoneRef} isRequired />
        <Input id="c-email" label="Email" type="email" autoComplete="email" value={form.email} onChange={set('email')} errorMessage={errors.email} inputRef={emailRef} isRequired />
        <Select
          id="c-reason"
          label="Choose an option"
          placeholder="Select a reason"
          items={items(REASONS)}
          selectedKey={form.reason || null}
          onSelectionChange={set('reason')}
          errorMessage={errors.reason}
          inputRef={reasonRef}
          isRequired
        />
        {career ? (
          <>
            <Select
              id="c-position"
              label="Position (If Career)"
              placeholder="Select a position"
              items={items(POSITIONS)}
              selectedKey={form.position || null}
              onSelectionChange={set('position')}
            />
            <div className={styles.file}>
              <span className={styles.fileLabel} id="c-file-label">Attachment</span>
              <label className={styles.upload} htmlFor="c-file">
                <span className={styles.uploadText}>{file ? file.name : 'Upload File'}</span>
                <Icon name="plus" size={20} tone="current" />
              </label>
              <input
                id="c-file"
                className={styles.fileInput}
                type="file"
                onChange={onFile}
                aria-labelledby="c-file-label"
                aria-describedby={errors.file ? 'c-file-hint c-file-error' : 'c-file-hint'}
                aria-invalid={errors.file ? true : undefined}
              />
              <span className={styles.hint} id="c-file-hint">Upload supported file (Max {MAX_UPLOAD_MB}MB)</span>
              {errors.file ? <span className={styles.fileError} id="c-file-error">{errors.file}</span> : null}
            </div>
          </>
        ) : null}
        <TextArea id="c-msg" label="Your message" rows={5} value={form.message} onChange={set('message')} errorMessage={errors.message} inputRef={messageRef} isRequired />
        {state.status === 'error' ? (
          <p className={styles.error} role="alert">
            <Icon name="alert-circle" size={20} tone="current" />
            <span>{state.note}</span>
          </p>
        ) : null}
        <Button type="submit" size="lg" fullWidth loading={state.status === 'sending'}>Send message</Button>
      </form>
    </div>
  );
}

export default ContactForm;
