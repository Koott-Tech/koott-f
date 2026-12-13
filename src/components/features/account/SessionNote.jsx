'use client';

/**
 * The note to the therapist on an upcoming session card (S6). Account's next-session card
 * and Session details draw the same card, so both use this.
 *
 * On the card: "Send a note..." when there is none, or the NOTES block (Figma 8080:31500),
 * one handwritten line, when there is. Tapping either opens the bottom sheet (Figma
 * 8074:13727) to write it. Saving an empty note clears it. A failed save keeps the sheet
 * open with the text and says why underneath.
 * Kept on the session: PUT /clients/sessions/:id/note.
 *
 * Story 3.6 moved it here (from account2/) onto SessionNote.module.css. Two looks:
 *   <SessionNote session={s} onSaved={…} />                today's (Account, Session details)
 *   <SessionNote session={s} onSaved={…} look="dec12" />   the 12 Dec one (Figma 8074:13727 and
 *        8080:31729): warm paper and NOTES block, the amber-600 label; inside a dec12 root the
 *        lime Send and the black-60 scrim come from the scope's roles. My sessions uses it;
 *        Account (3.5) and Session details (3.7) switch it on in their own stories.
 * The card's line keeps its old global class names too (a2-ses-note, a2-ses-noted…), which
 * Account's stylesheet still draws, so those screens do not move. The sheet portals to the
 * nearest react-aria UNSAFE_PortalProvider container (a dec12 page root), else to <body>.
 */

import clsx from 'clsx';
import { useCallback, useEffect, useId, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { useUNSAFE_PortalContext } from 'react-aria';
import { useOverlayHold } from '@/lib/openOverlays';
import { Gochi_Hand as GochiHand } from 'next/font/google';
import { clientApi } from '@/lib/api/client';
import styles from './SessionNote.module.css';

/* The saved note is written in a hand (Figma 8080:31729, "Notes — Minimal mono"). Only that
   one line uses it, so it is loaded here rather than with the site's fonts. */
const handFont = GochiHand({ weight: '400', subsets: ['latin'], display: 'swap' });

/* What a failed note save says: the server's own reason for a 4xx (too long, session
   over, not yours), and a plain retry line for a network error or a 5xx. */
export const NOTE_RETRY = "Couldn't save your note. Try again.";
export const noteErrorText = (err) =>
  (err?.status && err.status < 500 && err.message ? err.message : NOTE_RETRY);

const CLOSE = (
  <svg viewBox="0 0 16 16" aria-hidden="true"><path d="M12 4 4 12M4 4l8 8" stroke="currentColor" strokeWidth="2" strokeLinecap="round" /></svg>
);

/** "Irene" from the session's therapist, for the sheet's title. */
const firstNameOf = (s) => {
  const p = s?.psychologist || s?.therapist || {};
  return (p.first_name || String(p.name || '').split(/\s+/)[0] || '').trim();
};

/** `session` needs `id` and `client_note`; `onSaved(value)` gets the stored note (or null);
    `look` is 'dec12' for the 12 Dec design, anything else for today's. */
export default function SessionNote({ session, onSaved, look }) {
  const dec12 = look === 'dec12';
  const { getContainer } = useUNSAFE_PortalContext();
  const savedNote = session?.client_note || '';
  const [note, setNote] = useState(savedNote);
  const [open, setOpen] = useState(false);
  const [saving, setSaving] = useState(false);
  // Hides the WhatsApp button while the note sheet is open (story 2.1).
  useOverlayHold(open);
  const [error, setError] = useState('');
  const inputRef = useRef(null);
  const errorId = useId();
  const titleId = useId();

  // Another session (or a note saved elsewhere) resets the input to what is stored.
  useEffect(() => {
    setNote(session?.client_note || '');
    setOpen(false);
    setError('');
  }, [session?.id, session?.client_note]);

  const changed = note.trim() !== savedNote;
  const who = firstNameOf(session);

  const close = useCallback(() => {
    if (saving) return;
    setOpen(false);
    setNote(savedNote);
    setError('');
  }, [saving, savedNote]);

  const save = useCallback(async (e) => {
    e.preventDefault();
    if (!session?.id || saving || !changed) return;
    setSaving(true);
    setError('');
    try {
      const r = await clientApi.saveSessionNote(session.id, note);
      const value = r?.data?.client_note ?? null;
      setNote(value || '');
      setOpen(false);
      onSaved?.(value);
    } catch (err) {
      setError(noteErrorText(err));
    } finally {
      setSaving(false);
    }
  }, [session?.id, note, saving, changed, onSaved]);

  const start = useCallback(() => {
    setNote(savedNote);
    setError('');
    setOpen(true);
  }, [savedNote]);

  // While the sheet is up: the cursor goes to the end of the note, Escape closes it,
  // and the page behind it does not scroll.
  useEffect(() => {
    if (!open) return undefined;
    const el = inputRef.current;
    if (el) { el.focus(); el.setSelectionRange(el.value.length, el.value.length); }
    const key = (e) => { if (e.key === 'Escape') close(); };
    document.addEventListener('keydown', key);
    const prev = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    return () => { document.removeEventListener('keydown', key); document.body.style.overflow = prev; };
  }, [open, close]);

  const trigger = savedNote ? (
    /* Figma 8080:31500: the saved note, one line. Tapping it opens the sheet to edit it. */
    <button type="button" className={clsx(styles.trigger, styles.noted, dec12 && styles.dec12, 'a2-ses-noted')} onClick={start} aria-label={`Your note to your therapist: ${savedNote}. Tap to edit.`}>
      <span className={clsx(styles.notedLabel, 'a2-ses-noted-label')}>Notes</span>
      <span className={clsx(styles.notedText, 'a2-ses-noted-text', handFont.className)}>{savedNote}</span>
    </button>
  ) : (
    <button type="button" className={clsx(styles.trigger, styles.note, dec12 && styles.dec12, 'a2-ses-note a2-ses-note-open')} onClick={start}>
      <span className={clsx(styles.row, 'a2-ses-note-row')}><span className={clsx(styles.ph, 'a2-ses-note-ph')}>Send a note...</span></span>
    </button>
  );

  const sheet = open && typeof document !== 'undefined' ? createPortal(
    <div className={clsx(styles.scrim, dec12 && styles.dec12)} data-session-note-sheet="" onMouseDown={(e) => { if (e.target === e.currentTarget) close(); }}>
      <div className={styles.wrap}>
        <button type="button" className={styles.close} onClick={close} aria-label="Close">{CLOSE}</button>
        <form className={styles.sheet} role="dialog" aria-modal="true" aria-labelledby={titleId} onSubmit={save} aria-busy={saving}>
          <span className={styles.handle} aria-hidden="true" />
          <div className={styles.body}>
            <h2 className={styles.title} id={titleId}>{who ? `Notes to ${who}` : 'Notes to your therapist'}</h2>
            <div className={styles.paper}>
              <textarea ref={inputRef} value={note} maxLength={1000} className={clsx(styles.textarea, handFont.className)}
                onChange={(e) => { setNote(e.target.value); if (error) setError(''); }}
                placeholder="Anything you'd like them to know before the session…"
                aria-label="Send a note to your therapist"
                aria-invalid={error ? true : undefined} aria-describedby={error ? errorId : undefined}
                readOnly={saving} />
            </div>
            {error && <p className={styles.error} id={errorId} role="alert">{error}</p>}
          </div>
          <div className={styles.foot}>
            <button type="submit" className={styles.send} disabled={saving || !changed}
              aria-label={saving ? 'Saving your note' : 'Save note'}>
              {saving ? <span className={styles.spin} aria-hidden="true" /> : 'Send'}
            </button>
          </div>
        </form>
      </div>
    </div>,
    getContainer?.() || document.body,
  ) : null;

  return (
    <>
      {trigger}
      {sheet}
    </>
  );
}
