'use client';

import { useEffect, useState } from 'react';
import { adminApi } from '@/lib/backendApi';

// The therapist list changes rarely: one background request per 5 minutes,
// shared by every user of the hook (the admin API is rate limited per person).
const CACHE_MS = 5 * 60_000;
let cached = null; // { at, promise }

/** Forget the cached list (tests). */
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

/** [{ value: id, label: name }] for a therapist filter; [] until loaded or on failure. */
export default function useTherapistOptions() {
  const [options, setOptions] = useState([]);
  useEffect(() => {
    let live = true;
    load()
      .then((list) => live && setOptions(list))
      .catch(() => {});
    return () => {
      live = false;
    };
  }, []);
  return options;
}
