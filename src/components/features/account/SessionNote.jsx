'use client';

/**
 * The client's note on an upcoming session (Figma 10946:9917's row, 10946:10126's saved
 * note, 10946:10654 the sheet; 31 Dec). On the card: "Write a note for Irene", or the
 * saved note under "Your note for Irene"; tapping either opens the sheet to write it.
 * Saving an empty note clears it. A failed save keeps the sheet open with the text and
 * says why. Kept on the session: PUT /clients/sessions/:id/note.
 *
 * Figma's "Only Irene can read this." is not true of koott-b (staff who read a session
 * read its whole row), so the sheet says where the note is kept instead.
 *
 *   <SessionNote session={s} onSaved={…} />
 */

import { SizedIcon } from '@/components/composites/SessionCard';
import { useCallback, useEffect, useId, useRef, useState } from 'react';
import { clientApi } from '@/lib/api/client';
import { Sheet } from '@/components/primitives/Sheet';
import { Button } from '@/components/primitives/Button';
import { firstNameOf } from './sessionData';
import { Art } from './Screen';
import styles from './SessionNote.module.css';

/* What a failed note save says: the server's own reason for a 4xx (too long, session
   over, not yours), and a plain retry line for a network error or a 5xx. */
export const NOTE_RETRY = "Couldn't save your note. Try again.";
export const noteErrorText = (err) =>
  (err?.status && err.status < 500 && err.message ? err.message : NOTE_RETRY);

export const NOTE_KEPT = 'It stays with your session.';
/** The two ways to begin (10946:10654); a tap writes the words into the note. */
export const NOTE_STARTERS = ['What brings me here', 'What I hope for'];
const MAX = 1000;

/* Untitled UI's pencil-01, which the Icon primitive does not carry. */
const PENCIL = (
  <svg viewBox="0 0 24 24" width="17" height="17" aria-hidden="true">
    <path d="M3 21l.6-4.2c.1-.5.1-.7.2-.9.1-.2.2-.4.3-.6.1-.2.3-.4.6-.7L16.4 2.9a2.1 2.1 0 0 1 3 0l1.7 1.7a2.1 2.1 0 0 1 0 3L9.4 19.3c-.3.3-.5.5-.7.6-.2.1-.4.2-.6.3-.2.1-.4.1-.9.2L3 21Z" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" />
  </svg>
);

/** `session` needs `id` and `client_note`; `onSaved(value)` gets the stored note (or null). */
export default function SessionNote({ session, onSaved }) {
  const savedNote = session?.client_note || '';
  const [note, setNote] = useState(savedNote);
  const [open, setOpen] = useState(false);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');
  const inputRef = useRef(null);
  const errorId = useId();

  // Another session (or a note saved elsewhere) resets the input to what is stored.
  useEffect(() => {
    setNote(session?.client_note || '');
    setOpen(false);
    setError('');
  }, [session?.id, session?.client_note]);

  const changed = note.trim() !== savedNote;
  const who = firstNameOf(session?.psychologist || session?.therapist) || 'your therapist';

  const close = useCallback(() => {
    if (saving) return;
    setOpen(false);
    setNote(savedNote);
    setError('');
  }, [saving, savedNote]);

  const save = async (e) => {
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
  };

  const start = () => { setNote(savedNote); setError(''); setOpen(true); };

  /* The cursor goes to the end of the note when the sheet opens. */
  const setInput = useCallback((el) => {
    inputRef.current = el;
    if (!el) return;
    el.focus();
    el.setSelectionRange(el.value.length, el.value.length);
  }, []);

  /* A starter writes its words on a line of their own, then the client goes on. */
  const begin = (words) => {
    setNote((n) => `${n.trimEnd()}${n.trim() ? '\n' : ''}${words}: `.slice(0, MAX));
    setError('');
    inputRef.current?.focus();
  };

  return (
    <>
      {savedNote ? (
        <button type="button" className={styles.saved} onClick={start} aria-label={`Your note for ${who}: ${savedNote}. Tap to edit.`}>
          <span className={styles.savedLabel}>{`Your note for ${who}`}<SizedIcon name="edit-02" size={15} /></span>
          <span className={styles.savedText}>{savedNote}</span>
        </button>
      ) : (
        <button type="button" className={styles.row} onClick={start}>
          <span className={styles.tile} aria-hidden="true">{PENCIL}</span>
          <span className={styles.rowText}>{`Write a note for ${who}`}</span>
          <SizedIcon name="chevron-right" size={17} />
        </button>
      )}
      <Sheet
        isOpen={open}
        onOpenChange={(v) => { if (!v) close(); }}
        title={`Note for ${who}`}
        description={NOTE_KEPT}
        className={styles.sheet}
        headEnd={<Art name="notes" size={60} className={styles.art} />}
        fillOverKeyboard
      >
        <form className={styles.form} onSubmit={save} aria-busy={saving}>
          <textarea ref={setInput} value={note} maxLength={MAX} className={styles.textarea}
            onChange={(e) => { setNote(e.target.value); if (error) setError(''); }}
            aria-label={`Note for ${who}`}
            aria-invalid={error ? true : undefined} aria-describedby={error ? errorId : undefined}
            readOnly={saving} />
          {error && <p className={styles.error} id={errorId} role="alert">{error}</p>}
          <div className={styles.chips}>
            {NOTE_STARTERS.map((words) => (
              <button key={words} type="button" className={styles.chip} onClick={() => begin(words)} disabled={saving}>{words}</button>
            ))}
          </div>
          <Button type="submit" size="lg" fullWidth className={styles.save} loading={saving} isDisabled={!changed}>Save note</Button>
        </form>
      </Sheet>
    </>
  );
}
