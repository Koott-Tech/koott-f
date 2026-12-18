'use client';

import { useId, useState } from 'react';
import { RiArrowDownSLine, RiArrowRightSLine, RiCloseLine, RiSearchLine, RiSettings3Line, RiUploadCloud2Line } from '@remixicon/react';
import { Chip } from '@/components/board/base/badges/chip';
import { Button } from '@/components/board/base/buttons/button';
import { Checkbox } from '@/components/board/base/checkbox/checkbox';
import { Input, InputBase, TextField } from '@/components/board/base/input/input';
import { Label } from '@/components/board/base/input/label';
import { Select, SelectItem } from '@/components/board/base/select/select';
import { TextareaBase } from '@/components/board/base/textarea/textarea';
import { cx } from '@/lib/board/cx';
import {
  ACCEPT_IMAGE,
  BLOG_CATEGORY_SUGGESTIONS,
  BLOG_PANELS,
  BLOG_STATUSES,
  addToList,
  cleanSlug,
  removeFromList,
  seoPreview,
} from './blogForm';

/**
 * The blog editor's settings column (story 16.3b): Settings (featured image,
 * author, status, read time, categories, tags) and SEO (the Google preview,
 * slug, meta title and description, focus keyword, meta keywords, indexing),
 * on BoardUI fields. The same fields, order, labels, placeholders and rules as
 * the old sidebar. Each change calls onChange with the whole post, as before.
 */

const PANEL_ICONS = { settings: RiSettings3Line, seo: RiSearchLine };

/** A list kept as chips: type a name, Enter or Add puts it in; each chip has its own remove button. */
function ListField({ label, placeholder, items, onChange, list, children }) {
  const [draft, setDraft] = useState('');
  const add = () => {
    const next = addToList(items, draft);
    if (next.length !== (items || []).length) {
      onChange(next);
      setDraft('');
    }
  };
  return (
    <div className="flex min-w-0 flex-col gap-2">
      <TextField size="small" value={draft} onChange={setDraft}>
        <Label>{label}</Label>
        <InputBase
          placeholder={placeholder}
          list={list}
          onKeyDown={(e) => {
            if (e.key === 'Enter') {
              e.preventDefault();
              add();
            }
          }}
        />
      </TextField>
      {children}
      <Button type="button" variant="secondary" size="small" className="self-start" onClick={add}>
        Add
      </Button>
      {(items || []).length ? (
        <div className="flex flex-wrap gap-1.5">
          {items.map((item) => (
            <Chip key={item} color="gray" variant="caption" className="gap-1 pr-0.5">
              {item}
              <button
                type="button"
                aria-label={`Remove ${item}`}
                title={`Remove ${item}`}
                className="inline-flex size-5 items-center justify-center rounded-sm text-foreground-icon-secondary outline-none hover:bg-background-primary-hover hover:text-foreground-icon-primary focus-visible:ring-2 focus-visible:ring-border-focus-ring"
                onClick={() => onChange(removeFromList(items, item))}
              >
                <RiCloseLine aria-hidden className="size-3.5" />
              </button>
            </Chip>
          ))}
        </div>
      ) : null}
    </div>
  );
}

/** The featured image: an upload zone (BoardUI's upload look) and, once set, the picture with a remove button. */
function FeaturedImage({ blog, preview, uploading, onUpload, onRemove }) {
  const id = useId();
  const src = preview || blog.featured_image_url;
  return (
    <div className="flex flex-col gap-2">
      <span id={`${id}-label`} className="text-body-medium text-text-primary">Featured image</span>
      <label
        className={cx(
          'flex cursor-pointer flex-col items-center gap-1 rounded-xl border border-dashed border-border-button-default bg-background-full px-3 py-4 text-center',
          'hover:bg-background-primary-hover focus-within:ring-2 focus-within:ring-border-focus-ring',
          uploading && 'cursor-progress',
        )}
      >
        <RiUploadCloud2Line aria-hidden className="size-5 text-foreground-icon-secondary" />
        <span id={`${id}-zone`} className="text-body-medium text-text-primary">{uploading ? 'Uploading…' : 'Click to upload'}</span>
        <input
          type="file"
          accept={ACCEPT_IMAGE}
          className="sr-only"
          aria-labelledby={`${id}-label ${id}-zone`}
          onChange={(e) => { const f = e.target.files?.[0]; if (f) onUpload?.(f); }}
          disabled={uploading}
        />
      </label>
      {src ? (
        <div className="relative overflow-hidden rounded-xl border border-separator-border">
          <img src={src} alt="Featured" className="block h-auto w-full object-cover" />
          <Button
            type="button"
            variant="secondary"
            size="xs"
            iconOnly
            leadingIcon={RiCloseLine}
            aria-label="Remove featured image"
            title="Remove featured image"
            className="absolute right-2 top-2"
            onClick={onRemove}
          />
        </div>
      ) : null}
    </div>
  );
}

export default function BlogSettingsPanel({
  blog,
  onChange,
  displaySlug,
  defaultAuthorName = '',
  featuredImagePreview = null,
  uploadProgress = false,
  onFeaturedImageUpload,
}) {
  const [tab, setTab] = useState('settings');
  const [seoPreviewOpen, setSeoPreviewOpen] = useState(true);
  const set = (field, value) => onChange({ ...blog, [field]: value });
  const seo = seoPreview(blog, displaySlug);
  const panel = BLOG_PANELS.find((p) => p.id === tab) || BLOG_PANELS[0];

  return (
    <aside
      aria-label="Post settings"
      className="flex max-h-[45%] min-h-0 shrink-0 flex-col overflow-y-auto border-b border-separator-border bg-background-full lg:max-h-none lg:w-72 lg:border-b-0 lg:border-r"
    >
      <div role="group" aria-label="Settings panels" className="flex gap-1.5 border-b border-separator-border p-3">
        {BLOG_PANELS.map((p) => (
          <Button
            key={p.id}
            type="button"
            variant="secondary"
            size="small"
            leadingIcon={PANEL_ICONS[p.id]}
            aria-label={p.label}
            title={p.label}
            aria-pressed={tab === p.id}
            className={cx(tab === p.id && 'bg-background-primary-active border-border-button-active')}
            onClick={() => setTab(p.id)}
          >
            {p.label}
          </Button>
        ))}
      </div>

      <div className="flex flex-col gap-4 p-4">
        <h2 className="text-headline-semibold text-text-primary">{panel.label}</h2>

        {tab === 'settings' ? (
          <>
            <FeaturedImage
              blog={blog}
              preview={featuredImagePreview}
              uploading={uploadProgress}
              onUpload={onFeaturedImageUpload}
              onRemove={() => set('featured_image_url', '')}
            />
            <Input
              label="Author"
              size="small"
              value={blog.author_name ?? defaultAuthorName}
              onChange={(v) => set('author_name', v)}
              placeholder="Author name"
            />
            <Select
              label="Status"
              className="w-full"
              triggerClassName="w-full justify-between"
              selectedKey={blog.status ?? 'draft'}
              onSelectionChange={(k) => set('status', String(k))}
            >
              {BLOG_STATUSES.map((s) => (
                <SelectItem key={s.value} id={s.value}>
                  {s.label}
                </SelectItem>
              ))}
            </Select>
            <TextField size="small" type="number" value={String(blog.read_time_minutes ?? 5)} onChange={(v) => set('read_time_minutes', parseInt(v, 10) || 5)}>
              <Label>Read time (min)</Label>
              <InputBase min="1" />
            </TextField>
            {/* The blog page matches a post's categories against these names
                (case-insensitive), so suggest the ones the site already uses (H153). */}
            <ListField
              label="Category"
              placeholder="Add category"
              list="bec-category-options"
              items={blog.categories}
              onChange={(v) => set('categories', v)}
            >
              <datalist id="bec-category-options">
                {BLOG_CATEGORY_SUGGESTIONS.map((c) => <option key={c} value={c} />)}
              </datalist>
            </ListField>
            <ListField label="Tags" placeholder="Add tag (Enter to add)" items={blog.tags} onChange={(v) => set('tags', v)} />
          </>
        ) : null}

        {tab === 'seo' ? (
          <>
            <Button
              type="button"
              variant="secondary"
              size="small"
              trailingIcon={seoPreviewOpen ? RiArrowDownSLine : RiArrowRightSLine}
              aria-expanded={seoPreviewOpen}
              className="w-full justify-between"
              onClick={() => setSeoPreviewOpen((o) => !o)}
            >
              Google Preview
            </Button>
            {seoPreviewOpen ? (
              <div className="flex min-w-0 flex-col gap-1 rounded-xl border border-separator-border bg-background-secondary-default p-3">
                <p className="truncate text-caption-1-regular text-text-secondary">{seo.url}</p>
                <p className="text-body-semibold text-text-primary">{seo.title}</p>
                <p className="text-caption-1-regular text-text-secondary">{seo.description}</p>
                <div className="flex gap-3 pt-1 text-caption-1-medium text-text-tertiary">
                  <span className={cx(seo.titleGood && 'text-accent-700')}>Title: {seo.titleLength}/60</span>
                  <span className={cx(seo.descriptionGood && 'text-accent-700')}>Desc: {seo.descriptionLength}/160</span>
                </div>
              </div>
            ) : null}
            <Input
              label="URL Slug"
              size="small"
              value={displaySlug}
              onChange={(v) => set('slug', cleanSlug(v))}
              placeholder="auto-from-title"
            />
            <Input
              label="Meta title (≤60)"
              size="small"
              value={blog.seo_title ?? ''}
              onChange={(v) => set('seo_title', v.slice(0, 60))}
              placeholder={blog.title || 'SEO title'}
              maxLength={60}
            />
            <TextField size="small" value={blog.seo_description ?? ''} onChange={(v) => set('seo_description', v.slice(0, 160))} maxLength={160}>
              <Label>Meta description (≤160)</Label>
              <TextareaBase rows={3} placeholder={blog.excerpt || 'Meta description'} resize="vertical" />
            </TextField>
            <Input
              label="Focus keyword"
              size="small"
              value={blog.focus_keyword ?? ''}
              onChange={(v) => set('focus_keyword', v)}
              placeholder="e.g. child psychology"
            />
            <ListField
              label="Meta keywords (SEO)"
              placeholder="Add keyword (Enter to add)"
              items={blog.meta_keywords}
              onChange={(v) => set('meta_keywords', v)}
            />
            <Checkbox isSelected={blog.no_index !== true} onChange={(on) => set('no_index', !on)}>
              Index in search engines
            </Checkbox>
          </>
        ) : null}
      </div>
    </aside>
  );
}
