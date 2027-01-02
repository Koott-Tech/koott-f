'use client';

import { useEffect, useId, useRef } from 'react';
import { RiAddLine, RiArrowUpLine, RiCloseLine, RiDeleteBinLine } from '@remixicon/react';
import { Button } from '@/components/board/base/buttons/button';
import { IconButton } from '@/components/board/base/buttons/icon-button';
import { Checkbox } from '@/components/board/base/checkbox/checkbox';
import { Input } from '@/components/board/base/input/input';
import { Select, SelectItem } from '@/components/board/base/select/select';
import { Textarea } from '@/components/board/base/textarea/textarea';
import { ErrorText, FormSection, Hint, UploadField } from '@/components/admin/bookings/forms/fields';
import { DEGREE_OPTIONS, IMAGE_TYPES, IMAGE_TYPE_MESSAGE, KIND_OPTIONS, MEDIA_TYPES, MODE_OPTIONS, ROLE_OPTIONS, newRow } from './profileDetails';

/** A picture: what is stored, Replace and Remove. A refused upload keeps the one that was there. */
function ImageField({ label, value, onChange, onUploadingChange, upload, hint, error }) {
  return (
    <div className="flex flex-col gap-2">
      {value ? (
        <img src={value} alt={`${label} preview`} className="rounded-lg border border-border-button-default object-cover" style={{ width: 128, height: 128 }} />
      ) : null}
      <div className="flex flex-wrap items-end gap-2">
        <UploadField
          label={label}
          upload={upload}
          accept={IMAGE_TYPES.join(',')}
          types={IMAGE_TYPES}
          typesMessage={IMAGE_TYPE_MESSAGE}
          showFiles={false}
          value={value ? { url: value } : null}
          onChange={(file) => file && onChange(file.url)}
          onUploadingChange={onUploadingChange}
          buttonLabel={value ? 'Replace image' : 'Choose image'}
          hint={hint}
          error={error}
        />
        {value ? (
          <Button type="button" variant="secondary" size="small" aria-label={`Remove ${label.toLowerCase()}`} onClick={() => onChange('')}>
            Remove
          </Button>
        ) : null}
      </div>
    </div>
  );
}

/** Ticks for a list. A stored value that is no option is offered too, so it is seen and can be taken off. */
function Choices({ label, options, value, onChange, hint, error }) {
  const id = useId();
  const all = [...options, ...value.filter((v) => !options.some((o) => o.value === v)).map((v) => ({ value: v, label: v }))];
  return (
    <div role="group" aria-labelledby={id} className="flex flex-col gap-1.5">
      <p id={id} className="text-body-2-medium text-text-primary">{label}</p>
      <div className="flex flex-wrap gap-x-4 gap-y-2">
        {all.map((o) => (
          <Checkbox key={o.value} isSelected={value.includes(o.value)} onChange={(on) => onChange(on ? [...value, o.value] : value.filter((v) => v !== o.value))}>
            {o.label}
          </Checkbox>
        ))}
      </div>
      <Hint>{hint}</Hint>
      <ErrorText>{error}</ErrorText>
    </div>
  );
}

/** The concerns in the order the profile shows them. */
function Concerns({ value, options, onChange, error }) {
  const id = useId();
  const labelOf = (v) => options.find((o) => o.value === v)?.label || v;
  const left = options.filter((o) => !value.includes(o.value));
  return (
    <div role="group" aria-labelledby={id} className="flex flex-col gap-1.5">
      <p id={id} className="text-body-2-medium text-text-primary">Concerns</p>
      <ol className="flex flex-col gap-1">
        {value.map((v, i) => (
          <li key={v} className="flex items-center gap-1 rounded-lg border border-border-button-default px-2.5 py-1 text-body-2-regular text-text-primary">
            <span className="min-w-0 flex-1">{labelOf(v)}</span>
            {i ? (
              <IconButton icon={RiArrowUpLine} size="small" type="button" aria-label={`Move ${labelOf(v)} up`} onClick={() => onChange([...value.slice(0, i - 1), v, value[i - 1], ...value.slice(i + 1)])} />
            ) : null}
            <IconButton icon={RiCloseLine} size="small" type="button" aria-label={`Remove ${labelOf(v)}`} onClick={() => onChange(value.filter((x) => x !== v))} />
          </li>
        ))}
      </ol>
      {left.length ? (
        <Select aria-label="Add a concern" placeholder="Add a concern" selectedKey={null} onSelectionChange={(k) => k != null && onChange([...value, String(k)])}>
          {left.map((o) => <SelectItem key={o.value} id={o.value} textValue={o.label}>{o.label}</SelectItem>)}
        </Select>
      ) : null}
      <Hint>The most important first. Also decides which filters find this therapist.</Hint>
      <ErrorText>{error}</ErrorText>
    </div>
  );
}

const Row = ({ row, onSet, children }) => children(row, (field, value) => onSet(row.key, field, value));

/** Rows that can be added, changed and taken off. children(row, set, n) draws one. */
function Rows({ form, name, title, description, addLabel, itemLabel, children }) {
  const rows = form.values[name];
  // An upload answers later: it changes the rows as they are then.
  const latest = useRef(rows);
  useEffect(() => { latest.current = rows; });
  const put = (next) => { latest.current = next; form.setValue(name, next); };
  const set = (key, field, value) => put(latest.current.map((r) => (r.key === key ? { ...r, [field]: value } : r)));
  return (
    <FormSection title={title} description={description}>
      {rows.length ? (
        <ul className="flex flex-col gap-3">
          {rows.map((row, i) => (
            <li key={row.key} className="flex flex-col gap-3 rounded-xl border border-border-button-default p-3">
              <div className="flex items-center justify-between">
                <p className="text-body-2-medium text-text-primary">{itemLabel} {i + 1}</p>
                <IconButton icon={RiDeleteBinLine} size="small" type="button" aria-label={`Remove ${itemLabel.toLowerCase()} ${i + 1}`} onClick={() => put(latest.current.filter((r) => r.key !== row.key))} />
              </div>
              <Row row={row} onSet={set}>{children}</Row>
            </li>
          ))}
        </ul>
      ) : null}
      <ErrorText>{form.errors[name]}</ErrorText>
      <Button type="button" variant="ghost" size="xs" leadingIcon={RiAddLine} className="self-start" onClick={() => put([...rows, newRow(name, rows)])}>
        {addLabel}
      </Button>
    </FormSection>
  );
}

const optionsOf = (tags, kind) => (tags?.[kind] || []).filter((o) => o.isActive !== false).map((o) => ({ value: o.value, label: o.label }));
/** A therapist's languages are stored as their labels. */
const languageOptions = (tags) => optionsOf(tags, 'language').map((o) => ({ value: o.label, label: o.label }));

/** The photo, first in the form. `uploadImage`: another upload call than staff's (a therapist's own). */
export function PhotoFields({ form, onUploadingChange, uploadImage }) {
  if (!form.values.details?.names.includes('cover_image_url')) return null;
  return (
    <FormSection title="Photo">
      <ImageField
        label="Photo"
        value={form.values.cover_image_url}
        onChange={(url) => form.setValue('cover_image_url', url)}
        onUploadingChange={onUploadingChange}
        upload={uploadImage}
        hint="JPEG, PNG, WebP or GIF, up to 15 MB. Shown on the card, the profile and the dashboards."
        error={form.errors.cover_image_url}
      />
    </FormSection>
  );
}

/** Everything else of the public profile. `tags`: koott-b's lists (GET /admin/tags), null when not read. */
export function ProfileDetails({ form, tags, onUploadingChange, uploadImage }) {
  const v = form.values;
  const has = (...names) => names.some((name) => v.details?.names.includes(name));
  const input = (name, label, more) => (has(name) ? <Input label={label} autoComplete="off" {...more} {...form.field(name)} /> : null);
  const choices = (name, label, options, hint) => (v[name] ? <Choices label={label} options={options} value={v[name]} onChange={(next) => form.setValue(name, next)} hint={hint} error={form.errors[name]} /> : null);
  const image = (row, set) => <ImageField label="Picture" value={row.thumb} onChange={(url) => set('thumb', url)} onUploadingChange={onUploadingChange} upload={uploadImage} />;
  if (!v.details?.names.length) return null;
  return (
    <>
      {has('intro_video_url', 'intro_video_thumb') ? (
        <FormSection title="Intro video">
          {input('intro_video_url', 'Intro video link', { type: 'url', placeholder: 'https://youtu.be/...' })}
          {has('intro_video_thumb') ? (
            <ImageField
              label="Intro video picture"
              value={v.intro_video_thumb}
              onChange={(url) => form.setValue('intro_video_thumb', url)}
              onUploadingChange={onUploadingChange}
              upload={uploadImage}
              hint="Without one, their photo is used."
              error={form.errors.intro_video_thumb}
            />
          ) : null}
        </FormSection>
      ) : null}
      {has('profile_videos') ? (
        <Rows form={form} name="profile_videos" title="Videos" addLabel="Add video" itemLabel="Video">
          {(row, set) => (
            <>
              <Input label="Title" autoComplete="off" value={row.title} onChange={(x) => set('title', x)} />
              <Input label="Video link" type="url" autoComplete="off" value={row.url} onChange={(x) => set('url', x)} />
              {image(row, set)}
            </>
          )}
        </Rows>
      ) : null}
      {has('profile_media') ? (
        <Rows form={form} name="profile_media" title="Writing and media" addLabel="Add item" itemLabel="Item">
          {(row, set) => (
            <>
              <Select label="Type" selectedKey={row.type} onSelectionChange={(k) => k != null && set('type', String(k))}>
                {MEDIA_TYPES.map((t) => <SelectItem key={t.value} id={t.value} textValue={t.label}>{t.label}</SelectItem>)}
              </Select>
              <Input label="Title" autoComplete="off" value={row.title} onChange={(x) => set('title', x)} />
              <Input label="Small print" autoComplete="off" placeholder="5 min read · Oct 2026" value={row.meta} onChange={(x) => set('meta', x)} />
              <Input label="Link" type="url" autoComplete="off" value={row.url} onChange={(x) => set('url', x)} />
              {image(row, set)}
            </>
          )}
        </Rows>
      ) : null}
      {has('languages', 'session_modes', 'therapy_kinds', 'therapy_methods', 'concerns', 'card_tags') ? (
        <FormSection title="Sessions and concerns">
          {choices('languages', 'Languages', languageOptions(tags))}
          {choices('session_modes', 'Ways to meet', MODE_OPTIONS)}
          {choices('therapy_kinds', 'Kinds of therapy', KIND_OPTIONS)}
          {choices('therapy_methods', 'Therapy methods', optionsOf(tags, 'method'))}
          {has('concerns') ? <Concerns value={v.concerns} options={optionsOf(tags, 'expertise')} onChange={(next) => form.setValue('concerns', next)} error={form.errors.concerns} /> : null}
          {input('card_tags', 'Card tags', { placeholder: 'Clinical Psychologist, Couples Therapist', hint: 'Up to 3, with commas between them.' })}
        </FormSection>
      ) : null}
      {has('approaches') ? (
        <Rows form={form} name="approaches" title="Approaches" addLabel="Add approach" itemLabel="Approach">
          {(row, set) => (
            <>
              <Input label="Name" autoComplete="off" value={row.title} onChange={(x) => set('title', x)} />
              <Input label="Short note" autoComplete="off" value={row.note} onChange={(x) => set('note', x)} />
            </>
          )}
        </Rows>
      ) : null}
      {has('registration_number', 'ug_college', 'pg_college', 'mphil_college', 'phd_college', 'qualifications') ? (
        <FormSection title="Training" description="Write a degree as: degree – college.">
          {input('registration_number', 'Registration number')}
          {input('phd_college', 'Doctorate')}
          {input('mphil_college', 'M.Phil')}
          {input('pg_college', 'Post-graduation')}
          {input('ug_college', 'Graduation')}
          {choices('roles', 'Roles, for the filter', ROLE_OPTIONS)}
          {choices('degrees', 'Degrees, for the filter', DEGREE_OPTIONS)}
        </FormSection>
      ) : null}
      {has('faq_question_1', 'faq_question_2', 'faq_question_3') ? (
        <FormSection title="Questions and answers">
          {[1, 2, 3].filter((n) => has(`faq_question_${n}`)).map((n) => (
            <div key={n} className="flex flex-col gap-3">
              <Input label={`Question ${n}`} autoComplete="off" {...form.field(`faq_question_${n}`)} />
              <Textarea label={`Answer ${n}`} rows={2} {...form.field(`faq_answer_${n}`)} />
            </div>
          ))}
        </FormSection>
      ) : null}
      {has('office_address', 'office_maps_url') ? (
        <FormSection title="Clinic" description="For sessions in person.">
          {input('office_address', 'Clinic address')}
          {input('office_maps_url', 'Map link', { type: 'url' })}
        </FormSection>
      ) : null}
      {has('seo_title', 'seo_description') ? (
        <FormSection title="Google search">
          {input('seo_title', 'Search title')}
          {has('seo_description') ? <Textarea label="Search description" rows={2} {...form.field('seo_description')} /> : null}
        </FormSection>
      ) : null}
    </>
  );
}
