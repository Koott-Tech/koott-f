'use client';

import ImageField from './ImageField';
import { AddButton, Choice, ItemCard, LongText, Note, SectionHeading, TextInput } from './fields';

/**
 * One section's editor (story 16.3c), drawn from its description in the
 * builder's sections file (betterParenting/builder/sections.js,
 * assessmentPages/builder/sections.js), so each builder keeps its own words:
 *
 *   { title, add: { label, at: 'header' | 'end' }, fields: [field], intro,
 *     list: { key, row, level, removable, max, fullNotes, fields: [field] } }
 *
 * A field: { kind, key, label, … } with kind
 *   text   { type, placeholder, help, maxLength }
 *   long   { rows, placeholder, help }
 *   image  { imageType } (a list row's may be a function of its index)
 *   select { options: [{ value, label }] } (a list row's: { value || '' })
 *   number-select  the old parseInt(…) || 0 select over `options`
 *   position       a video's place in the carousel: Auto (none) or 0–4
 *   link   an info card's CTA link, written to ctaLink and link both
 *   note   { text }
 *
 * `draft` is usePageDraft's { form, change, add, update, remove }; `slug` is
 * what an upload is filed under.
 */

const POSITION_OPTIONS = [{ value: '', label: 'Auto' }, ...[0, 1, 2, 3, 4].map((p) => ({ value: p, label: String(p) }))];

function FormField({ field, form, change, slug }) {
  const value = form[field.key];
  switch (field.kind) {
    case 'text':
      return (
        <TextInput
          label={field.label}
          type={field.type}
          value={value}
          onChange={(v) => change(field.key, v)}
          placeholder={field.placeholder}
          help={field.help}
          maxLength={field.maxLength}
        />
      );
    case 'long':
      return <LongText label={field.label} rows={field.rows} value={value} onChange={(v) => change(field.key, v)} placeholder={field.placeholder} help={field.help} />;
    case 'image':
      return <ImageField currentImageUrl={value || ''} onImageUpload={(url) => change(field.key, url)} imageType={field.imageType} slug={slug} label={field.label} />;
    case 'number-select':
      return <Choice label={field.label} value={value} options={field.options} onChange={(v) => change(field.key, parseInt(v, 10) || 0)} />;
    case 'note':
      return <Note>{field.text}</Note>;
    default:
      return null;
  }
}

function RowField({ field, item, index, set, slug }) {
  const value = item[field.key];
  switch (field.kind) {
    case 'text':
      return <TextInput label={field.label} type={field.type} value={value} onChange={(v) => set(field.key, v)} placeholder={field.placeholder} />;
    case 'long':
      return <LongText label={field.label} rows={field.rows} value={value} onChange={(v) => set(field.key, v)} />;
    case 'image': {
      const imageType = typeof field.imageType === 'function' ? field.imageType(index) : field.imageType;
      return <ImageField currentImageUrl={value || ''} onImageUpload={(url) => set(field.key, url)} imageType={imageType} slug={slug} label={field.label} />;
    }
    case 'select':
      return <Choice label={field.label} value={value || ''} options={field.options} onChange={(v) => set(field.key, v)} />;
    case 'position':
      return (
        <Choice
          label={field.label}
          value={value ?? ''}
          options={POSITION_OPTIONS}
          help={field.help}
          onChange={(v) => set(field.key, v === '' ? undefined : parseInt(v, 10))}
        />
      );
    case 'link':
      return (
        <TextInput
          label={field.label}
          value={item.ctaLink || item.link || ''}
          placeholder={field.placeholder}
          help={field.help}
          onChange={(v) => {
            set('ctaLink', v);
            set('link', v);
          }}
        />
      );
    default:
      return null;
  }
}

export default function SectionEditor({ section, draft, slug }) {
  const { form, change, add, update, remove } = draft;
  const { list } = section;
  const addButton = section.add ? <AddButton onPress={() => add(list.key)}>{section.add.label}</AddButton> : null;
  const rows = list ? form[list.key] || [] : [];
  const shown = list?.max ? rows.slice(0, list.max) : rows;
  const full = Boolean(list?.max) && rows.length >= list.max;

  return (
    <div className="flex flex-col gap-4">
      <SectionHeading title={section.title} action={section.add?.at === 'header' ? addButton : null} />
      {(section.fields || []).map((field) => (
        <FormField key={field.key || field.text} field={field} form={form} change={change} slug={form.slug} />
      ))}
      {section.intro ? <Note>{section.intro}</Note> : null}
      {list ? (
        <div className="flex flex-col gap-3">
          {shown.map((item, index) => {
            const title = list.row ? `${list.row} ${index + 1}` : null;
            return (
              <ItemCard key={index} title={title} level={list.level} onRemove={list.removable ? () => remove(list.key, index) : undefined}>
                {list.fields.map((field) => (
                  <RowField
                    key={field.key || field.label}
                    field={field}
                    item={item}
                    index={index}
                    slug={slug ?? form.slug}
                    set={(itemField, value) => update(list.key, index, itemField, value)}
                  />
                ))}
              </ItemCard>
            );
          })}
        </div>
      ) : null}
      {full ? (list.fullNotes || []).map((note) => <Note key={note}>{note}</Note>) : null}
      {section.add?.at === 'end' && !full ? <div>{addButton}</div> : null}
    </div>
  );
}
