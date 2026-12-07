'use client';

import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { useSearchParams } from 'next/navigation';

/**
 * useUrlFilters(schema): a list page's filters, kept in the URL query so a
 * link shares them (admin redesign S2.2).
 *
 *   const SCHEMA = {
 *     status:       { type: 'multi', values: ['booked', 'completed'] }, // ?status=booked,completed
 *     session_type: { type: 'single' },                                 // ?session_type=individual
 *     date:         { type: 'dateRange' },                              // ?dateFrom=2026-12-01&dateTo=2026-12-31
 *     search:       { type: 'text' },                                   // ?search=asha
 *     sort:         { type: 'single', default: 'created_at', count: false },
 *   };
 *   const f = useUrlFilters(SCHEMA);
 *
 * Schema entry, keyed by the list endpoint's query parameter:
 * - type: 'multi' (array; comma-joined in the URL), 'single' (string),
 *   'text' (string, trimmed in params), 'dateRange' ({ from, to } as
 *   YYYY-MM-DD; two URL keys, `from` / `to`, default `<key>From` /
 *   `<key>To`, so `date` uses dateFrom / dateTo).
 * - default: [] / '' / { from: '', to: '' } unless given.
 * - values: optional allow-list; anything else in the URL is dropped.
 * - count: false keeps a key (sort, order) out of activeCount and reset().
 *
 * Returns:
 * - filters: { status: [...], session_type: '', date: { from, to }, ... }
 * - params: flat list-endpoint params with empty values left out (defaults
 *   kept): { status: [...], dateFrom, dateTo, sort }. Feed it to
 *   useInfiniteList; saved views store this shape.
 * - query: params as a query string (arrays comma-joined), for exportUrl.
 * - setFilter(key, value), setFilters(partial | prev => partial)
 * - applyParams(flatParams): replace every filter from flat params (a
 *   saved view); keys it leaves out go back to their defaults.
 * - reset(keys?): counted keys back to defaults (or just `keys`).
 * - activeCount: counted keys away from their default (a range counts once).
 * - matches(flatParams): true when those params (a saved view's filters)
 *   name the current filters under this schema.
 * - fields: the schema with defaults filled in.
 *
 * Writes use window.history.replaceState, which Next's App Router folds into
 * useSearchParams: no navigation, no server request, no scroll, no history
 * entry per keystroke. Query keys outside the schema (?booking=, ?open=) are
 * left as they are; values equal to their default leave the URL.
 *
 * useSearchParams needs a <Suspense> boundary above the component on a
 * prerendered route, or the production build fails.
 */
export default function useUrlFilters(schema) {
  const searchParams = useSearchParams();
  const fields = useMemo(() => normalizeSchema(schema), [schema]);
  const [filters, setState] = useState(() => parseQuery(searchParams, fields));
  const filtersRef = useRef(filters);

  // Back/forward or a link changed the URL: read it again. The live URL is
  // the truth; useSearchParams catches up in a transition and can lag a
  // keystroke behind our own writes.
  useEffect(() => {
    const live = typeof window !== 'undefined' ? new URLSearchParams(window.location.search) : searchParams;
    const next = parseQuery(live, fields);
    if (filtersKey(next, fields) !== filtersKey(filtersRef.current, fields)) {
      filtersRef.current = next;
      setState(next);
    }
  }, [searchParams, fields]);

  const commit = useCallback(
    (next) => {
      filtersRef.current = next;
      setState(next);
      writeQuery(next, fields);
    },
    [fields],
  );

  const setFilters = useCallback(
    (partial) => {
      const prev = filtersRef.current;
      const patch = typeof partial === 'function' ? partial(prev) : partial;
      const next = { ...prev };
      for (const [key, value] of Object.entries(patch || {})) {
        if (fields[key]) next[key] = coerce(fields[key], value);
      }
      commit(next);
    },
    [commit, fields],
  );

  const setFilter = useCallback((key, value) => setFilters({ [key]: value }), [setFilters]);

  const applyParams = useCallback(
    (flat) => commit(parseFlat(flat || {}, fields)),
    [commit, fields],
  );

  const reset = useCallback(
    (keys) => {
      const next = { ...filtersRef.current };
      const list = keys ?? Object.keys(fields).filter((k) => fields[k].count);
      for (const key of list) if (fields[key]) next[key] = cloneDefault(fields[key]);
      commit(next);
    },
    [commit, fields],
  );

  const params = useMemo(() => toParams(filters, fields), [filters, fields]);
  const query = useMemo(() => toQueryString(params), [params]);
  const activeCount = useMemo(
    () => Object.keys(fields).filter((k) => fields[k].count && !isDefault(fields[k], filters[k])).length,
    [filters, fields],
  );

  const matches = useCallback((flat) => sameParams(flat, params, fields), [params, fields]);

  return { filters, params, query, setFilter, setFilters, applyParams, reset, activeCount, matches, fields };
}

/* ------------------------------------------------------------- helpers */

const DATE_RE = /^\d{4}-\d{2}-\d{2}$/;

/** Schema with every entry filled in (type, default, URL keys, count). */
export function normalizeSchema(schema) {
  const out = {};
  for (const [key, raw] of Object.entries(schema || {})) {
    const type = raw?.type ?? 'single';
    const entry = { ...raw, key, type, count: raw?.count !== false };
    if (type === 'dateRange') {
      entry.from = raw.from ?? `${key}From`;
      entry.to = raw.to ?? `${key}To`;
    }
    entry.default = raw?.default !== undefined ? raw.default : emptyOf(type);
    out[key] = entry;
  }
  return out;
}

function emptyOf(type) {
  if (type === 'multi') return [];
  if (type === 'dateRange') return { from: '', to: '' };
  return '';
}

function cloneDefault(field) {
  const d = field.default;
  if (Array.isArray(d)) return [...d];
  if (d && typeof d === 'object') return { ...d };
  return d;
}

function allowed(field, value) {
  return !Array.isArray(field.values) || field.values.includes(value);
}

/** Any input → the field's value shape. */
function coerce(field, value) {
  switch (field.type) {
    case 'multi': {
      const list = Array.isArray(value) ? value : value == null || value === '' ? [] : String(value).split(',');
      const seen = new Set();
      for (const v of list.map((x) => String(x).trim())) if (v && allowed(field, v)) seen.add(v);
      return [...seen];
    }
    case 'dateRange': {
      const from = DATE_RE.test(value?.from ?? '') ? value.from : '';
      const to = DATE_RE.test(value?.to ?? '') ? value.to : '';
      return from && to && from > to ? { from: to, to: from } : { from, to };
    }
    case 'text':
      return value == null ? '' : String(value);
    default: {
      const v = value == null ? '' : String(value);
      return v && allowed(field, v) ? v : '';
    }
  }
}

function isDefault(field, value) {
  return sameValue(field, value, field.default);
}

function sameValue(field, a, b) {
  if (field.type === 'multi') {
    const x = [...(a || [])].sort();
    const y = [...(b || [])].sort();
    return x.length === y.length && x.every((v, i) => v === y[i]);
  }
  if (field.type === 'dateRange') return (a?.from || '') === (b?.from || '') && (a?.to || '') === (b?.to || '');
  return (a ?? '') === (b ?? '');
}

/** URLSearchParams (or anything with get) → filters. A missing key → default. */
export function parseQuery(search, fields) {
  const get = (k) => (search && typeof search.get === 'function' ? search.get(k) : null);
  const out = {};
  for (const [key, field] of Object.entries(fields)) {
    if (field.type === 'dateRange') {
      const from = get(field.from);
      const to = get(field.to);
      out[key] = from == null && to == null ? cloneDefault(field) : coerce(field, { from, to });
    } else {
      const raw = get(key);
      out[key] = raw == null ? cloneDefault(field) : coerce(field, raw);
    }
  }
  return out;
}

/** Flat endpoint params ({ status: [...], dateFrom }) → filters. */
export function parseFlat(flat, fields) {
  const out = {};
  for (const [key, field] of Object.entries(fields)) {
    if (field.type === 'dateRange') {
      const from = flat[field.from];
      const to = flat[field.to];
      out[key] = from == null && to == null ? cloneDefault(field) : coerce(field, { from, to });
    } else {
      out[key] = flat[key] == null ? cloneDefault(field) : coerce(field, flat[key]);
    }
  }
  return out;
}

/** filters → flat endpoint params, leaving out empty values. */
export function toParams(filters, fields) {
  const out = {};
  for (const [key, field] of Object.entries(fields)) {
    const value = filters?.[key];
    if (field.type === 'multi') {
      if (value?.length) out[key] = [...value];
    } else if (field.type === 'dateRange') {
      if (value?.from) out[field.from] = value.from;
      if (value?.to) out[field.to] = value.to;
    } else {
      const v = field.type === 'text' ? String(value ?? '').trim() : value;
      if (v) out[key] = v;
    }
  }
  return out;
}

/** Flat params → `a=1&status=x,y` (arrays comma-joined, empties dropped). */
export function toQueryString(params) {
  const qs = new URLSearchParams();
  for (const [key, value] of Object.entries(params || {})) {
    if (Array.isArray(value)) {
      if (value.length) qs.set(key, value.join(','));
    } else if (value !== undefined && value !== null && value !== '') {
      qs.set(key, String(value));
    }
  }
  return qs.toString();
}

/** Two flat param objects name the same filters under this schema? */
export function sameParams(a, b, fields) {
  const x = parseFlat(a || {}, fields);
  const y = parseFlat(b || {}, fields);
  return Object.values(fields).every((f) => sameValue(f, x[f.key], y[f.key]));
}

function filtersKey(filters, fields) {
  return toQueryString(toParams(filters, fields));
}

/** Put the filters in the live URL, keeping every other query key. */
function writeQuery(filters, fields) {
  if (typeof window === 'undefined') return;
  const qs = new URLSearchParams(window.location.search);
  for (const [key, field] of Object.entries(fields)) {
    const value = filters[key];
    if (field.type === 'dateRange') {
      const atDefault = isDefault(field, value);
      setOrDelete(qs, field.from, atDefault ? '' : value?.from);
      setOrDelete(qs, field.to, atDefault ? '' : value?.to);
    } else if (isDefault(field, value)) {
      qs.delete(key);
    } else if (field.type === 'multi') {
      // An empty list away from a non-empty default still needs a key.
      qs.set(key, value.join(','));
    } else {
      qs.set(key, value);
    }
  }
  const search = qs.toString();
  const url = `${window.location.pathname}${search ? `?${search}` : ''}${window.location.hash}`;
  if (url !== `${window.location.pathname}${window.location.search}${window.location.hash}`) {
    // null state, as Next's docs show: Next keeps its own router state.
    window.history.replaceState(null, '', url);
  }
}

function setOrDelete(qs, key, value) {
  if (value) qs.set(key, value);
  else qs.delete(key);
}
