'use client';

import { Sheet } from '@/components/primitives/Sheet';
import s from './Sheets.module.css';

/**
 * A row on Review and pay opens its step here to change just that value (the shared
 * Sheet: a bottom sheet on a phone, a centred dialog from 600).
 */
export function EditSheet({ open, title, onClose, children, footer }) {
  return (
    <Sheet isOpen={open} onOpenChange={(o) => { if (!o) onClose(); }} title={title} footer={footer}>
      <div className={s.body}>{children}</div>
    </Sheet>
  );
}

export default EditSheet;
