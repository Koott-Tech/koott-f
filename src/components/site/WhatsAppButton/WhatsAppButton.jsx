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

/** A filled phone handset (user, 19 Dec: "fill the call icon"); currentColor, so it
    takes the brand green like the other glyphs. Heroicons solid "phone" (MIT). */
function PhoneFilled({ size = 24, className }) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" fill="currentColor" aria-hidden="true" focusable="false" className={className}>
      <path fillRule="evenodd" clipRule="evenodd" d="M1.5 4.5a3 3 0 0 1 3-3h1.372c.86 0 1.61.586 1.819 1.42l1.105 4.423a1.875 1.875 0 0 1-.694 1.955l-1.293.97c-.135.101-.164.249-.126.352a11.285 11.285 0 0 0 6.697 6.697c.103.038.25.009.352-.126l.97-1.293a1.875 1.875 0 0 1 1.955-.694l4.423 1.105c.834.209 1.42.959 1.42 1.82V19.5a3 3 0 0 1-3 3h-2.25C8.552 22.5 1.5 15.448 1.5 6.75V4.5Z" />
    </svg>
  );
}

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
                <PhoneFilled size={18} />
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
          <PhoneFilled size={22} className={clsx(styles.glyph, styles.glyphMark)} />
          <Icon name="x-close" size={24} tone="current" className={clsx(styles.glyph, styles.glyphClose)} />
        </button>
      </div>
    </>
  );
}

export default WhatsAppButton;
