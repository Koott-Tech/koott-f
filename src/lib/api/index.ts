/**
 * src/lib/api — the one koott-b client (AD-6, story 1.2).
 *
 *   config    the API base (NEXT_PUBLIC_API_URL, optional API_INTERNAL_URL)
 *   request   the core every call goes through
 *   errors    ApiError { status, code, message, requestId }
 *   session   the token (only module that reads or writes it)
 *   tags      the Next cache tags server reads carry
 *   public    no credentials: server components and the browser
 *   client    the signed-in client: browser only
 *   staff     staff roles: browser only
 *   useApi    the SWR hook for browser reads (import from '@/lib/api/useApi')
 *
 * Import a section from its own module ('@/lib/api/public', '/client', '/staff'),
 * so a public page never bundles the staff screens' calls.
 */
export { ApiError, isApiError } from './errors';
export { request } from './request';
