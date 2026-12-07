'use client';

import { useState } from 'react';
import { AlertDialog } from '@/components/board/base/modal/modal';
import { Input } from '@/components/board/base/input/input';

const norm = (s) => String(s ?? '').trim().toLocaleLowerCase();

/**
 * A danger confirmation for delete and cancel + refund. Confirm stays
 * disabled until the person types `expectedText` (trimmed, any case).
 * Controlled: pass isOpen and onOpenChange. onConfirm may return a promise;
 * the dialog stays open and busy until it settles (closes on success).
 */
export default function TypedConfirmModal({
  isOpen,
  onOpenChange,
  title,
  description,
  expectedText,
  inputLabel,
  confirmLabel = 'Delete',
  pendingLabel,
  onConfirm,
  onCancel,
}) {
  const [typed, setTyped] = useState('');
  // Start empty on every open: after a successful confirm the parent closes
  // the dialog through isOpen, which never reaches onOpenChange below.
  const [wasOpen, setWasOpen] = useState(isOpen);
  if (isOpen !== wasOpen) {
    setWasOpen(isOpen);
    if (isOpen) setTyped('');
  }
  const matches = norm(expectedText) !== '' && norm(typed) === norm(expectedText);

  return (
    <AlertDialog
      isOpen={isOpen}
      onOpenChange={(open) => {
        if (!open) setTyped('');
        onOpenChange?.(open);
      }}
      title={title}
      description={description}
      confirmLabel={confirmLabel}
      pendingLabel={pendingLabel}
      isConfirmDisabled={!matches}
      onConfirm={() => (matches ? onConfirm?.() : undefined)}
      onCancel={onCancel}
    >
      {/* Enter in the field presses the confirm button (the footer's last
          button) once the text matches, the same as clicking it. */}
      <div
        onKeyDown={(event) => {
          if (event.key !== 'Enter' || !matches) return;
          const buttons = event.currentTarget.closest('[role="alertdialog"]')?.querySelectorAll('button');
          const confirm = buttons?.[buttons.length - 1];
          if (!confirm || confirm.disabled) return;
          event.preventDefault();
          confirm.click();
        }}
      >
        <Input
          label={inputLabel ?? `Type “${expectedText}” to confirm`}
          value={typed}
          onChange={setTyped}
          autoComplete="off"
        />
      </div>
    </AlertDialog>
  );
}
