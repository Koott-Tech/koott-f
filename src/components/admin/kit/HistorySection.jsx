'use client';

import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { RiArrowGoBackLine, RiEyeLine, RiLockLine } from '@remixicon/react';
import { adminApi } from '@/lib/backendApi';
import { Button } from '@/components/board/base/buttons/button';
import { SkeletonText } from '@/components/board/base/skeleton/skeleton';
import { cx } from '@/lib/board/cx';
import { formatHistoryEntry } from './formatHistory';

// A record's entries, kept briefly: reopening a drawer within this window
// reuses them instead of spending another request from the shared admin
// rate limit (100 / 15 min / person).
const CACHE_MS = 30_000;
const cache = new Map(); // recordId (or 'resource:recordId') → { at, promise }

const cacheKey = (recordId, resource) => (resource ? `${resource}:${recordId}` : String(recordId));

/**
 * Forget cached history (one record, or all), e.g. after a change or undo.
 * Pass the same resource the section was given, if any.
 */
export function clearHistoryCache(recordId, resource) {
  if (recordId == null) cache.clear();
  else cache.delete(cacheKey(recordId, resource));
}

function loadHistory(recordId, { force = false, resource } = {}) {
  const key = cacheKey(recordId, resource);
  const hit = cache.get(key);
  if (!force && hit && Date.now() - hit.at < CACHE_MS) return hit.promise;
  const promise = resource ? adminApi.getRecordHistory(recordId, { resource }) : adminApi.getRecordHistory(recordId);
  cache.set(key, { at: Date.now(), promise });
  // A failure is not cached: Retry asks again.
  promise.catch(() => {
    if (cache.get(key)?.promise === promise) cache.delete(key);
  });
  return promise;
}

/**
 * HistorySection({ recordId, resource?, formatField?, formatValue?, showViews = true, reloadKey? })
 *
 * The record's changes, newest first (admin redesign S2.7): "Status changed
 * Upcoming → No-show by Asha · 3 Dec 10:02". One request per open (cached
 * for 30 s, no retries). Views and reads are left out of the list and shown
 * as a collapsed "Viewed N times" line when `showViews`.
 * - 403 (Operations today): a quiet "History is visible to admins." note.
 * - Other errors: the message and a Retry button.
 * - Change `reloadKey` to fetch again past the cache (after an edit or undo).
 * formatField(field) / formatValue(field, value, entry, side) override the
 * labels; see formatHistoryEntry.
 * - resource: only this kind of record ('staff' for Roles and access), sent
 *   as ?resource=.
 * - entries: render these entries (same shape as the access log's) instead
 *   of fetching, e.g. a demo's in-memory change log. recordId is then unused.
 */
export default function HistorySection({
  recordId,
  resource,
  entries: givenEntries,
  formatField,
  formatValue,
  showViews = true,
  reloadKey,
  className,
}) {
  const isGiven = Array.isArray(givenEntries);
  const [fetched, setState] = useState({ status: 'loading', entries: [], error: null });
  const state = isGiven ? { status: 'ready', entries: givenEntries, error: null } : fetched;
  const [attempt, setAttempt] = useState(0);
  const firstReloadKey = useRef(reloadKey);

  useEffect(() => {
    if (isGiven || !recordId) return undefined;
    let live = true;
    setState((s) => (s.status === 'loading' ? s : { status: 'loading', entries: [], error: null }));
    loadHistory(recordId, { resource, force: attempt > 0 || reloadKey !== firstReloadKey.current })
      .then((entries) => live && setState({ status: 'ready', entries: Array.isArray(entries) ? entries : [], error: null }))
      .catch((error) => live && setState({ status: error?.status === 403 ? 'forbidden' : 'error', entries: [], error }));
    return () => {
      live = false;
    };
  }, [isGiven, recordId, resource, attempt, reloadKey]);

  const retry = useCallback(() => setAttempt((n) => n + 1), []);

  const { changes, views } = useMemo(() => {
    const lines = state.entries.map((entry) => formatHistoryEntry(entry, { formatField, formatValue }));
    return { changes: lines.filter((l) => l.kind !== 'view'), views: lines.filter((l) => l.kind === 'view') };
  }, [state.entries, formatField, formatValue]);

  let body;
  if (state.status === 'loading') {
    body = (
      <div role="status" aria-label="Loading history">
        <SkeletonText lines={3} />
      </div>
    );
  } else if (state.status === 'forbidden') {
    body = (
      <p className="flex items-center gap-2 text-body-regular text-text-secondary">
        <RiLockLine className="size-4 shrink-0" aria-hidden />
        History is visible to admins.
      </p>
    );
  } else if (state.status === 'error') {
    body = (
      <div role="alert" className="flex flex-wrap items-center gap-3">
        <p className="text-body-regular text-text-secondary">
          Couldn’t load the history{state.error?.message ? `: ${state.error.message}` : '.'}
        </p>
        <Button variant="secondary" size="small" onClick={retry}>
          Retry
        </Button>
      </div>
    );
  } else {
    body = (
      <>
        {changes.length ? (
          <ol className="flex flex-col gap-3">
            {changes.map((line, i) => (
              <li key={line.id ?? i} className="flex gap-2.5">
                {line.isRevert ? (
                  <RiArrowGoBackLine className="mt-0.5 size-4 shrink-0 text-foreground-icon-secondary" aria-hidden />
                ) : (
                  <span aria-hidden className="mt-2 size-1.5 shrink-0 rounded-full bg-foreground-icon-secondary" />
                )}
                <div className="min-w-0">
                  <p className="text-body-medium text-text-primary">{line.summary}</p>
                  <p className="text-caption-1-regular text-text-secondary">
                    by {line.actor}
                    {line.when ? (
                      <>
                        {' · '}
                        <time dateTime={line.at}>{line.when}</time>
                      </>
                    ) : null}
                  </p>
                </div>
              </li>
            ))}
          </ol>
        ) : (
          <p className="text-body-regular text-text-secondary">No changes yet.</p>
        )}
        {showViews && views.length ? (
          <details className="group/views mt-3">
            <summary className="flex cursor-pointer list-none items-center gap-2 text-caption-1-regular text-text-secondary hover:text-text-primary">
              <RiEyeLine className="size-4 shrink-0" aria-hidden />
              Viewed {views.length === 1 ? 'once' : `${views.length} times`}
            </summary>
            <ul className="mt-2 flex flex-col gap-1 ps-6">
              {views.map((line, i) => (
                <li key={line.id ?? i} className="text-caption-1-regular text-text-secondary">
                  {line.actor}
                  {line.when ? ` · ${line.when}` : ''}
                </li>
              ))}
            </ul>
          </details>
        ) : null}
      </>
    );
  }

  return (
    <div className={cx('flex flex-col', className)} aria-busy={state.status === 'loading' || undefined}>
      {body}
    </div>
  );
}
