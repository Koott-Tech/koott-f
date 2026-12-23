/** @jest-environment jsdom */
// Two of posthog-js's requests are no events, so before_send never sees them, and both carry
// the full address of the page: feature flags (the visitor's first page) and logs.
import { render } from '@testing-library/react';
import posthog from 'posthog-js';
import { redactPostHogEvent } from '@/analytics';
import { PostHogProvider } from '../PostHogProvider';

jest.mock('posthog-js', () => ({ __esModule: true, default: { init: jest.fn(), capture: jest.fn() } }));
jest.mock('next/navigation', () => ({ usePathname: () => '/', useSearchParams: () => new URLSearchParams() }));

test('started so that nothing goes to PostHog past the redaction', () => {
  process.env.NEXT_PUBLIC_POSTHOG_KEY = 'phc_test';
  localStorage.setItem('koott_consent', JSON.stringify({ analytics: true, advertising: false, version: 'v2', at: Date.now() }));
  render(<PostHogProvider>page</PostHogProvider>);
  delete process.env.NEXT_PUBLIC_POSTHOG_KEY;
  const [, options] = posthog.init.mock.calls[0];
  expect(options).toMatchObject({ before_send: redactPostHogEvent, disable_session_recording: true, advanced_disable_feature_flags: true, opt_out_persistence_by_default: true });
  expect(options.logs.beforeSend({ body: 'x', attributes: {} })).toBeNull();
});
