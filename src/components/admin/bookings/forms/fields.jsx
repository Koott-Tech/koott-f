'use client';

import { useId, useRef, useState } from 'react';
import { parseDate } from '@internationalized/date';
import { RiAttachment2, RiCloseLine, RiErrorWarningLine } from '@remixicon/react';
import { Button } from '@/components/board/base/buttons/button';
import { DatePicker } from '@/components/board/base/date-picker/date-picker';
import { Label } from '@/components/board/base/input/label';
import { Select, SelectItem } from '@/components/board/base/select/select';
import { SpinnerGlyph } from '@/components/board/base/spinner/spinner';
import { adminApi } from '@/lib/api/staff';
import { cx } from '@/lib/board/cx';
import { HOURS_12, MAX_UPLOAD_BYTES, MINUTES_15, joinTime, splitTime } from './formUtils';

/** A field's error line (role=alert), in the error colour. */
export function ErrorText({ children, className }) {
  if (!children) return null;
  return (
    <p className={cx('text-caption-1-regular text-text-destructive', className)} role="alert">
      {children}
    </p>
  );
}

/** A caption under a field. */
export function Hint({ children, className }) {
  if (!children) return null;
  return <p className={cx('text-caption-1-regular text-text-secondary', className)}>{children}</p>;
}

/** A titled group of fields inside a form drawer. */
export function FormSection({ title, description, children, className }) {
  const id = useId();
  return (
    <section aria-labelledby={title ? id : undefined} className={cx('flex flex-col gap-4', className)}>
      {title ? (
        <div className="flex flex-col gap-0.5">
          <h3 id={id} className="text-caption-1-medium text-text-secondary uppercase">
            {title}
          </h3>
          {description ? <p className="text-caption-1-regular text-text-secondary">{description}</p> : null}
        </div>
      ) : null}
      {children}
    </section>
  );
}

/** The booking a form acts on: label / value rows on a soft card. */
export function SummaryCard({ rows }) {
  const list = rows.filter((r) => r && r[1] != null && r[1] !== '');
  if (!list.length) return null;
  return (
    <dl className="grid grid-cols-[7rem_1fr] gap-x-3 gap-y-1.5 rounded-xl border border-border-button-default bg-background-secondary-default p-3 text-body-regular">
      {list.map(([label, value]) => (
        <div key={label} className="contents">
          <dt className="text-text-secondary">{label}</dt>
          <dd className="min-w-0 break-words text-text-primary">{value}</dd>
        </div>
      ))}
    </dl>
  );
}

/** A soft notice (information colours) inside a form. */
export function Notice({ children, className }) {
  return (
    <div
      className={cx(
        'flex items-start gap-2 rounded-xl bg-notification-information-background px-3 py-2 text-body-regular text-notification-information-foreground',
        className,
      )}
    >
      <RiErrorWarningLine className="mt-0.5 size-4 shrink-0" aria-hidden />
      <div className="min-w-0">{children}</div>
    </div>
  );
}

const safeParse = (value) => {
  try {
    return value ? parseDate(String(value).slice(0, 10)) : null;
  } catch {
    return null;
  }
};

/**
 * A labelled date: BoardUI DatePicker, value as 'YYYY-MM-DD' ('' = none).
 * min / max ('YYYY-MM-DD') disable days outside them. The group is named by
 * the label, so tests and screen readers find "Session date" → its button.
 */
export function DateField({ label, value, onChange, min, max, isRequired, error, hint, isDisabled, className }) {
  const id = useId();
  const labelText = typeof label === 'string' ? label : 'Date';
  return (
    <div role="group" aria-labelledby={id} className={cx('flex flex-col gap-1', className)}>
      <Label id={id} isRequired={isRequired}>
        {label}
      </Label>
      <DatePicker
        aria-label={labelText}
        value={safeParse(value)}
        onChange={(d) => onChange?.(d ? d.toString() : '')}
        minValue={safeParse(min) ?? undefined}
        maxValue={safeParse(max) ?? undefined}
        isDisabled={isDisabled}
        className="w-full justify-start"
      />
      {error ? <ErrorText>{error}</ErrorText> : <Hint>{hint}</Hint>}
    </div>
  );
}

/**
 * Hour, minute and AM/PM selects for a custom time; value / onChange as
 * 'HH:MM' (24 h). Picking a minute or AM/PM before the hour takes 12 as the
 * hour, as the old forms did.
 */
export function TimeSelects({ value, onChange, minutes = MINUTES_15, label = 'Time', isRequired, error }) {
  const { hour, minute, ampm } = splitTime(value);
  const minuteList = minutes.includes(minute) ? minutes : [...minutes, minute].sort();
  const id = useId();
  return (
    <div role="group" aria-labelledby={id} className="flex flex-col gap-1">
      <Label id={id} isRequired={isRequired}>
        {label}
      </Label>
      <div className="grid grid-cols-3 gap-2">
        <Select
          aria-label="Hour"
          placeholder="HH"
          selectedKey={hour || null}
          onSelectionChange={(k) => onChange?.(joinTime(String(k), minute, ampm))}
        >
          {HOURS_12.map((h) => (
            <SelectItem key={h} id={h}>
              {h}
            </SelectItem>
          ))}
        </Select>
        <Select
          aria-label="Minute"
          selectedKey={minute}
          onSelectionChange={(k) => onChange?.(joinTime(hour || '12', String(k), ampm))}
        >
          {minuteList.map((m) => (
            <SelectItem key={m} id={m}>
              {m}
            </SelectItem>
          ))}
        </Select>
        <Select
          aria-label="AM or PM"
          selectedKey={ampm}
          onSelectionChange={(k) => onChange?.(joinTime(hour || '12', minute, String(k)))}
        >
          <SelectItem id="AM">AM</SelectItem>
          <SelectItem id="PM">PM</SelectItem>
        </Select>
      </div>
      <ErrorText>{error}</ErrorText>
    </div>
  );
}

/** A labelled BoardUI Select over [{ value, label }] options. */
export function SelectField({ label, value, onChange, options, error, hint, isRequired, placeholder, isDisabled, className }) {
  return (
    <div className={cx('flex flex-col gap-1', className)}>
      <Select
        label={label}
        isRequired={isRequired}
        isInvalid={Boolean(error)}
        isDisabled={isDisabled}
        placeholder={placeholder}
        className="w-full"
        selectedKey={value === '' || value == null ? null : String(value)}
        onSelectionChange={(k) => onChange?.(k == null ? '' : String(k))}
      >
        {options.map((o) => (
          <SelectItem key={o.value} id={o.value} isDisabled={o.isDisabled}>
            {o.label}
          </SelectItem>
        ))}
      </Select>
      {error ? <ErrorText>{error}</ErrorText> : <Hint>{hint}</Hint>}
    </div>
  );
}

/**
 * Upload a payment screenshot or an attachment through adminApi.uploadImage
 * (the old forms' upload). value { url, name } | null. Reports uploading
 * through onUploadingChange so the form can hold Save meanwhile.
 *
 * - accept: the file input's accept; types (optional) the MIME types allowed.
 * - multiple: keep a list (value is an array of { url, filename }).
 * - saved: files already stored, which stay: listed first, without a remove button.
 */
export function UploadField({
  label,
  bucket,
  accept,
  types,
  typesMessage = 'That file type isn’t supported.',
  value,
  onChange,
  onUploadingChange,
  isRequired,
  error,
  hint,
  buttonLabel = 'Choose file',
  multiple = false,
  saved = [],
  // Another upload call, size limit and wording (the voice intro: adminApi.uploadAudio, 10 MB),
  // and whether to list the uploaded file under the button (a field that shows it otherwise).
  upload = (file, options) => adminApi.uploadImage(file, options),
  maxBytes = MAX_UPLOAD_BYTES,
  sizeMessage = 'The file must be 15 MB or smaller.',
  showFiles = true,
}) {
  const id = useId();
  const inputRef = useRef(null);
  const [busy, setBusy] = useState(false);
  const [uploadError, setUploadError] = useState('');

  const pick = async (event) => {
    const file = event.target.files?.[0];
    event.target.value = '';
    if (!file) return;
    if (types && !types.includes(file.type)) {
      setUploadError(typesMessage);
      return;
    }
    if (file.size > maxBytes) {
      setUploadError(sizeMessage);
      return;
    }
    setUploadError('');
    setBusy(true);
    onUploadingChange?.(true);
    try {
      const res = await upload(file, { bucket });
      if (!res?.success || !res?.url) throw new Error(res?.message || res?.error || 'The upload failed.');
      if (multiple) onChange?.([...(value || []), { url: res.url, filename: res.filename || file.name }]);
      else onChange?.({ url: res.url, name: file.name });
    } catch (err) {
      if (!multiple) onChange?.(null);
      setUploadError(err?.message || 'The upload failed.');
    } finally {
      setBusy(false);
      onUploadingChange?.(false);
    }
  };

  const files = multiple ? value || [] : value?.url ? [{ url: value.url, filename: value.name }] : [];

  return (
    <div role="group" aria-labelledby={id} className="flex flex-col gap-1.5">
      <Label id={id} isRequired={isRequired}>
        {label}
      </Label>
      <div className="flex flex-wrap items-center gap-2">
        <Button
          type="button"
          variant="secondary"
          size="small"
          leadingIcon={busy ? Spinner : RiAttachment2}
          disabled={busy}
          onClick={() => inputRef.current?.click()}
        >
          {busy ? 'Uploading…' : buttonLabel}
        </Button>
        <input ref={inputRef} type="file" accept={accept} onChange={pick} className="hidden" aria-label={label} />
      </div>
      {showFiles && (files.length || saved.length) ? (
        <ul className="flex flex-col gap-1">
          {saved.map((f, i) => (
            <li
              key={`saved-${i}`}
              className="flex items-center justify-between gap-2 rounded-lg border border-border-button-default px-2.5 py-1.5 text-caption-1-regular text-text-primary"
            >
              <span className="truncate" title={f.filename}>
                {f.filename}
              </span>
              <span className="text-text-secondary">Saved</span>
            </li>
          ))}
          {files.map((f, i) => (
            <li
              key={`${f.url}-${i}`}
              className="flex items-center justify-between gap-2 rounded-lg border border-border-button-default px-2.5 py-1.5 text-caption-1-regular text-text-primary"
            >
              <span className="truncate" title={f.filename}>
                {f.filename || 'Uploaded'}
              </span>
              <button
                type="button"
                aria-label={`Remove ${f.filename || 'file'}`}
                className="rounded-md p-0.5 text-foreground-icon-secondary hover:bg-background-primary-hover"
                onClick={() => (multiple ? onChange?.(files.filter((_, j) => j !== i)) : onChange?.(null))}
              >
                <RiCloseLine className="size-4" aria-hidden />
              </button>
            </li>
          ))}
        </ul>
      ) : null}
      {uploadError || error ? <ErrorText>{uploadError || error}</ErrorText> : <Hint>{hint}</Hint>}
    </div>
  );
}

function Spinner({ className }) {
  return <SpinnerGlyph size="sm" className={cx(className, 'text-current')} />;
}

export const FEE_METHODS = [
  { value: 'cash', label: 'Cash' },
  { value: 'upi', label: 'UPI' },
  { value: 'bank_transfer', label: 'Bank transfer' },
  { value: 'razorpay', label: 'Razorpay' },
  { value: 'card', label: 'Card' },
  { value: 'other', label: 'Other' },
];
