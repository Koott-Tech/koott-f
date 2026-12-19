'use client';

import clsx from 'clsx';
import { useEffect, useId, useRef, useState } from 'react';
import { track } from '@/analytics';
import { Icon } from '@/components/primitives/Icon';
import { SUPPORT_TEL } from '@/lib/contact';
import { useAnyOverlayOpen } from '@/lib/openOverlays';
import { WhatsAppGlyph, whatsappChatUrl } from '../whatsapp';
import styles from './WhatsAppButton.module.css';

/** Opening WhatsApp, tracked as today (contact_clicked, method whatsapp). */
export const trackWhatsApp = () => track('contact_clicked', { method: 'whatsapp' });
/** Calling support (contact_clicked, method phone, as liveText reads it). */
export const trackCall = () => track('contact_clicked', { method: 'phone' });

export const CONTACT_OPEN_LABEL = 'Contact options';
export const CONTACT_CLOSE_LABEL = 'Close contact options';

/**
 * The floating contact button (story 2.1; D10.2): the same 56 white circle with
 * the WhatsApp mark, now a speed-dial. A tap opens two pills stacked upward
 * above it, "Call" (lib/contact's SUPPORT_TEL) and "WhatsApp" (`whatsappUrl()`
 * with today's prefilled text), and the mark turns into ✕, which closes them.
 * They also close on a tap outside, on Escape (focus back on the button) and
 * once a pill is chosen. Opening moves focus to the first pill.
 *
 * Hidden while any sheet or dialog is open (lib/openOverlays: every Sheet,
 * SiteMenu and the login popup hold a place there), back when the last one
 * closes; hiding also closes the pills. In the server HTML it is always shown,
 * closed.
 *
 *   <WhatsAppButton />                      fixed, bottom right (PageShell draws it)
 *   <WhatsAppButton position="static" />    in the flow (kit page)
 */
export function WhatsAppButton({ position = 'fixed', className }) {
  const hidden = useAnyOverlayOpen();
  const [openState, setOpen] = useState(false);
  const open = openState && !hidden;
  const listId = useId();
  const root = useRef(null);
  const button = useRef(null);
  const firstPill = useRef(null);

  // Hiding (a sheet opened over it) closes the pills too.
  if (hidden && openState) setOpen(false);

  useEffect(() => {
    if (!open) return undefined;
    firstPill.current?.focus();
    const onDown = (e) => {
      if (root.current && !root.current.contains(e.target)) setOpen(false);
    };
    const onKey = (e) => {
      if (e.key !== 'Escape') return;
      setOpen(false);
      button.current?.focus();
    };
    document.addEventListener('pointerdown', onDown);
    document.addEventListener('keydown', onKey);
    return () => {
      document.removeEventListener('pointerdown', onDown);
      document.removeEventListener('keydown', onKey);
    };
  }, [open]);

  const choose = (trackIt) => () => {
    trackIt();
    setOpen(false);
  };

  return (
    <div
      ref={root}
      className={clsx(styles.root, position === 'fixed' && styles.fixed, className)}
      data-whatsapp-button=""
      data-open={open || undefined}
      data-hidden={hidden || undefined}
      aria-hidden={hidden || undefined}
    >
      <ul
        id={listId}
        className={styles.pills}
        aria-label="Contact"
        aria-hidden={open ? undefined : true}
        inert={!open}
      >
        <li className={styles.item}>
          <a ref={firstPill} href={SUPPORT_TEL} className={styles.pill} onClick={choose(trackCall)}>
            <Icon name="phone" size={20} tone="current" className={styles.pillIcon} />
            <span>Call</span>
          </a>
        </li>
        <li className={styles.item}>
          <a
            href={whatsappChatUrl()}
            className={styles.pill}
            target="_blank"
            rel="noopener noreferrer"
            onClick={choose(trackWhatsApp)}
          >
            <WhatsAppGlyph size={20} className={styles.pillIcon} />
            <span>WhatsApp</span>
          </a>
        </li>
      </ul>
      <button
        ref={button}
        type="button"
        className={styles.button}
        aria-label={open ? CONTACT_CLOSE_LABEL : CONTACT_OPEN_LABEL}
        aria-expanded={open}
        aria-controls={listId}
        tabIndex={hidden ? -1 : undefined}
        onClick={() => setOpen((o) => !o)}
      >
        <WhatsAppGlyph className={clsx(styles.glyph, styles.glyphMark)} />
        <Icon name="x-close" size={24} tone="current" className={clsx(styles.glyph, styles.glyphClose)} />
      </button>
    </div>
  );
}

export default WhatsAppButton;
