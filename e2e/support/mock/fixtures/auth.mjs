// Phone sign-in (the login sheet and the booking flow's number check), shaped as
// koott-b's routes/phoneVerification.js answers:
//   POST /phone-verification/send            → { phone, expiresAt, resendAfter, channel }
//   POST /phone-verification/verify          → { phone, token, found: true, auth, name } for a
//                                              number that has an account; 400 on a wrong code
//   POST /phone-verification/create-account  → { auth, created }
//
// The fixture client's number (CLIENT_PROFILE.phone_number, +91 98765 43210) has an
// account, so the right code signs her straight in. Real mode, not test mode: no
// devCode comes back, so the code is typed as a person would type it.

import { FIXED_NOW_MS } from '../clock.mjs';
import { fakeToken } from '../../mockBackend.mjs';
import { CLIENT_PROFILE, CLIENT_USER } from './client.mjs';
import { SUPABASE_E2E_ACCESS_TOKEN } from '../supabase.mjs';

/** The code the "WhatsApp message" carries. */
export const LOGIN_CODE = '482913';
/** The fixture client's number as typed into the sheet (Indian, 10 digits). */
export const LOGIN_PHONE = CLIENT_PROFILE.phone_number.replace(/^\+91/, '');

const PHONE_TOKEN = 'e2e-phone-verification-token';
const WRONG = { success: false, message: 'That code does not match. Please try again.' };

/** koott-b's signIn(client): the session payload /auth/login gives a client. */
const session = () => ({
  token: fakeToken(),
  user: {
    id: CLIENT_USER.id,
    email: CLIENT_USER.email,
    role: 'client',
    profile_picture_url: null,
    profile: { ...CLIENT_USER.profile },
  },
});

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
  return { phone, token: PHONE_TOKEN, found: true, auth: session(), name: `${CLIENT_PROFILE.first_name} ${CLIENT_PROFILE.last_name}` };
}

/** POST /phone-verification/create-account → data */
export function createAccount(ctx) {
  if (ctx.body?.phoneToken !== PHONE_TOKEN) {
    return ctx.raw(400, { success: false, code: 'PHONE_NOT_VERIFIED', message: 'Please verify your mobile number again.' });
  }
  return { auth: session(), created: true };
}

// Google sign-in's exchange (story 10.1), as koott-b's googleLogin answers it:
//   POST /auth/google-login { idToken } or { accessToken } (the Supabase access
//   token from the Google provider, or a Google ID token)
//     → { user: { id, email, role, profile_picture_url, profile }, token }
//   400 with no token; 401 for any token it can't verify (nothing created).
// The mocked Supabase token (mock/supabase.mjs) is the fixture client's Google account.

/** POST /auth/google-login → the session, or koott-b's refusal */
export function googleLogin(ctx) {
  const token = ctx.body?.idToken || ctx.body?.accessToken;
  if (!token) return ctx.raw(400, { success: false, message: 'Google ID token is required' });
  if (token !== SUPABASE_E2E_ACCESS_TOKEN) {
    return ctx.raw(401, { success: false, message: 'Google sign-in could not be verified. Please try again.' });
  }
  return ctx.raw(200, { success: true, message: 'Google login successful', data: session() });
}
