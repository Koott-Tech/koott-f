'use client';

/**
 * Personal details (/profile/profile) on the account chassis (story 5.1). No Figma
 * frame draws it: the fields are the Input and PhoneField primitives (labels always
 * shown, 16px text), the page the account column.
 *
 * As today: the form fills from the signed-in profile (or GET /auth/profile when that
 * has no name yet), with the placeholder clean-up; Save sends the same
 * clientApi.updateProfile body (subpageData's profilePayload), then reads the profile
 * again and keeps it signed in (login, remember as it was).
 *
 * The form pattern (UX-21): Save stays enabled; a tap with First Name or Phone Number
 * empty shows today's sentence under that field and moves focus to the first one. A
 * saved profile says "Profile saved successfully." as a toast; a failed save shows
 * koott-b's message above the button and keeps what was typed.
 */

import { useEffect, useState } from 'react';
import { useAuth } from '@/contexts/AuthContext';
import { authApi, clientApi } from '@/lib/api/client';
import { Button } from '@/components/primitives/Button';
import { useFormErrors } from '@/components/primitives/Field';
import { Icon } from '@/components/primitives/Icon';
import { Input } from '@/components/primitives/Input';
import { PhoneField } from '@/components/primitives/PhoneField';
import { Skeleton } from '@/components/primitives/Skeleton';
import { showToast } from '@/components/primitives/Toast';
import { Subpage } from './Subpage';
import { PROFILE_CODES, hasName, profileFormOf, profilePayload } from './subpageData';
import styles from './subpages.module.css';

const REQUIRED = 'Please fill in all required fields: First Name and Phone Number.';
const AGE_RANGE = 'Child Age must be between 1 and 18.';
const EMPTY = profileFormOf(null);

const Req = () => <span className={styles.req} aria-hidden="true">*</span>;

function FormSkeleton() {
  return (
    <div className={styles.formSkeleton} aria-busy="true" aria-label="Loading your profile">
      <Skeleton shape="line" width="30%" />
      <Skeleton shape="block" height={48} />
      <Skeleton shape="line" width="30%" />
      <Skeleton shape="block" height={48} />
      <Skeleton shape="line" width="30%" />
      <Skeleton shape="block" height={48} />
    </div>
  );
}

/** "" when the age is empty or 1 to 18 (today's field limits), else the line. */
const ageProblem = (age) => {
  if (age === '') return null;
  const n = Number(age);
  return Number.isInteger(n) && n >= 1 && n <= 18 ? null : AGE_RANGE;
};

export default function PersonalDetails() {
  const { user, login, hasRole, isLoading: authLoading, isRemembered } = useAuth();
  const [form, setForm] = useState(EMPTY);
  const [ready, setReady] = useState(false);
  const [saving, setSaving] = useState(false);
  const [saveError, setSaveError] = useState('');
  const errors = useFormErrors();

  useEffect(() => {
    if (!user) return undefined;
    let live = true;
    const profile = user.profile || user;
    (async () => {
      // The signed-in profile already has the name: fill from it, no read (as before).
      if (hasName(profile)) {
        setForm(profileFormOf(profile));
        setReady(true);
        return;
      }
      try {
        const r = await authApi.getProfile();
        if (live && r?.data?.user) setForm(profileFormOf(r.data.user.profile || r.data.user));
      } catch { /* the form stays empty, as before */ } finally {
        if (live) setReady(true);
      }
    })();
    return () => { live = false; };
  }, [user]);

  const set = (name) => (value) => {
    setForm((f) => ({ ...f, [name]: value }));
    errors.clear(name);
  };

  const submit = async (e) => {
    e.preventDefault();
    setSaveError('');
    const ok = errors.check({
      first_name: form.first_name ? null : REQUIRED,
      phone_number: form.phone_number ? null : REQUIRED,
      child_age: ageProblem(form.child_age),
    });
    if (!ok) return;
    setSaving(true);
    try {
      await clientApi.updateProfile(profilePayload(form));
      const refreshed = await authApi.getProfile();
      if (refreshed?.data?.user) {
        login(refreshed.data.user, { remember: isRemembered });
        setForm(profileFormOf(refreshed.data.user.profile || {}));
      }
      showToast('Profile saved successfully.');
    } catch (err) {
      setSaveError(err?.message || 'Failed to save. Please try again.');
    } finally {
      setSaving(false);
    }
  };

  return (
    <Subpage title="Profile" name="personal-details">
      {authLoading || !ready ? <FormSkeleton /> : (
        <form className={styles.form} noValidate onSubmit={submit}>
          <div className={styles.pair}>
            <Input
              label={<>First Name <Req /></>}
              name="first_name"
              autoComplete="given-name"
              placeholder="Enter your first name"
              isRequired
              value={form.first_name}
              onChange={set('first_name')}
              {...errors.field('first_name')}
            />
            <Input
              label="Last Name"
              name="last_name"
              autoComplete="family-name"
              placeholder="Enter your last name"
              value={form.last_name}
              onChange={set('last_name')}
            />
          </div>

          <PhoneField
            label={<>Phone Number <Req /></>}
            name="phone_number"
            codes={PROFILE_CODES}
            country={form.country_code}
            onCountryChange={set('country_code')}
            placeholder="Enter your phone number"
            isRequired
            value={form.phone_number}
            onChange={set('phone_number')}
            description={`Full number: ${form.country_code}${form.phone_number || 'XXXXXXXXXX'}`}
            {...errors.field('phone_number')}
          />

          {hasRole('client') && (
            <section className={styles.section} aria-labelledby="child-information">
              <h2 className={styles.h2} id="child-information">Child Information (Optional)</h2>
              <div className={styles.pair}>
                <Input label="Child Name" name="child_name" value={form.child_name} onChange={set('child_name')} />
                <Input
                  label="Child Age"
                  name="child_age"
                  inputMode="numeric"
                  value={form.child_age}
                  onChange={(v) => set('child_age')(v.replace(/\D/g, '').slice(0, 2))}
                  {...errors.field('child_age')}
                />
              </div>
            </section>
          )}

          {saveError ? (
            <p className={styles.formError} role="alert">
              <Icon name="alert-circle" size={20} tone="current" />
              <span>{saveError}</span>
            </p>
          ) : null}

          <div className={styles.formActions}>
            <Button type="submit" loading={saving}>{saving ? 'Saving...' : 'Save Profile'}</Button>
          </div>
        </form>
      )}
    </Subpage>
  );
}
