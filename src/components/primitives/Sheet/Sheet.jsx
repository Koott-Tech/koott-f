'use client';

import clsx from 'clsx';
import { useContext, useEffect, useId, useRef } from 'react';
import {
  Dialog,
  DialogTrigger,
  Heading,
  Modal,
  ModalOverlay,
  OverlayTriggerStateContext,
} from 'react-aria-components';
import { IconButton } from '../IconButton';
import { sheetManager } from './sheetManager';
import styles from './Sheet.module.css';

/** How far the grip must be dragged down (px), or how fast (px/ms), to close. */
const DRAG_CLOSE_DISTANCE = 96;
const DRAG_CLOSE_SPEED = 0.5;

/**
 * The surface every sheet and the Select's phone list share: the veil, the
 * panel (bottom sheet under 600, centred 440 dialog from 600), the grip that
 * can be dragged down, the close button and the title. Not exported from the
 * folder's index on its own; use Sheet.
 */
export function SheetSurface({ isOpen, onClose, title, description, children, className, bodyClassName, dialogProps }) {
  const panel = useRef(null);
  const drag = useRef(null);

  const onGripDown = (event) => {
    if (event.button !== undefined && event.button !== 0) return;
    drag.current = { y: event.clientY, t: event.timeStamp, dy: 0 };
    event.currentTarget.setPointerCapture?.(event.pointerId);
  };
  const onGripMove = (event) => {
    if (!drag.current || !panel.current) return;
    const dy = Math.max(0, event.clientY - drag.current.y);
    drag.current.dy = dy;
    panel.current.style.transition = 'none';
    panel.current.style.transform = dy ? `translateY(${dy}px)` : '';
  };
  const onGripUp = (event) => {
    const d = drag.current;
    drag.current = null;
    if (!d || !panel.current) return;
    const speed = d.dy / Math.max(1, event.timeStamp - d.t);
    panel.current.style.transition = '';
    if (d.dy >= DRAG_CLOSE_DISTANCE || (d.dy > 24 && speed >= DRAG_CLOSE_SPEED)) {
      onClose();
    } else {
      panel.current.style.transform = '';
    }
  };

  return (
    <ModalOverlay
      isOpen={isOpen}
      onOpenChange={(open) => {
        if (!open) onClose();
      }}
      isDismissable
      className={styles.veil}
    >
      <Modal ref={panel} className={clsx(styles.sheet, className)} data-k-sheet="">
        <Dialog className={styles.dialog} {...dialogProps}>
          <div
            className={styles.grip}
            aria-hidden="true"
            data-testid="sheet-grip"
            onPointerDown={onGripDown}
            onPointerMove={onGripMove}
            onPointerUp={onGripUp}
            onPointerCancel={onGripUp}
          >
            <span className={styles.gripBar} />
          </div>
          <IconButton icon="x-close" aria-label="Close" size="sm" tone="glass" className={styles.close} onPress={onClose} />
          <div className={styles.head}>
            <Heading slot="title" className={styles.title}>{title}</Heading>
            {description ? <p className={styles.description}>{description}</p> : null}
          </div>
          <div className={clsx(styles.body, bodyClassName)}>{children}</div>
        </Dialog>
      </Modal>
    </ModalOverlay>
  );
}

/**
 * The one sheet (story 1.4; react-aria `Modal` + `Dialog`; DESIGN.md › Sheet).
 * Under 600 it is a bottom sheet with a grip; from 600 a centred 440 dialog.
 * Focus moves in and Tab stays inside; Esc, a tap on the veil, the close
 * button and dragging the grip down close it; focus goes back to the control
 * that opened it. Opening a sheet closes any other open one (EX-5, through
 * `sheetManager`).
 *
 * With a trigger (react-aria `DialogTrigger`):
 *   <SheetTrigger>
 *     <Button>Log in</Button>
 *     <Sheet title="Log in to book" description="We'll send a code to your phone.">
 *       {({ close }) => <PhoneForm onDone={close} />}
 *     </Sheet>
 *   </SheetTrigger>
 *
 * Controlled:
 *   <Sheet isOpen={open} onOpenChange={setOpen} title="Move your session">…</Sheet>
 *
 * Props: `title` (required: the dialog's name), `description`, `isOpen` +
 * `onOpenChange` (or inside SheetTrigger), children (nodes, or a function of
 * `{ close }`), `className`, `bodyClassName`.
 */
export function Sheet({ isOpen: isOpenProp, onOpenChange, title, description, children, className, bodyClassName }) {
  const trigger = useContext(OverlayTriggerStateContext);
  const isOpen = isOpenProp ?? trigger?.isOpen ?? false;
  const id = useId();

  const close = () => {
    if (isOpenProp !== undefined) onOpenChange?.(false);
    else trigger?.close();
  };
  // The manager may close this sheet later: it calls the latest close.
  const closeRef = useRef(close);
  useEffect(() => {
    closeRef.current = close;
  });

  // EX-5: while this sheet is open it is the only one.
  useEffect(() => {
    if (!isOpen) return undefined;
    return sheetManager.open(id, () => closeRef.current());
  }, [isOpen, id]);

  return (
    <SheetSurface
      isOpen={isOpen}
      onClose={close}
      title={title}
      description={description}
      className={className}
      bodyClassName={bodyClassName}
    >
      {typeof children === 'function' ? children({ close }) : children}
    </SheetSurface>
  );
}

/** react-aria's DialogTrigger: its first child (a Button) opens the Sheet that follows it. */
export const SheetTrigger = DialogTrigger;

export default Sheet;
