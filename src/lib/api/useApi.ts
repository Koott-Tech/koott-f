'use client';

/**
 * The one hook for reading koott-b in the browser (AD-8, story 1.2).
 *
 *   const { data, error, isLoading, mutate } = useApi(publicApi.therapists.list);
 *   const { data } = useApi(clientApi.sessions.list, { status: 'upcoming' });
 *   useApi(signedIn ? clientApi.followUp : null)   // null: don't fetch
 *
 * Built on SWR: every component that asks for the same section + path +
 * parameters shares one cached answer. A second screen showing it gets the
 * cached copy at once and refreshed in the background (stale-while-revalidate);
 * identical calls in flight are made once. `error` is an ApiError. Server
 * components don't use this: they call the `public` section directly, with tags
 * (lib/api/tags).
 */

import useSWR, { mutate, preload, type SWRConfiguration, type SWRResponse } from 'swr';
import type { ApiError } from './errors';
import { apiKey, type ApiRead } from './read';

/** Defaults: no refetch on every tab focus (the screens never did that). */
const DEFAULTS: SWRConfiguration = {
  revalidateOnFocus: false,
  shouldRetryOnError: false,
};

export function useApi<P, T>(
  fn: ApiRead<P, T> | null | undefined,
  params?: P,
  options?: SWRConfiguration<T, ApiError>,
): SWRResponse<T, ApiError> {
  const key = fn ? apiKey(fn, params) : null;
  return useSWR<T, ApiError>(key, () => (fn as ApiRead<P, T>)(params as P), { ...DEFAULTS, ...options });
}

/** Start a read before the component that shows it mounts (same cache as useApi). */
export function prefetchApi<P, T>(fn: ApiRead<P, T>, params?: P): Promise<T> {
  return preload(apiKey(fn, params), () => fn(params as P));
}

/**
 * Forget every signed-in client's read in the shared cache (story 5.1): on log out,
 * and when koott-b says the session ended, so the next person on this browser never
 * sees the last one's sessions, packages, receipts or reports, not even for a moment.
 * Public and staff reads stay. Nothing is fetched again until a screen asks.
 */
export function clearClientReads(): Promise<unknown> {
  return mutate((key) => Array.isArray(key) && key[0] === 'client', undefined, { revalidate: false });
}
