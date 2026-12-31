'use client';

import clsx from 'clsx';
import { Sheet } from '@/components/primitives/Sheet';
import look from '../look/Look.module.css';

/**
 * The shared Sheet in Booking's 31 Dec look (Figma 10902:7410 and on): radius 30, a
 * 20/25 title over 14/20 text, 18 between the parts, up in 260 ms. No X is drawn on a
 * phone: the grip, a tap outside and Esc close it. From 600 it is the centred dialog,
 * with its X. Props are Sheet's own; `isOpen` and `onClose` run it.
 */
export function BookingSheet({ isOpen, onClose, className, bodyClassName, footerClassName, children, ...rest }) {
  return (
    <Sheet
      isOpen={isOpen}
      onOpenChange={(o) => { if (!o) onClose?.(); }}
      className={clsx(look.sheet, className)}
      bodyClassName={clsx(look.body, bodyClassName)}
      footerClassName={clsx(look.sheetFoot, footerClassName)}
      {...rest}
    >
      {children}
    </Sheet>
  );
}

export default BookingSheet;
