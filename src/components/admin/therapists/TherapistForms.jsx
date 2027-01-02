'use client';

import { useEffect, useMemo, useRef, useState } from 'react';
import { RiAddLine, RiDeleteBinLine } from '@remixicon/react';
import { Button } from '@/components/board/base/buttons/button';
import { IconButton } from '@/components/board/base/buttons/icon-button';
import { Checkbox } from '@/components/board/base/checkbox/checkbox';
import { Input } from '@/components/board/base/input/input';
import { Modal, ModalBody, ModalFooter, ModalHeader } from '@/components/board/base/modal/modal';
import { Radio, RadioGroup } from '@/components/board/base/radio/radio';
import { Select, SelectItem } from '@/components/board/base/select/select';
import { Skeleton, SkeletonText } from '@/components/board/base/skeleton/skeleton';
import { Switch } from '@/components/board/base/switch/switch';
import { Textarea } from '@/components/board/base/textarea/textarea';
import { FieldErrorText, FormDrawer } from '@/components/admin/kit';
import { DateField, ErrorText, FormSection, Hint, Notice, UploadField } from '@/components/admin/bookings/forms/fields';
import { useOptionalAuth } from '@/contexts/AuthContext';
import { adminApi } from '@/lib/api/staff';
import { cx } from '@/lib/board/cx';
import {
  WEEKDAYS,
  WEEKDAYS_SHORT,
  activeDaysOf,
  availableSlotsFor,
  blockFormValues,
  blockRequests,
  blockSavedMessage,
  chosenSlotsFor,
  endLabelFor,
  prettyDate,
  validateBlock,
} from './blocking';
import { bundleNote, inr, nextBundle, pricingBody } from './pricing';
import {
  CARD_INTRO_MAX,
  VALIDITY_HINT,
  VOICE_ACCEPT,
  VOICE_MAX_BYTES,
  VOICE_SIZE_MESSAGE,
  VOICE_TYPES,
  VOICE_TYPE_MESSAGE,
  addBody,
  addFormValues,
  fieldErrorOf,
  phoneDigits,
  profileBody,
  planValues,
  profileFormValues,
  validateAdd,
  validateProfile,
  validityKey,
} from './profileForm';
import PriceFields from './PriceFields';
import { PhotoFields, ProfileDetails } from './ProfileFields';
import { addsPrices, entersPrices, sentPrices, suggestsPrices } from './planFields';
import { loadBlocks, loadPricing, loadProfileExtras, loadWorkingHours, useLoader } from './therapistsData';
import { istToday, therapistName } from './therapistFormat';
import {
  DAYS,
  OPTIONS,
  PRESETS,
  addShift,
  copyMonday,
  optionLabel,
  previewDay,
  toHHMM,
  weekProblems,
} from './workingHours';

const ok = (res, fallback) => {
  if (!res || res.success === false) throw new Error(res?.message || res?.error || fallback);
  return res;
};

function LoadingFields() {
  return (
    <div role="status" aria-label="Loading" className="flex flex-col gap-4">
      <Skeleton shape="text" className="h-3 w-32" />
      <SkeletonText lines={4} />
    </div>
  );
}

/** A pressed / not-pressed chip (a weekday, an hour). */
export function ToggleChip({ selected, onPress, children, label }) {
  return (
    <button
      type="button"
      aria-pressed={selected}
      aria-label={label}
      onClick={onPress}
      className={cx(
        'rounded-lg border px-2.5 py-1 text-caption-1-medium transition-colors duration-150 ease',
        'outline-none focus-visible:ring-2 focus-visible:ring-border-focus-ring',
        selected
          ? 'border-transparent bg-button-primary text-text-white'
          : 'border-border-button-default bg-background-primary-default text-text-primary hover:bg-background-primary-hover',
      )}
    >
      {children}
    </button>
  );
}

/* ---------------------------------------------------- edit / link profile */

/**
 * Edit profile (a linked therapist) or Link profile (a row with no profile):
 * the old page's inline modal as a form drawer. Same fields, same calls.
 * onSaved(result) gets the server's answer (it may carry a temporary
 * password, for a new login). onRefused() after a save that failed: part of it
 * may be saved all the same.
 */
export function TherapistProfileForm({ isOpen, onClose, row, onSaved, onRefused }) {
  const user = useOptionalAuth()?.user;
  const prices = entersPrices(user, row);
  const linked = Boolean(row?.linked);
  // A linked therapist's voice intro, concern lines and package validity (3.13 / 3.14):
  // the form waits for them, so nothing is typed into values that a late load would skip.
  const extras = useLoader(loadProfileExtras, isOpen && linked && row?.id ? row.id : null);
  const waiting = linked && extras.isLoading;
  const [uploads, setUploads] = useState(0); // several pictures can be on their way at once
  const uploading = uploads > 0;
  const setUploading = (busy) => setUploads((n) => Math.max(0, n + (busy ? 1 : -1)));
  const tried = useRef({}); // the last refused save
  const [again, setAgain] = useState(null); // the prices were read again after a refused save; for HR a suggestion may be left
  const close = () => {
    tried.current = {};
    setAgain(null);
    onClose?.();
  };
  const initialValues = useMemo(() => profileFormValues(row?.summary, linked ? extras.data : null, { prices }), [row, linked, extras.data, prices]);
  return (
    <FormDrawer
      isOpen={isOpen}
      onClose={close}
      title={linked ? 'Edit profile' : 'Link to profile'}
      description={row ? [therapistName(row), row.email].filter(Boolean).join(' · ') : undefined}
      initialValues={initialValues}
      validate={validateProfile}
      onSubmit={async (v, { setValues }) => {
        const body = profileBody(v, { linked, tried: tried.current });
        try {
          const res = linked
            ? await adminApi.updatePsychologist(row.id, body)
            : await adminApi.createPsychologist(body);
          return ok(res, 'Failed to save profile');
        } catch (error) {
          tried.current = { ...body };
          onRefused?.();
          if (prices && sentPrices(body)) {
            // koott-b may have saved a part of it, and a colleague may have changed a price: the fields
            // start again from what is stored, so the next save writes no price back and adds no plan twice.
            const now = await loadProfileExtras(row.id, { force: true }).catch(() => null);
            setValues(planValues(now || {}, { prices }));
            delete tried.current.packages;
            setAgain({ suggested: suggestsPrices(user) });
          }
          const key = fieldErrorOf(error, v);
          if (key) error.errors = { [key]: error.message };
          throw error;
        }
      }}
      onSaved={onSaved}
      submitLabel={linked ? 'Update profile' : 'Link profile'}
      isSubmitDisabled={waiting || uploading}
      submitDisabledLabel={uploading ? 'Uploading…' : 'Loading…'}
    >
      {(form) => waiting ? <LoadingFields /> : (
        <>
          <PhotoFields form={form} onUploadingChange={setUploading} />
          <FormSection title="Contact">
            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
              <Input label="First name" isRequired autoComplete="off" {...form.field('firstName')} />
              <Input label="Last name" autoComplete="off" {...form.field('lastName')} />
            </div>
            <Input label="Email" type="email" isRequired autoComplete="off" {...form.field('email')} />
            <Input label="Phone" type="tel" autoComplete="off" {...form.field('phone')} />
          </FormSection>
          <FormSection title="Profile">
            <Input label="Designation" isRequired autoComplete="off" {...form.field('designation')} />
            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
              <Input label="Experience (years)" type="number" inputMode="numeric" {...form.field('experience_years')} />
              <Input label="Area of expertise" autoComplete="off" {...form.field('area_of_expertise')} />
            </div>
            <Textarea
              label="Card intro"
              rows={3}
              maxLength={CARD_INTRO_MAX}
              showCount
              placeholder="A short intro for the therapist card. Up to 3 lines are shown."
              hint="Shown on listing cards only, not the profile page."
              {...form.field('card_intro')}
            />
            <Textarea label="About (profile page)" rows={4} {...form.field('description')} />
          </FormSection>
          {linked ? <ProfileExtras form={form} failed={!extras.data} onUploadingChange={setUploading} prices={prices} /> : null}
          {linked ? <ProfileDetails form={form} tags={extras.data?.tags} onUploadingChange={setUploading} /> : null}
          {linked && prices ? <PriceFields form={form} suggests={suggestsPrices(user)} again={again} /> : null}
          <FormSection title="Account password">
            {linked ? (
              <>
                <Switch isSelected={form.values.resetPassword} onChange={(on) => form.setValues({ resetPassword: on, newPassword: '' })}>
                  Reset password
                </Switch>
                {form.values.resetPassword ? (
                  <Input
                    label="New password"
                    type="password"
                    autoComplete="new-password"
                    hint="Leave empty to keep the current password."
                    {...form.field('newPassword')}
                  />
                ) : null}
              </>
            ) : (
              <Notice>A one-time temporary password is shown when the login is created.</Notice>
            )}
          </FormSection>
        </>
      )}
    </FormDrawer>
  );
}

/**
 * The voice intro (upload, player, Remove) and its saved link, for the edit form
 * (3.13, requirement 7). koott-b's types, 10 MB limit and words; a refused upload
 * keeps the intro that was there.
 */
export function VoiceIntroField({ form, onUploadingChange, upload = (file) => adminApi.uploadAudio(file) }) {
  const value = form.values.voice_intro;
  return (
    <div className="flex flex-col gap-2">
      <UploadField
        label="Voice intro"
        accept={VOICE_ACCEPT}
        types={VOICE_TYPES}
        typesMessage={VOICE_TYPE_MESSAGE}
        upload={upload}
        maxBytes={VOICE_MAX_BYTES}
        sizeMessage={VOICE_SIZE_MESSAGE}
        showFiles={false}
        value={value}
        onChange={(file) => file && form.setValue('voice_intro', file)}
        onUploadingChange={onUploadingChange}
        buttonLabel={value?.url ? 'Replace audio' : 'Choose audio'}
        hint="MP3, M4A, AAC, OGG or WebM, up to 10 MB. Plays on the therapist’s card and profile."
        error={form.errors.voice_intro}
      />
      {value?.url ? (
        <div className="flex flex-wrap items-center gap-2">
          <audio controls preload="none" src={value.url} aria-label="Voice intro" className="h-10 max-w-full" />
          <Button type="button" variant="secondary" size="small" onClick={() => form.setValue('voice_intro', null)}>
            Remove
          </Button>
        </div>
      ) : null}
    </div>
  );
}

/** The edit form's 3.13 / 3.14 parts: voice intro, concern lines, package validity. */
function ProfileExtras({ form, failed, onUploadingChange, prices }) {
  const v = form.values;
  return (
    <>
      <FormSection title="Profile page">
        {v.extras?.profile ? (
          <>
            <VoiceIntroField form={form} onUploadingChange={onUploadingChange} />
            <div>
              <Textarea
                label="Concern lines"
                rows={4}
                placeholder="anxiety | Calmer days, one step at a time"
                hint="One a line: condition | short line. The condition is its tag value (e.g. anxiety); a line for a condition that isn’t on the list isn’t shown."
                fieldClassName="font-mono"
                {...form.field('concern_lines')}
              />
              <FieldErrorText name="concern_lines" />
            </div>
          </>
        ) : (
          <Notice>Couldn’t load the photo, the media and the rest of the profile. Close and open the form to try again.</Notice>
        )}
      </FormSection>
      {prices ? null : <FormSection title="Package validity" description={VALIDITY_HINT}>
        {failed || !v.packageRows ? (
          <Notice>Couldn’t load the packages. Close and open the form to try again.</Notice>
        ) : (
          <>
            {v.packageRows.length ? (
              v.packageRows.map((pkg) => (
                <div key={pkg.id} className="grid grid-cols-1 items-end gap-3 sm:grid-cols-2">
                  <p className="pb-2 text-body-2-regular text-text-primary">
                    {pkg.name} · {pkg.sessions} sessions · {inr(pkg.price)}
                  </p>
                  <Input
                    label={
                      <>
                        Validity (days)<span className="sr-only">, {pkg.name}</span>
                      </>
                    }
                    inputMode="numeric"
                    autoComplete="off"
                    {...form.field(validityKey(pkg))}
                  />
                </div>
              ))
            ) : (
              <Hint>No session packages to set a validity on.</Hint>
            )}
          </>
        )}
      </FormSection>}
    </>
  );
}

/* ---------------------------------------------------------- add therapist */

const PROFILE_FIELDS = [
  { name: 'registration_number', label: 'Registration number', placeholder: 'KMC90539', hint: 'Shows as a pill under the name.' },
  { name: 'intro_video_url', label: 'Intro video link', type: 'url', placeholder: 'https://youtu.be/...', hint: 'The “Meet them” card at the top.' },
  { name: 'intro_video_thumb', label: 'Intro video still', type: 'url', placeholder: 'Optional — their photo is used otherwise' },
];
const PROFILE_LISTS = [
  {
    name: 'approaches',
    label: 'Approaches I use',
    placeholder: 'CBT | Thoughts, habits and what keeps them going\nEFT for couples',
    hint: 'One a line: name | short note (the note is optional).',
  },
  {
    name: 'profile_videos',
    label: 'Videos',
    placeholder: 'What a first session looks like | https://img... | https://youtu.be/...',
    hint: 'One a line: title | still image link | video link.',
  },
  {
    name: 'profile_media',
    label: 'Writing and media',
    placeholder: 'article | Why overthinking gets louder at night | 5 min read · Oct 2026 | https://... | https://img...',
    hint: 'One a line: article, video or podcast | title | small print | link | image link.',
  },
];

/**
 * Add therapist: the old DoctorModal ("add" mode) as a form drawer. Same
 * fields (contact, offline, cover image, the profile-page blocks), the same
 * required fields, and the same POST /admin/psychologists body. With the price of
 * a session and the plans, which can wait (story 5.3); not for a psychiatrist.
 */
export function AddTherapistForm({ isOpen, onClose, onSaved, onRefused }) {
  const user = useOptionalAuth()?.user;
  const initialValues = useMemo(() => addFormValues(), []);
  const [uploading, setUploading] = useState(false);
  return (
    <FormDrawer
      isOpen={isOpen}
      onClose={onClose}
      title="Add therapist"
      description="A login is created with a one-time temporary password."
      initialValues={initialValues}
      validate={(v) => validateAdd(v, { prices: addsPrices(user, v.designation) })}
      onSubmit={async (v) => {
        try {
          return await adminApi.createPsychologist(addBody(v, { prices: addsPrices(user, v.designation) }));
        } catch (error) {
          onRefused?.(); // koott-b may have added the therapist and not the rest: its sentence says so
          throw error;
        }
      }}
      onSaved={onSaved}
      submitLabel="Add therapist"
      pendingLabel="Adding…"
      isSubmitDisabled={uploading}
      submitDisabledLabel="Uploading…"
    >
      {(form) => (
        <>
          <FormSection title="Contact">
            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
              <Input label="First name" isRequired autoComplete="off" placeholder="Enter first name" {...form.field('firstName')} />
              <Input label="Last name" isRequired autoComplete="off" placeholder="Enter last name" {...form.field('lastName')} />
            </div>
            <Input
              label="Phone"
              type="tel"
              inputMode="tel"
              isRequired
              autoComplete="off"
              placeholder="Enter phone number"
              hint="India (+91)."
              {...form.field('phone')}
              onChange={(v) => form.setValue('phone', phoneDigits(v))}
            />
            <Input label="Email" type="email" isRequired autoComplete="off" placeholder="Enter email address" {...form.field('email')} />
            <Input label="Designation / title" autoComplete="off" placeholder="e.g., Consultant Psychologist" {...form.field('designation')} />
            <div className="flex flex-col gap-1">
              <Checkbox isSelected={form.values.offersOffline} onChange={(on) => form.setValue('offersOffline', on)}>
                Sees clients in person at the Kozhikode clinic (Offline)
              </Checkbox>
              <Hint>Every therapist is available online. Tick this to also list them under Offline on the home page.</Hint>
            </div>
            <Notice>A one-time temporary password is shown when the login is created.</Notice>
          </FormSection>
          <FormSection title="Cover image">
            {form.values.coverImage?.url ? (
              <img
                src={form.values.coverImage.url}
                alt="Cover preview"
                className="rounded-lg border border-border-button-default object-cover"
                style={{ width: 256, height: 144 }}
              />
            ) : null}
            <UploadField
              label="Cover image"
              accept="image/*"
              value={form.values.coverImage}
              onChange={(file) => form.setValue('coverImage', file)}
              onUploadingChange={setUploading}
              buttonLabel="Choose image"
              hint="Recommended: 16:9 ratio, max 5MB."
            />
          </FormSection>
          {addsPrices(user, form.values.designation) ? <PriceFields form={form} suggests={suggestsPrices(user)} /> : null}
          <FormSection
            title="Profile page"
            description="These fill the therapist’s public profile. Leave one empty and that part does not appear. For the list boxes, put one item on each line and separate the parts with |"
          >
            {PROFILE_FIELDS.map((f) => (
              <Input key={f.name} label={f.label} type={f.type} placeholder={f.placeholder} hint={f.hint} autoComplete="off" {...form.field(f.name)} />
            ))}
            {PROFILE_LISTS.map((f) => (
              <Textarea key={f.name} label={f.label} rows={3} placeholder={f.placeholder} hint={f.hint} fieldClassName="font-mono" {...form.field(f.name)} />
            ))}
          </FormSection>
        </>
      )}
    </FormDrawer>
  );
}

/* ---------------------------------------------------------- working hours */

function TimeSelect({ value, onChange, min = 0, max = 1440, label }) {
  const opts = OPTIONS.filter((m) => m >= min && m <= max);
  return (
    <Select aria-label={label} size="sm" className="w-40" selectedKey={value} onSelectionChange={(k) => k != null && onChange(String(k))}>
      {opts.map((m) => (
        <SelectItem key={m} id={toHHMM(m)} textValue={optionLabel(m)}>
          {optionLabel(m)}
        </SelectItem>
      ))}
    </Select>
  );
}

/**
 * Working hours (IST) per weekday: the old WorkingHoursModal as a form
 * drawer. Presets, Copy Monday, several shifts a day, the slot preview and
 * the same checks. onSaved(result) gets the server's answer (its message
 * and the booked sessions now outside the hours).
 */
export function WorkingHoursForm({ isOpen, onClose, therapist, onSaved }) {
  const id = therapist?.id;
  const loaded = useLoader(loadWorkingHours, isOpen && id ? id : null);
  const data = loaded.data;
  const initialValues = useMemo(() => ({ days: data?.days ?? null }), [data]);
  return (
    <FormDrawer
      isOpen={isOpen}
      onClose={onClose}
      size="lg"
      title="Working hours"
      description={`${therapistName(therapist)} · India time (IST)`}
      initialValues={initialValues}
      validate={(v) => {
        const p = weekProblems(v.days);
        return Object.keys(p).length ? { days: 'Fix the days marked in red first.' } : {};
      }}
      onSubmit={async (v) => {
        const res = ok(await adminApi.saveWorkingHours(id, { days: v.days }), 'Could not save working hours');
        return res?.data ?? res;
      }}
      onSaved={onSaved}
      submitLabel="Save hours"
      isSubmitDisabled={!data || data.columnReady === false}
    >
      {(form) => {
        if (loaded.error) return <ErrorText>{loaded.error.message || 'Could not load working hours'}</ErrorText>;
        if (!form.values.days) return <LoadingFields />;
        const days = form.values.days;
        const problems = weekProblems(days);
        const setDays = (next) => form.setValue('days', next);
        const setDay = (k, ranges) => setDays({ ...days, [k]: ranges });
        const setRange = (k, i, patch) => setDay(k, days[k].map((r, j) => (j === i ? { ...r, ...patch } : r)));
        return (
          <>
            <Hint>
              Slots are only offered inside these hours: individual 50 min and couple 1 h 20 min, each followed by a 10-min break.{' '}
              {data?.isCustom ? 'Custom hours are set.' : 'Currently using the platform default (8 AM–10 PM).'}
            </Hint>
            {data?.columnReady === false ? (
              <div className="rounded-xl bg-status-yellow-background px-3 py-2 text-body-regular text-status-yellow-text">
                Run <code className="font-mono">backend/supabase/migrations/0006_psychologist_working_hours.sql</code> in the Supabase SQL editor
                once. Saving is off until then.
              </div>
            ) : null}
            <div className="flex flex-wrap gap-2">
              {PRESETS.map((p) => (
                <Button key={p.label} type="button" variant="secondary" size="xs" onClick={() => setDays(p.build())}>
                  {p.label}
                </Button>
              ))}
              <Button type="button" variant="ghost" size="xs" onClick={() => setDays(copyMonday(days))}>
                Copy Monday to every day
              </Button>
            </div>
            <ul className="flex flex-col divide-y divide-separator-border rounded-xl border border-border-button-default">
              {DAYS.map(([k, dayName]) => {
                const ranges = days[k] || [];
                return (
                  <li key={k} className="grid gap-2 px-3 py-3 sm:grid-cols-[100px_1fr]">
                    <span className="pt-1.5 text-body-medium text-text-primary">{dayName}</span>
                    <div className="flex flex-col gap-2">
                      {ranges.length === 0 ? <span className="pt-1.5 text-body-regular text-text-tertiary">Day off</span> : null}
                      {ranges.map((r, i) => (
                        <div key={i} className="flex flex-wrap items-center gap-2">
                          <TimeSelect value={r.start} max={1380} label={`${dayName} shift ${i + 1} start`} onChange={(v) => setRange(k, i, { start: v })} />
                          <span className="text-caption-1-regular text-text-secondary">to</span>
                          <TimeSelect value={r.end} min={60} label={`${dayName} shift ${i + 1} end`} onChange={(v) => setRange(k, i, { end: v })} />
                          <IconButton
                            icon={RiDeleteBinLine}
                            size="small"
                            aria-label={`Remove ${dayName} shift ${i + 1}`}
                            onClick={() => setDay(k, ranges.filter((_, j) => j !== i))}
                          />
                        </div>
                      ))}
                      <div className="flex flex-wrap items-center gap-x-4 gap-y-1">
                        <Button type="button" variant="ghost" size="xs" leadingIcon={RiAddLine} onClick={() => setDay(k, addShift(ranges))}>
                          Add shift
                        </Button>
                        {problems[k] ? (
                          <ErrorText>{problems[k]}</ErrorText>
                        ) : ranges.length ? (
                          <Hint>{previewDay(ranges)}</Hint>
                        ) : null}
                      </div>
                    </div>
                  </li>
                );
              })}
            </ul>
            <ErrorText>{form.errors.days}</ErrorText>
            <Hint>Saving replaces the hours on today and the next 3 weeks, including days the therapist edited by hand.</Hint>
          </>
        );
      }}
    </FormDrawer>
  );
}

/** What the hours save said: its message, and any booked sessions now outside the hours. */
export function HoursResultDialog({ result, onClose }) {
  const conflicts = result?.conflicts || [];
  return (
    <Modal isOpen={Boolean(result)} onOpenChange={(open) => !open && onClose()} size="md">
      <ModalHeader title={result?.message || 'Working hours saved'} />
      <ModalBody>
        {conflicts.length ? (
          <div className="flex flex-col gap-2 text-body-regular text-text-primary">
            <p>
              {conflicts.length} booked session{conflicts.length > 1 ? 's are' : ' is'} outside the new hours. They are kept as booked:
              reschedule them if needed.
            </p>
            <ul className="list-disc pl-5 text-text-secondary">
              {conflicts.map((c) => (
                <li key={c.sessionId}>
                  {c.date} at {c.time} IST — {c.clientName || 'Client'} ({c.status})
                </li>
              ))}
            </ul>
          </div>
        ) : (
          <p className="text-body-regular text-text-secondary">No existing bookings fall outside these hours.</p>
        )}
      </ModalBody>
      <ModalFooter>
        <Button onClick={onClose}>Done</Button>
      </ModalFooter>
    </Modal>
  );
}

/* ------------------------------------------------------------- block time */

/**
 * Block time: the old blocked-time panel's "block" half as a form drawer (a
 * date or every week; the whole day, a range or chosen hours, from the
 * therapist's working hours). The list of blocks, with Unblock, is in the
 * therapist drawer. onSaved({ message }).
 */
export function BlockTimeForm({ isOpen, onClose, therapist, onSaved }) {
  const id = therapist?.id;
  const loaded = useLoader(loadBlocks, isOpen && id ? id : null);
  const options = loaded.data?.options ?? null;
  const initialValues = useMemo(() => blockFormValues(), []);
  return (
    <FormDrawer
      isOpen={isOpen}
      onClose={onClose}
      title="Block time"
      description={`${therapistName(therapist)} · not available. Blocked hours leave their booking page and are marked in their Google Calendar when it is connected.`}
      initialValues={initialValues}
      validate={(v) => validateBlock(v, options)}
      onSubmit={async (v) => {
        let unsynced = 0;
        for (const { kind, body } of blockRequests(v, options)) {
          const res = kind === 'date' ? await adminApi.addDateBlock(id, body) : await adminApi.addRecurringBlock(id, body);
          if (res && res.success === false) throw new Error(res.message || 'Could not save that block');
          if (res?.data && res.data.calendar_synced === false) unsynced += 1;
        }
        return { message: blockSavedMessage(v, unsynced) };
      }}
      onSaved={onSaved}
      submitLabel="Block this time"
      pendingLabel="Blocking…"
      isSubmitDisabled={!loaded.data}
    >
      {(form) => {
        if (loaded.error) return <ErrorText>{loaded.error.message || 'Could not load their blocked time'}</ErrorText>;
        if (!loaded.data) return <LoadingFields />;
        const v = form.values;
        const activeDays = activeDaysOf(v);
        const available = availableSlotsFor(options, activeDays);
        const noSlots = activeDays.length > 0 && available.length === 0;
        const chosen = chosenSlotsFor(v, available);
        return (
          <>
            <RadioGroup
              aria-label="When"
              orientation="horizontal"
              className="flex-row flex-wrap gap-4"
              value={v.mode}
              onChange={(mode) => form.setValues({ mode, days: [], coverage: 'whole', rangeStart: '', rangeEnd: '', slots: [] })}
            >
              <Radio value="date">A specific date</Radio>
              <Radio value="weekly">Every week</Radio>
            </RadioGroup>

            {v.mode === 'date' ? (
              <DateField
                label="Date"
                value={v.date}
                min={istToday()}
                onChange={(d) => form.setValue('date', d)}
                error={form.errors.date}
                hint={v.date ? prettyDate(v.date) : undefined}
              />
            ) : (
              <div role="group" aria-label="Days" className="flex flex-col gap-1.5">
                <span className="text-body-medium text-text-primary">
                  Days <span className="text-text-secondary">(next 6 months)</span>
                </span>
                <div className="flex flex-wrap gap-1.5">
                  {WEEKDAYS_SHORT.map((label, d) => {
                    const works = options?.days?.[d]?.working !== false;
                    const on = v.days.includes(d);
                    return (
                      <ToggleChip
                        key={d}
                        selected={on}
                        label={`${WEEKDAYS[d]}${works ? '' : ' (day off)'}`}
                        onPress={() => form.setValue('days', on ? v.days.filter((x) => x !== d) : [...v.days, d].sort())}
                      >
                        {label}
                        {works ? null : <span className="ml-1 opacity-70">off</span>}
                      </ToggleChip>
                    );
                  })}
                </div>
                <ErrorText>{form.errors.days}</ErrorText>
              </div>
            )}

            <span className="-mb-2 text-body-medium text-text-primary">Block</span>
            <RadioGroup
              aria-label="How much to block"
              orientation="horizontal"
              className="flex-row flex-wrap gap-4"
              value={v.coverage}
              onChange={(coverage) => form.setValue('coverage', coverage)}
            >
              <Radio value="whole">The whole day</Radio>
              <Radio value="range">A time range</Radio>
              <Radio value="slots">Specific hours</Radio>
            </RadioGroup>

            {v.coverage !== 'whole' && noSlots ? (
              <Notice>
                {activeDays.length > 1
                  ? 'No working hours in common. Block these days separately or block the whole day.'
                  : 'No working hours on this day.'}
              </Notice>
            ) : null}

            {v.coverage === 'range' && available.length ? (
              <div className="flex flex-wrap items-end gap-3">
                <Select
                  label="From"
                  size="sm"
                  className="w-36"
                  placeholder="Start"
                  selectedKey={available.some((s) => s.value === v.rangeStart) ? v.rangeStart : null}
                  onSelectionChange={(k) => form.setValue('rangeStart', k == null ? '' : String(k))}
                >
                  {available.map((s) => (
                    <SelectItem key={s.value} id={s.value} textValue={s.label}>
                      {s.label}
                    </SelectItem>
                  ))}
                </Select>
                <Select
                  label="Until"
                  size="sm"
                  className="w-36"
                  placeholder="End"
                  selectedKey={available.some((s) => s.value === v.rangeEnd) ? v.rangeEnd : null}
                  onSelectionChange={(k) => form.setValue('rangeEnd', k == null ? '' : String(k))}
                >
                  {available
                    .filter((s) => !v.rangeStart || s.value >= v.rangeStart)
                    .map((s) => (
                      <SelectItem key={s.value} id={s.value} textValue={endLabelFor(s.value)}>
                        {endLabelFor(s.value)}
                      </SelectItem>
                    ))}
                </Select>
                {chosen.length ? (
                  <Hint className="pb-2">
                    {chosen.length} hour{chosen.length === 1 ? '' : 's'} blocked
                  </Hint>
                ) : null}
              </div>
            ) : null}
            <ErrorText>{form.errors.range}</ErrorText>

            {v.coverage === 'slots' && available.length ? (
              <div className="flex flex-col gap-1.5">
                <div className="flex flex-wrap gap-1.5" role="group" aria-label="Hours">
                  {available.map((s) => {
                    const on = v.slots.includes(s.value);
                    return (
                      <ToggleChip
                        key={s.value}
                        selected={on}
                        onPress={() => form.setValue('slots', on ? v.slots.filter((x) => x !== s.value) : [...v.slots, s.value].sort())}
                      >
                        {s.label}
                      </ToggleChip>
                    );
                  })}
                </div>
                {chosen.length ? (
                  <Hint>
                    {chosen.length} hour{chosen.length === 1 ? '' : 's'} selected
                  </Hint>
                ) : null}
              </div>
            ) : null}
            <ErrorText>{form.errors.coverage}</ErrorText>
          </>
        );
      }}
    </FormDrawer>
  );
}

/* ------------------------------------------------------- psychiatry pricing */

/**
 * Psychiatry pricing: the old PsychiatryPricingModal (reached from the
 * hidden Doctors page) as a form drawer. Saving is off unless the
 * designation says Psychiatrist, as before. onSaved(answer).
 */
export function PricingForm({ isOpen, onClose, therapist, onSaved }) {
  const id = therapist?.id;
  const loaded = useLoader(loadPricing, isOpen && id ? id : null);
  const meta = loaded.data?.meta ?? null;
  const initialValues = useMemo(() => loaded.data?.values ?? { price15: '', price30: '', bundles: null }, [loaded.data]);
  const blocked = Boolean(meta && !meta.isPsychiatrist);
  return (
    <FormDrawer
      isOpen={isOpen}
      onClose={onClose}
      title="Psychiatry pricing"
      description={`${therapistName(therapist)} · 15-min and 30-min consultations only (no couple sessions), each followed by a 10-min break.`}
      initialValues={initialValues}
      onSubmit={async (v) => {
        const res = ok(await adminApi.savePsychiatryPricing(id, pricingBody(v)), 'Could not save pricing');
        return { ...res?.data, message: res?.message || res?.data?.message };
      }}
      onSaved={onSaved}
      submitLabel="Save pricing"
      isSubmitDisabled={!loaded.data || blocked}
    >
      {(form) => {
        if (loaded.error) return <ErrorText>{loaded.error.message || 'Could not load pricing'}</ErrorText>;
        if (!loaded.data || !Array.isArray(form.values.bundles)) return <LoadingFields />;
        const v = form.values;
        const setBundle = (i, patch) => form.setValue('bundles', v.bundles.map((b, j) => (j === i ? { ...b, ...patch } : b)));
        return (
          <>
            {blocked ? (
              <div className="rounded-xl bg-status-yellow-background px-3 py-2 text-body-regular text-status-yellow-text">
                This doctor’s designation is not Psychiatrist. Set it first (Edit profile), then save pricing.
              </div>
            ) : null}
            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
              <Input label="15-min consultation (₹)" type="number" inputMode="numeric" {...form.field('price15')} />
              <Input label="30-min consultation (₹)" type="number" inputMode="numeric" {...form.field('price30')} />
            </div>
            <FormSection title="Packages of 15-min consultations">
              {!meta?.configured && v.bundles.length ? <Hint>Suggested to start with. Edit or remove before saving.</Hint> : null}
              {v.bundles.length === 0 ? <Hint>No packages: singles only.</Hint> : null}
              <ul className="flex flex-col gap-2">
                {v.bundles.map((b, i) => (
                  <li key={i} className="flex flex-wrap items-end gap-2 rounded-xl border border-border-button-default px-3 py-2">
                    <Input
                      aria-label="Consultations in package"
                      label="Consultations"
                      type="number"
                      className="w-28"
                      value={String(b.sessions ?? '')}
                      onChange={(x) => setBundle(i, { sessions: x })}
                    />
                    <Input
                      aria-label="Package price"
                      label="Price (₹)"
                      type="number"
                      className="w-32"
                      value={String(b.price ?? '')}
                      onChange={(x) => setBundle(i, { price: x })}
                    />
                    <Hint className="pb-2.5">{bundleNote(v, b)}</Hint>
                    <IconButton
                      icon={RiDeleteBinLine}
                      size="small"
                      aria-label="Remove package"
                      className="ml-auto mb-1"
                      onClick={() => form.setValue('bundles', v.bundles.filter((_, j) => j !== i))}
                    />
                  </li>
                ))}
              </ul>
              <Button
                type="button"
                variant="ghost"
                size="xs"
                leadingIcon={RiAddLine}
                className="self-start"
                onClick={() => form.setValue('bundles', [...v.bundles, nextBundle(v)])}
              >
                Add package
              </Button>
            </FormSection>
            {meta?.otherActivePackages > 0 ? (
              <Hint>
                {meta.otherActivePackages} therapy package(s) (individual / couple) are still switched on for this doctor. Saving switches them
                off. Clients who already bought one keep it.
              </Hint>
            ) : null}
          </>
        );
      }}
    </FormDrawer>
  );
}
