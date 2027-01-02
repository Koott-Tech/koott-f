'use client';

import { useCallback, useEffect, useMemo, useState } from 'react';
import { stableKey } from '@/components/admin/kit';
import { adminApi } from '@/lib/api/staff';
import { readPricing } from './pricing';
import { buildRows } from './therapistFormat';
import { readWorkingHours } from './workingHours';

// Every admin page shares one rate limit (100 requests / 15 min / person),
// so answers are kept briefly: reopening a drawer tab, switching the range
// back, or the Groups page after the Therapists page costs nothing within
// this window. No polling. Failures aren't cached.
const CACHE_MS = 30_000;
const caches = new Map(); // name → Map(key → { at, promise })

/** load() once per (name, key) for 30 s; { force } asks again. Shared with the Groups page. */
export function cached(name, key, load, { force = false } = {}) {
  if (!caches.has(name)) caches.set(name, new Map());
  const cache = caches.get(name);
  const hit = cache.get(key);
  if (!force && hit && Date.now() - hit.at < CACHE_MS) return hit.promise;
  const promise = Promise.resolve().then(load);
  cache.set(key, { at: Date.now(), promise });
  promise.catch(() => {
    if (cache.get(key)?.promise === promise) cache.delete(key);
  });
  return promise;
}

/** Forget one cache ('summary', 'groups', 'hours', 'blocks', 'pricing', 'pattern') or all. */
export function clearTherapistCaches(name, key) {
  if (!name) caches.clear();
  else if (key == null) caches.delete(name);
  else caches.get(name)?.delete(String(key));
}

const ok = (res, fallback) => {
  if (res && res.success === false) throw new Error(res.message || res.error || fallback);
  return res;
};

/** GET /admin/therapists/summary for a range → { therapists, summary }. */
export function loadSummary(params = {}, opts) {
  return cached('summary', stableKey(params), async () => {
    const res = ok(await adminApi.getTherapistsSummary(params), 'Couldn’t load therapists.');
    return { therapists: res?.data?.therapists || [], summary: res?.data?.summary ?? null };
  }, opts);
}

/**
 * GET /admin/therapist-groups → { ready, message, groups, therapists }
 * (groups with memberIds; every therapist with groupId and active). Shared
 * with the Therapist groups page.
 */
export function loadTherapistGroups(opts) {
  return cached('groups', 'all', async () => {
    const res = ok(await adminApi.getTherapistGroups(), 'Couldn’t load the groups.');
    const d = res?.data ?? res;
    return {
      ready: d?.ready !== false,
      message: d?.message || '',
      groups: d?.groups || [],
      therapists: d?.therapists || [],
    };
  }, opts);
}

export function loadWorkingHours(id, opts) {
  return cached('hours', String(id), async () => readWorkingHours(ok(await adminApi.getWorkingHours(id), 'Couldn’t load working hours.')), opts);
}

/** Blocked dates and weekly blocks, plus the hours on offer per weekday. */
export function loadBlocks(id, opts) {
  return cached('blocks', String(id), async () => {
    const [options, dates, weekly] = await Promise.all([
      adminApi.getBlockingOptions(id),
      adminApi.getDateBlocks(id),
      adminApi.getRecurringBlocks(id),
    ]);
    return {
      options: options?.data || null,
      dates: Array.isArray(dates?.data) ? dates.data : [],
      weekly: Array.isArray(weekly?.data) ? weekly.data : [],
    };
  }, opts);
}

export function loadPricing(id, opts) {
  return cached('pricing', String(id), async () => readPricing(ok(await adminApi.getPsychiatryPricing(id), 'Couldn’t load pricing.')), opts);
}

/**
 * The edit form's extra parts for one therapist (stories 3.13 / 3.14, requirement 7):
 * { raw, packages, tags }. `tags`: the lists to choose from (languages, methods, concerns), null when
 * they did not load. `raw` is the stored psychologist row from GET /admin/psychologists
 * (voice_intro_url, concern_lines; the summary doesn't carry them), null when that read
 * failed or has no such row; `packages` the GET /public/psychologists/:id/packages list
 * (with validity_days), null when it failed. Never throws: a part that failed is left out
 * of the form. Cached 30 s; Save clears it (clearTherapistCaches('extras', id) and
 * ('psychologists')).
 */
export function loadProfileExtras(id, opts) {
  return cached('extras', String(id), async () => {
    const [list, pkgs, options] = await Promise.allSettled([
      cached('psychologists', 'all', async () => {
        const res = ok(await adminApi.getPsychologists(), 'Couldn’t load the profile.');
        return Array.isArray(res?.data) ? res.data : res?.data?.psychologists || [];
      }, opts),
      adminApi.getPsychologistPackages(id).then((res) => ok(res, 'Couldn’t load the packages.')),
      cached('tags', 'all', async () => ok(await adminApi.getTagOptions(), 'Couldn’t load the lists.')?.data?.tags || null, opts),
    ]);
    const raw = list.status === 'fulfilled' ? list.value.find((p) => String(p?.id) === String(id)) || null : null;
    const packages = pkgs.status === 'fulfilled' && Array.isArray(pkgs.value?.data?.packages) ? pkgs.value.data.packages : null;
    return { raw, packages, tags: options.status === 'fulfilled' ? options.value : null };
  }, opts);
}

/**
 * useLoader(load, key, { enabled }): one cached load, as { data, error,
 * isLoading, reload }. reload() asks the server again (past the cache).
 * An answer for a key that has since changed is dropped. Without a key (a closed form) the last
 * answer is forgotten, so a form opened again waits for what is stored now.
 */
export function useLoader(load, key, { enabled = true } = {}) {
  const [state, setState] = useState({ key: null, data: null, error: null });
  if (key == null && state.key !== null) setState({ key: null, data: null, error: null });
  const [tick, setTick] = useState({ n: 0, force: false });
  useEffect(() => {
    if (!enabled || key == null) return undefined;
    let live = true;
    load(key, { force: tick.force })
      .then((data) => live && setState({ key, data, error: null }))
      .catch((error) => live && setState({ key, data: null, error }));
    return () => {
      live = false;
    };
  }, [load, key, enabled, tick]);
  const reload = useCallback(() => setTick((t) => ({ n: t.n + 1, force: true })), []);
  const current = state.key === key;
  return {
    data: current ? state.data : null,
    error: current ? state.error : null,
    isLoading: enabled && key != null && (!current || (!state.data && !state.error)),
    reload,
  };
}

/**
 * useTherapistsData(params): the page's rows for a range (summary + groups,
 * two requests, cached 30 s). The groups list is admin / HR only: if it
 * fails, rows have no group or active flag (groupsReady false).
 *
 * Returns { rows, groups, groupsReady, groupsMessage, summary, isLoading,
 * error, reload, patchRow(id, patch), reloadGroups }.
 */
export default function useTherapistsData(params) {
  const key = stableKey(params);
  const [state, setState] = useState({ key: null, summary: null, error: null });
  const [groupsState, setGroupsState] = useState({ data: null, failed: false });
  const [tick, setTick] = useState({ n: 0, force: false });
  const [groupsTick, setGroupsTick] = useState({ n: 0, force: false });
  // id → patch over the loaded rows (inline group moves), kept across reloads.
  const [patches, setPatches] = useState({});

  useEffect(() => {
    let live = true;
    loadSummary(JSON.parse(key), { force: tick.force })
      .then((summary) => {
        if (!live) return;
        setState({ key, summary, error: null });
      })
      .catch((error) => live && setState((s) => ({ ...s, key, error })));
    return () => {
      live = false;
    };
  }, [key, tick]);

  useEffect(() => {
    let live = true;
    loadTherapistGroups({ force: groupsTick.force })
      .then((data) => live && setGroupsState({ data, failed: false }))
      .catch(() => live && setGroupsState({ data: null, failed: true }));
    return () => {
      live = false;
    };
  }, [groupsTick]);

  const groupsData = groupsState.data;
  const summary = state.summary;
  const rows = useMemo(() => {
    const built = buildRows(summary?.therapists, groupsData);
    return built.map((r) => (patches[r.id] ? { ...r, ...patches[r.id] } : r));
  }, [summary, groupsData, patches]);

  const reload = useCallback(() => {
    setTick((t) => ({ n: t.n + 1, force: true }));
    setGroupsTick((t) => ({ n: t.n + 1, force: true }));
  }, []);
  const reloadGroups = useCallback(() => setGroupsTick((t) => ({ n: t.n + 1, force: true })), []);
  const patchRow = useCallback((id, patch) => {
    setPatches((all) => ({ ...all, [id]: { ...all[id], ...patch } }));
  }, []);

  return {
    rows,
    groups: groupsData?.groups || [],
    groupsReady: Boolean(groupsData?.ready),
    groupsMessage: groupsData?.message || '',
    groupsFailed: groupsState.failed,
    summary: summary?.summary ?? null,
    isLoading: state.key !== key || (!summary && !state.error),
    error: state.key === key ? state.error : null,
    reload,
    reloadGroups,
    patchRow,
  };
}
