'use client';

/**
 * Refund requests — the icon in the Operations header. Every paid session that is
 * cancelled (by the client in their profile, or by staff with "Cancel & refund") lands
 * here. The number shows what is waiting; clicking opens the list, a request opens its
 * details, and "Refund" sends the money back through Razorpay (backend /api/refunds).
 * BoardUI parts and status colours since story 16.2.
 */
import { useCallback, useEffect, useState } from 'react';
import { RiArrowGoBackLine } from '@remixicon/react';
import { refundsApi } from '@/lib/api/staff';
import { useVisiblePoll } from '@/lib/useVisiblePoll';
import { FIELD, TEXTAREA } from '@/components/admin/kit/pageUi';
import { Button } from '@/components/board/base/buttons/button';
import { Chip } from '@/components/board/base/badges/chip';
import { PillTab, PillTabList } from '@/components/board/base/tabs/pill-tab';
import { cx } from '@/lib/board/cx';
import { Modal } from '@/components/tasks/taskUi';

const inr = (n) => `₹${Number(n || 0).toLocaleString('en-IN', { maximumFractionDigits: 2 })}`;
const when = (iso) => (iso ? new Date(iso).toLocaleString('en-IN', { dateStyle: 'medium', timeStyle: 'short' }) : '—');
// [label, BoardUI Chip colour]
const STATUS = {
  pending: ['Waiting', 'yellow'],
  failed: ['Failed — try again', 'rose'],
  processing: ['Refund sent', 'cyan'],
  refunded: ['Refunded', 'lime'],
  rejected: ['Not refunded', 'neutral'],
};

function Badge({ status }) {
  const [label, color] = STATUS[status] || [status, 'neutral'];
  return <Chip variant="caption" color={color} className="shrink-0">{label}</Chip>;
}

function Row({ label, children }) {
  return (
    <div className="flex justify-between gap-4 border-b border-separator-border py-1.5 text-body-regular last:border-0">
      <span className="text-text-secondary">{label}</span>
      <span className="min-w-0 text-end font-medium break-words text-text-primary">{children}</span>
    </div>
  );
}

const NOTE_ERROR = 'rounded-2lg bg-notification-error-background p-2 text-body-regular text-notification-error-foreground';

function Details({ r, onDone, onBack }) {
  const [amount, setAmount] = useState(String(r.amount_suggested ?? ''));
  const [note, setNote] = useState('');
  const [step, setStep] = useState('view'); // view | confirm | busy
  const [err, setErr] = useState('');
  const [mode, setMode] = useState('refund'); // refund | reject | manual
  const open = ['pending', 'failed'].includes(r.status);
  // A client's cancellation request within 24 h: the session is still booked until decided.
  const asking = r.kind === 'cancel_request' && r.sessionLive;
  const MODES = asking
    ? [['refund', 'Cancel & refund'], ['cancel_only', 'Cancel, no refund'], ['reject', 'Keep the session']]
    : [['refund', 'Refund'], ['reject', "Don't refund"], ['manual', 'Refunded by hand']];
  const amt = Number(amount);
  const amountOk = amt > 0 && amt <= Number(r.amount_paid);

  const go = async () => {
    setErr(''); setStep('busy');
    try {
      if (mode === 'refund') await refundsApi.refund(r.id, { amount: amt, note: note || undefined });
      else if (mode === 'reject') await refundsApi.reject(r.id, note);
      else if (mode === 'cancel_only') await refundsApi.cancelOnly(r.id, note);
      else await refundsApi.manual(r.id, { amount: amt, note });
      onDone();
    } catch (e) { setErr(e.message); setStep('view'); }
  };

  return (
    <div>
      <Button variant="ghost" size="small" className="mb-3" onClick={onBack}>← All requests</Button>
      <div className="mb-3 flex flex-wrap items-center gap-2">
        <div className="text-title-3-semibold text-text-primary">{r.clientName || r.clientRef || 'Client'}</div>
        <Badge status={r.status} />
        {r.kind === 'cancel_request' && <Chip variant="caption" color="purple">Cancel request</Chip>}
      </div>
      {asking && r.status === 'pending' && (
        <p className="mb-3 rounded-2lg bg-notification-information-background p-2 text-body-regular text-notification-information-foreground">
          The client asked to cancel within 24 hours of the session. The session is <strong>still booked</strong> until you decide.
        </p>
      )}
      <div className="rounded-xl border border-separator-border p-3">
        <Row label="Client">{r.clientRef}{r.clientPhone ? ` · ${r.clientPhone}` : ''}</Row>
        {r.clientEmail && <Row label="Email">{r.clientEmail}</Row>}
        <Row label="Session">{r.session ? `${r.session.date} ${r.session.time} IST` : '—'}{r.session?.type ? ` · ${r.session.type}` : ''}</Row>
        <Row label="Therapist">{r.therapistName || '—'}</Row>
        <Row label={r.kind === 'cancel_request' ? 'Asked by' : 'Cancelled by'}>{r.requestedBy} · {when(r.created_at)}</Row>
        {r.reason && <Row label="Reason">{r.reason}</Row>}
        <Row label="Paid">{inr(r.amount_paid)}{r.payment?.method ? ` · ${r.payment.method}` : ''}{r.payment?.paidAt ? ` · ${when(r.payment.paidAt)}` : ''}</Row>
        <Row label="Razorpay payment">{r.razorpay_payment_id || 'Not paid through Razorpay'}</Row>
        {r.razorpay_refund_id && <Row label="Razorpay refund">{r.razorpay_refund_id}</Row>}
        {r.amount_refunded != null && <Row label="Refunded">{inr(r.amount_refunded)}{r.refunded_at ? ` · ${when(r.refunded_at)}` : ''}</Row>}
        {r.decidedBy && <Row label="Handled by">{r.decidedBy}{r.decision_note ? ` — ${r.decision_note}` : ''}</Row>}
      </div>
      {r.status === 'failed' && r.failure_reason && <p className={cx(NOTE_ERROR, 'mt-3')}>Last try failed: {r.failure_reason}</p>}
      {r.status === 'processing' && <p className="mt-3 text-body-regular text-text-secondary">Razorpay has the refund. It usually reaches the client in 5–7 working days; this changes to Refunded when Razorpay confirms.</p>}

      {open && (
        <div className="mt-4 flex flex-col gap-3">
          <PillTabList aria-label="What to do" className="w-max max-w-full flex-wrap">
            {MODES.map(([k, label]) => (
              <PillTab key={k} isSelected={mode === k} onSelect={() => { setMode(k); setStep('view'); setErr(''); }}>{label}</PillTab>
            ))}
          </PillTabList>
          {!['reject', 'cancel_only'].includes(mode) && (
            <label className="flex flex-col gap-1 text-body-regular">
              <span className="text-text-secondary">Amount (₹) — up to {inr(r.amount_paid)}</span>
              <input type="number" inputMode="decimal" min="1" step="0.01" max={r.amount_paid} value={amount} onChange={(e) => { setAmount(e.target.value); setStep('view'); }}
                className={cx(FIELD, 'w-full')} />
            </label>
          )}
          <label className="flex flex-col gap-1 text-body-regular">
            <span className="text-text-secondary">{mode === 'refund' ? 'Note (optional)'
              : mode === 'reject' ? (asking ? 'Why the session stays (the client is emailed)' : 'Why no refund? (the client may ask)')
                : mode === 'cancel_only' ? 'Why no refund (the client is emailed)' : 'How was it refunded? (e.g. bank transfer, ref no.)'}</span>
            <textarea rows={2} value={note} onChange={(e) => setNote(e.target.value)} className={cx(TEXTAREA, 'w-full')} />
          </label>
          {err && <p role="alert" className={NOTE_ERROR}>{err}</p>}
          {mode === 'refund' && !r.canRefund && <p className="rounded-2lg bg-status-yellow-background p-2 text-body-regular text-status-yellow-text">This booking was not paid through Razorpay. Refund it by hand, then use "Refunded by hand".</p>}
          {step !== 'confirm' ? (
            <Button
              className="w-full"
              disabled={step === 'busy' || (mode === 'refund' && (!r.canRefund || !amountOk)) || (mode === 'manual' && (!amountOk || !note.trim())) || (['reject', 'cancel_only'].includes(mode) && !note.trim())}
              onClick={() => (mode === 'refund' ? setStep('confirm') : go())}>
              {step === 'busy' ? 'Working…'
                : mode === 'refund' ? `${asking ? 'Cancel the session and refund' : 'Refund'} ${amountOk ? inr(amt) : ''}`
                  : mode === 'reject' ? (asking ? 'Keep the session' : "Don't refund")
                    : mode === 'cancel_only' ? 'Cancel the session, no refund' : 'Save as refunded by hand'}
            </Button>
          ) : (
            <div className="rounded-xl bg-notification-error-background p-3">
              <p className="text-body-regular text-notification-error-foreground">{asking ? 'Cancel the session and send ' : 'Send '}<strong>{inr(amt)}</strong> back to {r.clientName || r.clientRef} through Razorpay? This cannot be undone.</p>
              <div className="mt-3 flex gap-2">
                <Button variant="secondary" className="flex-1" onClick={() => setStep('view')}>Back</Button>
                <Button variant="danger" className="flex-1" onClick={go}>Yes, refund {inr(amt)}</Button>
              </div>
            </div>
          )}
        </div>
      )}
    </div>
  );
}

export default function RefundRequestsButton() {
  const [count, setCount] = useState(0);
  const [open, setOpen] = useState(false);
  const [view, setView] = useState('open');
  const [rows, setRows] = useState(null);
  const [err, setErr] = useState('');
  const [picked, setPicked] = useState(null);
  const [ready, setReady] = useState(true);

  const loadCount = useCallback(async () => {
    try { const d = await refundsApi.count(); setCount(d.open || 0); setReady(true); } catch (e) { if (e.status === 503) setReady(false); }
  }, []);
  const loadList = useCallback(async () => {
    setErr('');
    try { const d = await refundsApi.list(view); setRows(d.requests); } catch (e) { setErr(e.message); setRows([]); }
  }, [view]);
  useEffect(() => { loadCount(); }, [loadCount]);
  useVisiblePoll(loadCount, 60000);
  useEffect(() => { if (open) loadList(); }, [open, loadList]);

  const done = () => { setPicked(null); loadList(); loadCount(); };
  const close = useCallback(() => { setOpen(false); setPicked(null); }, []);

  return (
    <>
      <button type="button" onClick={() => setOpen(true)} aria-label={`Refund requests${count ? `: ${count} waiting` : ''}`} title="Refund requests"
        className="relative inline-flex size-9 items-center justify-center rounded-2lg text-foreground-icon-secondary outline-none transition-colors duration-150 ease hover:bg-background-secondary-hover hover:text-foreground-icon-primary focus-visible:ring-2 focus-visible:ring-border-focus-ring">
        <RiArrowGoBackLine className="size-5" aria-hidden />
        {count > 0 && <span className="absolute -end-0.5 -top-0.5 min-w-[18px] rounded-full bg-button-danger px-1 text-center text-[11px] font-bold leading-[18px] text-text-white">{count > 99 ? '99+' : count}</span>}
      </button>
      <Modal open={open} onClose={close} title="Refund requests" wide>
        {!ready && <p className="mb-3 rounded-2lg bg-status-yellow-background p-2 text-body-regular text-status-yellow-text">Refund requests need RUN_PENDING_0023.sql to be run in Supabase.</p>}
        {picked ? (
          <Details r={picked} onDone={done} onBack={() => setPicked(null)} />
        ) : (
          <div>
            <PillTabList aria-label="Refund requests" className="mb-3 w-max">
              {[['open', 'Waiting'], ['done', 'Done'], ['all', 'All']].map(([k, label]) => (
                <PillTab key={k} isSelected={view === k} onSelect={() => setView(k)}>{label}</PillTab>
              ))}
            </PillTabList>
            {err && ready && <p role="alert" className={cx(NOTE_ERROR, 'mb-2')}>{err}</p>}
            {err ? null : rows === null ? <p className="py-6 text-center text-body-regular text-text-secondary">Loading…</p>
              : rows.length === 0 ? <p className="py-6 text-center text-body-regular text-text-secondary">{view === 'open' ? 'No refunds waiting. 👍' : 'Nothing here yet.'}</p>
                : (
                  <ul className="divide-y divide-separator-border">
                    {rows.map((r) => (
                      <li key={r.id}>
                        <button type="button" onClick={() => setPicked(r)} className="flex w-full items-center justify-between gap-3 rounded-lg px-1 py-3 text-start outline-none hover:bg-background-secondary-hover focus-visible:ring-2 focus-visible:ring-border-focus-ring">
                          <span className="min-w-0">
                            <span className="block truncate text-body-semibold text-text-primary">
                              {r.kind === 'cancel_request' && r.sessionLive ? 'Wants to cancel · ' : ''}{r.clientName || r.clientRef} · {inr(r.amount_suggested)}
                            </span>
                            <span className="block truncate text-caption-1-regular text-text-secondary">
                              {r.session ? `Session ${r.session.date} ${r.session.time}` : 'Session'}{r.therapistName ? ` · ${r.therapistName}` : ''} · {r.requestedBy} · {when(r.created_at)}
                            </span>
                          </span>
                          <Badge status={r.status} />
                        </button>
                      </li>
                    ))}
                  </ul>
                )}
          </div>
        )}
      </Modal>
    </>
  );
}
