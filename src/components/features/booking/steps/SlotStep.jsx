'use client';

import { useMemo } from 'react';
import { Button } from '@/components/primitives/Button';
import { Icon } from '@/components/primitives/Icon';
import { IconButton } from '@/components/primitives/IconButton';
import { fromYmd, ymd } from '@/lib/sessionSlots';
import { DOW, MONTHS } from '../constants';
import s from './Steps.module.css';

const WEEK = ['S', 'M', 'T', 'W', 'T', 'F', 'S'];

/** One day card (68×82): the band (TODAY, or the weekday) and the date. */
function DayCard({ dayKey: key, todayKey, on, free, busy, onPick, picked = false, children }) {
  const d = fromYmd(key);
  const none = !busy && free === 0;
  return (
    <button
      type="button"
      className={`${s.day}${key === todayKey ? ` ${s.isToday}` : ''}${picked ? ` ${s.isPicked}` : ''}`}
      aria-pressed={on}
      disabled={none || busy}
      onClick={() => onPick(key)}
    >
      {picked ? (
        <>
          <span className={s.dayBand}>{MONTHS[d.getMonth()].slice(0, 3).toUpperCase()}</span>
          <span className={s.dayNum}>{d.getDate()}<span className={s.sr}> {DOW[d.getDay()]}</span></span>
        </>
      ) : (
        <>
          <span className={s.dayBand}>{key === todayKey ? 'Today' : DOW[d.getDay()]}</span>
          <span className={s.dayNum}>{d.getDate()}<span className={s.sr}> {MONTHS[d.getMonth()]}</span></span>
        </>
      )}
      {none && <span className={s.full}>Full</span>}
      {children}
    </button>
  );
}

/** The month behind "View more dates": a day with a free time has a lime dot. */
function MonthGrid({ month, onMonth, openDays, busy, error, todayKey, day, onPick }) {
  const cells = useMemo(() => {
    const first = new Date(month.getFullYear(), month.getMonth(), 1);
    const out = Array(first.getDay()).fill(null);
    const last = new Date(month.getFullYear(), month.getMonth() + 1, 0).getDate();
    for (let i = 1; i <= last; i += 1) out.push(ymd(new Date(month.getFullYear(), month.getMonth(), i)));
    return out;
  }, [month]);
  return (
    <div className={s.month} data-month-grid="">
      <div className={s.monthTop}>
        <IconButton icon="chevron-left" size="sm" aria-label="Previous month" onPress={() => onMonth(-1)} />
        <span className={s.monthName}>{MONTHS[month.getMonth()]} {month.getFullYear()}</span>
        <IconButton icon="chevron-right" size="sm" aria-label="Next month" onPress={() => onMonth(1)} />
      </div>
      <div className={`${s.monthGrid}${busy ? ` ${s.isBusy}` : ''}`}>
        {WEEK.map((w, i) => <span key={`${w}${i}`} className={s.dow} aria-hidden="true">{w}</span>)}
        {cells.map((key, i) => {
          if (!key) return <span key={`x${i}`} />;
          const off = busy || key < todayKey || !(openDays[key]?.length);
          return (
            <button
              key={key} type="button" className={s.monthDay} disabled={off} aria-pressed={day === key}
              aria-label={fromYmd(key).toLocaleDateString('en-GB', { weekday: 'long', day: 'numeric', month: 'long' })}
              onClick={() => onPick(key)}
            >
              {fromYmd(key).getDate()}
            </button>
          );
        })}
      </div>
      {!busy && error && <p className={s.someoneText}>We could not load the free times. Please try again.</p>}
    </div>
  );
}

/**
 * Step · Select slot (Figma 7858:85753, 10305:8206; B1): the fortnight as day cards,
 * "View more dates ›" for the month, a dashed rule, then "Select start time of
 * therapy" with the zone (IST unless the client chose another, B5) and the free
 * starts in two columns. A date picked from the month collapses the strip to that
 * card with a ✕ that brings the strip back. A time is the answer (no Continue).
 */
export function SlotStep({
  todayKey, stripDays, stripBusy, freeOn, day, onDay, collapsed, onClearPicked,
  monthOpen, onToggleMonth, month, onMonth, openDays, daysBusy, daysErr, onMonthDay,
  soonErr, onRetry, slot, onPick, zone, onZone,
}) {
  const times = day ? freeOn(day) : [];
  const busy = stripBusy && !times.length;
  return (
    <>
      {collapsed ? (
        <div className={s.days}>
          <span className={s.pickedWrap}>
            <DayCard dayKey={day} todayKey={todayKey} on picked free={times.length} busy={false} onPick={() => {}} />
            <button type="button" className={s.clear} aria-label="Clear the date" onClick={onClearPicked}>
              <Icon name="x-close" size={16} tone="current" />
            </button>
          </span>
        </div>
      ) : (
        <div className={s.days} role="group" aria-label="Choose a day">
          {stripDays.map((key) => (
            <DayCard
              key={key} dayKey={key} todayKey={todayKey} on={day === key}
              free={freeOn(key).length} busy={stripBusy} onPick={onDay}
            />
          ))}
        </div>
      )}

      <button type="button" className={s.more} aria-expanded={monthOpen} onClick={onToggleMonth}>
        View more dates
        <span className={s.moreIcon}><Icon name="chevron-right" size={16} tone="current" /></span>
      </button>

      {monthOpen && (
        <MonthGrid
          month={month} onMonth={onMonth} openDays={openDays} busy={daysBusy} error={daysErr}
          todayKey={todayKey} day={day} onPick={onMonthDay}
        />
      )}

      <span className={s.rule} aria-hidden="true" />

      <div className={s.form}>
        <div className={s.timesHead}>
          <h2 className={s.timesTitle}>Select start time of therapy</h2>
          {onZone ? (
            <button type="button" className={s.zoneButton} onClick={onZone}>
              <span className={s.sr}>Time zone </span>
              {zone.id === 'IST'
                ? <img className={s.flag} src="/design/booking3/flag-india-round.svg" alt="" width={22} height={22} style={{ width: 22, height: 22 }} />
                : <Icon name="globe-01" size={20} tone="current" />}
              {zone.short}
              <span className={s.sr}>, change</span>
              <Icon name="chevron-down" size={16} tone="current" />
            </button>
          ) : <span className={s.zoneButton}>{zone.short}</span>}
        </div>
        {times.length > 0 && (
          <div className={s.times} role="group" aria-label="Free start times">
            {times.map((x) => (
              <button
                key={x.startsAt} type="button" className={s.time}
                aria-pressed={slot?.startsAt === x.startsAt} onClick={() => onPick(x)}
              >
                {x.label}
              </button>
            ))}
          </div>
        )}
        {busy && <p className={s.someoneText}>Checking…</p>}
        {!busy && !times.length && !soonErr && <p className={s.someoneText}>No free times that day.</p>}
        {!busy && soonErr && !times.length && (
          <div className={s.someoneRow}>
            <span className={s.someoneText}>We could not load the free times.</span>
            <Button kind="secondary" size="sm" onPress={onRetry}>Try again</Button>
          </div>
        )}
      </div>
    </>
  );
}

export default SlotStep;
