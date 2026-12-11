/**
 * Error tracking is on only when NEXT_PUBLIC_ERROR_TRACKING is `on` (AD-18 flags are
 * `on` or `off`; unset means off). Both halves of lib/observability read it. It is a
 * NEXT_PUBLIC_ setting, so the browser half gets the value the build was made with.
 */
export function isTrackingOn() {
  return process.env.NEXT_PUBLIC_ERROR_TRACKING === 'on';
}
