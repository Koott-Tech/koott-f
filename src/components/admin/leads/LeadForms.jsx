'use client';

import { useMemo } from 'react';
import { ComboBox, ComboBoxItem } from '@/components/board/base/combobox/combobox';
import { Input } from '@/components/board/base/input/input';
import { Textarea } from '@/components/board/base/textarea/textarea';
import { FormDrawer } from '@/components/admin/kit';
import { DateField, ErrorText, FormSection, Hint, SelectField, TimeSelects } from '@/components/admin/bookings/forms/fields';
import { usePeople } from '@/components/tasks/taskUi';
import { tasksApi } from '@/lib/api/staff';
import { MANUAL_SOURCES, SOURCE_LABEL, joinIst, leadName, splitIst } from './leadFormat';

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

/**
 * PeoplePicker: type to find a staff member (GET /api/tasks/people, loaded
 * once per page, as the old AssigneePicker). value / onChange: a people key,
 * 'user:<id>' or 'psychologist:<id>'. Picking nothing leaves the value as it is.
 * filter(person) (optional) keeps only some people (the Blog calendar's
 * therapists).
 */
export function PeoplePicker({ label, value, onChange, meKey, isDisabled, error, hint, placeholder = 'Search people', filter, 'aria-label': ariaLabel }) {
  const { people, error: loadError, loaded } = usePeople();
  const items = useMemo(
    () =>
      (filter ? people.filter(filter) : people).map((p) => ({
        id: p.key,
        label: p.key === meKey ? `${p.name} (me)` : p.name,
        sub: [p.roleLabel, ...(p.teams || []).map((t) => t.name)].filter(Boolean).join(' · '),
      })),
    [people, meKey, filter],
  );
  return (
    <div className="flex flex-col gap-1">
      <ComboBox
        label={label}
        aria-label={ariaLabel}
        placeholder={!loaded && !loadError ? 'Loading people…' : placeholder}
        isDisabled={isDisabled}
        isInvalid={Boolean(error)}
        hint={error ? undefined : hint}
        defaultItems={items}
        selectedKey={value || null}
        onSelectionChange={(key) => {
          if (key != null && String(key) !== value) onChange?.(String(key));
        }}
        emptyMessage={loadError ? 'Couldn’t load people.' : 'Nobody matches'}
      >
        {(item) => (
          <ComboBoxItem id={item.id} textValue={`${item.label} ${item.sub}`}>
            <span className="flex min-w-0 flex-col">
              <span className="truncate">{item.label}</span>
              {item.sub ? <span className="truncate text-caption-1-regular text-text-secondary">{item.sub}</span> : null}
            </span>
          </ComboBoxItem>
        )}
      </ComboBox>
      <ErrorText>{error}</ErrorText>
    </div>
  );
}

/* ------------------------------------------------------------ lead form */

/** The form's values: empty for a new lead, else the lead's (follow-up in India time). */
export function leadFormValues(lead) {
  if (!lead) return { name: '', phone: '', email: '', source: 'phone', notes: '' };
  const { date, time } = splitIst(lead.next_follow_up_at);
  return {
    name: lead.name || '',
    phone: lead.phone || '',
    email: lead.email || '',
    notes: lead.notes || '',
    followDate: date,
    followTime: time,
  };
}

export function validateLead(v) {
  const email = String(v.email || '').trim();
  const any = [v.name, v.phone, email].some((x) => String(x || '').trim());
  return {
    name: any ? null : 'Add a name, phone or email.',
    email: email && !EMAIL_RE.test(email) ? 'Enter a valid email.' : null,
  };
}

/**
 * The POST /api/leads body (new) or the PATCH body (edit): only the fields
 * that changed are sent on an edit.
 */
export function leadBody(v, lead) {
  const trim = (x) => String(x ?? '').trim();
  if (!lead) {
    return { name: trim(v.name), phone: trim(v.phone), email: trim(v.email), source: v.source || 'manual', notes: trim(v.notes) };
  }
  const out = {};
  for (const f of ['name', 'phone', 'email', 'notes']) {
    if (trim(v[f]) !== trim(lead[f])) out[f] = trim(v[f]);
  }
  const was = splitIst(lead.next_follow_up_at);
  if ((v.followDate || '') !== was.date || (v.followDate && (v.followTime || '') !== was.time)) {
    out.next_follow_up_at = joinIst(v.followDate, v.followTime);
  }
  return out;
}

/**
 * LeadForm: Add lead (lead = null) or Edit lead, as a form drawer (was the
 * old "Add a lead" modal and the panel's Save details).
 * onSubmit(body) does the request and returns the saved lead; onSaved(lead).
 */
export function LeadForm({ isOpen, onClose, lead = null, onSubmit, onSaved }) {
  const isNew = !lead;
  const initialValues = useMemo(() => leadFormValues(lead), [lead]);
  return (
    <FormDrawer
      isOpen={isOpen}
      onClose={onClose}
      title={isNew ? 'Add a lead' : 'Edit lead'}
      description={isNew ? 'Someone who called, messaged or was referred.' : leadName(lead)}
      initialValues={initialValues}
      validate={validateLead}
      onSubmit={async (v) => {
        const body = leadBody(v, lead);
        if (!isNew && !Object.keys(body).length) return lead;
        return onSubmit(body);
      }}
      onSaved={onSaved}
      submitLabel={isNew ? 'Add lead' : 'Save details'}
      pendingLabel={isNew ? 'Adding…' : 'Saving…'}
    >
      {(form) => (
        <>
          <FormSection title="Contact">
            <Input label="Name" autoComplete="off" {...form.field('name')} />
            <Input label="Phone" type="tel" autoComplete="off" {...form.field('phone')} />
            <Input label="Email" type="email" autoComplete="off" {...form.field('email')} />
            {isNew ? (
              <SelectField
                label="Source"
                value={form.values.source}
                onChange={(s) => form.setValue('source', s || 'manual')}
                options={MANUAL_SOURCES.map((s) => ({ value: s, label: SOURCE_LABEL[s] }))}
              />
            ) : null}
          </FormSection>
          {!isNew ? (
            <FormSection title="Next follow-up" description="India time. Clear the date for no follow-up.">
              <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                <DateField label="Date" value={form.values.followDate} onChange={(d) => form.setValue('followDate', d)} />
                <TimeSelects label="Time" value={form.values.followTime} onChange={(t) => form.setValue('followTime', t)} />
              </div>
            </FormSection>
          ) : null}
          <FormSection title="Notes">
            <Textarea
              aria-label="Notes"
              rows={4}
              maxLength={5000}
              placeholder="What they asked for, when to call back. No clinical details."
              {...form.field('notes')}
            />
          </FormSection>
        </>
      )}
    </FormDrawer>
  );
}

/* ------------------------------------------------------------ task form */

const PRIORITY_OPTIONS = [
  { value: 'urgent', label: 'Urgent' },
  { value: 'high', label: 'High' },
  { value: 'normal', label: 'Normal' },
  { value: 'low', label: 'Low' },
];

/** POST /api/tasks body for a task about a lead (the old panel's "+ Task"). */
export function leadTaskBody(v, lead) {
  const [type, id] = String(v.assignee || '').split(':');
  return {
    title: String(v.title || '').trim(),
    assignee_type: type,
    assignee_id: id,
    deadline: v.deadline ? new Date(`${v.deadline}T18:00:00+05:30`).toISOString() : null,
    deadline_has_time: false,
    priority: v.priority || 'normal',
    details: String(v.details || '').trim() || undefined,
    link_type: 'lead',
    link_id: lead.id,
    link_label: lead.name || 'Lead',
  };
}

/** LeadTaskForm: "Task about this lead", as a form drawer over the lead drawer. */
export function LeadTaskForm({ isOpen, onClose, lead, meKey, onSaved }) {
  const initialValues = useMemo(
    () => ({ title: `Call back ${lead?.name || 'lead'}`, assignee: meKey || '', deadline: '', priority: 'normal', details: '' }),
    [lead, meKey],
  );
  return (
    <FormDrawer
      isOpen={isOpen}
      onClose={onClose}
      title="Task about this lead"
      description={lead ? leadName(lead) : undefined}
      initialValues={initialValues}
      validate={(v) => ({
        title: String(v.title || '').trim() ? null : 'Write what needs doing.',
        assignee: v.assignee ? null : 'Pick who it is for.',
      })}
      onSubmit={async (v) => (await tasksApi.create(leadTaskBody(v, lead)))?.task ?? null}
      onSaved={onSaved}
      submitLabel="Create task"
      pendingLabel="Creating…"
    >
      {(form) => (
        <>
          <Input label="Task" isRequired autoComplete="off" maxLength={300} {...form.field('title')} />
          <PeoplePicker
            label="For"
            value={form.values.assignee}
            onChange={(k) => form.setValue('assignee', k)}
            meKey={meKey}
            error={form.errors.assignee}
          />
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            <DateField label="Deadline" value={form.values.deadline} onChange={(d) => form.setValue('deadline', d)} hint="Optional" />
            <SelectField
              label="Priority"
              value={form.values.priority}
              onChange={(p) => form.setValue('priority', p || 'normal')}
              options={PRIORITY_OPTIONS}
            />
          </div>
          <Textarea aria-label="Details" rows={3} placeholder="Details (no clinical information)" {...form.field('details')} />
          <Hint>The task links back to this lead.</Hint>
        </>
      )}
    </FormDrawer>
  );
}
