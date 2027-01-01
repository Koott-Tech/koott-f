'use client';

import { useEffect, useState } from 'react';

/**
 * When a session can be joined (Figma 10946:9917 and the frames after it, 1 Jan 2027).
 * "Join wakes up 10 minutes before", the number koott-b's emails give too.
 */
export const JOIN_OPENS_MS = 10 * 60 * 1000;
/** The last hour, when the card turns green and counts down. */
export const SOON_MS = 60 * 60 * 1000;
const MIN = 60 * 1000;

/**
 * Where a session stands at `now`:
 *   later     more than an hour away
 *   soon      inside the last hour, not open yet
 *   open      the last 10 minutes
 *   started   until `endsAt`
 *   over      after it
 * `minutes` counts to the start (rounded up), or since it (`started`); `opensIn` to the
 * moment Join opens.
 */
export function joinState(at, endsAt, now = Date.now()) {
  const start = at instanceof Date ? at.getTime() : NaN;
  if (Number.isNaN(start)) return { phase: 'later', minutes: null, opensIn: null, joinable: false };
  const left = start - now;
  if (left <= 0) {
    const over = endsAt != null && now >= endsAt;
    return { phase: over ? 'over' : 'started', minutes: Math.floor((now - start) / MIN), opensIn: 0, joinable: !over };
  }
  const minutes = Math.ceil(left / MIN);
  if (left <= JOIN_OPENS_MS) return { phase: 'open', minutes, opensIn: 0, joinable: true };
  return { phase: left <= SOON_MS ? 'soon' : 'later', minutes, opensIn: Math.ceil((left - JOIN_OPENS_MS) / MIN), joinable: false };
}

/** How long until the words above change; null when there is nothing to wait for. */
export function nextTick(at, endsAt, now) {
  const start = at instanceof Date ? at.getTime() : NaN;
  if (Number.isNaN(start) || (endsAt != null && now >= endsAt)) return null;
  const left = start - now;
  if (left > SOON_MS) return left - SOON_MS;
  // To the next whole minute before or after the start.
  return left > 0 ? left % MIN || MIN : MIN - (-left % MIN);
}

/** setTimeout cannot wait longer than this; a page is not left open for a day either. */
const MAX_WAIT = 24 * 60 * MIN;

/**
 * joinState, kept right while the page stays open: nothing runs until the last hour, then
 * once a minute until `endsAt`.
 */
export function useJoinWindow(at, endsAt = null) {
  const [now, setNow] = useState(() => Date.now());
  const start = at instanceof Date ? at.getTime() : null;

  useEffect(() => {
    if (start == null) return undefined;
    let timer;
    const wait = () => {
      const ms = nextTick(new Date(start), endsAt, Date.now());
      if (ms == null || ms > MAX_WAIT) return;
      timer = setTimeout(() => { setNow(Date.now()); wait(); }, ms + 50);
    };
    wait();
    return () => clearTimeout(timer);
  }, [start, endsAt]);

  return { now, ...joinState(at, endsAt, now) };
}
