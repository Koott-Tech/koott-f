'use client';

import { useMemo } from 'react';
import { Input } from '@/components/board/base/input/input';
import { FormDrawer } from '@/components/admin/kit';
import { adminApi } from '@/lib/backendApi';
import { FormSection, Hint, SelectField } from '@/components/admin/bookings/forms/fields';
import { COUNTRY_CODES, normalizeCountryCode } from '@/components/admin/bookings/forms/manualBooking';

const COUNTRY_OPTIONS = [{ value: 'custom', label: 'Custom' }, ...COUNTRY_CODES.map((c) => ({ value: c, label: c }))];
const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

/** "+919876543210" → { country_code: '+91', phone: '9876543210' } (the old UserModal's parsePhoneForEdit). */
export function splitPhone(full) {
  const str = String(full || '').trim();
  if (!str) return { country_code: '+91', phone: '' };
  if (!str.startsWith('+')) return { country_code: '+91', phone: str.replace(/\D/g, '') };
  const code = [...COUNTRY_CODES].sort((a, b) => b.length - a.length).find((c) => str.startsWith(c));
  if (code) return { country_code: code, phone: str.slice(code.length).replace(/\D/g, '') };
  const m = /^(\+\d{1,4})(.*)$/.exec(str);
  if (m) return { country_code: m[1], phone: m[2].replace(/\D/g, '') };
  return { country_code: '+91', phone: str.replace(/\D/g, '') };
}

const clean = (v) => (v && v !== 'Not provided' ? String(v) : '');

/**
 * The form's values for a client: a /admin/users row ({ name, email, profile })
 * or the drawer's summary client ({ name, email, phone }). Empty for a new one.
 */
export function clientFormValues(client) {
  if (!client) {
    return { firstName: '', lastName: '', email: '', country_code: '+91', phone: '', child_name: '', child_age: '', password: '' };
  }
  const p = client.profile || {};
  let first = p.first_name || '';
  let last = p.last_name || '';
  if (!first && !last && client.name && client.name !== 'No Name') {
    const parts = String(client.name).trim().split(/\s+/);
    first = parts[0] || '';
    last = parts.slice(1).join(' ');
  }
  const { country_code, phone } = splitPhone(p.phone_number || client.phone || client.phone_number || '');
  return {
    firstName: first,
    lastName: last,
    email: client.email || '',
    country_code,
    phone,
    child_name: clean(p.child_name),
    child_age: Number(p.child_age) > 0 ? String(p.child_age) : '',
    password: '',
  };
}

/** The backend's password rules (utils/passwordPolicy.js), checked before sending. */
export function passwordProblem(pw) {
  if (pw.length < 8) return 'Use at least 8 characters.';
  if (!/[A-Z]/.test(pw) || !/[a-z]/.test(pw)) return 'Use upper and lower case letters.';
  if (!/[0-9]/.test(pw)) return 'Add a number.';
  if (!/[!@#$%^&*()_+\-=[\]{};':"\\|,.<>/?]/.test(pw)) return 'Add a symbol, such as ! or #.';
  return null;
}

export function validateClient(v, { isNew }) {
  const age = v.child_age === '' ? null : Number(v.child_age);
  const pw = String(v.password || '');
  return {
    firstName: v.firstName.trim() ? null : 'Enter a first name.',
    email: !v.email.trim() ? 'Enter an email.' : EMAIL_RE.test(v.email.trim()) ? null : 'Enter a valid email.',
    country_code: v.phone && !normalizeCountryCode(v.country_code) ? 'Enter a country code.' : null,
    child_age: age !== null && (!Number.isInteger(age) || age < 1 || age > 18) ? 'Enter an age from 1 to 18.' : null,
    password: isNew ? (pw ? passwordProblem(pw) : 'Enter a password.') : pw.trim() ? passwordProblem(pw.trim()) : null,
  };
}

/**
 * POST /admin/users or PUT /admin/users/:userId body (the old UserModal's).
 * Empty child fields are left out, so an edit keeps what is saved.
 */
export function clientBody(v, { isNew }) {
  const digits = String(v.phone || '').replace(/\D/g, '');
  return {
    firstName: v.firstName.trim(),
    lastName: v.lastName.trim(),
    email: v.email.trim().toLowerCase(),
    phone: digits ? `${normalizeCountryCode(v.country_code)}${digits}` : '',
    child_name: v.child_name.trim() || undefined,
    child_age: v.child_age !== '' ? v.child_age : undefined,
    role: 'client',
    ...(isNew ? { password: v.password } : v.password.trim() ? { password: v.password.trim() } : {}),
  };
}

/**
 * ClientForm: new client or edit client, as a form drawer (was UserModal on
 * the old Users page).
 *
 * Props: isOpen, onClose; client = null for a new client, else the list row
 * or the summary client; userId (the users.id to PUT, edit only);
 * onSaved(result, values).
 */
export default function ClientForm({ isOpen, onClose, client = null, userId = null, onSaved }) {
  const isNew = !client;
  const initialValues = useMemo(() => clientFormValues(client), [client]);

  return (
    <FormDrawer
      isOpen={isOpen}
      onClose={onClose}
      title={isNew ? 'New client' : 'Edit client'}
      description={isNew ? 'Creates a client login with the password you set.' : client?.email || undefined}
      initialValues={initialValues}
      validate={(v) => validateClient(v, { isNew })}
      onSubmit={async (v) => {
        const body = clientBody(v, { isNew });
        const res = isNew ? await adminApi.createUser(body) : await adminApi.updateUser(userId, body);
        if (res && res.success === false) throw new Error(res.message || 'Couldn’t save the client.');
        return res?.data ?? null;
      }}
      onSaved={onSaved}
      submitLabel={isNew ? 'Create client' : 'Save changes'}
      pendingLabel={isNew ? 'Creating…' : 'Saving…'}
      isSubmitDisabled={!isNew && !userId}
      submitDisabledLabel="No login to edit"
    >
      {(form) => {
        const v = form.values;
        const presetCode = COUNTRY_CODES.includes(v.country_code);
        return (
          <>
            <FormSection title="Client">
              <div className="grid grid-cols-2 gap-3">
                <Input label="First name" isRequired autoComplete="off" {...form.field('firstName')} />
                <Input label="Last name" placeholder="Optional" autoComplete="off" {...form.field('lastName')} />
              </div>
              <Input label="Email" type="email" isRequired autoComplete="off" {...form.field('email')} />
              <div className="grid grid-cols-[8rem_1fr] items-start gap-3">
                <div className="flex flex-col gap-2">
                  <SelectField
                    label="Country code"
                    options={COUNTRY_OPTIONS}
                    value={presetCode ? v.country_code : 'custom'}
                    onChange={(c) => form.setValue('country_code', c === 'custom' ? '' : c)}
                    error={presetCode ? form.errors.country_code : undefined}
                  />
                  {!presetCode ? (
                    <Input
                      aria-label="Custom country code"
                      placeholder="+Code"
                      inputMode="numeric"
                      value={v.country_code}
                      onChange={(x) => form.setValue('country_code', normalizeCountryCode(x))}
                      isInvalid={Boolean(form.errors.country_code)}
                      errorMessage={form.errors.country_code}
                    />
                  ) : null}
                </div>
                <Input
                  label="Phone"
                  type="tel"
                  placeholder="9876543210"
                  value={v.phone}
                  onChange={(x) => form.setValue('phone', x.replace(/\D/g, ''))}
                />
              </div>
            </FormSection>
            <FormSection title="Child" description={isNew ? 'Optional.' : 'Optional. Leave a field blank to keep what is saved.'}>
              <div className="grid grid-cols-[1fr_7rem] gap-3">
                <Input label="Child’s name" autoComplete="off" {...form.field('child_name')} />
                <Input label="Age" type="number" min={1} max={18} placeholder="1–18" {...form.field('child_age')} />
              </div>
            </FormSection>
            <FormSection title={isNew ? 'Login' : 'Change password'}>
              <Input
                label={isNew ? 'Password' : 'New password'}
                type="password"
                isRequired={isNew}
                autoComplete="new-password"
                placeholder={isNew ? undefined : 'Leave blank to keep the current one'}
                {...form.field('password')}
              />
              <Hint>At least 8 characters, with upper and lower case letters, a number and a symbol.</Hint>
            </FormSection>
          </>
        );
      }}
    </FormDrawer>
  );
}
