'use client';

import { useEffect, useState } from 'react';
import { useRouter } from 'next/navigation';
import { FieldError as AriaFieldError } from 'react-aria-components';
import { RiArrowLeftLine, RiDeleteBinLine } from '@remixicon/react';
import { Button, ButtonLink } from '@/components/board/base/buttons/button';
import { Checkbox } from '@/components/board/base/checkbox/checkbox';
import { HintText, hintTextClassName } from '@/components/board/base/input/hint-text';
import { Input, InputBase, TextField } from '@/components/board/base/input/input';
import { Label } from '@/components/board/base/input/label';
import { AlertDialog } from '@/components/board/base/modal/modal';
import { Select, SelectItem } from '@/components/board/base/select/select';
import { SpinnerGlyph } from '@/components/board/base/spinner/spinner';
import { TextareaBase } from '@/components/board/base/textarea/textarea';
import { toast } from '@/components/board/base/toast/toast';
import { CARD, KitPage, PageSpinner } from '@/components/admin/kit/pageUi';
import { useAuth } from '@/contexts/AuthContext';
import { careersApi } from '@/lib/api/staff';
import { useDashBase } from '@/lib/dashBase';
import { cx } from '@/lib/board/cx';
import {
  EMPLOYMENT_TYPES,
  EMPTY_CAREER,
  EXPERIENCE_LEVELS,
  POINT_LISTS,
  STATUSES,
  addPoint,
  careerFormValues,
  careerPayload,
  changePoint,
  pointsOf,
} from './careerForm';

/**
 * CareerEditor: a job posting's create and edit screen (story 16.3a), on
 * BoardUI parts in the staff shell. /admin/careers/new and
 * /admin/careers/[id]/edit render it; /hr/careers re-exports those pages,
 * and every link back goes to the person's own dashboard (useDashBase).
 *
 * The fields, their order, words, checks and the body a save sends are the
 * old full-page editors' (careerForm.js). The browser's own required, e-mail,
 * URL and minimum checks still stop a save; React Aria shows the browser's
 * message under the field instead of a bubble.
 *
 * Props: id, the job to edit (none for a new job).
 */

/** The browser's own message for a field that fails its check. */
const browserMessage = ({ validationErrors }) => validationErrors.join(' ');

/** A labelled text field (BoardUI Input). */
function TextInput({ label, value, onChange, ...props }) {
  return <Input label={label} value={value} onChange={onChange} errorMessage={browserMessage} {...props} />;
}

/** A labelled long text (BoardUI textarea in Input's field, with the browser's message when it fails). */
function LongText({ label, value, onChange, rows, isRequired, placeholder }) {
  return (
    <TextField value={value} onChange={onChange} isRequired={isRequired}>
      {({ isInvalid }) => (
        <>
          <Label isRequired={isRequired} isInvalid={isInvalid}>
            {label}
          </Label>
          <TextareaBase rows={rows} placeholder={placeholder} resize="vertical" />
          <AriaFieldError className={hintTextClassName(true)}>{browserMessage}</AriaFieldError>
        </>
      )}
    </TextField>
  );
}

/** A whole number of years, 0 or more (the browser's minimum check, as before). */
function YearsInput({ label, value, onChange }) {
  return (
    <TextField type="number" value={String(value ?? '')} onChange={onChange}>
      <Label>{label}</Label>
      <InputBase min="0" />
      <AriaFieldError className={hintTextClassName(true)}>{browserMessage}</AriaFieldError>
    </TextField>
  );
}

/** A labelled BoardUI Select over [{ value, label }]; '' is a value too ("Not specified"). */
function Choice({ label, value, onChange, options, isRequired }) {
  const key = (v) => (v === '' ? '__none' : v);
  return (
    <Select
      label={label}
      isRequired={isRequired}
      className="w-full"
      triggerClassName="w-full justify-between"
      selectedKey={key(value)}
      onSelectionChange={(k) => onChange(k === '__none' ? '' : String(k))}
    >
      {options.map((o) => (
        <SelectItem key={key(o.value)} id={key(o.value)}>
          {o.label}
        </SelectItem>
      ))}
    </Select>
  );
}

/** A list kept as one point per line: a box per point and "+ Add …". */
function PointList({ label, singular, help, text, onChange }) {
  const labelId = `career-${singular.toLowerCase()}-label`;
  return (
    <div role="group" aria-labelledby={labelId} className="flex min-w-0 flex-col gap-1">
      <Label id={labelId}>{label}</Label>
      {help ? <HintText>{help}</HintText> : null}
      <div className="flex flex-col gap-2 pt-1">
        {pointsOf(text).map((point, idx) => (
          <Input
            key={idx}
            size="small"
            value={point}
            onChange={(v) => onChange(changePoint(text, idx, v))}
            placeholder={`${singular} ${idx + 1}`}
          />
        ))}
        <Button type="button" variant="ghost" size="small" className="self-start" onClick={() => onChange(addPoint(text))}>
          + Add {singular.toLowerCase()}
        </Button>
      </div>
    </div>
  );
}

/** A link in a BoardUI button's look that moves inside the app (Next's client navigation). */
function LinkButton({ href, children, ...props }) {
  const router = useRouter();
  return (
    <ButtonLink
      href={href}
      onClick={(e) => {
        if (e.defaultPrevented || e.button !== 0 || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return;
        e.preventDefault();
        router.push(href);
      }}
      {...props}
    >
      {children}
    </ButtonLink>
  );
}

const SpinnerIcon = ({ className }) => <SpinnerGlyph size="sm" className={cx(className, 'text-current')} />;

export default function CareerEditor({ id }) {
  const isNew = !id;
  const dashBase = useDashBase();
  const listHref = `${dashBase}/careers`;
  const { isAuthenticated, hasAnyRole, isLoading: authLoading } = useAuth();
  const router = useRouter();
  const [form, setForm] = useState(isNew ? EMPTY_CAREER : null);
  const [saving, setSaving] = useState(false);
  const [deleting, setDeleting] = useState(false);
  const [confirmDelete, setConfirmDelete] = useState(false);
  const [loading, setLoading] = useState(!isNew);
  const allowed = !authLoading && isAuthenticated() && hasAnyRole(['admin', 'hr']);

  useEffect(() => {
    if (authLoading) return;
    if (!isAuthenticated() || !hasAnyRole(['admin', 'hr'])) {
      router.push('/');
      return;
    }
    if (isNew) return;
    let live = true;
    (async () => {
      try {
        setLoading(true);
        const resp = await careersApi.getCareer(id);
        if (!live) return;
        if (resp?.success && resp.data) {
          setForm(careerFormValues(resp.data));
        } else {
          toast.error('Job not found');
          router.push(listHref);
        }
      } catch {
        if (!live) return;
        toast.error('Failed to load job');
        router.push(listHref);
      } finally {
        if (live) setLoading(false);
      }
    })();
    return () => {
      live = false;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [authLoading, id]);

  const set = (field, value) => setForm((prev) => ({ ...prev, [field]: value }));

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (!form.title?.trim()) { toast.error('Title is required'); return; }
    if (!form.description?.trim()) { toast.error('Description is required'); return; }
    if (saving) return;
    setSaving(true);
    const failed = isNew ? 'Failed to create job' : 'Failed to update job';
    try {
      const payload = careerPayload(form, { isNew });
      const resp = isNew ? await careersApi.createCareer(payload) : await careersApi.updateCareer(id, payload);
      if (resp?.success) {
        toast.success(isNew ? 'Job created successfully' : 'Job updated successfully');
        router.push(listHref);
      } else {
        toast.error(resp?.message || failed);
      }
    } catch (err) {
      toast.error(err?.message || failed);
    } finally {
      setSaving(false);
    }
  };

  const handleDelete = async () => {
    setDeleting(true);
    try {
      const resp = await careersApi.deleteCareer(id);
      if (resp?.success) {
        toast.success('Job deleted');
        router.push(listHref);
      } else {
        toast.error(resp?.message || 'Failed to delete');
      }
    } catch {
      toast.error('Failed to delete job');
    } finally {
      setDeleting(false);
    }
  };

  if (authLoading || loading) {
    return (
      <KitPage maxWidth="max-w-4xl">
        <PageSpinner />
      </KitPage>
    );
  }
  if (!allowed || !form) return null;

  return (
    <KitPage
      maxWidth="max-w-4xl"
      leading={<LinkButton href={listHref} variant="secondary" size="small" iconOnly leadingIcon={RiArrowLeftLine} aria-label="Back" />}
      title={isNew ? 'Create New Job' : 'Edit Job'}
      description={isNew ? 'Add a new career opening' : form.title}
      actions={
        isNew ? null : (
          <Button
            type="button"
            variant="danger"
            size="small"
            leadingIcon={deleting ? SpinnerIcon : RiDeleteBinLine}
            disabled={deleting}
            onClick={() => setConfirmDelete(true)}
          >
            Delete
          </Button>
        )
      }
    >
      <form onSubmit={handleSubmit} className={cx(CARD, 'flex flex-col gap-6 p-4 sm:p-6')}>
        <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
          <TextInput label="Title" isRequired value={form.title} onChange={(v) => set('title', v)} placeholder={isNew ? 'e.g. Child Psychologist' : undefined} />
          <TextInput label={isNew ? 'Slug (optional)' : 'Slug'} value={form.slug} onChange={(v) => set('slug', v)} placeholder={isNew ? 'auto-generated from title' : undefined} />
        </div>

        <TextInput
          label="Short Description"
          value={form.short_description}
          onChange={(v) => set('short_description', v)}
          placeholder={isNew ? 'One-liner shown on the careers listing page' : undefined}
        />

        <LongText
          label="Description"
          isRequired
          rows={6}
          value={form.description}
          onChange={(v) => set('description', v)}
          placeholder={isNew ? 'Detailed job description...' : undefined}
        />

        <div className="grid grid-cols-1 gap-4 md:grid-cols-3">
          {POINT_LISTS.map(([field, label, singular]) => (
            <PointList
              key={field}
              label={label}
              singular={singular}
              help={isNew ? `Add each ${singular.toLowerCase()} as a separate point.` : null}
              text={form[field]}
              onChange={(v) => set(field, v)}
            />
          ))}
        </div>

        <div className="grid grid-cols-1 gap-4 md:grid-cols-3">
          <TextInput label="Location" value={form.location} onChange={(v) => set('location', v)} placeholder={isNew ? 'e.g. Bangalore / Remote' : undefined} />
          <Choice label="Employment Type" value={form.employment_type} onChange={(v) => set('employment_type', v)} options={EMPLOYMENT_TYPES} />
          <TextInput label="Department" value={form.department} onChange={(v) => set('department', v)} placeholder={isNew ? 'e.g. Psychology' : undefined} />
        </div>

        <div className="grid grid-cols-1 gap-4 md:grid-cols-3">
          <Choice label="Experience Level" value={form.experience_level} onChange={(v) => set('experience_level', v)} options={EXPERIENCE_LEVELS} />
          <YearsInput label="Min Experience (years)" value={form.min_experience_years} onChange={(v) => set('min_experience_years', v)} />
          <YearsInput label="Max Experience (years)" value={form.max_experience_years} onChange={(v) => set('max_experience_years', v)} />
        </div>

        <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
          <TextInput
            label="Application Email"
            type="email"
            value={form.application_email}
            onChange={(v) => set('application_email', v)}
            placeholder={isNew ? 'hey@koott.com' : undefined}
          />
          <TextInput
            label="Application URL (optional)"
            type="url"
            value={form.application_url}
            onChange={(v) => set('application_url', v)}
            placeholder={isNew ? 'https://forms.google.com/...' : undefined}
          />
        </div>

        <div className="grid grid-cols-1 items-end gap-4 md:grid-cols-3">
          <div className="flex items-center gap-4 md:pb-2">
            <Checkbox isSelected={form.is_remote} onChange={(v) => set('is_remote', v)}>
              Remote
            </Checkbox>
            <Checkbox isSelected={form.is_featured} onChange={(v) => set('is_featured', v)}>
              Featured
            </Checkbox>
          </div>
          <Choice label="Status" isRequired value={form.status} onChange={(v) => set('status', v)} options={STATUSES} />
        </div>

        <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
          <TextInput label="SEO Title" value={form.seo_title} onChange={(v) => set('seo_title', v)} />
          <TextInput label="SEO Description" value={form.seo_description} onChange={(v) => set('seo_description', v)} />
        </div>

        <div className="flex justify-end gap-3 border-t border-separator-border pt-4">
          <LinkButton href={listHref} variant="secondary">
            Cancel
          </LinkButton>
          <Button type="submit" disabled={saving} leadingIcon={saving ? SpinnerIcon : undefined}>
            {isNew ? (saving ? 'Creating...' : 'Create Job') : saving ? 'Saving...' : 'Save Changes'}
          </Button>
        </div>
      </form>

      {isNew ? null : (
        <AlertDialog
          isOpen={confirmDelete}
          onOpenChange={setConfirmDelete}
          title="Are you sure you want to delete this job?"
          description="This cannot be undone."
          confirmLabel="Delete"
          cancelLabel="Cancel"
          onConfirm={() => {
            handleDelete();
          }}
        />
      )}
    </KitPage>
  );
}
