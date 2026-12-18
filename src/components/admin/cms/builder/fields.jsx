'use client';

import { useId } from 'react';
import { RiAddLine, RiDeleteBinLine } from '@remixicon/react';
import { Button } from '@/components/board/base/buttons/button';
import { Checkbox } from '@/components/board/base/checkbox/checkbox';
import { HintText } from '@/components/board/base/input/hint-text';
import { Input, InputBase, TextField } from '@/components/board/base/input/input';
import { Label } from '@/components/board/base/input/label';
import { Select, SelectItem } from '@/components/board/base/select/select';
import { TextareaBase } from '@/components/board/base/textarea/textarea';
import { cx } from '@/lib/board/cx';

/**
 * The page builders' field parts (story 16.3c), on BoardUI: a labelled text
 * input, long text, number, select and checkbox, a section editor's heading
 * row, a list row's card and the Add / Remove buttons. Each takes the old
 * builder's words as they were (label, placeholder, help text).
 */

/** A labelled text field (BoardUI Input); `help` is the line under it. */
export function TextInput({ label, value, onChange, help, type = 'text', placeholder, maxLength }) {
  return (
    <Input
      label={label}
      type={type}
      size="small"
      value={value ?? ''}
      onChange={onChange}
      placeholder={placeholder}
      maxLength={maxLength}
      hint={help}
    />
  );
}

/** A labelled long text (BoardUI textarea). */
export function LongText({ label, value, onChange, rows = 3, help, placeholder, maxLength }) {
  return (
    <TextField size="small" value={value ?? ''} onChange={onChange} maxLength={maxLength}>
      <Label>{label}</Label>
      <TextareaBase rows={rows} placeholder={placeholder} resize="vertical" />
      {help ? <HintText>{help}</HintText> : null}
    </TextField>
  );
}

/** A whole number, 0 or more (the browser's minimum, as before). */
export function NumberInput({ label, value, onChange, help }) {
  return (
    <TextField size="small" type="number" value={String(value ?? '')} onChange={onChange}>
      <Label>{label}</Label>
      <InputBase min="0" />
      {help ? <HintText>{help}</HintText> : null}
    </TextField>
  );
}

const NONE = '__none';
const keyOf = (v) => (v === '' || v === undefined || v === null ? NONE : String(v));

/** A labelled BoardUI Select over [{ value, label }]; '' (or undefined) is a choice too. */
export function Choice({ label, value, onChange, options, help }) {
  const helpId = useId();
  return (
    <div className="flex min-w-0 flex-col gap-1">
      <Select
        label={label}
        className="w-full"
        triggerClassName="w-full justify-between"
        selectedKey={keyOf(value)}
        onSelectionChange={(k) => {
          const option = options.find((o) => keyOf(o.value) === k);
          if (option) onChange(option.value);
        }}
        aria-describedby={help ? helpId : undefined}
      >
        {options.map((o) => (
          <SelectItem key={keyOf(o.value)} id={keyOf(o.value)}>
            {o.label}
          </SelectItem>
        ))}
      </Select>
      {help ? (
        <p id={helpId} className="pt-px text-caption-1-medium text-text-secondary">
          {help}
        </p>
      ) : null}
    </div>
  );
}

/** A BoardUI checkbox with its words, and an optional line under them. */
export function Toggle({ label, checked, onChange, description, help, isDisabled }) {
  return (
    <div className="flex min-w-0 flex-col gap-1">
      <Checkbox isSelected={checked} onChange={onChange} isDisabled={isDisabled} className="items-start">
        {description ? (
          <span className="flex flex-col">
            <span className="text-body-medium text-text-primary">{label}</span>
            <span className="text-caption-1-regular text-text-secondary">{description}</span>
          </span>
        ) : (
          label
        )}
      </Checkbox>
      {help ? <p className="text-caption-1-medium text-text-secondary">{help}</p> : null}
    </div>
  );
}

/** A plain help line (a section's note). */
export function Note({ children, className }) {
  return <p className={cx('text-caption-1-regular text-text-secondary', className)}>{children}</p>;
}

/** An "Add …" button (BoardUI secondary, small). */
export function AddButton({ children, onPress, className }) {
  return (
    <Button type="button" variant="secondary" size="small" leadingIcon={RiAddLine} className={cx('shrink-0', className)} onClick={onPress}>
      {children}
    </Button>
  );
}

/** A section editor's heading (focus lands on it when the section opens), with its Add button beside it when it has one. */
export function SectionHeading({ title, action }) {
  return (
    <div className="flex flex-wrap items-center justify-between gap-2">
      <h3 tabIndex={-1} className="text-headline-semibold text-text-primary">{title}</h3>
      {action}
    </div>
  );
}

/**
 * One row of a list (a benefit, an FAQ, a video): its heading ("Benefit 2"),
 * Remove when the list allows it, and its fields. `level` keeps the old heading
 * level (FAQs used h5).
 */
export function ItemCard({ title, onRemove, level = 4, children }) {
  const H = `h${level}`;
  return (
    <div className="flex min-w-0 flex-col gap-3 rounded-xl border border-separator-border bg-background-full p-3">
      {title || onRemove ? (
        <div className="flex items-center justify-between gap-2">
          {title ? <H className="text-body-semibold text-text-primary">{title}</H> : <span />}
          {onRemove ? (
            <Button type="button" variant="secondary" size="small" leadingIcon={RiDeleteBinLine} aria-label={`Remove ${title}`} onClick={onRemove}>
              Remove
            </Button>
          ) : null}
        </div>
      ) : null}
      {children}
    </div>
  );
}
