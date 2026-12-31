'use client';

/**
 * The change sheet's steps (story 5.2), each in the words of the part it replaces:
 *
 *   ChoicesStep    ClientDashboard's "Manage your session" (ManageMenu)
 *   LateStep       LateSheet: inside 24 hours, or a change only the team can make
 *   CancelStep     "Would another time help?" (Figma 10946:11075), the rule, "Yes, cancel",
 *                  koott-b's answer
 *   MoveCheck      "Move your session?" (10904:10779): from, to, ₹0
 *   ApprovalStep   RescheduleModal's approval popup (from the second move on)
 *   SwitchList     SwitchSheet: the other therapists, every one "Choose" (koott-b alone
 *                  decides a switch is the team's: 409 NEEDS_TEAM → the late step; H100)
 *   TakenNotice    SlotUnavailablePopup's words, inside the sheet (B4)
 *
 * Every call goes through src/lib/api; koott-b's messages are shown as they come.
 * koott-f never works out a refund.
 */

import { useEffect, useState } from 'react';
import { clientApi } from '@/lib/api/client';
import { publicApi } from '@/lib/api/public';
import { Avatar } from '@/components/primitives/Avatar';
import { Button } from '@/components/primitives/Button';
import { Icon } from '@/components/primitives/Icon';
import { StatusPill } from '@/components/primitives/StatusPill';
import { TextArea } from '@/components/primitives/TextArea';
import { operationsWhatsappUrl, whatsappUrl } from '@/lib/contact';
import { inr } from '@/lib/format';
import { NOT_TAKING, isBookable } from '@/lib/notBookable';
import {
  BY_HAND_CANCEL_LINE, BY_HAND_REFUND_RULE, CANCELLATION_RULE, CANCEL_WINDOW_HOURS, PACKAGE_SESSION_RULE, PACK_CANCEL_LINE, PACK_REFUND_RULE, PLAN_SESSION_RULE, REFUND_RULE,
} from '@/lib/policy';
import { dateLabel, timeLabel } from '@/lib/sessionSlots';
import { IST } from '@/lib/sessionClock';
import { Art, MainButton } from '../Screen';
import { nameOf, startOf } from '../shared';
import {
  attendText, cancelLabel, hoursToStart, isAssessment, lateCopy, opsText, requestLabel, whenLine, withinChangeWindow,
} from './changeRules';
import styles from './ChangeSheet.module.css';

const errorText = (e, fallback) => e?.message || fallback;

/* ── Manage your session ─────────────────────────────────────────────────── */

function Row({ icon, title, sub, onPress, href }) {
  const inner = (
    <>
      <Icon name={icon} size={16} tone="current" />
      <span className={styles.rowText}>
        <span className={styles.rowTitle}>{title}</span>
        <span className={styles.rowSub}>{sub}</span>
      </span>
      <Icon name="chevron-right" size={16} tone="current" className={styles.chev} />
    </>
  );
  return href
    ? <a className={styles.row} href={href} target="_blank" rel="noreferrer">{inner}</a>
    : <button type="button" className={styles.row} onClick={onPress}>{inner}</button>;
}

/**
 * The four choices. An assessment row (H83: koott-b has no client change path for
 * these) sends each change to Operations on WhatsApp instead.
 */
export function ChoicesStep({ session, onPick }) {
  const who = nameOf(session.psychologist) || 'Your therapist';
  const badge = requestLabel(session);
  const team = isAssessment(session);
  const ops = (kind) => operationsWhatsappUrl(opsText(kind, session));
  return (
    <div className={styles.stack}>
      {badge ? <StatusPill tone="warning">{badge}</StatusPill> : null}
      <div className={styles.rows}>
        <Row icon="clock-refresh" title="Change Date & Time" sub={whenLine(session)}
          onPress={() => onPick('reschedule')} href={team ? ops('reschedule') : undefined} />
        <Row icon="credit-card-refresh" title="Change therapist" sub={who}
          onPress={() => onPick('switch')} href={team ? ops('switch') : undefined} />
        <Row icon="video-recorder" title="Change how to attend" sub="Video" href={whatsappUrl(attendText(session))} />
      </div>
      {team ? (
        <Button kind="ghost" size="sm" className={styles.cancelRow} href={ops('cancel')} target="_blank" rel="noreferrer">
          {cancelLabel(session)}
        </Button>
      ) : (
        <Button kind="ghost" size="sm" className={styles.cancelRow} onPress={() => onPick('cancel')}>
          {cancelLabel(session)}
        </Button>
      )}
    </div>
  );
}

/* ── less than 24 hours, or the team's to do ─────────────────────────────── */

/**
 * Two ways forward: send a request (an Operations task; the session stays as it is
 * meanwhile), or talk to Operations on WhatsApp with the details filled in.
 */
export function LateStep({ session, kind, reason, onSent, onClose }) {
  const copy = lateCopy(kind, { within: withinChangeWindow(session) });
  const already = session.change_request?.kind === kind;
  const [step, setStep] = useState(already ? 'sent' : 'view'); // view | busy | sent
  const [msg, setMsg] = useState(already ? 'Your request is already with our team. We will contact you soon.' : '');
  const [err, setErr] = useState('');
  const send = async () => {
    if (step === 'busy') return;
    setStep('busy'); setErr('');
    try {
      const res = await clientApi.requestSessionChange(session.id, kind);
      setMsg(res?.message || 'Your request has been sent to our team. We will contact you soon.');
      setStep('sent');
      onSent?.();
    } catch (e) {
      setErr(errorText(e, 'Could not send your request. Please message us on WhatsApp.'));
      setStep('view');
    }
  };
  return (
    <div className={styles.stack} data-change-step="late">
      <p className={`${styles.box} ${kind === 'cancel' ? styles.boxWarn : ''}`}>
        {copy.label ? <strong>{copy.label}</strong> : null}
        <span>{reason || copy.body}</span>
      </p>
      {step === 'sent' ? (
        <>
          <p className={styles.ok} role="status">{msg}</p>
          <Button kind="primary" size="lg" fullWidth onPress={onClose}>Close</Button>
        </>
      ) : (
        <>
          <p className={styles.note}>Your session stays as it is until our team gets back to you.</p>
          {err ? <p className={styles.error} role="alert">{err}</p> : null}
          <div className={styles.actions}>
            <Button kind="primary" size="lg" fullWidth loading={step === 'busy'} onPress={send}>Send a request to our team</Button>
            <Button kind="secondary" size="lg" fullWidth iconStart="message-circle-01"
              href={operationsWhatsappUrl(opsText(kind, session))} target="_blank" rel="noreferrer">
              Talk to Operations on WhatsApp
            </Button>
          </div>
        </>
      )}
    </div>
  );
}

/* ── cancel this session ─────────────────────────────────────────────────── */

/** The words for what koott-b says of the refund (clientApi.getSessionRefund): the rule, and the question. */
const AT_ONCE = `${CANCELLATION_RULE} It is cancelled at once`;
const CANCELLING = {
  after_check: { rule: PACK_CANCEL_LINE, question: `It is cancelled now. ${PACK_REFUND_RULE}` },
  automatic: { back: true, rule: `${AT_ONCE} and refunded automatically.`, question: `It is cancelled now. ${REFUND_RULE}` },
  by_hand: { rule: BY_HAND_CANCEL_LINE, question: `It is cancelled now. ${BY_HAND_REFUND_RULE}` },
  plan: { kept: 'plan', rule: `${AT_ONCE}, and ${PLAN_SESSION_RULE}`, question: `It is cancelled now, and ${PLAN_SESSION_RULE}` },
  package: { kept: 'package', rule: `${AT_ONCE}, and ${PACKAGE_SESSION_RULE}`, question: `It is cancelled now, and ${PACKAGE_SESSION_RULE}` },
};
const NO_REFUND_SAID = { rule: `${AT_ONCE}.`, question: 'It is cancelled now.' };

/** Until koott-b has answered, and when it cannot say, nothing is said about a refund. */
function useCancelling(sessionId) {
  const [refund, setRefund] = useState(null);
  useEffect(() => {
    let open = true;
    clientApi.getSessionRefund(sessionId).then((res) => { if (open) setRefund(res?.data?.refund ?? null); }, () => {});
    return () => { open = false; };
  }, [sessionId]);
  return (Object.hasOwn(CANCELLING, refund ?? '') && CANCELLING[refund]) || NO_REFUND_SAID;
}

/**
 * 24 hours or more before, the session is cancelled at once; what follows is koott-b's to say, and
 * so are the words after it. Crossing into the window while the sheet is open, koott-b answers
 * WITHIN_24H and the late step takes over (onLate).
 */
export function CancelStep({ session, onDone, onLate, onClose, onMove, onPhase }) {
  const [step, setStepState] = useState('ask'); // ask | confirm | busy | done
  const [msg, setMsg] = useState('');
  const [err, setErr] = useState('');
  const h = hoursToStart(session);
  const early = h !== null && h >= CANCEL_WINDOW_HOURS;
  const requested = Boolean(session.cancel_request);
  const cancelling = useCancelling(session.id);
  // Asked once already: there is no first question to draw, so the sheet shows its own title.
  useEffect(() => { if (requested) onPhase?.('confirm'); }, [requested, onPhase]);
  const setStep = (next) => {
    setStepState(next);
    onPhase?.(next === 'ask' ? 'pick' : next === 'done' ? 'done' : 'confirm');
  };

  const cancel = async () => {
    if (step === 'busy') return;
    setStep('busy'); setErr('');
    try {
      const res = await clientApi.cancelSession(session.id);
      if (res && res.success === false) throw new Error(res.message || res.error || 'Could not cancel.');
      setMsg(res?.message || 'Done.');
      setStep('done');
      onDone?.();
    } catch (e) {
      if (e?.code === 'WITHIN_24H') { onLate(e.message); return; }
      setErr(errorText(e, 'Could not cancel. Please try again or message us.'));
      setStep('confirm');
    }
  };

  if (step === 'done') {
    return (
      <div className={styles.stack} data-change-step="cancelled">
        <p className={styles.ok} role="status">{msg}</p>
        <Button kind="primary" size="lg" fullWidth onPress={onClose}>Close</Button>
      </div>
    );
  }
  if (requested) {
    return (
      <div className={styles.stack}>
        <p className={styles.note}>You asked to cancel this session. Our team will reply soon; until then it stays booked.</p>
        <Button kind="secondary" size="lg" fullWidth onPress={onClose}>Close</Button>
      </div>
    );
  }
  if (step === 'ask') {
    return (
      <div className={styles.ask} data-change-step="cancel">
        <Art name="move" size={112} />
        {/* The sheet's own title says the same to screen readers. */}
        <p className={styles.askTitle} aria-hidden="true">Would another time help?</p>
        <p className={styles.askText}>{cancelling.kept ? `Rescheduling is free, and your ${cancelling.kept} stays as it is.` : 'Rescheduling is free.'}</p>
        <MainButton onClick={onMove}>Pick another time</MainButton>
        <button type="button" className={styles.askCancel} onClick={() => setStep('confirm')}>
          {!early ? 'Ask to cancel this session'
            : cancelling.back && Number(session.amount ?? session.price) > 0 ? 'Cancel and get a refund' : 'Cancel this session'}
        </button>
      </div>
    );
  }
  return (
    <div className={styles.stack} data-change-step="cancel">
      <p className={styles.box}>
        <strong>Cancelling</strong>
        <span>{cancelling.rule}</span>
        <span>Less than {CANCEL_WINDOW_HOURS} hours before: not refunded. You can send a request to our team or talk to us on WhatsApp.</span>
      </p>
      {err ? <p className={styles.error} role="alert">{err}</p> : null}
      <p className={styles.note}>{early
        ? cancelling.question
        : `Your session is in less than ${CANCEL_WINDOW_HOURS} hours. Send a cancellation request to our team?`}</p>
      <div className={styles.pair}>
        <Button kind="secondary" size="lg" fullWidth isDisabled={step === 'busy'} onPress={() => { setErr(''); setStep('ask'); }}>Back</Button>
        <Button kind="danger" size="lg" fullWidth loading={step === 'busy'} onPress={cancel}>
          {early ? 'Yes, cancel' : 'Yes, send request'}
        </Button>
      </div>
    </div>
  );
}

/* ── move your session: once more before it is sent ──────────────────────── */

/** "Fri, 1 Jan, 7:00 PM" in one zone (some engines leave out the comma after the weekday). */
export const whenText = (instant, tz) => `${dateLabel(instant, tz, { weekday: 'short' })}, ${dateLabel(instant, tz, { day: 'numeric', month: 'short' })}, ${timeLabel(instant, tz)}`;

/** From, to, and what it costs: koott-b charges nothing for a move. */
export function MoveCheck({ session, slot, timeZone, busy, error, onConfirm }) {
  // In the clock the time was just picked in, never another one.
  const when = (at) => whenText(at, timeZone || IST);
  return (
    <div className={styles.check} data-change-step="check">
      <dl className={styles.checkBox}>
        <div><dt>From</dt><dd className={styles.checkOld}><s>{when(startOf(session))}</s></dd></div>
        <div><dt>To</dt><dd>{when(new Date(slot.startsAt))}</dd></div>
        <div className={styles.checkPay}><dt>To pay</dt><dd>{inr(0)}</dd></div>
      </dl>
      {error ? <p className={styles.error} role="alert">{error}</p> : null}
      <MainButton onClick={onConfirm} disabled={busy} aria-busy={busy}>Move session</MainButton>
    </div>
  );
}

/* ── a reschedule that needs the admin's approval ────────────────────────── */

export function ApprovalStep({ reason, note, onNote, busy, error, onBack, onSend }) {
  return (
    <div className={styles.stack} data-change-step="approval">
      <p className={styles.box}>
        <strong>Reason for approval:</strong>
        <span>{reason}</span>
      </p>
      <p className={styles.note}>Your reschedule request will be sent to the admin for review and approval.</p>
      <p className={styles.note}>You will be notified of the admin&apos;s response through:</p>
      <ul className={styles.list}>
        <li>Email notification</li>
        <li>WhatsApp message</li>
        <li>In-app notification</li>
      </ul>
      <TextArea
        label="Reason for reschedule request (optional):"
        placeholder="Please provide a reason for rescheduling (optional)..."
        rows={3}
        value={note}
        onChange={onNote}
      />
      {error ? <p className={styles.error} role="alert">{error}</p> : null}
      <div className={styles.pair}>
        <Button kind="secondary" size="lg" fullWidth isDisabled={busy} onPress={onBack}>Cancel</Button>
        <Button kind="primary" size="lg" fullWidth loading={busy} onPress={onSend}>Request Reschedule</Button>
      </div>
    </div>
  );
}

/* ── change therapist: who instead ───────────────────────────────────────── */

/**
 * The other therapists (the public list, as SwitchSheet read it). Every one who takes
 * bookings is "Choose": koott-b alone decides whether the switch is the team's (a package, or a
 * therapist who costs more than was paid: 409 NEEDS_TEAM → the late step with its
 * words). SwitchSheet's own price check read `individual_session_price`, which the
 * public list does not carry (it sends `price`), so it never fired; that is kept.
 */
export function SwitchList({ session, onPick }) {
  const [list, setList] = useState(null);
  const [err, setErr] = useState('');
  useEffect(() => {
    let on = true;
    publicApi.therapists.all()
      .then((r) => { if (on) setList(((r?.data?.psychologists) || r?.psychologists || []).filter((p) => String(p.id) !== String(session.psychologist_id))); })
      .catch((e) => { if (on) { setErr(errorText(e, 'Could not load therapists.')); setList([]); } });
    return () => { on = false; };
  }, [session.psychologist_id]);
  return (
    <div className={styles.stack} data-change-step="switch">
      <p className={styles.note}>Choose who you&apos;d like to see instead, then pick a time that suits you. Your session moves to them; nothing else changes.</p>
      {err ? <p className={styles.error} role="alert">{err}</p> : null}
      {!list ? <p className={styles.muted}>Loading therapists…</p> : (
        <div className={styles.therapists}>
          {list.map((p) => {
            const name = p.name || [p.first_name, p.last_name].filter(Boolean).join(' ');
            const inner = (
              <>
                <Avatar name={name || '?'} src={p.cover_image_url || p.profile_picture_url || undefined} size={44} decorative />
                <span className={styles.rowText}>
                  <span className={styles.rowTitle}>{name}</span>
                  <span className={styles.rowSub}>{p.designation || 'Therapist'}</span>
                </span>
              </>
            );
            // Shown on the site but taking no bookings (story 2.4): listed, not offered.
            if (!isBookable(p)) {
              return <div key={p.id} className={`${styles.therapist} ${styles.isOff}`}>{inner}<span className={styles.rowSub}>{NOT_TAKING}</span></div>;
            }
            return (
              <button key={p.id} type="button" className={styles.therapist} onClick={() => onPick({ ...p, name })}>
                {inner}
                <span className={styles.go}>Choose</span>
              </button>
            );
          })}
          {!list.length && !err ? <p className={styles.muted}>No other therapists are available right now.</p> : null}
        </div>
      )}
    </div>
  );
}

/* ── a time taken meanwhile ──────────────────────────────────────────────── */

export function TakenNotice({ lostLabel, suggestDate, suggestTime, searching, onTake, onSeeOthers }) {
  return (
    <div className={styles.taken} role="alert" data-change-taken="">
      <p className={styles.takenTitle}>Oops! That slot was just booked</p>
      <p className={styles.takenText}>Someone else booked {lostLabel || 'the time you picked'} before you could finish. Please pick a new available time.</p>
      {suggestTime ? (
        <span className={styles.suggest}>
          <span>Nearest available</span>
          <strong>{suggestDate} · {suggestTime}</strong>
        </span>
      ) : searching ? <p className={styles.takenText}>Finding the nearest available time…</p> : null}
      <div className={styles.actions}>
        {suggestTime ? <Button kind="primary" fullWidth onPress={onTake}>Book {suggestTime} instead</Button> : null}
        <Button kind="secondary" fullWidth onPress={onSeeOthers}>{suggestTime ? 'See all available times' : 'See available times'}</Button>
      </div>
    </div>
  );
}

/** A koott-b answer that closes the step (a request sent for approval). */
export function NoteStep({ text, onClose }) {
  return (
    <div className={styles.stack} data-change-step="note">
      <p className={styles.ok} role="status">{text}</p>
      <Button kind="primary" size="lg" fullWidth onPress={onClose}>Close</Button>
    </div>
  );
}
