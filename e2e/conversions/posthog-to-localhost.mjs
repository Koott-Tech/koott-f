// Loaded into the Next server under test (NODE_OPTIONS, playwright.conversions.config.mjs):
// whatever its /posthog rewrite would send to PostHog goes to posthog-stub.mjs on
// 127.0.0.1 instead. So nothing can reach the real PostHog, and a test sees what PostHog would
// have received, headers included.
import http from 'node:http';
import https from 'node:https';
import { syncBuiltinESMExports } from 'node:module';

export const STUB_PORT = 3701;

const request = https.request;
https.request = function redirected(options, ...rest) {
  const host = String(options?.hostname || options?.host || options || '');
  if (!/posthog\.com/i.test(host)) return request.call(this, options, ...rest);
  if (typeof options !== 'object' || options instanceof URL) throw new Error('PostHog asked for in a way this stand-in does not know');
  return http.request({ ...options, protocol: 'http:', host: '127.0.0.1', hostname: '127.0.0.1', port: STUB_PORT, agent: false }, ...rest);
};
syncBuiltinESMExports();
