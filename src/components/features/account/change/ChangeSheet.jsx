'use client';

/**
 * Reschedule or cancel, in one sheet on the session (story 5.2; EX-14, EX-5; Flow 2).
 * It replaced /dashboard's ManageMenu, UpdateSheet, LateSheet, SwitchSheet and the two
 * RescheduleModals, with their rules (changeRules), calls and words. Session details,
 * Account and My sessions' next card open it; the URL and the screen under it do not
 * change. It is the shared Sheet: one at a time, Esc, the veil and Back close it, focus
 * goes back to the button that opened it, the WhatsApp button steps aside.
 *
 *   const change = useChangeSheet({ onChanged: reload, timeZone });
 *   change.open(session)               the choices ("Reschedule or cancel")
 *   change.open(session, 'cancel')     straight at a choice (the ⋮ menu's keys:
 *                                      'reschedule' | 'change-therapist' | 'cancel')
 *   {change.sheet}                     inside the page's 12 Dec root (its portal)
 *
 * Steps: choices → time (→ approval) | cancel | switch → switch-time, and the late step
 * (a request already with the team, or a change only the team can make) or, inside
 * 24 hours, "It’s too close to cancel" (Figma 7.16). koott-b decides every cancel, refund, move and switch; the sheet shows its
 * words. After a change `onChanged` runs (the page reads the session again) and the
 * account's cached reads are forgotten (clearClientReads). A move is checked once more
 * ("Move your session?", Figma 10904:10779) and so is a switch ("Review and pay", ₹0);
 * both end on DonePage ("Session moved", "Jalita is your therapist").
 */

import { useCallback, useEffect, useRef, useState } from 'react';
import { clientApi } from '@/lib/api/client';
import { clearClientReads } from '@/lib/api/useApi';
import { Sheet } from '@/components/primitives/Sheet';
import { clientTimeZone } from '@/lib/sessionSlots';
import {
  approvalReason, dearerReason, firstStep, kindOfMenuKey, lateCopy, rescheduleBody, sessionLine, slotKindOf, switchKindOf, switchBody, tooLateCopy,
  withinChangeWindow,
} from './changeRules';
import { CancelStep, ChoicesStep, LateStep, MoveCheck, NoteStep, TooLateStep } from './ChangeSteps';
import { DonePage } from './DonePage';
import { SwitchList, SwitchReview } from './SwitchSteps';
import { firstNameOf } from '../sessionData';
import { nameOf, startOf } from '../shared';
import { FreeChip, TimeStep } from './TimeStep';
import styles from './ChangeSheet.module.css';

/** The first cancel screen's heading (Figma 10946:11075). */
const CANCEL_ASK = 'Would another time help?';
const REQUEST_SENT = /request sent/i;

function startView(session, kind) {
  if (!session) return { step: 'choices' };
  return kind ? firstStep(kind, session, Date.now()) : { step: 'choices' };
}

export function ChangeSheet({ session, kind, isOpen, onClose, onChanged, timeZone }) {
  const [view, setView] = useState(() => startView(session, kind));
  // The approval rule is judged when the sheet opens (koott-b judges it again).
  const [approval] = useState(() => (session ? approvalReason(session, Date.now()) : ''));
  const [phase, setPhase] = useState('pick');
  const tz = timeZone || clientTimeZone();

  const changed = useCallback(() => {
    clearClientReads();
    onChanged?.();
  }, [onChanged]);

  // A step that replaces the control in focus (Change Date & Time, Cancel this
  // session, Send a request…) would drop focus to the page behind; it goes to the
  // dialog instead, so Tab and screen readers stay in the sheet (3.11).
  const bodyRef = useRef(null);
  useEffect(() => {
    const el = bodyRef.current;
    if (!isOpen || !el || typeof MutationObserver === 'undefined') return undefined;
    const keep = () => {
      const dialog = el.closest('[role="dialog"]');
      if (dialog && !dialog.contains(document.activeElement)) dialog.focus();
    };
    const watch = new MutationObserver(keep);
    watch.observe(el, { childList: true, subtree: true });
    return () => watch.disconnect();
  }, [isOpen]);

  if (!session) return null;

  const go = (k) => { setPhase('pick'); setView(startView(session, k)); };
  const toLate = (k, reason, tooLate = false) => { setPhase('pick'); setView({ step: 'late', kind: k, reason, tooLate }); };

  if (view.step === 'done') {
    return <DonePage isOpen={isOpen} kind={view.done} session={session} slot={view.slot} therapist={view.therapist} timeZone={tz} onClose={onClose} />;
  }

  let title = 'Manage your session';
  let body = null;
  // The check and the first cancel screen say it themselves; the cancel one draws its own title.
  let line = sessionLine(session);
  let ownTitle = false;
  let headEnd;
  switch (view.step) {
    case 'late':
      // Inside the window the reason and a person; a request already sent keeps saying so.
      if ((view.tooLate || withinChangeWindow(session)) && session.change_request?.kind !== view.kind) {
        title = tooLateCopy(view.kind, session).title;
        ownTitle = true;
        line = null;
        body = <TooLateStep session={session} kind={view.kind} onClose={onClose} />;
        break;
      }
      title = lateCopy(view.kind).title;
      body = <LateStep session={session} kind={view.kind} reason={view.reason} onSent={changed} onClose={onClose} />;
      break;
    case 'cancel':
      ownTitle = phase === 'pick';
      title = ownTitle ? CANCEL_ASK : phase === 'done' ? 'Update your session' : 'Cancel this session?';
      if (ownTitle) line = null;
      body = (
        <CancelStep session={session} onDone={changed} onLate={(reason) => toLate('cancel', reason, true)} onClose={onClose}
          onMove={() => go('reschedule')} onPhase={setPhase} />
      );
      break;
    case 'time':
      title = phase === 'approve' ? 'Reschedule Request Approval Required' : phase === 'check' ? 'Move your session?' : 'Move to';
      if (phase === 'check') line = null;
      // The step itself says when the session is now.
      if (phase === 'pick') { line = nameOf(session.psychologist); headEnd = <FreeChip />; }
      body = (
        <TimeStep
          psychologistId={session.psychologist_id}
          kind={slotKindOf(session)}
          tz={tz}
          firstName={firstNameOf(session.psychologist)}
          from={startOf(session)}
          approval={approval}
          check={(props) => <MoveCheck session={session} timeZone={tz} {...props} />}
          fallbackError="Failed to reschedule session"
          submit={(slot, reason) => clientApi.rescheduleSession(session.id, rescheduleBody(session, slot, reason))}
          onSuccess={(res, slot) => {
            changed();
            if (REQUEST_SENT.test(res?.message || '')) { setView({ step: 'note', text: res.message }); return; }
            setView({ step: 'done', done: 'moved', slot });
          }}
          onTeam={(e) => toLate('reschedule', e.message, e.code === 'WITHIN_24H')}
          onPhase={setPhase}
        />
      );
      break;
    case 'switch':
      title = 'Change therapist';
      line = 'You only pay the difference.';
      body = (
        <SwitchList
          session={session}
          timeZone={tz}
          onPick={(therapist, slot) => { setPhase(slot ? 'check' : 'pick'); setView({ step: 'switch-time', therapist, slot }); }}
          onDearer={(therapist) => toLate('switch', dearerReason(therapist))}
          onKeep={onClose}
        />
      );
      break;
    case 'switch-time': {
      const name = view.therapist?.name;
      title = phase === 'check' ? 'Review and pay' : `Choose a time with ${name || 'your new therapist'}`;
      if (phase === 'check') line = null;
      body = (
        <TimeStep
          psychologistId={view.therapist.id}
          kind={switchKindOf(session, view.therapist)}
          tz={tz}
          firstName={firstNameOf(view.therapist)}
          start={view.slot}
          check={(props) => <SwitchReview session={session} therapist={view.therapist} timeZone={tz} {...props} />}
          fallbackError="Failed to reschedule session"
          submit={(slot) => clientApi.switchTherapist(session.id, switchBody(view.therapist, slot))}
          onSuccess={(_, slot) => {
            changed();
            setView({ step: 'done', done: 'switched', slot, therapist: view.therapist });
          }}
          onTeam={(e) => toLate('switch', e.message, e.code === 'WITHIN_24H')}
          onPhase={setPhase}
        />
      );
      break;
    }
    case 'note':
      title = 'Reschedule Session';
      body = <NoteStep text={view.text} onClose={onClose} />;
      break;
    default:
      body = <ChoicesStep session={session} onPick={go} />;
  }

  return (
    <Sheet
      isOpen={isOpen}
      onOpenChange={(open) => { if (!open) onClose(); }}
      title={title}
      description={line}
      hideTitle={ownTitle}
      headEnd={headEnd}
      className={styles.sheet}
    >
      <div ref={bodyRef} data-change-sheet="" data-step={view.step}>{body}</div>
    </Sheet>
  );
}

/**
 * The page's side: which session the sheet is about, and open / close. Opened from a
 * ⋮ menu, it waits until the menu has closed and handed focus back to its ⋮ (a few
 * frames at most), so the sheet returns focus there when it closes; if focus is lost
 * anyway (it lands on the page's body), it goes back to the control that opened it.
 */
export function useChangeSheet({ onChanged, timeZone } = {}) {
  const [target, setTarget] = useState(null); // { session, kind, n, open }
  const seq = useRef(0);
  const opener = useRef(null);
  const open = useCallback((session, key) => {
    if (!session) return;
    seq.current += 1;
    const next = { session, kind: kindOfMenuKey(key), n: seq.current, open: true };
    if (!key || typeof window === 'undefined') {
      opener.current = typeof document !== 'undefined' ? document.activeElement : null;
      setTarget(next);
      return;
    }
    // The ⋮ that owns the open menu (react-aria marks it expanded).
    const trigger = document.querySelector('[aria-haspopup][aria-expanded="true"]');
    opener.current = trigger;
    let frames = 0;
    const wait = () => {
      frames += 1;
      if (!trigger || document.activeElement === trigger || frames > 20) setTarget(next);
      else window.requestAnimationFrame(wait);
    };
    window.requestAnimationFrame(wait);
  }, []);
  const close = useCallback(() => {
    setTarget((t) => (t ? { ...t, open: false } : t));
    const back = opener.current;
    if (back && typeof window !== 'undefined') {
      // Once the sheet has gone (and react-aria has put focus back), check where it is.
      let frames = 0;
      const check = () => {
        frames += 1;
        const at = document.activeElement;
        if (at && at.closest?.('[role="dialog"]') && frames < 60) { window.requestAnimationFrame(check); return; }
        if ((!at || at === document.body) && back.isConnected) back.focus();
      };
      window.requestAnimationFrame(check);
    }
  }, []);
  const sheet = target ? (
    <ChangeSheet
      key={target.n}
      session={target.session}
      kind={target.kind}
      isOpen={target.open}
      onClose={close}
      onChanged={onChanged}
      timeZone={timeZone}
    />
  ) : null;
  return { open, close, sheet, isOpen: Boolean(target?.open) };
}

export default ChangeSheet;
