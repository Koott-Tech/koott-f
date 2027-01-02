'use client';

import { useCallback, useEffect, useMemo, useState } from 'react';
import { RiEditLine } from '@remixicon/react';
import { Button } from '@/components/board/base/buttons/button';
import { Chip } from '@/components/board/base/badges/chip';
import { Input } from '@/components/board/base/input/input';
import { Skeleton, SkeletonText } from '@/components/board/base/skeleton/skeleton';
import { Textarea } from '@/components/board/base/textarea/textarea';
import { toast } from '@/components/board/base/toast/toast';
import { EmptyState, FormDrawer, formatWhen } from '@/components/admin/kit';
import { FormSection } from '@/components/admin/bookings/forms/fields';
import { CARD, KitPage } from '@/components/admin/kit/pageUi';
import { PhotoFields, ProfileDetails } from '@/components/admin/therapists/ProfileFields';
import { VoiceIntroField } from '@/components/admin/therapists/TherapistForms';
import { CARD_INTRO_MAX } from '@/components/admin/therapists/profileForm';
import { detailErrors, detailBody, readRows } from '@/components/admin/therapists/profileDetails';
import { psychologistApi } from '@/lib/api/staff';
import { cx } from '@/lib/board/cx';
import ChangeValue from './ChangeValue';
import { LIVE, labelOf, liveValues, reviewedBody, reviewedErrors, reviewedValues, withField } from './ownProfile';

const DECIDED_SHOWN = 8;
const uploadImage = (file) => psychologistApi.uploadProfileImage(file);
const uploadAudio = (file) => psychologistApi.uploadProfileAudio(file);

const Card = ({ title, action, children }) => (
  <section aria-label={title} className={cx(CARD, 'flex flex-col gap-4 p-4')}>
    <div className="flex flex-wrap items-center justify-between gap-2">
      <h2 className="text-body-medium text-text-primary">{title}</h2>
      {action}
    </div>
    {children}
  </section>
);

/** One of the page's two forms. */
function ProfileDrawer({ title, description, isOpen, onClose, initialValues, validate, body, submitLabel, onSaved, children }) {
  const [uploads, setUploads] = useState(0); // several files can be on their way at once
  return (
    <FormDrawer
      isOpen={isOpen}
      onClose={onClose}
      title={title}
      description={description}
      initialValues={initialValues}
      validate={validate}
      onSubmit={async (v) => {
        const changed = body(v);
        if (!Object.keys(changed).length) return null;
        try {
          return await psychologistApi.updateProfile(changed);
        } catch (error) {
          throw withField(error);
        }
      }}
      onSaved={onSaved}
      submitLabel={submitLabel}
      isSubmitDisabled={uploads > 0}
      submitDisabledLabel="Uploading…"
    >
      {(form) => children(form, (busy) => setUploads((n) => Math.max(0, n + (busy ? 1 : -1))))}
    </FormDrawer>
  );
}

/**
 * /psychologist/profile: a therapist changes their own public profile. Videos and articles are on it at once;
 * everything else, and all of the card, waits until HR or Admin approves (koott-b utils/profileChanges.js).
 */
export default function MyProfilePage() {
  const [data, setData] = useState(null);
  const [error, setError] = useState('');
  const [editing, setEditing] = useState(null); // 'profile' | 'media'
  const [takingBack, setTakingBack] = useState(null);
  const load = useCallback(async () => {
    try {
      const res = await psychologistApi.getOwnProfile();
      setData(res.data);
      setError('');
    } catch (err) {
      setError(err.message);
    }
  }, []);
  // eslint-disable-next-line react-hooks/set-state-in-effect -- the first load
  useEffect(() => { load(); }, [load]);

  const profile = data?.profile;
  const changes = useMemo(() => data?.changes || [], [data]);
  const waiting = changes.filter((c) => c.status === 'open');
  const decided = changes.filter((c) => c.status !== 'open').sort((a, b) => String(b.decided_at).localeCompare(String(a.decided_at))).slice(0, DECIDED_SHOWN);
  const reviewed = useMemo(() => reviewedValues(profile, changes), [profile, changes]);
  const live = useMemo(() => liveValues(profile), [profile]);
  const saved = (res) => {
    if (res) toast.success(res.message);
    load();
  };
  const takeBack = async (change) => {
    setTakingBack(change.id);
    try {
      await psychologistApi.updateProfile({ [change.field]: profile[change.field] ?? null }); // as it is stored: nothing is left to approve
      toast.success('Taken back. Your profile stays as it is.');
    } catch (err) {
      toast.error(err.message);
    }
    setTakingBack(null);
    load();
  };
  const edit = (what, label) => <Button variant="secondary" size="small" leadingIcon={RiEditLine} onClick={() => setEditing(what)}>{label}</Button>;

  return (
    <KitPage
      title="My profile"
      description="What clients see of you on koott.in."
      maxWidth="max-w-[900px]"
      actions={profile?.slug && profile.shown_on_site ? <Button variant="secondary" size="small" onClick={() => window.open(`/service-page/${profile.slug}`, '_blank', 'noopener')}>View on koott.in</Button> : null}
    >
      {error ? <div className={CARD}><EmptyState message={error} actionLabel="Try again" onAction={load} /></div> : null}
      {!data && !error ? (
        <div role="status" aria-label="Loading" className={cx(CARD, 'flex flex-col gap-4 p-4')}>
          <Skeleton shape="text" className="h-4 w-40" />
          <SkeletonText lines={4} />
        </div>
      ) : null}
      {data ? (
        <>
          {waiting.length ? (
            <Card title="Waiting for approval">
              <p className="text-body-regular text-text-secondary">Clients see your old profile until HR or Admin approves these.</p>
              <ul className="flex flex-col divide-y divide-separator-border">
                {waiting.map((c) => (
                  <li key={c.id} className="flex flex-wrap items-start justify-between gap-3 py-3">
                    <div className="flex min-w-0 flex-1 flex-col gap-1">
                      <p className="text-caption-1-medium text-text-secondary">{labelOf(c.field)}, sent {formatWhen(c.suggested_at)}</p>
                      <ChangeValue field={c.field} value={c.new_value} tags={data.tags} label={labelOf(c.field)} />
                    </div>
                    <Button variant="ghost" size="small" aria-label={`Take back ${labelOf(c.field)}`} disabled={takingBack !== null} onClick={() => takeBack(c)}>
                      Take back
                    </Button>
                  </li>
                ))}
              </ul>
            </Card>
          ) : null}

          <Card title="Card and profile" action={edit('profile', 'Edit profile')}>
            <div className="flex items-start gap-4">
              {profile.cover_image_url ? <img src={profile.cover_image_url} alt="Your photo" className="size-24 shrink-0 rounded-lg object-cover" /> : null}
              <div className="flex min-w-0 flex-col gap-1">
                <p className="text-body-medium text-text-primary">{[profile.first_name, profile.last_name].filter(Boolean).join(' ')}</p>
                <p className="text-body-regular text-text-secondary">{(profile.card_tags?.length ? profile.card_tags : [profile.designation]).filter(Boolean).join(' · ')}</p>
                <p className="text-body-regular text-text-primary">{profile.card_intro}</p>
              </div>
            </div>
            <p className="text-body-regular text-text-secondary">HR or Admin approves every change here before clients see it. For prices, your email or phone number, please ask HR.</p>
          </Card>

          <Card title="Videos and articles" action={edit('media', 'Edit videos and articles')}>
            <p className="text-body-regular text-text-secondary">These are on your profile as soon as you save.</p>
            {LIVE.some((name) => profile[name]) ? (
              <ul className="list-disc pl-5 text-body-regular text-text-primary">
                {LIVE.flatMap((name) => readRows(name, profile[name]).map((r) => <li key={`${name}-${r.key}`}>{r.title}</li>))}
              </ul>
            ) : null}
          </Card>

          {decided.length ? (
            <Card title="Decided">
              <ul className="flex flex-col divide-y divide-separator-border">
                {decided.map((c) => (
                  <li key={c.id} className="flex flex-wrap items-center gap-2 py-2 text-body-regular text-text-primary">
                    <Chip variant="caption" color={c.status === 'approved' ? 'lime' : 'rose'}>{c.status === 'approved' ? 'Approved' : 'Refused'}</Chip>
                    <span>{labelOf(c.field)}</span>
                    {c.note ? <span className="min-w-0 break-words text-text-secondary">{c.note}</span> : null}
                    <span className="ml-auto text-caption-1-regular text-text-secondary">{formatWhen(c.decided_at)}</span>
                  </li>
                ))}
              </ul>
            </Card>
          ) : null}
        </>
      ) : null}

      <ProfileDrawer
        title="Edit profile"
        description="HR or Admin approves it before clients see it."
        isOpen={editing === 'profile'}
        onClose={() => setEditing(null)}
        initialValues={reviewed}
        validate={reviewedErrors}
        body={reviewedBody}
        submitLabel="Send for approval"
        onSaved={saved}
      >
        {(form, setUploading) => (
          <>
            <PhotoFields form={form} onUploadingChange={setUploading} uploadImage={uploadImage} />
            <FormSection title="Voice intro">
              <VoiceIntroField form={form} onUploadingChange={setUploading} upload={uploadAudio} />
            </FormSection>
            <FormSection title="Profile">
              <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                <Input label="First name" isRequired autoComplete="off" {...form.field('first_name')} />
                <Input label="Last name" autoComplete="off" {...form.field('last_name')} />
              </div>
              <Input label="Job title" isRequired autoComplete="off" {...form.field('designation')} />
              <Input label="Experience (years)" inputMode="numeric" autoComplete="off" {...form.field('experience_years')} />
              <Textarea label="Short intro" rows={3} maxLength={CARD_INTRO_MAX} showCount hint="On your card. Up to 3 lines are shown." {...form.field('card_intro')} />
              <Textarea label="About" rows={6} {...form.field('description')} />
            </FormSection>
            <ProfileDetails form={form} tags={data?.tags} onUploadingChange={setUploading} uploadImage={uploadImage} />
          </>
        )}
      </ProfileDrawer>

      <ProfileDrawer
        title="Edit videos and articles"
        description="Clients see these as soon as you save."
        isOpen={editing === 'media'}
        onClose={() => setEditing(null)}
        initialValues={live}
        validate={detailErrors}
        body={(v) => detailBody(v)}
        submitLabel="Save"
        onSaved={saved}
      >
        {(form, setUploading) => <ProfileDetails form={form} tags={data?.tags} onUploadingChange={setUploading} uploadImage={uploadImage} />}
      </ProfileDrawer>
    </KitPage>
  );
}
