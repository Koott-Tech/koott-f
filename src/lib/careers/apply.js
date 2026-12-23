/**
 * The application form's bodies and checks (story 6.3 requirement 3).
 *
 * A role's form posts today's body to POST /careers/slug/:slug/apply, unchanged:
 * the six keys in today's order, each as typed (CareerDetail's ApplyForm).
 * "Don't see your role?" posts koott-b 6.4's general application to POST
 * /careers/apply: `{ name, email, phone?, resume_url?, linkedin_url?, cover_note? }`,
 * the optional ones only when filled in.
 */
import { APPLY_COPY } from '@/data/careersPage';

export const EMPTY_APPLICATION = { name: '', email: '', phone: '', resume_url: '', linkedin_url: '', cover_note: '' };

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const LINK_RE = /^https?:\/\/\S+\.\S+/i;
/** koott-b keeps this much of the few lines and cuts the rest away without a word (story 5.9). */
export const MAX_NOTE = 4000;

/** A role's body: today's, key for key. */
export const jobApplyBody = (form) => ({
  name: form.name,
  email: form.email,
  phone: form.phone,
  resume_url: form.resume_url,
  linkedin_url: form.linkedin_url,
  cover_note: form.cover_note,
});

/** The general application's body (6.4's shape). */
export function generalApplyBody(form) {
  const body = { name: form.name.trim(), email: form.email.trim() };
  for (const key of ['phone', 'resume_url', 'linkedin_url', 'cover_note']) {
    const v = String(form[key] || '').trim();
    if (v) body[key] = v;
  }
  return body;
}

/** The field lines for a send, in the form's order ({} when it may go). */
export function applyErrors(form) {
  const errors = {};
  if (!form.name.trim()) errors.name = APPLY_COPY.nameError;
  if (!EMAIL_RE.test(form.email.trim())) errors.email = APPLY_COPY.emailError;
  if (form.resume_url.trim() && !LINK_RE.test(form.resume_url.trim())) errors.resume_url = APPLY_COPY.linkError;
  if (form.linkedin_url.trim() && !LINK_RE.test(form.linkedin_url.trim())) errors.linkedin_url = APPLY_COPY.linkError;
  if (form.cover_note.length > MAX_NOTE) errors.cover_note = APPLY_COPY.noteError;
  return errors;
}

/** The line for a refusal: koott-b's own (400, 429) or today's fallback. */
export function applyFailure(json) {
  const said = typeof json?.message === 'string' ? json.message.trim() : '';
  return said || APPLY_COPY.failed;
}
