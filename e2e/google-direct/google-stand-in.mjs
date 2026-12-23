// Google, and koott-b's half of a direct sign-in, made up (story 4.1). No real Google call.
//
//   const google = googleStandIn({ appOrigin });
//   installMockBackend(context, { appOrigin, overrides: google.overrides });
//   await google.install(context);       // after installMockBackend, so it wins
//
// koott-b's half is as strict as the story: an exact return address, a good attempt id for a
// popup, nothing beside code and state in the exchange, the cookie of the browser that
// started, one use per state, ten minutes, and the same 401 for every refusal.
// Google's half is one page at https://accounts.google.com with three links: Continue, Cancel
// and Break. It isolates itself (Cross-Origin-Opener-Policy), as Google may.

import crypto from 'node:crypto';
import { CLIENT_USER } from '../support/mock/fixtures/client.mjs';
import { cookieFrom, sessionSetCookie, sessionUserOf } from '../support/mock/session.mjs';

const KEY = 'made-up-key-of-the-stand-in';
const TEN_MINUTES = 10 * 60_000;
const ATTEMPT = /^[A-Za-z0-9_-]{16,64}$/;
const b64 = (text) => Buffer.from(text).toString('base64url');
const random = () => crypto.randomBytes(12).toString('base64url');
const sign = (body) => crypto.createHmac('sha256', KEY).update(body).digest('base64url');
const ascii = (value) => JSON.stringify(value).replace(/[\u0080-\uffff]/g, (c) => `\\u${c.charCodeAt(0).toString(16).padStart(4, '0')}`);

export function googleStandIn({ appOrigin }) {
  const user = { id: CLIENT_USER.id, email: CLIENT_USER.email, role: 'client', profile_picture_url: null, profile: { ...CLIENT_USER.profile } };
  const started = new Map(); // state → what koott-b keeps of it
  const codes = new Map(); // code → state
  const visits = []; // every address opened at Google
  const problems = []; // what koott-b refused, and why
  const linked = []; // the account ids Google was linked to
  /** `returnUrl`: what the state carries instead of what was asked, as if koott-b let it through. */
  const twist = {};

  const no = (ctx, status, message, why) => {
    problems.push(why);
    return ctx.raw(status, { success: false, message });
  };
  const refuse = (ctx, why) => no(ctx, 401, 'Google sign-in could not be verified. Please try again.', why);

  const start = (ctx) => {
    const { redirectUri, mode, attempt = null, returnUrl = null, link = false, ...more } = ctx.body || {};
    const bad = (why) => no(ctx, 400, 'Please check your input and try again.', why);
    if (Object.keys(more).length) return bad(`more fields: ${Object.keys(more)}`);
    if (redirectUri !== `${appOrigin}/auth/callback`) return bad('redirectUri');
    if (!['popup', 'page'].includes(mode)) return bad('mode');
    if (attempt === null ? mode === 'popup' : !ATTEMPT.test(attempt)) return bad('attempt');
    const { user: signedIn } = sessionUserOf(ctx);
    if (link && signedIn?.role !== 'client') return refuse(ctx, 'link without a client');
    let back = null;
    if (returnUrl) {
      const url = new URL(returnUrl, appOrigin);
      url.hash = '';
      if (url.origin === appOrigin && url.href.length <= 2000) back = url.href;
    }
    const id = random();
    const readable = b64(ascii({ mode, attempt, returnUrl: 'returnUrl' in twist ? twist.returnUrl : back, i: id }));
    const state = `${readable}.${sign(readable)}`;
    started.set(state, { id, secret: random(), at: Date.now(), used: false, link: link ? signedIn.id : null });
    const query = new URLSearchParams({ client_id: 'made-up-client', response_type: 'code', scope: 'openid email profile', redirect_uri: redirectUri, state, prompt: 'select_account' });
    return ctx.raw(200, { success: true, data: { url: `https://accounts.google.com/o/oauth2/v2/auth?${query}` } }, {
      'Set-Cookie': `koott_google_${id}=${started.get(state).secret}; Path=/api/auth; HttpOnly; SameSite=Lax; Max-Age=600`,
    });
  };

  const exchange = (ctx) => {
    const { code, state, rememberMe: _remember, ...more } = ctx.body || {};
    if (Object.keys(more).length) return refuse(ctx, `more fields: ${Object.keys(more)}`);
    if (!code || !state) return no(ctx, 400, 'Please check your input and try again.', 'code or state missing');
    const kept = started.get(state);
    if (!kept) return refuse(ctx, 'unknown state');
    if (kept.used) return refuse(ctx, 'state used before');
    kept.used = true;
    if (Date.now() - kept.at > TEN_MINUTES) return refuse(ctx, 'too late');
    if (cookieFrom(ctx.headers, `koott_google_${kept.id}`) !== kept.secret) return refuse(ctx, 'another browser');
    if (codes.get(code) !== state) return refuse(ctx, 'code');
    let who = user;
    if (kept.link) {
      who = sessionUserOf(ctx).user;
      if (who?.id !== kept.link) return refuse(ctx, 'link for another session');
      linked.push(kept.link);
    }
    return ctx.raw(200, { success: true, message: 'Google login successful', data: { user: who } }, { 'Set-Cookie': sessionSetCookie(who) });
  };

  const install = (context) => context.route('https://accounts.google.com/**', (route) => {
    const url = new URL(route.request().url());
    visits.push(url.href);
    const state = url.searchParams.get('state');
    const code = `4/made-up-code-${random()}`;
    codes.set(code, state);
    const to = (params) => `${url.searchParams.get('redirect_uri')}?${new URLSearchParams({ state, ...params })}`.replaceAll('&', '&amp;');
    return route.fulfill({
      contentType: 'text/html; charset=utf-8',
      headers: { 'Cross-Origin-Opener-Policy': 'same-origin', 'Cache-Control': 'no-store' },
      body: `<!doctype html><title>Stand-in for Google</title><h1>Choose an account</h1>
        <a href="${to({ code, scope: 'email profile openid', authuser: '0', prompt: 'none' })}">Continue</a>
        <a href="${to({ error: 'access_denied' })}">Cancel</a>
        <a href="${to({ error: 'server_error' })}">Break</a>`,
    });
  });

  return {
    overrides: { 'POST /auth/google/start': start, 'POST /auth/google-login': exchange },
    install, visits, problems, linked, twist, user,
    /** Everything secret that was handed out so far: the codes and the states' signatures. */
    secrets: () => [...codes.keys(), ...[...started.keys()].map((s) => s.split('.')[1])],
  };
}
