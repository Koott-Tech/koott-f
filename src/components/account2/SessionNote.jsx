'use client';

/**
 * The note to the therapist on an upcoming session card (S6). Account's next-session card
 * and Session details draw the same card, so both use this.
 *
 * On the card: "Send a note..." when there is none, or the NOTES block (Figma 8080:31500),
 * one handwritten line, when there is. Tapping either opens the bottom sheet (Figma
 * 8074:13727) to write it. Saving an empty note clears it. A failed save keeps the sheet
 * open with the text and says why underneath.
 * Kept on the session: PUT /clients/sessions/:id/note. Styles are ACCOUNT2_CSS (.a2-ses-*).
 */

import { useCallback, useEffect, useId, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { useOverlayHold } from '@/lib/openOverlays';
import { Gochi_Hand as GochiHand } from 'next/font/google';
import { clientApi } from '@/lib/api/client';

/* The saved note is written in a hand (Figma 8080:31729, "Notes — Minimal mono"). Only that
   one line uses it, so it is loaded here rather than with the site's fonts. */
const handFont = GochiHand({ weight: '400', subsets: ['latin'], display: 'swap' });

/* What a failed note save says: the server's own reason for a 4xx (too long, session
   over, not yours), and a plain retry line for a network error or a 5xx. */
export const NOTE_RETRY = "Couldn't save your note. Try again.";
export const noteErrorText = (err) =>
  (err?.status && err.status < 500 && err.message ? err.message : NOTE_RETRY);

/* The sheet (Figma 8074:14082 "Notes to Irene"): it rises from the bottom over a dark
   scrim, with a close button above it, the note written in the hand on amber paper, and
   one Send. It is portalled to <body>, outside .a2, so its styles travel with it. */
const SHEET_CSS = `
/* The card's own line (also drawn by ACCOUNT2_CSS on Account and Session details; here
   so My sessions, which does not load that sheet, draws it the same). */
.ns-trigger.a2-ses-note{display:flex;flex-direction:column;justify-content:center;gap:8px;min-height:79px;padding:16px;width:100%;text-align:left;cursor:text;}
.ns-trigger .a2-ses-note-ph{font-size:14px;font-weight:500;line-height:20px;color:#9CA49F;}
.ns-trigger.a2-ses-noted{display:flex;flex-direction:column;align-items:stretch;gap:4px;width:100%;min-width:0;padding:16px;background:#FEF6E9;text-align:left;}
.ns-trigger .a2-ses-noted-label{font-size:11px;font-weight:700;line-height:16px;letter-spacing:.55px;text-transform:uppercase;color:#A77600;opacity:.6;}
.ns-trigger .a2-ses-noted-text{display:block;min-width:0;font-size:14px;font-weight:400;line-height:20px;color:#6B746F;opacity:.8;overflow:hidden;text-overflow:ellipsis;white-space:nowrap;}
.ns-scrim{position:fixed;inset:0;z-index:1000;display:flex;flex-direction:column;justify-content:flex-end;align-items:center;
  background:rgba(13,20,15,.7);animation:ns-fade var(--km-dur-modal) var(--km-ease-out) both;}
.ns-wrap{width:100%;max-width:480px;display:flex;flex-direction:column;align-items:flex-end;gap:10px;}
.ns-close{display:flex;align-items:center;justify-content:center;width:34px;height:34px;margin-right:16px;border-radius:9999px;
  background:rgba(255,255,255,.2);backdrop-filter:blur(6px);-webkit-backdrop-filter:blur(6px);color:#fff;}
.ns-close svg{width:16px;height:16px;}
.ns-sheet{width:100%;display:flex;flex-direction:column;gap:20px;padding:8px 16px calc(24px + env(safe-area-inset-bottom));
  background:#fff;border-radius:24px 24px 0 0;animation:ns-up var(--km-dur-sheet) var(--km-ease-drawer) both;font-family:inherit;}
.ns-handle{align-self:center;width:36px;height:4px;border-radius:9999px;background:#CDD3CF;}
.ns-body{display:flex;flex-direction:column;gap:24px;padding:12px 0;}
.ns-title{margin:0;font-size:24px!important;font-weight:600!important;line-height:32px!important;letter-spacing:-.24px!important;color:#1C241F;}
.ns-paper{display:flex;padding:16px;border-radius:12px;background:#FEF6E9;}
.ns-paper textarea{flex:1;min-width:0;min-height:108px;max-height:40vh;resize:none;border:0;outline:none;background:none;
  font-size:16px;line-height:27px;color:#6B746F;}
.ns-paper textarea::placeholder{color:#6B746F;opacity:.55;}
.ns-error{margin:0;font-size:13px;font-weight:500;line-height:18px;color:#B42318;}
.ns-foot{padding:12px 0;}
.ns-send{position:relative;width:100%;height:48px;display:flex;align-items:center;justify-content:center;gap:8px;border-radius:9999px;
  border:1px solid rgba(255,255,255,.4);color:#fff;font-size:16px;font-weight:600;line-height:20px;
  background:linear-gradient(180deg,#5DC189 0%,#39AC71 100%);box-shadow:inset 0 7px 7.2px rgba(255,255,255,.25),0 1px 1.5px rgba(15,72,54,.08),0 11px 3.5px rgba(15,72,54,.04);}
.ns-send:disabled{opacity:.55;cursor:default;}
.ns-send .a2-spin{border-color:rgba(255,255,255,.4);border-top-color:#fff;width:14px;height:14px;border-radius:50%;border-width:2px;border-style:solid;animation:ns-spin .8s linear infinite;}
@keyframes ns-fade{from{opacity:0}to{opacity:1}}
@keyframes ns-up{from{transform:translateY(100%)}to{transform:none}}
@keyframes ns-spin{to{transform:rotate(360deg)}}
@media (prefers-reduced-motion:reduce){.ns-scrim,.ns-sheet{animation:none}}
`;

const CLOSE = (
  <svg viewBox="0 0 16 16" aria-hidden="true"><path d="M12 4 4 12M4 4l8 8" stroke="currentColor" strokeWidth="2" strokeLinecap="round" /></svg>
);

/** "Irene" from the session's therapist, for the sheet's title. */
const firstNameOf = (s) => {
  const p = s?.psychologist || s?.therapist || {};
  return (p.first_name || String(p.name || '').split(/\s+/)[0] || '').trim();
};

/** `session` needs `id` and `client_note`; `onSaved(value)` gets the stored note (or null). */
export default function SessionNote({ session, onSaved }) {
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
    <button type="button" className="ns-trigger a2-ses-noted" onClick={start} aria-label={`Your note to your therapist: ${savedNote}. Tap to edit.`}>
      <span className="a2-ses-noted-label">Notes</span>
      <span className={`a2-ses-noted-text ${handFont.className}`}>{savedNote}</span>
    </button>
  ) : (
    <button type="button" className="ns-trigger a2-ses-note a2-ses-note-open" onClick={start}>
      <span className="a2-ses-note-row"><span className="a2-ses-note-ph">Send a note...</span></span>
    </button>
  );

  const sheet = open && typeof document !== 'undefined' ? createPortal(
    <div className="ns-scrim" onMouseDown={(e) => { if (e.target === e.currentTarget) close(); }}>
      <div className="ns-wrap">
        <button type="button" className="ns-close" onClick={close} aria-label="Close">{CLOSE}</button>
        <form className="ns-sheet" role="dialog" aria-modal="true" aria-labelledby={titleId} onSubmit={save} aria-busy={saving}>
          <span className="ns-handle" aria-hidden="true" />
          <div className="ns-body">
            <h2 className="ns-title" id={titleId}>{who ? `Notes to ${who}` : 'Notes to your therapist'}</h2>
            <div className="ns-paper">
              <textarea ref={inputRef} value={note} maxLength={1000} className={handFont.className}
                onChange={(e) => { setNote(e.target.value); if (error) setError(''); }}
                placeholder="Anything you'd like them to know before the session…"
                aria-label="Send a note to your therapist"
                aria-invalid={error ? true : undefined} aria-describedby={error ? errorId : undefined}
                readOnly={saving} />
            </div>
            {error && <p className="ns-error" id={errorId} role="alert">{error}</p>}
          </div>
          <div className="ns-foot">
            <button type="submit" className="ns-send" disabled={saving || !changed}
              aria-label={saving ? 'Saving your note' : 'Save note'}>
              {saving ? <span className="a2-spin" aria-hidden="true" /> : 'Send'}
            </button>
          </div>
        </form>
      </div>
    </div>,
    document.body,
  ) : null;

  return (
    <>
      <style dangerouslySetInnerHTML={{ __html: SHEET_CSS }} />
      {trigger}
      {sheet}
    </>
  );
}
