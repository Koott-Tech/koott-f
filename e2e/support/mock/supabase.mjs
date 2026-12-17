// Supabase's Google OAuth step, mocked (story 10.1): no real Supabase or Google
// call. Only the journeys' build points NEXT_PUBLIC_SUPABASE_URL here
// (supabaseJourneyEnv); the gate and SEO builds keep Supabase off.
//
// browser.mjs answers this origin with answerSupabase():
//   GET  /auth/v1/authorize?provider=google&redirect_to=…  → 302 back to redirect_to
//        with a fresh implicit-grant result in the hash (#access_token=…), as
//        Supabase does once Google has said yes
//   GET  /auth/v1/user                                     → the Google user (supabase-js
//        reads it to build the session)
//   POST /auth/v1/logout                                   → 204 (the callback signs out
//        once koott-b's session is stored; log out does too)
//   GET  /storage/v1/object/public/therapist-voice/<file>   → the placeholder clip (a voice
//        intro staff uploaded through the mocked POST /admin/upload/audio, 3.13)
// The exchange at koott-b (POST /auth/google-login) is fixtures/auth.mjs googleLogin.

import fs from 'node:fs';
import { fileURLToPath } from 'node:url';

/** Any file in the public `therapist-voice` bucket (a voice intro staff uploaded, 3.13): the placeholder clip. */
const VOICE_FILE = fileURLToPath(new URL('../../../public/audio/voice-placeholder.m4a', import.meta.url));
const VOICE_PREFIX = '/storage/v1/object/public/therapist-voice/';

const b64 = (o) => Buffer.from(JSON.stringify(o)).toString('base64url');

export const SUPABASE_E2E_URL = 'https://supabase.e2e.test';
export const SUPABASE_E2E_ANON_KEY = 'e2e-supabase-anon-key';
/** The Supabase access token the mocked Google sign-in hands the callback. */
export const SUPABASE_E2E_ACCESS_TOKEN = `${b64({ alg: 'HS256', typ: 'JWT' })}.${b64({ sub: 'sb-e2e-user', iss: `${SUPABASE_E2E_URL}/auth/v1`, exp: 4102444800 })}.e2e-supabase`;
export const SUPABASE_E2E_REFRESH_TOKEN = 'e2e-supabase-refresh-token';

/** The Next build settings that point Google sign-in at this mock. */
export const supabaseJourneyEnv = () => ({
  NEXT_PUBLIC_SUPABASE_URL: SUPABASE_E2E_URL,
  NEXT_PUBLIC_SUPABASE_ANON_KEY: SUPABASE_E2E_ANON_KEY,
});

const SUPABASE_USER = {
  id: 'sb-e2e-user',
  aud: 'authenticated',
  role: 'authenticated',
  email: 'asha.menon@e2e.test',
  app_metadata: { provider: 'google', providers: ['google'] },
  user_metadata: { full_name: 'Asha Menon' },
  created_at: '2026-01-01T00:00:00.000Z',
};

const cors = (req) => ({
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Methods': 'GET, POST, OPTIONS',
  'Access-Control-Allow-Headers': req.headers()['access-control-request-headers'] || 'authorization, apikey, content-type, x-client-info',
});

/**
 * Answer one routed request to SUPABASE_E2E_URL; `log` gets { method, path, query }.
 * @param {import('@playwright/test').Route} route
 */
export function answerSupabase(route, log) {
  const req = route.request();
  const url = new URL(req.url());
  const method = req.method();
  log.push({ method, path: url.pathname, query: Object.fromEntries(url.searchParams) });

  if (method === 'OPTIONS') return route.fulfill({ status: 204, headers: cors(req) });

  if (method === 'GET' && url.pathname === '/auth/v1/authorize') {
    const back = url.searchParams.get('redirect_to');
    if (url.searchParams.get('provider') !== 'google' || !back) return route.fulfill({ status: 400, body: 'bad authorize' });
    const result = new URLSearchParams({
      access_token: SUPABASE_E2E_ACCESS_TOKEN,
      refresh_token: SUPABASE_E2E_REFRESH_TOKEN,
      expires_in: '3600',
      token_type: 'bearer',
      provider_token: 'e2e-google-provider-token',
    });
    return route.fulfill({ status: 302, headers: { Location: `${back}#${result}` } });
  }

  if (method === 'GET' && url.pathname === '/auth/v1/user') {
    const ok = req.headers().authorization === `Bearer ${SUPABASE_E2E_ACCESS_TOKEN}`;
    return route.fulfill({
      status: ok ? 200 : 401,
      contentType: 'application/json',
      headers: cors(req),
      body: JSON.stringify(ok ? SUPABASE_USER : { code: 401, msg: 'invalid JWT' }),
    });
  }

  if (method === 'POST' && url.pathname === '/auth/v1/logout') {
    return route.fulfill({ status: 204, headers: cors(req) });
  }

  if (method === 'GET' && url.pathname.startsWith(VOICE_PREFIX)) {
    return route.fulfill({
      status: 200,
      contentType: 'audio/mp4',
      headers: { 'Access-Control-Allow-Origin': '*', 'Cache-Control': 'public, max-age=3600' },
      body: fs.readFileSync(VOICE_FILE),
    });
  }

  return route.fulfill({ status: 404, contentType: 'application/json', headers: cors(req), body: '{"msg":"not mocked"}' });
}
