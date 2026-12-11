// A therapist's "Connect Google Calendar" (story 10.1, requirement 7), as koott-b's
// routes/googleCalendar.js answers it:
//   GET  /psychologists/google-calendar/auth-url?redirect_uri=<site>/auth/google-calendar/callback
//        → { url } — Google's consent page, carrying the state koott-b signed
//   POST /psychologists/google-calendar/connect { code, state, redirect_uri }
//        → success; 400 OAUTH_STATE_INVALID for a missing, altered, expired or
//        another user's state (stores nothing)
// The fixture's state is one fixed value: a test that wants the refusal sends another.

export const CALENDAR_STATE = 'e2e-signed-calendar-state';

const isCallback = (uri) => {
  try {
    const u = new URL(String(uri || ''));
    return /^https?:$/.test(u.protocol) && u.pathname === '/auth/google-calendar/callback' && !u.search && !u.hash;
  } catch {
    return false;
  }
};

/** GET /psychologists/google-calendar/auth-url → data */
export function calendarAuthUrl(ctx) {
  const redirectUri = ctx.query.redirect_uri;
  if (!isCallback(redirectUri)) {
    return ctx.raw(400, { success: false, message: 'redirect_uri must be <site>/auth/google-calendar/callback' });
  }
  const url = new URL('https://accounts.google.com/o/oauth2/v2/auth');
  url.searchParams.set('redirect_uri', redirectUri);
  url.searchParams.set('state', CALENDAR_STATE);
  return { url: url.toString() };
}

/** POST /psychologists/google-calendar/connect → koott-b's answer */
export function calendarConnect(ctx) {
  if (!ctx.body?.code) return ctx.raw(400, { success: false, message: 'Authorization code is required' });
  if (ctx.body?.state !== CALENDAR_STATE) {
    return ctx.raw(400, { success: false, code: 'OAUTH_STATE_INVALID', message: 'This Google Calendar link has expired. Please try connecting again.' });
  }
  return ctx.raw(200, { success: true, message: 'Google Calendar connected successfully' });
}
