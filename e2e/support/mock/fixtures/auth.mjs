// Sign-in, shaped as koott-b answers it after story 10.2: every login sets the
// session cookie (mock/session.mjs) and its body carries the user, never a session token.
//   POST /phone-verification/send            → { phone, expiresAt, resendAfter, channel }
//   POST /phone-verification/verify          → { phone, token, found: true, auth: { user }, name }
//                                              for a number that has an account (+ the cookie);
//                                              `token` is the phone token for create-account,
//                                              not a session; 400 on a wrong code
//   POST /phone-verification/create-account  → { auth: { user }, created } (+ the cookie)
//   POST /auth/login { email, password, rememberMe } → { user } (+ the cookie; no Max-Age
//                                              when rememberMe is false); 401 otherwise
//   GET  /auth/profile                       → { user } for the cookie's session; 401 without one.
//                                              The Next server asks it too (src/proxy.js, story
//                                              10.3: the staff page check, through server.mjs);
//                                              the role is the one the session was issued for,
//                                              whatever the browser stored
//   POST /auth/logout                        → 200, the session revoked and the cookie cleared
//   POST /auth/forgot-password { email }     → 200 and one message for every email (story 10.3:
//                                              it no longer tells which emails have an account)
//
// The fixture client's number (CLIENT_PROFILE.phone_number, +91 98765 43210) has an
// account, so the right code signs her straight in. Real mode, not test mode: no
// devCode comes back, so the code is typed as a person would type it.

import { FIXED_NOW_MS } from '../clock.mjs';
import { USERS } from '../../mockBackend.mjs';
import { CLIENT_PROFILE, CLIENT_USER } from './client.mjs';
import { SUPABASE_E2E_ACCESS_TOKEN } from '../supabase.mjs';
import { clearSessionCookie, sessionSetCookie, sessionUserOf } from '../session.mjs';

/** The code the "WhatsApp message" carries. */
export const LOGIN_CODE = '482913';
/** The fixture client's number as typed into the sheet (Indian, 10 digits). */
export const LOGIN_PHONE = CLIENT_PROFILE.phone_number.replace(/^\+91/, '');

const PHONE_TOKEN = 'e2e-phone-verification-token';
const WRONG = { success: false, message: 'That code does not match. Please try again.' };

/** koott-b's signIn(client): the user a client's login answers (the session is the cookie). */
const clientUser = () => ({
  id: CLIENT_USER.id,
  email: CLIENT_USER.email,
  role: 'client',
  profile_picture_url: null,
  profile: { ...CLIENT_USER.profile },
});
const session = () => ({ user: clientUser() });
const withCookie = (user) => ({ 'Set-Cookie': sessionSetCookie(user) });

/** The staff login the email sheet uses in the journeys: the e2e admin, any non-empty password. */
export const STAFF_LOGIN = { email: USERS.admin.email, password: 'e2e-staff-password' };

/** POST /phone-verification/send → data */
export function sendCode(ctx) {
  const phone = String(ctx.body?.phone || '');
  if (!/^\+\d{8,15}$/.test(phone)) return ctx.raw(400, { success: false, message: 'Please enter a valid mobile number.' });
  ctx.state.codeSentTo = phone;
  return {
    phone,
    expiresAt: new Date(FIXED_NOW_MS + 10 * 60_000).toISOString(),
    resendAfter: 30,
    channel: ctx.body?.channel || 'whatsapp',
  };
}

/** POST /phone-verification/verify → data, or the wrong-code answer */
export function verifyCode(ctx) {
  const phone = String(ctx.body?.phone || '');
  if (phone !== ctx.state.codeSentTo || String(ctx.body?.code) !== LOGIN_CODE) return ctx.raw(400, WRONG);
  if (phone !== CLIENT_PROFILE.phone_number) return { phone, token: PHONE_TOKEN, found: false };
  const auth = session();
  return ctx.raw(200, {
    success: true,
    data: { phone, token: PHONE_TOKEN, found: true, auth, name: `${CLIENT_PROFILE.first_name} ${CLIENT_PROFILE.last_name}` },
  }, withCookie(auth.user));
}

/** POST /phone-verification/create-account → data */
export function createAccount(ctx) {
  if (ctx.body?.phoneToken !== PHONE_TOKEN) {
    return ctx.raw(400, { success: false, code: 'PHONE_NOT_VERIFIED', message: 'Please verify your mobile number again.' });
  }
  const auth = session();
  return ctx.raw(200, { success: true, data: { auth, created: true } }, withCookie(auth.user));
}

// Google sign-in's exchange (story 10.1), as koott-b's googleLogin answers it:
//   POST /auth/google-login { idToken } or { accessToken } (the Supabase access
//   token from the Google provider, or a Google ID token)
//     → { user: { id, email, role, profile_picture_url, profile } } and the session cookie
//   400 with no token; 401 for any token it can't verify (nothing created).
// The mocked Supabase token (mock/supabase.mjs) is the fixture client's Google account.

/** POST /auth/google-login → the session, or koott-b's refusal */
export function googleLogin(ctx) {
  const token = ctx.body?.idToken || ctx.body?.accessToken;
  if (!token) return ctx.raw(400, { success: false, message: 'Google ID token is required' });
  if (token !== SUPABASE_E2E_ACCESS_TOKEN) {
    return ctx.raw(401, { success: false, message: 'Google sign-in could not be verified. Please try again.' });
  }
  const auth = session();
  return ctx.raw(200, { success: true, message: 'Google login successful', data: auth }, withCookie(auth.user));
}

/** POST /auth/login → the staff user and the cookie, or koott-b's refusal */
export function emailLogin(ctx) {
  const { email, password, rememberMe } = ctx.body || {};
  if (email !== STAFF_LOGIN.email || password !== STAFF_LOGIN.password) {
    return ctx.raw(401, { success: false, message: 'Invalid email or password' });
  }
  const user = { ...USERS.admin, profile_picture_url: null };
  return ctx.raw(200, { success: true, message: 'Login successful', data: { user } }, {
    'Set-Cookie': sessionSetCookie(user, { remember: rememberMe !== false }),
  });
}

/** GET /auth/profile → the cookie's user, or 401 */
export function profile(ctx) {
  const { user } = sessionUserOf(ctx);
  if (!user) return ctx.raw(401, { success: false, code: 'UNAUTHORIZED', message: 'Access token required' });
  // What Personal details saved (PUT /clients/profile, story 5.1) reads back here too.
  const changes = ctx.state.profileChanges;
  if (changes && user.role === 'client') return { user: { ...user, profile: { ...(user.profile || {}), ...changes } } };
  return { user };
}

/** POST /auth/logout → 200 always; the session is revoked and the cookie cleared */
export function logout(ctx) {
  const { token } = sessionUserOf(ctx);
  if (token) {
    ctx.state.revoked = ctx.state.revoked || new Set();
    ctx.state.revoked.add(token);
  }
  return ctx.raw(200, { success: true, message: 'Logged out successfully', data: null }, { 'Set-Cookie': clearSessionCookie() });
}

/** koott-b's one answer to every forgot-password email (story 10.3, SB-21). */
export const FORGOT_PASSWORD_MESSAGE = 'If this email belongs to a Koott client account, we have sent it a code to reset the password.';

/** POST /auth/forgot-password → the same 200 for any email; 400 with none */
export function forgotPassword(ctx) {
  if (!ctx.body?.email) return ctx.raw(400, { success: false, message: 'Email is required' });
  return ctx.raw(200, { success: true, message: FORGOT_PASSWORD_MESSAGE, data: null });
}
