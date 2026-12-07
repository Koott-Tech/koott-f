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
      <Input
        label={inputLabel ?? `Type “${expectedText}” to confirm`}
        value={typed}
        onChange={setTyped}
        autoComplete="off"
      />
    </AlertDialog>
  );
}
