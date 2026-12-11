'use client';

import clsx from 'clsx';
import { useId } from 'react';
import { track } from '@/analytics';
import { useAnyOverlayOpen } from '@/lib/openOverlays';
import { WHATSAPP_NAME, WHATSAPP_TOOLTIP, WhatsAppGlyph, whatsappChatUrl } from '../whatsapp';
import styles from './WhatsAppButton.module.css';

/** Opening WhatsApp, tracked as today (contact_clicked, method whatsapp). */
export const trackWhatsApp = () => track('contact_clicked', { method: 'whatsapp' });

/**
 * The one floating WhatsApp button (story 2.1, requirement 6; EXPERIENCE ›
 * Site chrome). Named "Chat with us on WhatsApp", with the live "Chat with us"
 * tooltip on hover and keyboard focus; its link is `whatsappUrl()` with
 * today's prefilled text. 56 round (the hit area is the circle).
 *
 * Hidden while any sheet or dialog is open (lib/openOverlays: every Sheet,
 * SiteMenu and the login popup hold a place there), back when the last one
 * closes. In the server HTML it is always shown.
 *
 *   <WhatsAppButton />                      fixed, bottom right (PageShell draws it)
 *   <WhatsAppButton position="static" />    in the flow (kit page)
 */
export function WhatsAppButton({ position = 'fixed', className }) {
  const hidden = useAnyOverlayOpen();
  const tipId = useId();
  return (
    <div
      className={clsx(styles.root, position === 'fixed' && styles.fixed, className)}
      data-whatsapp-button=""
      data-hidden={hidden || undefined}
      aria-hidden={hidden || undefined}
    >
      <a
        href={whatsappChatUrl()}
        className={styles.button}
        aria-label={WHATSAPP_NAME}
        aria-describedby={tipId}
        target="_blank"
        rel="noopener noreferrer"
        tabIndex={hidden ? -1 : undefined}
        onClick={trackWhatsApp}
      >
        <WhatsAppGlyph />
      </a>
      <span role="tooltip" id={tipId} className={styles.tip}>{WHATSAPP_TOOLTIP}</span>
    </div>
  );
}

export default WhatsAppButton;
