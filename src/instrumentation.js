/**
 * Next's instrumentation hook (story 13.3, requirement 5; AD-21). onRequestError runs
 * when a server render, route handler or server action throws; the error becomes one
 * redacted `"event": "exception"` line on stdout through lib/observability's server
 * half. Off unless NEXT_PUBLIC_ERROR_TRACKING=on. The server half (pino) is loaded
 * only on the Node runtime.
 */
export async function onRequestError(err, request, context) {
  if (process.env.NEXT_RUNTIME !== 'nodejs') return;
  if (process.env.NEXT_PUBLIC_ERROR_TRACKING !== 'on') return;
  const { captureRequestError } = await import('./lib/observability/server');
  captureRequestError(err, request, context);
}
