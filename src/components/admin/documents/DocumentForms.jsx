'use client';

import { useId, useMemo, useRef } from 'react';
import { RiAttachment2, RiCloseLine } from '@remixicon/react';
import { Button } from '@/components/board/base/buttons/button';
import { Input } from '@/components/board/base/input/input';
import { Label } from '@/components/board/base/input/label';
import { FormDrawer } from '@/components/admin/kit';
import { DateField, ErrorText, Hint, SelectField } from '@/components/admin/bookings/forms/fields';
import { PersonPicker } from '@/components/admin/teams/TeamForms';
import { documentsApi } from '@/lib/api/staff';
import { ACCEPT, KINDS, NEW_DOCUMENT, createFields, editBody, editValues, validateDocument } from './documentsData';

/** Pick one file to send with the form (it uploads on Save, not on pick). */
function FilePicker({ value, onChange, error }) {
  const id = useId();
  const input = useRef(null);
  return (
    <div role="group" aria-labelledby={id} className="flex flex-col gap-1.5">
      <Label id={id}>File</Label>
      {value ? (
        <div className="flex min-w-0 items-center justify-between gap-2 rounded-lg border border-border-button-default px-2.5 py-1.5 text-caption-1-regular text-text-primary">
          <span className="truncate" title={value.name}>
            {value.name}
          </span>
          <button
            type="button"
            aria-label={`Remove ${value.name}`}
            className="rounded-md p-0.5 text-foreground-icon-secondary hover:bg-background-primary-hover"
            onClick={() => onChange(null)}
          >
            <RiCloseLine className="size-4" aria-hidden />
          </button>
        </div>
      ) : (
        <div>
          <Button type="button" variant="secondary" size="small" leadingIcon={RiAttachment2} onClick={() => input.current?.click()}>
            Choose file
          </Button>
        </div>
      )}
      <input
        ref={input}
        type="file"
        accept={ACCEPT}
        aria-label="File"
        className="hidden"
        onChange={(e) => {
          const file = e.target.files?.[0] || null;
          e.target.value = '';
          if (file) onChange(file);
        }}
      />
      {error ? <ErrorText>{error}</ErrorText> : <Hint>PDF, Word or an image, up to 15 MB. Stored privately; opened through a 5-minute link.</Hint>}
    </div>
  );
}

/**
 * Add a document: whose (HR / Admin only; yourself by default), name, kind,
 * expiry and an optional file → POST /documents (multipart). Anyone else
 * adds to their own documents.
 */
export function AddDocumentForm({ isOpen, onClose, onSaved, manage, meKey, people = [], peopleLoading }) {
  const initialValues = useMemo(() => ({ ...NEW_DOCUMENT, person: manage ? meKey : '' }), [manage, meKey]);
  const pickable = useMemo(
    () => (people || []).map((p) => (p.key === meKey ? { ...p, name: `${p.name} (me)` } : p)),
    [people, meKey],
  );
  return (
    <FormDrawer
      isOpen={isOpen}
      onClose={onClose}
      title="Add a document"
      description="30 days before it expires, the person and HR get a “Renew the document” task."
      initialValues={initialValues}
      validate={validateDocument}
      onSubmit={(v) => documentsApi.create(createFields(v, { manage, meKey }), v.file || undefined)}
      onSaved={onSaved}
      submitLabel="Save"
    >
      {(form) => (
        <>
          {manage ? (
            <PersonPicker
              label="Whose document"
              people={pickable}
              isLoading={peopleLoading}
              value={form.values.person || meKey}
              onChange={(k) => form.setValue('person', k || meKey)}
            />
          ) : null}
          <Input label="Name" isRequired autoComplete="off" placeholder="e.g. RCI licence" {...form.field('title')} />
          <SelectField label="Kind" value={form.values.kind} onChange={(v) => form.setValue('kind', v || 'other')} options={KINDS} />
          <DateField label="Expires on" hint="Optional" value={form.values.expires_on} onChange={(v) => form.setValue('expires_on', v)} />
          <FilePicker value={form.values.file} onChange={(f) => form.setValue('file', f)} error={form.errors.file} />
        </>
      )}
    </FormDrawer>
  );
}

/** Edit a document: name, kind, expiry → PATCH /documents/:id. Clearing the date removes the expiry. */
export function EditDocumentForm({ document: d, onClose, onSaved }) {
  const initialValues = useMemo(() => editValues(d), [d]);
  return (
    <FormDrawer
      isOpen={Boolean(d)}
      onClose={onClose}
      title="Edit document"
      description={d ? [d.title, d.personName].filter(Boolean).join(' · ') : undefined}
      initialValues={initialValues}
      validate={(v) => ({ title: String(v.title || '').trim() ? null : 'Give the document a name.' })}
      onSubmit={(v) => documentsApi.update(d.id, editBody(v))}
      onSaved={onSaved}
    >
      {(form) => (
        <>
          <Input label="Name" isRequired autoComplete="off" {...form.field('title')} />
          <SelectField label="Kind" value={form.values.kind} onChange={(v) => form.setValue('kind', v || 'other')} options={KINDS} />
          <DateField
            label="Expires on"
            hint="Clear it for a document that doesn’t expire."
            value={form.values.expires_on}
            onChange={(v) => form.setValue('expires_on', v)}
          />
          {form.values.expires_on ? (
            <div>
              <Button variant="secondary" size="small" onClick={() => form.setValue('expires_on', '')}>
                Clear the expiry date
              </Button>
            </div>
          ) : null}
        </>
      )}
    </FormDrawer>
  );
}
