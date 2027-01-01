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
import { useOverlayHold } from '@/lib/openOverlays';
import { LAYER, isOwnOutside } from '@/lib/pressOutside';
import { KB_FILL_ATTR } from '@/lib/useKeyboardInset';
import { IconButton } from '../IconButton';
import { sheetManager } from './sheetManager';
import styles from './Sheet.module.css';

/** How far the grip must be dragged down (px), or how fast (px/ms), to close. */
const DRAG_CLOSE_DISTANCE = 96;
const DRAG_CLOSE_SPEED = 0.5;

/** The two shapes: the bottom sheet / centred dialog, and the full-height menu from the left (SiteMenu). */
export const SHEET_VARIANTS = ['sheet', 'menu'];

/**
 * The surface every sheet and the Select's phone list share: the veil, the
 * panel (bottom sheet under 600, centred 440 dialog from 600), the grip that
 * can be dragged down, the close button and the title. Not exported from the
 * folder's index on its own; use Sheet.
 *
 * `variant="menu"` (story 2.1, SiteMenu): a full-screen panel that slides in
 * from the left (400 wide from 600), with no grip; its top row holds
 * `headStart` (the logo) and the close button. While open, every surface holds
 * a place in lib/openOverlays, so the WhatsApp button steps aside.
 *
 * `fillOverKeyboard` (D4.1, B2; phones only): while the on-screen keyboard is up
 * the sheet reaches the top of what is visible, its body scrolls and `footer` stays
 * pinned at its foot; with the keyboard down it is as tall as its content, like
 * every other sheet (the user's answer of 22 Dec 2026). The veil of
 * every sheet covers only the visible part of the page (lib/useKeyboardInset's
 * --k-vv-top / --k-kb-inset), so on iOS the foot sits just above the keyboard.
 */
export function SheetSurface({
  isOpen,
  onClose,
  title,
  description,
  children,
  className,
  bodyClassName,
  dialogProps,
  variant = 'sheet',
  closeLabel = 'Close',
  headStart,
  hideTitle = false,
  headEnd,
  footer,
  footerClassName,
  fillOverKeyboard = false,
}) {
  const panel = useRef(null);
  const drag = useRef(null);
  useOverlayHold(isOpen);
  const isMenu = variant === 'menu';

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
      {...LAYER}
      shouldCloseOnInteractOutside={(el) => isOwnOutside(el, panel.current)}
      className={clsx(styles.veil, isMenu && styles.menuVeil)}
    >
      <Modal
        ref={panel}
        className={clsx(isMenu ? styles.menu : styles.sheet, !isMenu && fillOverKeyboard && styles.fill, className)}
        data-k-sheet=""
        data-variant={variant}
      >
        <Dialog className={clsx(styles.dialog, isMenu && styles.menuDialog)} {...dialogProps}>
          {isMenu ? (
            <div className={styles.menuHead}>
              {headStart}
              <IconButton icon="x-close" aria-label={closeLabel} className={styles.menuClose} onPress={onClose} />
            </div>
          ) : (
            <>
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
              <IconButton icon="x-close" aria-label={closeLabel} size="sm" tone="glass" className={styles.close} onPress={onClose} />
            </>
          )}
          {headEnd ? (
            <div className={styles.headRow}>
              <div className={clsx(styles.head, hideTitle && styles.visuallyHidden)}>
                <Heading slot="title" className={styles.title}>{title}</Heading>
                {description ? <p className={styles.description}>{description}</p> : null}
              </div>
              {headEnd}
            </div>
          ) : (
            <div className={clsx(styles.head, hideTitle && styles.visuallyHidden)}>
              <Heading slot="title" className={styles.title}>{title}</Heading>
              {description ? <p className={styles.description}>{description}</p> : null}
            </div>
          )}
          <div className={clsx(styles.body, bodyClassName)} {...(!isMenu && fillOverKeyboard ? { [KB_FILL_ATTR]: '' } : {})}>
            {children}
          </div>
          {footer ? <div className={clsx(styles.foot, footerClassName)}>{footer}</div> : null}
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
 * `{ close }`), `className`, `bodyClassName`; `variant` ('sheet' | 'menu'),
 * `closeLabel` (the close button's name, "Close" by default), `headStart`
 * (menu: what sits left of the close button) and `hideTitle` (the title still
 * names the dialog but is not drawn); `headEnd` (an action at the right of the
 * title row, e.g. FilterSheet's "Clear All") and `footer` (a row under the
 * scrolling body that stays put, e.g. FilterSheet's "Show therapists"); story
 * 3.15. Without them the sheet draws exactly as before. `footerClassName`
 * styles that row; `fillOverKeyboard` (D4.1) lets the phone sheet fill what is
 * visible while the keyboard is up, for steps with fields ("A little about you").
 */
export function Sheet({
  isOpen: isOpenProp,
  onOpenChange,
  title,
  description,
  children,
  className,
  bodyClassName,
  variant,
  closeLabel,
  headStart,
  hideTitle,
  headEnd,
  footer,
  footerClassName,
  fillOverKeyboard,
}) {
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
      variant={variant}
      closeLabel={closeLabel}
      headStart={headStart}
      hideTitle={hideTitle}
      headEnd={headEnd}
      footer={footer}
      footerClassName={footerClassName}
      fillOverKeyboard={fillOverKeyboard}
    >
      {typeof children === 'function' ? children({ close }) : children}
    </SheetSurface>
  );
}

/** react-aria's DialogTrigger: its first child (a Button) opens the Sheet that follows it. */
export const SheetTrigger = DialogTrigger;

export default Sheet;
