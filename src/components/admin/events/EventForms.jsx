'use client';

import { useMemo } from 'react';
import { Input } from '@/components/board/base/input/input';
import { FormDrawer } from '@/components/admin/kit';
import { Notice, SelectField } from '@/components/admin/bookings/forms/fields';
import { useTherapistList } from '@/components/admin/bookings/useTherapistOptions';
import { editBody, editValues, registerBody, registrationsApi, validateEdit, validateRegister } from './eventsData';

/** Edit a registration: name, email, phone and the event (PUT /admin/event-registrations/:id). */
export function EditRegistrationForm({ registration: r, events = [], onClose, onSaved }) {
  const initialValues = useMemo(() => editValues(r), [r]);
  const options = useMemo(() => {
    const list = events.map(({ value, label }) => ({ value, label }));
    if (r?.event_slug && !list.some((o) => o.value === r.event_slug)) list.unshift({ value: r.event_slug, label: r.event_title || r.event_slug });
    return list;
  }, [events, r]);
  return (
    <FormDrawer
      isOpen={Boolean(r)}
      onClose={onClose}
      title="Edit registration"
      description={r ? [r.full_name, r.event_title].filter(Boolean).join(' · ') : undefined}
      initialValues={initialValues}
      validate={validateEdit}
      onSubmit={async (v) => {
        const body = editBody(v, options);
        await registrationsApi.update(r.id, body);
        return body;
      }}
      onSaved={onSaved}
    >
      {(form) => (
        <>
          <Input label="Full name" isRequired autoComplete="off" {...form.field('full_name')} />
          <Input label="Email" type="email" isRequired autoComplete="off" {...form.field('email')} />
          <div className="grid grid-cols-[6rem_1fr] gap-3">
            <Input label="Code" autoComplete="off" placeholder="+91" {...form.field('country_code')} />
            <Input label="Phone" type="tel" autoComplete="off" {...form.field('phone')} />
          </div>
          <SelectField
            label="Event"
            isRequired
            value={form.values.event_slug}
            onChange={(x) => form.setValue('event_slug', x)}
            options={options}
            error={form.errors.event_slug}
          />
        </>
      )}
    </FormDrawer>
  );
}

const EMPTY = Object.freeze({ event_slug: '', therapist_id: '' });

/**
 * Register an in-house therapist for an event (POST
 * /admin/event-registrations). Mount it only while open: it loads the
 * therapist list (cached 5 minutes, shared with Bookings).
 */
export function RegisterTherapistForm({ isOpen, events = [], onClose, onSaved }) {
  const { options: therapists, status } = useTherapistList();
  const eventList = useMemo(() => events.map(({ value, label }) => ({ value, label })), [events]);
  const therapistList = useMemo(
    () => therapists.map((t) => ({ value: t.value, label: t.email ? `${t.label} (${t.email})` : t.label })),
    [therapists],
  );
  return (
    <FormDrawer
      isOpen={isOpen}
      onClose={onClose}
      title="Register a therapist"
      description="Add an in-house therapist to an event."
      initialValues={EMPTY}
      validate={(v) => validateRegister(v, therapists)}
      onSubmit={async (v) => {
        const body = registerBody(v, eventList, therapists);
        if (!body) throw new Error('Pick both an event and a therapist.');
        const res = await registrationsApi.create(body);
        return { ...res, body };
      }}
      onSaved={onSaved}
      submitLabel="Register"
      pendingLabel="Registering…"
    >
      {(form) => (
        <>
          <Notice>They get the registration email with the join details, as if they had signed up on the event page.</Notice>
          <SelectField
            label="Event"
            isRequired
            value={form.values.event_slug}
            onChange={(x) => form.setValue('event_slug', x)}
            options={eventList}
            placeholder="Choose the event"
            error={form.errors.event_slug}
          />
          <SelectField
            label="Therapist"
            isRequired
            value={form.values.therapist_id}
            onChange={(x) => form.setValue('therapist_id', x)}
            options={therapistList}
            placeholder={status === 'loading' ? 'Loading therapists…' : 'Choose the therapist'}
            isDisabled={status === 'loading'}
            error={form.errors.therapist_id || (status === 'error' ? 'Couldn’t load the therapists. Close this and try again.' : null)}
          />
        </>
      )}
    </FormDrawer>
  );
}
