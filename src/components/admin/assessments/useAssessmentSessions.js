'use client';

import { useCallback, useEffect, useMemo, useState } from 'react';
import { sessionsApi } from '@/lib/backendApi';
import { groupAssessments, isAssessment } from './assessmentFormat';

/** The sessions list's largest page (the server caps ?limit= at 500). */
export const LIMIT = 500;
/** The list query: assessment sessions only, newest first. */
export const QUERY = { session_type: 'assessment', limit: LIMIT };

// GET /admin/sessions/all shares the admin rate limit (100 requests / 15 min
// / person) with every admin page: the answer is kept 30 s, so coming back
// to the page costs nothing. No polling. Failures aren't kept.
const CACHE_MS = 30_000;
let cache = null; // { at, promise }

/** Forget the cached list (tests; Refresh). */
export function clearAssessmentCache() {
  cache = null;
}

/**
 * One GET /admin/sessions/all?session_type=assessment&limit=500, cached
 * 30 s. Resolves to { sessions, total } (total: how many the server has).
 */
export function loadAssessmentSessions({ force = false } = {}) {
  if (!force && cache && Date.now() - cache.at < CACHE_MS) return cache.promise;
  const promise = sessionsApi.getAllSessions(QUERY).then((res) => {
    if (!res?.success) throw new Error(res?.message || 'Failed to load assessment sessions');
    const sessions = (res.data?.sessions || []).filter(isAssessment);
    const total = Number(res.data?.pagination?.total);
    return { sessions, total: Number.isFinite(total) ? total : sessions.length };
  });
  cache = { at: Date.now(), promise };
  promise.catch(() => {
    if (cache?.promise === promise) cache = null;
  });
  return promise;
}

/**
 * useAssessmentSessions(): the assessment packages (groupAssessments) and
 * how the load went. Returns { groups, sessionsCount, total, isLoading,
 * error, reload() }; total > sessionsCount means the server had more than
 * one page.
 */
export default function useAssessmentSessions() {
  const [state, setState] = useState({ data: null, error: null, loading: true });
  const [tick, setTick] = useState({ n: 0, force: false });

  useEffect(() => {
    let live = true;
    loadAssessmentSessions({ force: tick.force })
      .then((data) => live && setState({ data, error: null, loading: false }))
      .catch((error) => live && setState((s) => ({ ...s, error, loading: false })));
    return () => {
      live = false;
    };
  }, [tick]);

  const reload = useCallback(() => {
    setState((s) => ({ ...s, loading: true, error: null }));
    setTick((t) => ({ n: t.n + 1, force: true }));
  }, []);

  const groups = useMemo(() => groupAssessments(state.data?.sessions || []), [state.data]);

  return {
    groups,
    sessionsCount: state.data?.sessions.length ?? 0,
    total: state.data?.total ?? 0,
    hasLoaded: state.data != null,
    isLoading: state.loading,
    error: state.error,
    reload,
  };
}
