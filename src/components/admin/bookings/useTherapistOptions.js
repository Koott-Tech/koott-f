'use client';

import { useEffect, useState } from 'react';
import { adminApi } from '@/lib/api/staff';

// The therapist list changes rarely: one background request per 5 minutes,
// shared by every user of the hook (the admin API is rate limited per person).
const CACHE_MS = 5 * 60_000;
let cached = null; // { at, promise }

/** Forget the cached list: a price was approved, or may have been. */
export function clearTherapistOptionsCache() {
  cached = null;
}

function toOptions(res) {
  const d = res?.data;
  const list = Array.isArray(d) ? d : d?.psychologists || d?.users || [];
  return list
    .filter((p) => p?.id)
    .map((p) => ({
      value: String(p.id),
      label: `${(p.first_name || '').trim()} ${(p.last_name || '').trim()}`.trim() || p.email || 'Unnamed therapist',
      email: p.email || '',
      // The session price the new-booking form prefills its amount from.
      price: p.individual_session_price ?? p.price ?? null,
    }))
    .sort((a, b) => a.label.localeCompare(b.label));
}

function load() {
  if (cached && Date.now() - cached.at < CACHE_MS) return cached.promise;
  const promise = adminApi.getTherapistOptions().then(toOptions);
  cached = { at: Date.now(), promise };
  promise.catch(() => {
    if (cached?.promise === promise) cached = null;
  });
  return promise;
}

/**
 * [{ value: id, label: name, email, price }] for a therapist filter or
 * picker; [] until loaded or on failure. The Bookings forms read the same
 * cached list (with { status: 'loading' | 'ready' | 'error' } through
 * useTherapistList).
 */
export default function useTherapistOptions() {
  return useTherapistList().options;
}

/** { options, status }: the cached therapist list and whether it has loaded. */
export function useTherapistList() {
  const [state, setState] = useState({ options: [], status: 'loading' });
  useEffect(() => {
    let live = true;
    load()
      .then((list) => live && setState({ options: list, status: 'ready' }))
      .catch(() => live && setState({ options: [], status: 'error' }));
    return () => {
      live = false;
    };
  }, []);
  return state;
}
