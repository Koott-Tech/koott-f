'use client';

/**
 * Personal details (/profile/profile; Figma 10947:10854, 31 Dec): Name, Email id and
 * WhatsApp number, and Save at the foot.
 *
 * The form fills from the signed-in profile (or GET /auth/profile when that has no name
 * yet). Save sends clientApi.updateProfile with only what is shown (subpageData's
 * profilePayload), so what is kept elsewhere (year of birth, gender, emergency contact, a
 * child's name and age) stays as it is; then the profile is read again and kept signed in.
 *
 *   Email id          shown, not edited: koott-b does not change it here
 *   WhatsApp number   locked and marked Verified once koott-b has verified it; until then it
 *                     can be edited, as before
 *
 * The form pattern (UX-21): Save stays enabled; a tap with a field empty says so under it
 * and moves focus there. A failed save shows koott-b's message and keeps what was typed.
 */

import { useEffect, useState } from 'react';
import { useRouter } from 'next/navigation';
import { useAuth } from '@/contexts/AuthContext';
import { authApi, clientApi } from '@/lib/api/client';
import { useFormErrors } from '@/components/primitives/Field';
import { Input } from '@/components/primitives/Input';
import { PhoneField } from '@/components/primitives/PhoneField';
import { Skeleton } from '@/components/primitives/Skeleton';
import { ToastRegion, showToast } from '@/components/primitives/Toast';
import { goBack } from '@/lib/clientJourney';
import { MainButton, Screen, screenStyles as screen } from './Screen';
import { PROFILE_CODES, hasName, profileFormOf, profilePayload } from './subpageData';
import styles from './PersonalDetails.module.css';

const FORM = 'personal-details-form';
const EMPTY = profileFormOf(null);

export default function PersonalDetails() {
  const router = useRouter();
  const { user, login, isLoading: authLoading, isRemembered } = useAuth();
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
        setForm(profileFormOf({ email: user.email, ...profile }));
        setReady(true);
        return;
      }
      try {
        const r = await authApi.getProfile();
        const fresh = r?.data?.user;
        if (live && fresh) setForm(profileFormOf({ email: fresh.email, ...(fresh.profile || fresh) }));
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
    if (saving) return;
    setSaveError('');
    const ok = errors.check({
      name: form.name.trim() ? null : 'Enter your name.',
      phone_number: form.verified || form.phone_number ? null : 'Enter your WhatsApp number.',
    });
    if (!ok) return;
    setSaving(true);
    try {
      await clientApi.updateProfile(profilePayload(form, { withPhone: !form.verified }));
      const refreshed = await authApi.getProfile();
      const fresh = refreshed?.data?.user;
      if (fresh) {
        login(fresh, { remember: isRemembered });
        setForm(profileFormOf({ email: fresh.email, ...(fresh.profile || {}) }));
      }
      showToast('Profile saved successfully.');
    } catch (err) {
      setSaveError(err?.message || 'Failed to save. Please try again.');
    } finally {
      setSaving(false);
    }
  };

  const loading = authLoading || !ready;
  return (
    <Screen
      name="personal-details"
      title="Personal details"
      onBack={() => goBack(router, '/profile')}
      foot={loading ? null : <MainButton type="submit" form={FORM} disabled={saving} aria-busy={saving}>{saving ? 'Saving...' : 'Save'}</MainButton>}
      after={<ToastRegion />}
    >
      {loading ? (
        <div className={styles.form} aria-busy="true" aria-label="Loading your profile">
          {[1, 2, 3].map((n) => <Skeleton key={n} shape="block" height={81} />)}
        </div>
      ) : (
        <form id={FORM} className={styles.form} noValidate onSubmit={submit}>
          <Input label="Name" name="name" autoComplete="name" isRequired value={form.name} onChange={set('name')}
            className={styles.field} {...errors.field('name')} />
          {form.email ? (
            <Input label="Email id" name="email" type="email" value={form.email} isReadOnly className={`${styles.field} ${styles.locked}`} />
          ) : null}
          {form.verified ? (
            <div className={styles.withMark}>
              <Input label="WhatsApp number" name="phone_number" type="tel" value={`${form.country_code} ${form.phone_number}`} isReadOnly
                aria-describedby="phone-verified" className={`${styles.field} ${styles.locked}`} />
              <span className={styles.mark} id="phone-verified">Verified</span>
            </div>
          ) : (
            <PhoneField label="WhatsApp number" name="phone_number" codes={PROFILE_CODES} country={form.country_code}
              onCountryChange={set('country_code')} placeholder="" isRequired value={form.phone_number}
              onChange={set('phone_number')} {...errors.field('phone_number')} />
          )}
          {saveError ? <p className={screen.error} role="alert">{saveError}</p> : null}
        </form>
      )}
    </Screen>
  );
}
