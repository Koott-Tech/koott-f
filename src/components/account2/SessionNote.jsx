'use client';

/**
 * The note to the therapist on an upcoming session card (S6). Account's next-session card
 * and Session details draw the same card, so both use this.
 *
 * Empty: a "Send a note..." input with a send button (Enter also saves). Saved: the NOTES
 * block (Figma 8080:31500), one handwritten line; tapping it reopens the input. Saving an
 * empty input clears the note. A failed save keeps the text and says why underneath.
 * Kept on the session: PUT /clients/sessions/:id/note. Styles are ACCOUNT2_CSS (.a2-ses-*).
 */

import { useCallback, useEffect, useId, useRef, useState } from 'react';
import { Gochi_Hand as GochiHand } from 'next/font/google';
import { clientApi } from '@/lib/backendApi';

/* The saved note is written in a hand (Figma 8080:31729, "Notes — Minimal mono"). Only that
   one line uses it, so it is loaded here rather than with the site's fonts. */
const handFont = GochiHand({ weight: '400', subsets: ['latin'], display: 'swap' });

/* What a failed note save says: the server's own reason for a 4xx (too long, session
   over, not yours), and a plain retry line for a network error or a 5xx. */
export const NOTE_RETRY = "Couldn't save your note. Try again.";
export const noteErrorText = (err) =>
  (err?.status && err.status < 500 && err.message ? err.message : NOTE_RETRY);

const S = { fill: 'none', stroke: 'currentColor', strokeLinecap: 'round', strokeLinejoin: 'round' };
const SEND = (
  <svg viewBox="0 0 16 16" aria-hidden="true"><path d="M7 9 14.33 1.67M7 9l2.33 4.67c.1.2.36.2.45 0L14.33 1.67M7 9 2.33 6.67c-.2-.1-.2-.36 0-.45L14.33 1.67" {...S} strokeWidth={1.5} /></svg>
);

/** `session` needs `id` and `client_note`; `onSaved(value)` gets the stored note (or null). */
export default function SessionNote({ session, onSaved }) {
  const savedNote = session?.client_note || '';
  const [note, setNote] = useState(savedNote);
  const [editing, setEditing] = useState(false);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');
  const inputRef = useRef(null);
  const errorId = useId();

  // Another session (or a note saved elsewhere) resets the input to what is stored.
  useEffect(() => {
    setNote(session?.client_note || '');
    setEditing(false);
    setError('');
  }, [session?.id, session?.client_note]);

  const changed = note.trim() !== savedNote;
  const showNoted = Boolean(savedNote) && !editing;

  const save = useCallback(async (e) => {
    e.preventDefault();
    if (!session?.id || saving || !changed) return;
    setSaving(true);
    setError('');
    try {
      const r = await clientApi.saveSessionNote(session.id, note);
      const value = r?.data?.client_note ?? null;
      setNote(value || '');
      setEditing(false);
      onSaved?.(value);
    } catch (err) {
      setError(noteErrorText(err));
    } finally {
      setSaving(false);
    }
  }, [session?.id, note, saving, changed, onSaved]);

  const edit = useCallback(() => {
    setNote(savedNote);
    setError('');
    setEditing(true);
  }, [savedNote]);

  // Opening the input over a saved note puts the cursor in it, at the end.
  useEffect(() => {
    if (!editing || !inputRef.current) return;
    const el = inputRef.current;
    el.focus();
    el.setSelectionRange(el.value.length, el.value.length);
  }, [editing]);

  if (showNoted) {
    return (
      /* Figma 8080:31500: the saved note, one line. Tapping it edits it. */
      <button type="button" className="a2-ses-noted" onClick={edit} aria-label={`Your note to your therapist: ${savedNote}. Tap to edit.`}>
        <span className="a2-ses-noted-label">Notes</span>
        <span className={`a2-ses-noted-text ${handFont.className}`}>{savedNote}</span>
      </button>
    );
  }

  return (
    <form className="a2-ses-note" onSubmit={save} aria-busy={saving}>
      <div className="a2-ses-note-row">
        <input ref={inputRef} value={note} maxLength={1000}
          onChange={(e) => { setNote(e.target.value); if (error) setError(''); }}
          onKeyDown={(e) => { if (e.key === 'Escape' && editing && !saving) { setEditing(false); setNote(savedNote); setError(''); } }}
          placeholder="Send a note..." aria-label="Send a note to your therapist"
          aria-invalid={error ? true : undefined} aria-describedby={error ? errorId : undefined}
          readOnly={saving} />
        <button type="submit" className="a2-ses-send" disabled={saving || !changed}
          aria-label={saving ? 'Saving your note' : 'Save note'}>
          {saving ? <span className="a2-spin" aria-hidden="true" /> : SEND}
        </button>
      </div>
      {error && <p className="a2-ses-note-error" id={errorId} role="alert">{error}</p>}
    </form>
  );
}
