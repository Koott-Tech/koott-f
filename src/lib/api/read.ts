/**
 * A named read: a section function that also carries its section and path, so
 * the browser hook (lib/api/useApi) can key the shared SWR cache by
 * section + path + parameters (AD-8, story 1.2).
 *
 *   export const list = read('public', '/public/psychologists', () => request(...));
 *   const { data } = useApi(publicApi.therapists.list);
 */

export type ApiSection = 'public' | 'client' | 'staff';

export interface ApiRead<P, T> {
  (params: P): Promise<T>;
  readonly section: ApiSection;
  readonly path: string;
}

export function read<P = void, T = unknown>(section: ApiSection, path: string, fn: (params: P) => Promise<T>): ApiRead<P, T> {
  const named = ((params: P) => fn(params)) as ApiRead<P, T>;
  Object.defineProperty(named, 'section', { value: section, enumerable: true });
  Object.defineProperty(named, 'path', { value: path, enumerable: true });
  return named;
}

/** The cache key of a read: [section, path, params]. */
export function apiKey<P, T>(fn: ApiRead<P, T>, params?: P): [ApiSection, string, P | null] {
  return [fn.section, fn.path, params ?? null];
}
