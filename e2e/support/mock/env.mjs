// The environment a Next server under test runs with: pointed at the mock
// backend, with every other value fixed. Values set here win over .env.local
// (Next never overrides a variable that is already set, even an empty one), so a
// developer's local Supabase, PostHog or Razorpay settings can't leak into a run,
// and a clean checkout with no .env.local behaves the same.

import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { MOCK_API, MOCK_BROWSER_API, MOCK_ORIGIN } from './api.mjs';

const here = path.dirname(fileURLToPath(import.meta.url));

/**
 * The journeys' POST /api/revalidate secret (a fixed test value, not a secret):
 * the footer journey expires the `pages` tag after switching the mock's
 * published footer (story 2.2). The gate and the SEO check keep the hook off.
 */
export const E2E_REVALIDATE_SECRET = 'e2e-journeys-revalidate';

/**
 * The journeys' CONTACT_RELAY_SECRET (a fixed test value, not a secret): the form
 * journeys check that /api/contact and /api/events/workshop-register send it to the
 * mock as `x-koott-relay` with the visitor's X-Forwarded-For (story 12.2). The gate
 * and the SEO check keep it empty.
 */
export const E2E_CONTACT_RELAY_SECRET = 'e2e-journeys-relay';

/**
 * @param {{ appOrigin: string, mockOrigin?: string }} o  mockOrigin: another mock
 *   backend than the shared 127.0.0.1:5999 (the SEO check runs its own on :5998)
 */
export function mockAppEnv({ appOrigin, mockOrigin = MOCK_ORIGIN }) {
  const shared = mockOrigin === MOCK_ORIGIN;
  const api = shared ? MOCK_API : `${mockOrigin}/api`;
  return {
    // The browser calls the shared mock on localhost (one site with the app, so the
    // session cookie travels: api.mjs MOCK_BROWSER_API); the Next server on 127.0.0.1.
    // The SEO check's own mock signs nobody in and keeps 127.0.0.1 for both.
    NEXT_PUBLIC_API_URL: shared ? MOCK_BROWSER_API : api,
    API_INTERNAL_URL: api,
    NEXT_PUBLIC_APP_URL: appOrigin,
    NEXT_PUBLIC_SITE_URL: appOrigin,
    NEXT_PUBLIC_ALLOW_INDEXING: 'false',
    NEXT_TELEMETRY_DISABLED: '1',
    // next/font/google reads its stylesheets from here at build time, not Google.
    NEXT_FONT_GOOGLE_MOCKED_RESPONSES: path.join(here, 'next-font-google-mock.cjs'),
    // Off, or a fixed test value: nothing here may reach a real service.
    NEXT_PUBLIC_GOOGLE_SIGN_IN: '',
    NEXT_PUBLIC_SUPABASE_URL: '',
    NEXT_PUBLIC_SUPABASE_ANON_KEY: '',
    NEXT_PUBLIC_POSTHOG_KEY: '',
    NEXT_PUBLIC_POSTHOG_BACKEND_DOMAIN: '',
    // Advertising and analytics platforms: off, as by default (story 6.1). The conversions
    // suite switches them on with made-up ids (playwright.conversions.config.mjs).
    NEXT_PUBLIC_GOOGLE_ADS_ENABLED: 'false',
    NEXT_PUBLIC_GOOGLE_ADS_ID: '',
    NEXT_PUBLIC_GOOGLE_ADS_LABEL: '',
    NEXT_PUBLIC_GA_ENABLED: 'false',
    NEXT_PUBLIC_GA_MEASUREMENT_ID: '',
    NEXT_PUBLIC_META_PIXEL_ID: '',
    NEXT_PUBLIC_META_PIXEL_ENABLED: 'false',
    NEXT_PUBLIC_GOOGLE_CLIENT_ID: '',
    NEXT_PUBLIC_GOOGLE_REDIRECT_URI: '',
    NEXT_PUBLIC_RAZORPAY_KEY_ID: 'rzp_test_e2e00000000000',
    NEXT_PUBLIC_OPERATIONS_PHONE: '+910000000000',
    NEXT_PUBLIC_OPERATIONS_WHATSAPP: '910000000000',
    NEXT_PUBLIC_FREE_ASSESSMENT_PSYCHOLOGIST_EMAIL: 'assessment@e2e.test',
    NEXT_PUBLIC_DEMO_MEDIA: 'true',
    NEXT_PUBLIC_ENABLE_DEV_PAGES: '',
    RESEND_API_KEY: '',
    RESEND_FROM: '',
    RESEND_FROM_EMAIL: '',
    REVALIDATE_SECRET: '',
    CONTACT_RELAY_SECRET: '',
    CONTACT_TO: '',
  };
}
