'use client';

/**
 * Refund requests — the icon in the Operations header. Every paid session that is
 * cancelled (by the client in their profile, or by staff with "Cancel & refund") lands
 * here. The number shows what is waiting; clicking opens the list, a request opens its
 * details, and "Refund" sends the money back through Razorpay (backend /api/refunds).
 * BoardUI parts and status colours since story 16.2.
 *
 * Real money, so (story 5.8): after a press that did not clearly succeed the request is read
 * again before anything can be pressed again, and a refund Razorpay gave no clear answer
 * about (`unclear`) never reads as sent, nor does one without Razorpay's refund id. koott-b before 5.8 sends no `unclear`,
 * `fixedAmount` or `notSentFrom`: then there is no such state, lock or step.
 *
 * koott-b emails the client how it ended. When that did not work, staff read why and whom to tell
 * themselves; it stays until they close it.
 */
import { useCallback, useEffect, useRef, useState } from 'react';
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
/** A time on India's clock, whatever this computer's says. */
const inIndia = (iso) => `${new Date(iso).toLocaleString('en-IN', { timeZone: 'Asia/Kolkata', dateStyle: 'medium', timeStyle: 'short' })} India time`;
const when = (iso) => (iso ? new Date(iso).toLocaleString('en-IN', { dateStyle: 'medium', timeStyle: 'short' }) : '—');
// [label, BoardUI Chip colour]
const STATUS = {
  pending: ['Waiting', 'yellow'],
  failed: ['Failed — try again', 'rose'],
  processing: ['Refund sent', 'cyan'],
  refunded: ['Refunded', 'lime'],
  rejected: ['Not refunded', 'neutral'],
};

/** Razorpay gave no clear answer: the money may or may not be on its way, whatever the status says. */
const isUnclear = (r) => r.unclear === true;
/** Still to be decided, or to be tried again. */
const isOpen = (r) => ['pending', 'failed'].includes(r.status) && !isUnclear(r);
/** With koott-b, but Razorpay has not said yet that it has the refund: it has no refund id. */
const isSending = (r) => r.status === 'processing' && !isUnclear(r) && !r.razorpay_refund_id;
/** A refund Razorpay made that fits no request: a row to read, nothing to do in it. */
const isRazorpays = (r) => r.source === 'system' && r.requested_by_type === 'razorpay';
const amountOf = (r) => (isRazorpays(r) ? r.amount_refunded : r.amount_suggested);
/** No answer from koott-b itself: offline, a time limit, or a server in between. */
const noAnswer = (e) => !e.status || (e.status >= 500 && !e.body?.message);
/** koott-b's words for a refund that has left it, or may have. */
const ON_ITS_WAY = ['REFUND_UNKNOWN', 'REFUND_ALREADY_SENT'];

function Badge({ r }) {
  const [label, color] = isUnclear(r) ? ['No clear answer', 'orange']
    : isSending(r) ? ['Sending…', 'yellow'] : STATUS[r.status] || [r.status, 'neutral'];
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

const INFO = 'rounded-2lg bg-notification-information-background p-2 text-body-regular text-notification-information-foreground';

/**
 * What can be done about an unclear refund: look at Razorpay again, or, once koott-b takes
 * it (`notSentFrom`), say that Razorpay's dashboard does not show it. `check` sends either.
 * `seen` is the note typed for the second (null: not opened), kept outside so that it
 * outlives a refusal.
 */
function Unclear({ r, busy, check, seen, setSeen }) {
  const [asking, setAsking] = useState(false); // the second step of "does not show it"
  const [now, setNow] = useState(() => Date.now());
  const from = r.notSentFrom ? new Date(r.notSentFrom).getTime() : NaN;
  const offered = now >= from;
  useEffect(() => {
    if (!(from > now)) return undefined;
    const t = setTimeout(() => setNow(Date.now()), Math.min(Math.max(0, from - Date.now()) + 250, 60 * 60 * 1000));
    return () => clearTimeout(t);
  }, [from, now]);

  return (
    <div className="mt-4 flex flex-col gap-3">
      <p className="rounded-2lg bg-status-yellow-background p-2 text-body-regular text-status-yellow-text">
        Razorpay gave no clear answer, so this refund may or may not have been sent. <strong>Do not send it again and do not enter it by hand.</strong> Koott looks for it at Razorpay by itself every 3 minutes.
      </p>
      {!asking && <Button className="w-full" disabled={busy} onClick={() => check({})}>{busy ? 'Working…' : 'Look again now'}</Button>}
      {from > now && <p className="text-body-regular text-text-secondary">If Razorpay&apos;s dashboard does not show this refund, you can say so here from {inIndia(from)}.</p>}
      {offered && seen === null && <Button variant="secondary" className="w-full" disabled={busy} onClick={() => setSeen('')}>Razorpay&apos;s dashboard does not show it</Button>}
      {seen !== null && (
        <>
          <label className="flex flex-col gap-1 text-body-regular">
            <span className="text-text-secondary">Where did you look, and what did you see?</span>
            <textarea rows={2} value={seen} readOnly={busy} onChange={(e) => { setSeen(e.target.value); setAsking(false); }} className={cx(TEXTAREA, 'w-full')} />
          </label>
          {!asking ? (
            <Button variant="secondary" className="w-full" disabled={busy || !offered || !seen.trim()} onClick={() => setAsking(true)}>Razorpay&apos;s dashboard does not show it</Button>
          ) : (
            <div className="rounded-xl bg-notification-error-background p-3">
              <p className="text-body-regular text-notification-error-foreground">Are you sure that Razorpay&apos;s dashboard shows no refund for this payment? After this it can be sent again or entered by hand.</p>
              <div className="mt-3 flex gap-2">
                <Button variant="secondary" className="flex-1" disabled={busy} onClick={() => setAsking(false)}>Back</Button>
                <Button variant="danger" className="flex-1" disabled={busy} onClick={async () => { await check({ notSent: true, note: seen.trim() }); setAsking(false); }}>{busy ? 'Working…' : 'Yes, it is not there'}</Button>
              </div>
            </div>
          )}
        </>
      )}
    </div>
  );
}

/** `readAgain` reads the request again and answers it, or null when it could not be read. */
function Details({ r, onDone, onBack, onSend, readAgain }) {
  const [amount, setAmount] = useState(String(r.amount_suggested ?? ''));
  const [note, setNote] = useState('');
  const [step, setStep] = useState('view'); // view | confirm | busy
  const [err, setErr] = useState('');
  const [info, setInfo] = useState('');
  // Not read since the last press: nothing more to press. { onItsWay }: how the next read is judged.
  const [unread, setUnread] = useState(null);
  const [seen, setSeen] = useState(null);
  const [chosen, setChosen] = useState('refund'); // refund | reject | manual | cancel_only
  const razorpays = isRazorpays(r);
  const unclear = isUnclear(r);
  const open = isOpen(r) && !razorpays && !unread;
  // A client's cancellation request within 24 h: the session is still booked until decided.
  const asking = r.kind === 'cancel_request' && r.sessionLive;
  const MODES = asking
    ? [['refund', 'Cancel & refund'], ['cancel_only', 'Cancel, no refund'], ['reject', 'Keep the session']]
    : [['refund', 'Refund'], ['reject', "Don't refund"], ['manual', 'Refunded by hand']];
  const mode = MODES.some(([k]) => k === chosen) ? chosen : 'refund';
  // A second try has to be for the first one's amount: Razorpay then knows it as the same refund.
  const fixed = mode === 'refund' && Number(r.fixedAmount) > 0 ? Number(r.fixedAmount) : null;
  const amt = fixed ?? Number(amount);
  const amountOk = amt > 0 && amt <= Number(r.amount_paid);

  /** The request as it stands now. A refund somewhere on its way that still reads as open is not believed at once. */
  const settle = async (onItsWay = false) => {
    const now = await readAgain(r.id);
    setUnread(!now || (onItsWay && isOpen(now)) ? { onItsWay } : null);
    return now;
  };
  const failed = async (e) => {
    const now = await settle(ON_ITS_WAY.includes(e.code));
    if (!noAnswer(e)) setErr(e.message);
    else setErr(now ? 'No answer came. The request was read again and stands as shown here.' : 'No answer came.');
  };

  const check = async (body) => {
    setErr(''); setInfo(''); setStep('busy'); onSend();
    try {
      const { found } = (await refundsApi.check(r.id, body)) || {};
      const now = await settle();
      if (found === true) {
        setInfo(now && isOpen(now) ? 'Razorpay has a refund that does not fit this request. It has a line of its own in the list: look at it before you do anything here.'
          : 'Razorpay has a refund for this. See above how the request stands now.');
      } else if (body.notSent) setInfo(now && isOpen(now) ? 'Saved. See above how the request stands now.' : 'See above how the request stands now.');
      else if (found === false) setInfo('Razorpay does not show this refund yet. Nothing was changed.');
      else setErr('No clear answer came. This refund may or may not have been sent.');
    } catch (e) { await failed(e); }
    setStep('view');
  };

  const go = async () => {
    setErr(''); setInfo(''); setStep('busy'); onSend();
    try {
      let answer = null;
      if (mode === 'refund') await refundsApi.refund(r.id, { amount: amt, note: note || undefined });
      else if (mode === 'reject') answer = await refundsApi.reject(r.id, note);
      else if (mode === 'cancel_only') answer = await refundsApi.cancelOnly(r.id, note);
      else answer = await refundsApi.manual(r.id, { amount: amt, note });
      onDone(r, answer?.client);
    } catch (e) { await failed(e); setStep('view'); }
  };

  return (
    <div>
      <Button variant="ghost" size="small" className="mb-3" onClick={onBack}>← All requests</Button>
      <div className="mb-3 flex flex-wrap items-center gap-2">
        <div className="text-title-3-semibold text-text-primary">{r.clientName || r.clientRef || 'Client'}</div>
        <Badge r={r} />
        {r.kind === 'cancel_request' && <Chip variant="caption" color="purple">Cancel request</Chip>}
      </div>
      {asking && r.status === 'pending' && (
        <p className="mb-3 rounded-2lg bg-notification-information-background p-2 text-body-regular text-notification-information-foreground">
          The client asked to cancel within 24 hours of the session. The session is <strong>still booked</strong> until you decide.
        </p>
      )}
      <div className="rounded-xl border border-separator-border p-3">
        <Row label="Client">{r.clientRef || '—'}{r.clientPhone ? ` · ${r.clientPhone}` : ''}</Row>
        {r.clientEmail && <Row label="Email">{r.clientEmail}</Row>}
        <Row label="Session">{r.session ? `${r.session.date} ${r.session.time} IST` : '—'}{r.session?.type ? ` · ${r.session.type}` : ''}</Row>
        <Row label="Therapist">{r.therapistName || '—'}</Row>
        {razorpays ? <Row label="Found at Razorpay">{when(r.created_at)}</Row>
          : <Row label={r.kind === 'cancel_request' ? 'Asked by' : 'Cancelled by'}>{r.requestedBy} · {when(r.created_at)}</Row>}
        {r.reason && <Row label="Reason">{r.reason}</Row>}
        <Row label="Paid">{inr(r.amount_paid)}{r.payment?.method ? ` · ${r.payment.method}` : ''}{r.payment?.paidAt ? ` · ${when(r.payment.paidAt)}` : ''}</Row>
        <Row label="Razorpay payment">{r.razorpay_payment_id || 'Not paid through Razorpay'}</Row>
        {r.razorpay_refund_id && <Row label="Razorpay refund">{r.razorpay_refund_id}</Row>}
        {r.amount_refunded != null && !unclear && !isSending(r) && r.status !== 'failed' && <Row label="Refunded">{inr(r.amount_refunded)}{r.refunded_at ? ` · ${when(r.refunded_at)}` : ''}</Row>}
        {r.decidedBy && <Row label="Handled by">{r.decidedBy}{r.decision_note ? ` — ${r.decision_note}` : ''}</Row>}
      </div>
      {razorpays && <p className={cx(INFO, 'mt-3')}>Razorpay made this refund, but it does not fit its request. There is nothing to do here: Finance has a task for it.</p>}
      {r.status === 'failed' && !unclear && r.failure_reason && !err.includes(r.failure_reason) && <p className={cx(NOTE_ERROR, 'mt-3')}>Last try failed: {r.failure_reason}</p>}
      {r.status === 'processing' && !unclear && !isSending(r) && <p className="mt-3 text-body-regular text-text-secondary">Razorpay has the refund. It usually reaches the client in 5–7 working days; this changes to Refunded when Razorpay confirms.</p>}

      {info && !unread && <p role="status" className={cx(INFO, 'mt-3')}>{info}</p>}
      {!open && err && <p role="alert" className={cx(NOTE_ERROR, 'mt-3')}>{err}</p>}
      {unread && (
        <div className="mt-3 flex flex-col gap-3">
          <p className="rounded-2lg bg-status-yellow-background p-2 text-body-regular text-status-yellow-text">It is not known how this request stands now. Read it again before you do anything else.</p>
          <Button className="w-full" disabled={step === 'busy'} onClick={async () => { setStep('busy'); await settle(unread.onItsWay); setStep('view'); }}>{step === 'busy' ? 'Working…' : 'Read it again'}</Button>
        </div>
      )}
      {unclear && !unread && !razorpays && <Unclear r={r} busy={step === 'busy'} check={check} seen={seen} setSeen={setSeen} />}

      {open && (
        <div className="mt-4 flex flex-col gap-3">
          <PillTabList aria-label="What to do" className="w-max max-w-full flex-wrap">
            {MODES.map(([k, label]) => (
              <PillTab key={k} isSelected={mode === k} onSelect={() => { if (step === 'busy') return; setChosen(k); setStep('view'); setErr(''); }}>{label}</PillTab>
            ))}
          </PillTabList>
          {!['reject', 'cancel_only'].includes(mode) && (
            <label className="flex flex-col gap-1 text-body-regular">
              <span className="text-text-secondary">Amount (₹) — {fixed ? `${inr(fixed)}, the same as the first try` : `up to ${inr(r.amount_paid)}`}</span>
              <input type="number" inputMode="decimal" min="1" step="0.01" max={r.amount_paid} value={fixed ?? amount} readOnly={fixed != null || step === 'busy'} onChange={(e) => { setAmount(e.target.value); setStep('view'); }}
                className={cx(FIELD, 'w-full')} />
            </label>
          )}
          <label className="flex flex-col gap-1 text-body-regular">
            <span className="text-text-secondary">{mode === 'refund' ? 'Note (optional)'
              : mode === 'reject' ? (asking ? 'Why the session stays (the client is emailed)' : 'Why no refund? (the client is emailed this)')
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
  const [untold, setUntold] = useState([]); // requests whose client koott-b could not tell

  const loadCount = useCallback(async () => {
    try { const d = await refundsApi.count(); setCount(d.open || 0); setReady(true); } catch (e) { if (e.status === 503) setReady(false); }
  }, []);
  const lastAsked = useRef(0);
  const loadList = useCallback(async () => {
    lastAsked.current += 1;
    const asked = lastAsked.current;
    setErr('');
    try {
      const d = await refundsApi.list(view);
      if (lastAsked.current === asked) setRows(d.requests);
    } catch (e) { if (lastAsked.current === asked) { setErr(e.message); setRows([]); } }
  }, [view]);
  useEffect(() => { loadCount(); }, [loadCount]);
  useVisiblePoll(loadCount, 60000);
  useEffect(() => { if (open) loadList(); }, [open, loadList]);

  // Once something was sent, the lines on screen are old: none can be opened before they are read again.
  const sent = useRef(false);
  const onSend = () => { sent.current = true; };
  const forgetRows = useCallback(() => {
    if (!sent.current) return false;
    sent.current = false;
    lastAsked.current += 1;
    setRows(null);
    return true;
  }, []);
  /** One request as it stands now, wherever it is listed by now; null when it cannot be read. */
  const readAgain = async (id) => {
    loadCount();
    try {
      for (const status of ['open', 'done']) {
        const now = (await refundsApi.list(status)).requests.find((x) => x.id === id);
        if (now) {
          setPicked((p) => (p?.id === id ? now : p));
          setRows((all) => all && all.map((x) => (x.id === id ? now : x)));
          return now;
        }
      }
    } catch { /* not known, which the details say */ }
    return null;
  };

  const back = () => { setPicked(null); if (forgetRows()) loadList(); };
  const done = (r, client) => {
    if (client?.told === false) setUntold((all) => [...all.filter((x) => x.r.id !== r.id), { r, message: client.message }]);
    setPicked((p) => (p?.id === r.id ? null : p)); // another may be open by now
    onSend(); forgetRows(); loadList(); loadCount();
  };
  const close = useCallback(() => { setOpen(false); setPicked(null); forgetRows(); }, [forgetRows]);

  return (
    <>
      <button type="button" onClick={() => setOpen(true)} aria-label={`Refund requests${count ? `: ${count} waiting` : ''}`} title="Refund requests"
        className="relative inline-flex size-9 items-center justify-center rounded-2lg text-foreground-icon-secondary outline-none transition-colors duration-150 ease hover:bg-background-secondary-hover hover:text-foreground-icon-primary focus-visible:ring-2 focus-visible:ring-border-focus-ring">
        <RiArrowGoBackLine className="size-5" aria-hidden />
        {count > 0 && <span className="absolute -end-0.5 -top-0.5 min-w-[18px] rounded-full bg-button-danger px-1 text-center text-[11px] font-bold leading-[18px] text-text-white">{count > 99 ? '99+' : count}</span>}
      </button>
      <Modal open={open} onClose={close} title="Refund requests" wide>
        {!ready && <p className="mb-3 rounded-2lg bg-status-yellow-background p-2 text-body-regular text-status-yellow-text">Refund requests need RUN_PENDING_0023.sql to be run in Supabase.</p>}
        {untold.map(({ r, message }) => (
          <div key={r.id} role="alert" className={cx(NOTE_ERROR, 'mb-3 flex items-start justify-between gap-3')}>
            <p className="min-w-0 break-words"><strong>{r.clientName || r.clientRef || 'Client'}{r.clientPhone ? ` · ${r.clientPhone}` : ''}:</strong> saved. {message}</p>
            <Button variant="secondary" size="small" className="shrink-0" aria-label="Close this notice" onClick={() => setUntold((all) => all.filter((x) => x.r.id !== r.id))}>Close</Button>
          </div>
        ))}
        {picked ? (
          <Details key={picked.id} r={picked} onDone={done} onBack={back} onSend={onSend} readAgain={readAgain} />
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
                              {r.kind === 'cancel_request' && r.sessionLive ? 'Wants to cancel · ' : ''}{r.clientName || r.clientRef || 'Client'} · {inr(amountOf(r))}
                            </span>
                            <span className="block truncate text-caption-1-regular text-text-secondary">
                              {r.session ? `Session ${r.session.date} ${r.session.time}` : 'Session'}{r.therapistName ? ` · ${r.therapistName}` : ''} · {isRazorpays(r) ? 'Found at Razorpay' : r.requestedBy} · {when(r.created_at)}
                            </span>
                          </span>
                          <Badge r={r} />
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
