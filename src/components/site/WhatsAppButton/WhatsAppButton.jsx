'use client';

import clsx from 'clsx';
import { useEffect, useId, useRef, useState } from 'react';
import { track } from '@/analytics';
import { Icon } from '@/components/primitives/Icon';
import { SUPPORT_MAILTO, SUPPORT_TEL } from '@/lib/contact';
import { useAnyOverlayOpen } from '@/lib/openOverlays';
import { WhatsAppGlyph, whatsappChatUrl } from '../whatsapp';
import styles from './WhatsAppButton.module.css';

/** Opening WhatsApp, tracked as today (contact_clicked, method whatsapp). */
export const trackWhatsApp = () => track('contact_clicked', { method: 'whatsapp' });
/** Calling support (contact_clicked, method phone, as liveText reads it). */
export const trackCall = () => track('contact_clicked', { method: 'phone' });
/** Writing to support (contact_clicked, method email). */
export const trackEmail = () => track('contact_clicked', { method: 'email' });

export const CONTACT_OPEN_LABEL = 'Contact options';
export const CONTACT_CLOSE_LABEL = 'Close contact options';

/**
 * The floating contact button (story 2.1; D10.2; D11.4): the same 56 white
 * circle, now showing a phone. A tap lifts a soft grey gradient (with a gentle
 * backdrop blur) from the bottom of the screen and opens three circles stacked
 * upward above the button, each with a small label beside it: "Call us"
 * (lib/contact's SUPPORT_TEL), "WhatsApp us" (`whatsappChatUrl()` with today's
 * prefilled text) and "Email us" (SUPPORT_MAILTO). The phone cross-fades into
 * ✕, which closes them. They also close on a tap outside (the gradient
 * included), on Escape (focus back on the button) and once one is chosen.
 * Opening moves focus to the first circle.
 *
 * Hidden while any sheet or dialog is open (lib/openOverlays: every Sheet,
 * SiteMenu and the login popup hold a place there), back when the last one
 * closes; hiding also closes the circles. In the server HTML it is always
 * shown, closed.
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
  const firstItem = useRef(null);

  // Hiding (a sheet opened over it) closes the circles too.
  if (hidden && openState) setOpen(false);

  useEffect(() => {
    if (!open) return undefined;
    firstItem.current?.focus();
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
    <>
      {/* The soft grey rise behind the circles; outside the root, so a tap on it
          closes them, and outside its view-transition name, so the blur sees the page. */}
      <div className={styles.scrim} data-open={open || undefined} data-contact-scrim="" aria-hidden="true" />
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
          className={styles.items}
          aria-label="Contact"
          aria-hidden={open ? undefined : true}
          inert={!open}
        >
          <li className={styles.item}>
            <a ref={firstItem} href={SUPPORT_TEL} className={styles.action} onClick={choose(trackCall)}>
              <span className={styles.label}>Call us</span>
              <span className={styles.circle} aria-hidden="true">
                <Icon name="phone" size={20} tone="current" />
              </span>
            </a>
          </li>
          <li className={styles.item}>
            <a
              href={whatsappChatUrl()}
              className={styles.action}
              target="_blank"
              rel="noopener noreferrer"
              onClick={choose(trackWhatsApp)}
            >
              <span className={styles.label}>WhatsApp us</span>
              <span className={styles.circle} aria-hidden="true">
                <WhatsAppGlyph size={22} />
              </span>
            </a>
          </li>
          <li className={styles.item}>
            <a href={SUPPORT_MAILTO} className={styles.action} onClick={choose(trackEmail)}>
              <span className={styles.label}>Email us</span>
              <span className={styles.circle} aria-hidden="true">
                <Icon name="mail-01" size={20} tone="current" />
              </span>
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
          <Icon name="phone" size={24} tone="current" className={clsx(styles.glyph, styles.glyphMark)} />
          <Icon name="x-close" size={24} tone="current" className={clsx(styles.glyph, styles.glyphClose)} />
        </button>
      </div>
    </>
  );
}

export default WhatsAppButton;
