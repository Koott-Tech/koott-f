'use client';

/**
 * Change Date & Time, and Change therapist's time with the new therapist (story 5.2,
 * Flow 2): Booking's own SlotStep (the fortnight strip, "View more dates", the free
 * starts), in the client's zone with a static zone chip, from the same slot source as
 * before (lib/sessionSlots fetchSlots). What is sent is the slot's IST date and time.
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
import { SlotStep } from '@/components/features/booking';
import { Button } from '@/components/primitives/Button';
import { zoneLabel } from '@/lib/format';
import { dateLabel, timeLabel } from '@/lib/sessionSlots';
import { isSlotTaken, teamCode } from './changeRules';
import { ApprovalStep, TakenNotice } from './ChangeSteps';
import { useSessionSlots } from './useSessionSlots';
import styles from './ChangeSheet.module.css';

const shortDay = (instant, tz) => dateLabel(instant, tz, { weekday: 'short', day: 'numeric', month: 'short' });

export function TimeStep({ psychologistId, kind, tz, submitLabel, approval = '', check, submit, onSuccess, onTeam, onPhase, fallbackError }) {
  const slots = useSessionSlots({ psychologistId, kind, tz });
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [taken, setTaken] = useState(null); // the slot someone else got
  const [approving, setApproving] = useState(false);
  const [checking, setChecking] = useState(null); // the slot being checked once more
  const [note, setNote] = useState('');
  const zone = (() => { const short = zoneLabel(tz); return { id: short === 'IST' ? 'IST' : tz, short }; })();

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
      <SlotStep
        todayKey={slots.todayKey}
        stripDays={slots.stripDays}
        stripBusy={slots.stripBusy}
        freeOn={slots.freeOn}
        day={slots.day}
        onDay={(k) => slots.showDay(k)}
        collapsed={slots.collapsed}
        onClearPicked={slots.clearPickedDay}
        monthOpen={slots.monthOpen}
        onToggleMonth={slots.toggleMonth}
        month={slots.month}
        onMonth={slots.moveMonth}
        openDays={slots.openDays}
        daysBusy={slots.daysBusy}
        daysErr={slots.daysErr}
        onMonthDay={(k) => slots.showDay(k, true)}
        soonErr={slots.soonErr}
        onRetry={slots.retry}
        slot={slots.slot}
        onPick={(x) => { setError(''); setTaken(null); slots.choose(x); }}
        zone={zone}
        onZone={null}
      />
      {error ? <p className={styles.error} role="alert">{error}</p> : null}
      <Button kind="primary" size="lg" fullWidth isDisabled={!slots.slot} loading={busy} onPress={() => confirm()}>
        {submitLabel}
      </Button>
    </div>
  );
}

export default TimeStep;
