'use client';

import { useId, useRef } from 'react';
import { RiUploadCloud2Line } from '@remixicon/react';
import { Button } from '@/components/board/base/buttons/button';
import { HintText } from '@/components/board/base/input/hint-text';
import { InputBase, TextField } from '@/components/board/base/input/input';
import { Label } from '@/components/board/base/input/label';
import { SpinnerGlyph } from '@/components/board/base/spinner/spinner';
import { TextareaBase } from '@/components/board/base/textarea/textarea';
import { CARD } from '@/components/admin/kit/pageUi';
import { cx } from '@/lib/board/cx';

/**
 * The event page editor's own field parts (story 16.3d), on BoardUI: a
 * section card, a field whose help line sits between its label and its box
 * (as the old editor drew it), an image field (its address typed, or a file
 * uploaded through "Upload image") and a file picker behind a button. The
 * plain text, long text and select fields are the page builders' (16.3c,
 * cms/builder/fields.jsx).
 */

const SpinnerIcon = ({ className }) => <SpinnerGlyph size="sm" className={cx(className, 'text-current')} />;

/** A line in the kit's error colours (the old red box). */
export function ErrorLine({ children, className }) {
  return (
    <p role="alert" className={cx('break-words rounded-xl bg-status-rose-background px-3 py-2 text-body-regular text-status-rose-text', className)}>
      {children}
    </p>
  );
}

/** An always-open section of the editor: a card with its heading. */
export function EditorSection({ title, sectionKey, children }) {
  return (
    <section className={cx(CARD, 'flex flex-col gap-4 p-4')} data-editor-section={sectionKey || undefined}>
      <h3 className="text-body-semibold text-text-primary">{title}</h3>
      {children}
    </section>
  );
}

/** A labelled text (or, with rows, long text) field with its help line above the box. */
export function DescribedText({ label, help, value, onChange, rows = 0, placeholder }) {
  return (
    <TextField size="small" value={value || ''} onChange={onChange}>
      <Label>{label}</Label>
      {help ? <HintText className="pb-1">{help}</HintText> : null}
      {rows ? <TextareaBase rows={rows} placeholder={placeholder} resize="vertical" /> : <InputBase placeholder={placeholder} />}
    </TextField>
  );
}

/**
 * A hidden file input and the button that opens it. `onFile(file)` gets the
 * picked file; the same file can be picked again.
 */
export function FilePickButton({ accept, uploading, label, describedBy, onFile }) {
  const input = useRef(null);
  return (
    <>
      <input
        ref={input}
        type="file"
        accept={accept}
        className="hidden"
        tabIndex={-1}
        aria-hidden
        onChange={(e) => {
          const file = e.target.files?.[0];
          if (file) onFile(file);
          // Allow selecting the same file again
          e.target.value = '';
        }}
      />
      <Button
        type="button"
        variant="secondary"
        size="small"
        className="self-start"
        leadingIcon={uploading ? SpinnerIcon : RiUploadCloud2Line}
        disabled={uploading}
        aria-describedby={describedBy}
        onClick={() => input.current?.click()}
      >
        {uploading ? 'Uploading...' : label}
      </Button>
    </>
  );
}

/**
 * An image field: its address (typed, or filled by an upload), then "Upload
 * image". `help` sits under the label; `previewAlt` draws the picture under
 * the field when it has one.
 */
export function ImageUrlField({
  label,
  help,
  value,
  onChange,
  uploading,
  onUpload,
  placeholder = '/events/your-image.webp or https://...',
  previewAlt,
}) {
  const labelId = useId();
  return (
    <div className="flex min-w-0 flex-col gap-2">
      <TextField size="small" value={value || ''} onChange={onChange}>
        <Label id={labelId}>{label}</Label>
        {help ? <HintText className="pb-1">{help}</HintText> : null}
        <InputBase placeholder={placeholder} />
      </TextField>
      <FilePickButton accept="image/*" uploading={uploading} label="Upload image" describedBy={labelId} onFile={onUpload} />
      {previewAlt && value ? (
        <div className="flex justify-center pt-2">
          <img
            src={value}
            alt={previewAlt}
            className="max-w-full rounded-xl border border-separator-border object-cover shadow-xs"
            style={{ height: 256, width: 'auto' }}
          />
        </div>
      ) : null}
    </div>
  );
}
