'use client';

/**
 * Therapist dashboard: "Urgent safety concern". Goes straight to the named clinical
 * lead by email (and Admin's Safety alerts page) — never into the task queue.
 * The guidance wording is a placeholder until the clinical lead approves it.
 * BoardUI parts and status colours since story 16.2.
 */
import { useState } from 'react';
import { RiAlertLine } from '@remixicon/react';
import { safetyApi } from '@/lib/api/staff';
import { FIELD, TEXTAREA } from '@/components/admin/kit/pageUi';
import { Button } from '@/components/board/base/buttons/button';
import { cx } from '@/lib/board/cx';
import { Modal } from '@/components/tasks/taskUi';

export default function SafetyAlertButton({ compact = false }) {
  const [open, setOpen] = useState(false);
  const [summary, setSummary] = useState('');
  const [contact, setContact] = useState('');
  const [state, setState] = useState('');
  const [result, setResult] = useState(null);

  const send = async (e) => {
    e.preventDefault();
    if (!summary.trim()) return;
    setState('sending');
    try {
      const r = await safetyApi.raise({ summary: summary.trim(), contact_now: contact.trim() || undefined });
      setResult(r); setState('sent'); setSummary(''); setContact('');
    } catch (err) { setState(err.message); }
  };

  return (
    <>
      <button type="button" onClick={() => { setOpen(true); setState(''); setResult(null); }}
        className={cx(
          'inline-flex items-center gap-2 rounded-2lg bg-status-rose-background font-semibold text-status-rose-text outline-none transition-opacity duration-150 ease hover:opacity-85 focus-visible:ring-2 focus-visible:ring-border-focus-ring',
          compact ? 'h-8 px-2.5 text-caption-1-medium' : 'w-full px-4 py-2.5 text-body-medium',
        )}>
        <RiAlertLine className={compact ? 'size-4 shrink-0' : 'size-5 shrink-0'} aria-hidden /> Urgent safety concern
      </button>
      <Modal open={open} onClose={() => setOpen(false)} title="Urgent safety concern">
        {state === 'sent' ? (
          <div className="flex flex-col gap-3 text-body-regular">
            <div className="rounded-xl bg-notification-success-background p-3 text-notification-success-foreground">
              {result?.leadSet ? 'Sent to the clinical lead' : 'Alert saved'}{result?.emailed ? ' and emailed' : ''}. You&apos;ll see a notification when they acknowledge it.
            </div>
            {(!result?.leadSet || !result?.emailed) && <div className="rounded-xl bg-status-yellow-background p-3 text-status-yellow-text">{!result?.leadSet ? 'No clinical lead is set yet' : 'No email could be sent'}{result?.emailed ? ', so it went to the Koott admin address' : ', so nobody has been emailed — Admin sees it on the Safety alerts page'}. Please also call your supervisor now.</div>}
            <div className="text-text-secondary">If someone is in immediate danger, call 112, or Tele-MANAS 14416 (24x7).</div>
            <div className="flex justify-end"><Button onClick={() => setOpen(false)}>Close</Button></div>
          </div>
        ) : (
          <form onSubmit={send} className="flex flex-col gap-3 text-body-regular">
            <div className="rounded-xl bg-notification-error-background p-3 text-notification-error-foreground">
              If someone is in immediate danger, call 112 first. Tele-MANAS 14416 is free and open 24x7.
              {/* Placeholder guidance — wording to be approved by the clinical lead. */}
            </div>
            <textarea required rows={4} value={summary} onChange={(e) => setSummary(e.target.value)} maxLength={1500}
              placeholder="What is happening now, and the client's reference (e.g. K-1A2B3C). Only what the lead needs to act."
              aria-label="What is happening now" className={cx(TEXTAREA, 'w-full')} />
            <input value={contact} onChange={(e) => setContact(e.target.value)} placeholder="How to reach you right now (phone)" aria-label="How to reach you right now (phone)" className={cx(FIELD, 'w-full')} />
            {state && state !== 'sending' && <div role="alert" className="text-text-destructive">{state}</div>}
            <div className="flex flex-wrap justify-end gap-2">
              <Button type="button" variant="secondary" onClick={() => setOpen(false)}>Cancel</Button>
              <Button type="submit" variant="danger" disabled={state === 'sending' || !summary.trim()}>{state === 'sending' ? 'Sending…' : 'Send to the clinical lead now'}</Button>
            </div>
          </form>
        )}
      </Modal>
    </>
  );
}
