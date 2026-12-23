'use client';

import { useCallback, useEffect, useRef, useState } from 'react';
import { adminApi } from '@/lib/api/staff';
import { cx } from '@/lib/board/cx';
import { kindForPackageType, typeInstead } from '@/lib/sessionLengths';
import { ErrorText, Hint } from './fields';
import { hhmm } from './formUtils';

// One day's free starts, kept briefly per therapist, day, length and the
// session being moved: the admin API is rate limited per person, so a form
// re-opened, or two rows on the same day, reuse one answer.
const CACHE_MS = 30_000;
const cache = new Map(); // key → { at, promise }

/** Forget cached free times (tests; after a booking is made). */
export function clearFreeTimesCache() {
  cache.clear();
}

const to24 = (label) => {
  const m = String(label || '').trim().match(/^(\d{1,2}):(\d{2})\s*(AM|PM)$/i);
  if (!m) return String(label || '').slice(0, 5);
  let h = Number(m[1]) % 12;
  if (m[3].toUpperCase() === 'PM') h += 12;
  return `${String(h).padStart(2, '0')}:${m[2]}`;
};

/** koott-b's answer for one day; asked again with `typeInstead` when it is not cut for `type`. */
async function readFreeTimes(psychologistId, date, type, excludeSessionId) {
  const res = await adminApi.getFreeTimes(psychologistId, date, { type, excludeSessionId });
  if (res && res.success === false) throw new Error(res.message || 'Couldn’t load the free times.');
  const other = typeInstead(type, res?.data?.sessionMinutes);
  return other ? readFreeTimes(psychologistId, date, other, excludeSessionId) : res;
}

function loadFreeTimes({ psychologistId, date, kind, excludeSessionId }, force) {
  const key = [psychologistId, date, kind, excludeSessionId || ''].join('|');
  const hit = cache.get(key);
  if (!force && hit && Date.now() - hit.at < CACHE_MS) return hit.promise;
  const promise = readFreeTimes(psychologistId, date, kind, excludeSessionId).then((res) => {
    const day = (res?.data?.availability || []).find((d) => d.date === date);
    return (day?.available_slots || []).map((label) => ({ label, time: to24(label) }));
  });
  cache.set(key, { at: Date.now(), promise });
  promise.catch(() => {
    if (cache.get(key)?.promise === promise) cache.delete(key);
  });
  return promise;
}

// Which free-time grid a session uses (the forms' own import).
export { kindForPackageType };

function TimeChip({ label, selected, onPress }) {
  return (
    <button
      type="button"
      aria-pressed={selected}
      onClick={onPress}
      className={cx(
        'rounded-lg border px-2.5 py-1 text-caption-1-medium transition-colors duration-150 ease',
        'outline-none focus-visible:ring-2 focus-visible:ring-border-focus-ring',
        selected
          ? 'border-transparent bg-button-primary text-text-white'
          : 'border-border-button-default bg-background-primary-default text-text-primary hover:bg-background-primary-hover',
      )}
    >
      {label}
    </button>
  );
}

/**
 * FreeTimes: the therapist's real free start times for one day (IST), for
 * booking and rescheduling, with a "Custom time" switch that shows the
 * caller's own time inputs (children) for off-grid times. The BoardUI
 * version of AdminFreeTimes.
 *
 * Free starts come from GET /admin/psychologists/:id/availability: working
 * hours cut by the session's length (individual 50 min, couple 1 h 20 min,
 * others in lib/sessionLengths) with a 10-minute break, minus every session and
 * hold. excludeSessionId counts the session being moved as free.
 *
 * Unlike AdminFreeTimes it doesn't poll every 30 s (the admin API is rate
 * limited): it re-reads when the window regains focus, at most every 30 s,
 * and the server still refuses a time that overlaps another booking. If a
 * re-read drops the picked time, the pick is cleared with a note.
 *
 * value / onChange: 'HH:MM' (24 h). suggestionsOnly: just the free times as
 * one-click picks under the caller's own time field (no custom switch).
 */
export default function FreeTimes({
  psychologistId,
  date,
  kind = 'individual',
  excludeSessionId = null,
  value = '',
  onChange,
  children,
  label = 'Time',
  customLabel = 'Custom time',
  suggestionsOnly = false,
  error,
}) {
  const [state, setState] = useState({ key: '', free: null, labels: {}, error: '' });
  const [custom, setCustom] = useState(false);
  const [lostNote, setLostNote] = useState('');
  const key = psychologistId && date ? [psychologistId, date, kind, excludeSessionId || ''].join('|') : '';
  const valueRef = useRef(value);
  valueRef.current = value;
  const firstLoad = useRef(true);

  const load = useCallback(
    (force) => {
      if (!key) return undefined;
      let live = true;
      loadFreeTimes({ psychologistId, date, kind, excludeSessionId }, force)
        .then((list) => {
          if (!live) return;
          setState((prev) => ({
            key,
            free: list.map((s) => s.time),
            labels: { ...(prev.key === key ? prev.labels : {}), ...Object.fromEntries(list.map((s) => [s.time, s.label])) },
            error: '',
          }));
        })
        .catch(() => {
          if (!live) return;
          setState((prev) =>
            prev.key === key && force
              ? prev
              : { key, free: [], labels: {}, error: 'Couldn’t load the free times. Use a custom time or try again.' },
          );
        });
      return () => {
        live = false;
      };
    },
    [key, psychologistId, date, kind, excludeSessionId],
  );

  useEffect(() => {
    firstLoad.current = true;
    setLostNote('');
    return load(false);
  }, [load]);

  // Re-read when the person comes back to the window (not on a timer).
  useEffect(() => {
    if (!key) return undefined;
    let last = Date.now();
    const refresh = () => {
      if (document.visibilityState !== 'visible' || Date.now() - last < CACHE_MS) return;
      last = Date.now();
      load(true);
    };
    document.addEventListener('visibilitychange', refresh);
    window.addEventListener('focus', refresh);
    return () => {
      document.removeEventListener('visibilitychange', refresh);
      window.removeEventListener('focus', refresh);
    };
  }, [key, load]);

  const free = state.key === key ? state.free : null;
  const labels = state.key === key ? state.labels : {};

  // First list for a day: a time already set that isn't a free start (an
  // off-grid session) opens in custom mode. A later re-read that drops the
  // picked free time: someone booked it meanwhile; clear it and say so.
  useEffect(() => {
    if (!free || suggestionsOnly) return;
    const picked = hhmm(valueRef.current);
    const gone = picked && !free.includes(picked);
    if (firstLoad.current) {
      firstLoad.current = false;
      if (gone) setCustom(true);
      return;
    }
    if (gone && !custom) {
      setLostNote(`${labels[picked] || picked} is no longer free: it was just booked. Pick another time.`);
      onChange?.('');
    }
  }, [free]); // eslint-disable-line react-hooks/exhaustive-deps

  if (!psychologistId) return <Hint>Pick a therapist first.</Hint>;
  if (!date) return <Hint>Pick a date first.</Hint>;

  const picked = hhmm(value);
  const chips =
    free === null ? (
      <p className="text-caption-1-regular text-text-tertiary" role="status">
        Loading free times…
      </p>
    ) : free.length ? (
      <div className="flex flex-wrap gap-1.5" role="group" aria-label="Free times">
        {free.map((t) => (
          <TimeChip
            key={t}
            label={labels[t] || t}
            selected={picked === t}
            onPress={() => {
              setLostNote('');
              onChange?.(t);
            }}
          />
        ))}
      </div>
    ) : (
      <p className="text-caption-1-regular text-text-secondary">No free times that day in the therapist’s hours.</p>
    );

  if (suggestionsOnly) {
    return (
      <div className="flex flex-col gap-1.5">
        <span className="text-caption-1-medium text-text-secondary">Therapist’s free times that day (IST)</span>
        {chips}
        <ErrorText>{state.key === key ? state.error : ''}</ErrorText>
      </div>
    );
  }

  return (
    <div className="flex flex-col gap-2">
      <div className="flex items-center justify-between gap-2">
        <span className="text-body-medium text-text-primary">
          {label} <span className="text-text-secondary">{custom ? '(custom, IST)' : '(free times, IST)'}</span>
        </span>
        <button
          type="button"
          className="text-caption-1-medium text-text-primary underline underline-offset-2"
          onClick={() => {
            setCustom((c) => !c);
            setLostNote('');
            if (custom) onChange?.('');
          }}
        >
          {custom ? 'Show free times' : customLabel}
        </button>
      </div>
      {custom ? (
        <div className="flex flex-col gap-2">
          {children}
          <Hint>Outside the therapist’s free times. Saving is still refused if it overlaps another booking.</Hint>
        </div>
      ) : (
        chips
      )}
      {!custom && free && !free.length ? (
        <button
          type="button"
          className="self-start text-caption-1-medium text-text-primary underline underline-offset-2"
          onClick={() => setCustom(true)}
        >
          Set a custom time
        </button>
      ) : null}
      <ErrorText>{lostNote}</ErrorText>
      <ErrorText>{state.key === key ? state.error : ''}</ErrorText>
      <ErrorText>{error}</ErrorText>
    </div>
  );
}
