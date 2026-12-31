'use client';

/**
 * Change Date & Time, and Change therapist's time with the new therapist (story 5.2,
 * Flow 2): the shared TimePicker (the fortnight strip, the month behind "More", the
 * free starts by part of the day), in the client's zone with no way to change it, from
 * lib/sessionSlots fetchSlots. What is sent is the slot's IST date and time.
 *
 * Reschedule (Figma 10904:10702): `from`, the session's start, is "Now on …" over the
 * days, and with `check` a tap on a time is the answer: it goes on to the check (or the
 * approval). Without `check` (Change therapist, which no frame draws) the time is picked
 * and the button under the times, `submitLabel`, sends it.
 *
 * `submit(slot, reason)` makes the call (clientApi.rescheduleSession or
 * switchTherapist). koott-b's answer is routed:
 *   a code the team handles (changeRules.teamCode)   → onTeam(err): the late step
 *   a taken time (changeRules.isSlotTaken)           → the notice with the nearest free
 *                                                      time, the free times read again
 *   anything else (a 500, no connection, a timeout)  → the message here, the slot kept
 * A reschedule that needs the admin's approval (`approval` is its reason) asks first
 * (ApprovalStep). Any other reschedule is shown once more before it is sent: `check` draws
 * that step ({ slot, busy, error, onConfirm }). `onPhase` tells the sheet, which changes its
 * title ('pick' | 'approve' | 'check').
 */

import { useState } from 'react';
import { TimePicker } from '@/components/composites/TimePicker';
import { Button } from '@/components/primitives/Button';
import { Icon } from '@/components/primitives/Icon';
import { dateLabel, timeLabel } from '@/lib/sessionSlots';
import { isSlotTaken, teamCode } from './changeRules';
import { ApprovalStep, TakenNotice } from './ChangeSteps';
import { useSessionSlots } from './useSessionSlots';
import styles from './ChangeSheet.module.css';
import t from './TimeStep.module.css';

const shortDay = (instant, tz) => dateLabel(instant, tz, { weekday: 'short', day: 'numeric', month: 'short' });
/** "Fri, 1 Jan, 7:00 PM" (some engines leave out the comma after the weekday). */
const whenText = (instant, tz) => `${dateLabel(instant, tz, { weekday: 'short' })}, ${dateLabel(instant, tz, { day: 'numeric', month: 'short' })}, ${timeLabel(instant, tz)}`;

/** Moving costs nothing (lib/policy RESCHEDULE_LINE): the chip at the right of "Move to". */
export const FreeChip = () => <span className={t.free}>Free</span>;

export function TimeStep({ psychologistId, firstName = '', kind, tz, from = null, submitLabel = '', approval = '', check, submit, onSuccess, onTeam, onPhase, fallbackError }) {
  const slots = useSessionSlots({ psychologistId, kind, tz });
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [taken, setTaken] = useState(null); // the slot someone else got
  const [approving, setApproving] = useState(false);
  const [checking, setChecking] = useState(null); // the slot being checked once more
  const [note, setNote] = useState('');

  const send = async (slot, reason) => {
    if (busy || !slot) return;
    setBusy(true);
    setError('');
    try {
      const res = await submit(slot, reason);
      if (res && res.success === false) throw new Error(res.message || fallbackError);
      onSuccess(res, slot);
    } catch (e) {
      if (teamCode(e)) { onTeam(e); return; }
      if (isSlotTaken(e)) {
        setTaken(slot);
        slots.forget(slot);
        setApproving(false);
        setChecking(null);
        onPhase?.('pick');
        return;
      }
      setError(e?.message || fallbackError);
    } finally {
      setBusy(false);
    }
  };

  const confirm = (slot = slots.slot) => {
    if (!slot) return;
    setTaken(null);
    if (approval) { setApproving(true); onPhase?.('approve'); return; }
    if (check) { setError(''); setChecking(slot); onPhase?.('check'); return; }
    send(slot);
  };

  if (approving) {
    return (
      <ApprovalStep
        reason={approval}
        note={note}
        onNote={setNote}
        busy={busy}
        error={error}
        onBack={() => { setApproving(false); setNote(''); setError(''); onPhase?.('pick'); }}
        onSend={() => send(slots.slot, note)}
      />
    );
  }

  if (checking) return check({ slot: checking, busy, error, onConfirm: () => send(checking) });

  const suggestion = taken ? slots.nearest(taken) : null;
  return (
    <div className={styles.stack} data-change-step="time">
      {taken ? (
        <TakenNotice
          lostLabel={`${shortDay(taken.startsAt, tz)}, ${timeLabel(taken.startsAt, tz)}`}
          suggestDate={suggestion ? shortDay(suggestion.startsAt, tz) : ''}
          suggestTime={suggestion ? timeLabel(suggestion.startsAt, tz) : ''}
          searching={!suggestion && slots.busy}
          onTake={() => { slots.choose(suggestion); confirm(suggestion); }}
          onSeeOthers={() => setTaken(null)}
        />
      ) : null}
      {from ? (
        <p className={t.now}><Icon name="calendar" size={16} tone="current" />Now on {whenText(from, tz)}</p>
      ) : null}
      <TimePicker
        firstName={firstName}
        zone={{ tz }}
        todayKey={slots.todayKey}
        days={slots.stripDays}
        freeOn={slots.freeOn}
        day={slots.day}
        onDay={slots.showDay}
        emptyWord="None"
        busy={slots.stripBusy}
        dayBusy={slots.dayBusy}
        error={slots.soonErr || slots.daysErr}
        onRetry={slots.retry}
        month={slots.month}
        onMonth={slots.moveMonth}
        monthFree={slots.openDays}
        monthBusy={slots.daysBusy}
        monthError={slots.daysErr}
        monthIn="inline"
        slot={slots.slot}
        onPick={(x) => { setError(''); setTaken(null); slots.choose(x); if (check) confirm(x); }}
        taken={taken}
      />
      {error ? <p className={styles.error} role="alert">{error}</p> : null}
      {check ? null : (
        <Button kind="primary" size="lg" fullWidth isDisabled={!slots.slot} loading={busy} onPress={() => confirm()}>
          {submitLabel}
        </Button>
      )}
    </div>
  );
}

export default TimeStep;
