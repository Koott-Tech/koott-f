'use client';

import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from 'react';
import { RiCheckboxCircleLine, RiErrorWarningLine } from '@remixicon/react';
import { Drawer, DrawerBody, DrawerFooter, DrawerHeader } from '@/components/board/base/drawer/drawer';
import { AlertDialog } from '@/components/board/base/modal/modal';
import { Button } from '@/components/board/base/buttons/button';
import { SpinnerGlyph } from '@/components/board/base/spinner/spinner';
import { cx } from '@/lib/board/cx';
import { DRAWER_OVERLAY_PHONE, DRAWER_PANEL_PHONE } from './DetailDrawer';
import useKeepDrawerFocus from './useKeepDrawerFocus';

const FormDrawerContext = createContext(null);

/** The surrounding FormDrawer's form helpers (for fields in their own components). */
export function useFormDrawer() {
  return useContext(FormDrawerContext);
}

/**
 * The error line for a field that doesn't render one itself (Select,
 * Textarea): <FieldErrorText name="therapist" />, inside a FormDrawer.
 */
export function FieldErrorText({ name, form: formProp, className }) {
  const ctx = useContext(FormDrawerContext);
  const message = (formProp ?? ctx)?.errors?.[name];
  if (!message) return null;
  return (
    <p className={cx('mt-1 text-caption-1-regular text-text-destructive', className)} role="alert">
      {message}
    </p>
  );
}

const isEmpty = (v) => v === undefined || v === null || v === '' || (Array.isArray(v) && v.length === 0);

function sameValue(a, b) {
  if (isEmpty(a) && isEmpty(b)) return true;
  if (a === b) return true;
  try {
    return JSON.stringify(a) === JSON.stringify(b);
  } catch {
    return false;
  }
}

/** Values differ from the baseline on any key? */
export function isDirtyValues(values, baseline) {
  const keys = new Set([...Object.keys(values || {}), ...Object.keys(baseline || {})]);
  for (const key of keys) if (!sameValue(values?.[key], baseline?.[key])) return true;
  return false;
}

function cleanErrors(errors) {
  const out = {};
  for (const [key, message] of Object.entries(errors || {})) if (message) out[key] = String(message);
  return out;
}

/**
 * A thrown error (or a returned { errors }) → { fieldErrors, formError }.
 * Reads err.errors { field: msg } (the server's field errors), err.details
 * [{ field | path | param, message | msg }] (express-validator style) and
 * err.message.
 */
export function readSubmitError(error) {
  let fieldErrors = {};
  if (error?.errors && typeof error.errors === 'object' && !Array.isArray(error.errors)) {
    fieldErrors = cleanErrors(error.errors);
  } else if (Array.isArray(error?.details)) {
    for (const d of error.details) {
      const key = d?.field ?? d?.path ?? d?.param;
      const msg = d?.message ?? d?.msg;
      if (key && msg && !fieldErrors[key]) fieldErrors[key] = String(msg);
    }
  }
  const hasFields = Object.keys(fieldErrors).length > 0;
  const formError = hasFields ? null : error?.message || (error instanceof Error ? 'That didn’t save. Try again.' : null);
  return { fieldErrors, formError };
}

function Pending({ className }) {
  return <SpinnerGlyph size="sm" className={cx(className, 'text-current')} />;
}

/**
 * FormDrawer: a create or edit form in a right-hand drawer (admin redesign
 * S2.5, D9).
 *
 *   <FormDrawer
 *     isOpen={open}
 *     onClose={() => setOpen(false)}
 *     title="New lead"
 *     initialValues={{ name: '', phone: '', note: '' }}
 *     validate={(v) => ({ name: v.name.trim() ? null : 'Enter a name.' })}
 *     onSubmit={async (values) => leadsApi.create(values)}   // throw to keep it open
 *     onSaved={(result) => list.reload()}
 *   >
 *     {(form) => (
 *       <>
 *         <Input label="Name" {...form.field('name')} />
 *         <Select label="Therapist" {...form.select('therapist')}>…</Select>
 *         <FieldErrorText name="therapist" />
 *       </>
 *     )}
 *   </FormDrawer>
 *
 * - Controlled: isOpen with onClose and/or onOpenChange(open). Values reset
 *   to initialValues each time it opens, and follow a changed initialValues
 *   while the form is untouched (an edit form whose record loads late).
 * - form = { values, errors, formError, error (what onSubmit threw), isDirty, isSubmitting, setValue(name, v),
 *   setValues(partial), setError(name, msg), reset(values), field(name),
 *   select(name) }. reset makes these the form's own values and clears the errors.
 *   field(name) → { name, value, onChange, isInvalid, errorMessage } for
 *   Input / Textarea; select(name) → { name, selectedKey, onSelectionChange,
 *   isInvalid }. Changing a field clears its error. Children may also be plain
 *   nodes that read useFormDrawer().
 * - validate(values) → { field: message } runs on Save; any message blocks it.
 * - onSubmit(values, { setValues }) (async). A throw keeps the drawer open and shows the
 *   server's field errors next to their fields (err.errors { field: msg } or
 *   err.details), or else err.message above the form. Returning { errors }
 *   does the same. An error with `saved: true` shows its message as good news and
 *   not as a failure (an earlier save turned out to have worked); the drawer still
 *   stays open. Otherwise onSaved(result) runs and the drawer closes.
 * - Closing with unsaved changes (Cancel, the close button, Escape or the
 *   backdrop) asks "Discard changes?" first. Closing is blocked while saving.
 * - isSubmitDisabled turns Save off (a file still uploading, say);
 *   submitDisabledLabel replaces its label meanwhile.
 * - focusFirstError (a long form): when a save is refused with field errors, focus
 *   goes to the first of those fields. A field is found by its name, or by a
 *   data-field="name" around one that has none (a select, a DateField).
 * - submitOnEnter={false} (a long form, or one that can't be taken back): Enter in a
 *   one-line box does nothing; only the button saves.
 * - It can open over a DetailDrawer (an action in the drawer opens a form):
 *   the two stack, and focus stays in the top one (useKeepDrawerFocus), so
 *   the detail drawer needn't close first. The form error is scrolled into
 *   view when it appears.
 */
export default function FormDrawer({
  isOpen,
  onClose,
  onOpenChange,
  title,
  description,
  initialValues,
  validate,
  onSubmit,
  onSaved,
  submitLabel = 'Save',
  pendingLabel = 'Saving…',
  isSubmitDisabled = false,
  submitDisabledLabel,
  cancelLabel = 'Cancel',
  discardTitle = 'Discard changes?',
  discardDescription = 'Your changes haven’t been saved.',
  size = 'md',
  focusFirstError = false,
  submitOnEnter = true,
  className,
  children,
}) {
  const init = initialValues ?? EMPTY;
  const initKey = safeKey(init);

  const [values, setValuesState] = useState(init);
  const [baseline, setBaseline] = useState(init);
  const [errors, setErrors] = useState({});
  const [formError, setFormError] = useState(null);
  const [error, setSubmitError] = useState(null); // what onSubmit threw last
  const [saved, setSaved] = useState(false); // formError tells of an earlier save that worked
  const [isSubmitting, setSubmitting] = useState(false);
  const [confirmOpen, setConfirmOpen] = useState(false);
  const [seen, setSeen] = useState({ open: Boolean(isOpen), key: initKey });

  const isDirty = isDirtyValues(values, baseline);

  const focusAnchorRef = useRef(null);
  useKeepDrawerFocus(Boolean(isOpen), focusAnchorRef);
  const formErrorRef = useRef(null);
  useEffect(() => {
    if (formError) formErrorRef.current?.scrollIntoView?.({ block: 'nearest' });
  }, [formError]);

  // A new object on each refused save, so the same field can get focus again.
  const formRef = useRef(null);
  const [refused, setRefused] = useState(null);
  useEffect(() => {
    if (focusFirstError && refused) firstFieldOf(formRef.current, refused.fields)?.focus();
  }, [focusFirstError, refused]);
  const refuse = (fieldErrors) => {
    setErrors(fieldErrors);
    if (Object.keys(fieldErrors).length) setRefused({ fields: Object.keys(fieldErrors) });
  };

  // Derived state: reset on open; adopt new initial values while untouched.
  if (seen.open !== Boolean(isOpen) || seen.key !== initKey) {
    const opening = Boolean(isOpen) && !seen.open;
    setSeen({ open: Boolean(isOpen), key: initKey });
    if (opening || !isDirty) {
      setValuesState(init);
      setBaseline(init);
    }
    if (opening) {
      setErrors({});
      setFormError(null);
    setSubmitError(null);
      setConfirmOpen(false);
    }
  }

  const setValues = useCallback((partial) => {
    if (typeof partial === 'function') {
      setValuesState((prev) => ({ ...prev, ...partial(prev) }));
      return;
    }
    setValuesState((prev) => ({ ...prev, ...partial }));
    setErrors((prev) => {
      const keys = Object.keys(partial || {}).filter((k) => prev[k]);
      if (!keys.length) return prev;
      const next = { ...prev };
      keys.forEach((k) => delete next[k]);
      return next;
    });
  }, []);

  const setValue = useCallback((name, value) => setValues({ [name]: value }), [setValues]);
  const setError = useCallback((name, message) => setErrors((prev) => cleanErrors({ ...prev, [name]: message })), []);

  const reset = useCallback((next) => {
    setValuesState(next);
    setBaseline(next);
    setErrors({});
    setFormError(null);
    setSubmitError(null);
  }, []);

  const form = useMemo(
    () => ({
      values,
      errors,
      formError,
      error,
      isDirty,
      isSubmitting,
      setValue,
      setValues,
      setError,
      reset,
      field: (name) => ({
        name,
        value: values[name] ?? '',
        onChange: (v) => setValue(name, v),
        isInvalid: Boolean(errors[name]),
        errorMessage: errors[name],
      }),
      select: (name) => ({
        name,
        selectedKey: values[name] ?? null,
        onSelectionChange: (key) => setValue(name, key),
        isInvalid: Boolean(errors[name]),
      }),
    }),
    [values, errors, formError, error, isDirty, isSubmitting, setValue, setValues, setError, reset],
  );

  const finishClose = () => {
    setConfirmOpen(false);
    onOpenChange?.(false);
    onClose?.();
  };

  const requestClose = () => {
    if (isSubmitting) return;
    if (isDirty) setConfirmOpen(true);
    else finishClose();
  };

  const submit = async (event) => {
    event?.preventDefault?.();
    if (isSubmitting || isSubmitDisabled) return;
    const current = values;
    const clientErrors = cleanErrors(validate?.(current));
    if (Object.keys(clientErrors).length) {
      refuse(clientErrors);
      setFormError(null);
      setSubmitError(null);
      return;
    }
    setErrors({});
    setFormError(null);
    setSubmitError(null);
    setSubmitting(true);
    let result;
    try {
      result = await onSubmit?.(current, { setValues });
    } catch (thrown) {
      const { fieldErrors, formError: message } = readSubmitError(thrown);
      setSubmitError(thrown);
      refuse(fieldErrors);
      setFormError(message);
      setSaved(thrown?.saved === true);
      setSubmitting(false);
      return;
    }
    setSubmitting(false);
    if (result && typeof result === 'object' && result.errors && typeof result.errors === 'object') {
      const fieldErrors = cleanErrors(result.errors);
      if (Object.keys(fieldErrors).length) {
        refuse(fieldErrors);
        return;
      }
    }
    setBaseline(current);
    onSaved?.(result, current);
    finishClose();
  };

  const ErrorIcon = saved ? RiCheckboxCircleLine : RiErrorWarningLine;

  return (
    <>
      <Drawer
        isOpen={Boolean(isOpen)}
        onOpenChange={(open) => {
          if (open) onOpenChange?.(true);
          else requestClose();
        }}
        placement="end"
        size={size}
        isDismissable={!isSubmitting}
        isKeyboardDismissDisabled={isSubmitting}
        overlayClassName={DRAWER_OVERLAY_PHONE}
        className={cx(DRAWER_PANEL_PHONE, className)}
      >
        <span ref={focusAnchorRef} hidden />
        <DrawerHeader title={title} description={description || undefined} />
        <FormDrawerContext.Provider value={form}>
          <form ref={formRef} noValidate onSubmit={submit} onKeyDown={submitOnEnter ? undefined : stopEnter} className="flex min-h-0 flex-1 flex-col gap-2">
            <DrawerBody className="pt-2">
              {formError ? (
                <p
                  ref={formErrorRef}
                  role="alert"
                  className={cx(
                    'mb-4 flex items-start gap-2 rounded-xl px-3 py-2 text-body-regular',
                    saved ? 'bg-notification-success-background text-notification-success-foreground' : 'bg-notification-error-background text-notification-error-foreground',
                  )}
                >
                  <ErrorIcon className="mt-0.5 size-4 shrink-0" aria-hidden />
                  {formError}
                </p>
              ) : null}
              <div className="flex flex-col gap-4">{typeof children === 'function' ? children(form) : children}</div>
            </DrawerBody>
            <DrawerFooter>
              <Button type="button" variant="secondary" disabled={isSubmitting} onClick={requestClose}>
                {cancelLabel}
              </Button>
              <Button
                type="submit"
                disabled={isSubmitDisabled && !isSubmitting}
                aria-busy={isSubmitting || undefined}
                leadingIcon={isSubmitting ? Pending : undefined}
              >
                {isSubmitting ? pendingLabel : isSubmitDisabled && submitDisabledLabel ? submitDisabledLabel : submitLabel}
              </Button>
            </DrawerFooter>
          </form>
        </FormDrawerContext.Provider>
      </Drawer>
      <AlertDialog
        isOpen={confirmOpen}
        onOpenChange={(open) => {
          if (!open) setConfirmOpen(false);
        }}
        title={discardTitle}
        description={discardDescription}
        confirmLabel="Discard"
        cancelLabel="Keep editing"
        onConfirm={finishClose}
      />
    </>
  );
}

const EMPTY = {};

/** The browser's own submit on Enter, held back; a button or a text area keeps its Enter. */
const stopEnter = (event) => {
  if (event.key === 'Enter' && event.target instanceof HTMLInputElement) event.preventDefault();
};

/** The first field, in the form's own order, with one of these names; in a data-field, what takes focus. */
function firstFieldOf(form, names) {
  for (const el of form?.querySelectorAll('[name], [data-field]') ?? []) {
    if (!names.includes(el.dataset.field ?? el.name)) continue;
    const target = el.dataset.field
      ? [...el.querySelectorAll('button, input, textarea, [role="combobox"], [role="spinbutton"]')].find((c) => c.tabIndex >= 0 && !c.closest('[aria-hidden="true"]'))
      : el;
    if (target) return target;
  }
  return null;
}

function safeKey(value) {
  try {
    return JSON.stringify(value);
  } catch {
    return '';
  }
}
