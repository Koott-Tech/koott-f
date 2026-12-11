/** @jest-environment node */
import { captureStdout } from '@/lib/testing/captureStdout';
import { resetLoggerForTests } from '@/lib/observability/server';
import { onRequestError } from '@/instrumentation';

const ENV = { ...process.env };
let out;

beforeEach(() => {
  resetLoggerForTests();
  out = captureStdout();
});
afterEach(() => {
  out.restore();
  process.env = { ...ENV };
});

const request = { path: '/events/workshop?ref=mail', method: 'GET', headers: { cookie: 'sid=1' } };
const context = { routerKind: 'App Router', routePath: '/events/[slug]', routeType: 'render', renderSource: 'server-rendering' };

test('a server render that throws writes one exception line (tracking on, Node runtime)', async () => {
  process.env.NEXT_RUNTIME = 'nodejs';
  process.env.NEXT_PUBLIC_ERROR_TRACKING = 'on';
  await onRequestError(Object.assign(new Error('db down'), { digest: '31337' }), request, context);
  const lines = out.lines();
  expect(lines).toHaveLength(1);
  expect(lines[0]).toMatchObject({ event: 'exception', route: '/events/[slug]', digest: '31337', method: 'GET' });
  expect(lines[0].context).toEqual({ routeType: 'render' });
  expect(out.raw()).not.toContain('ref=mail');
});

test('tracking off: nothing written', async () => {
  process.env.NEXT_RUNTIME = 'nodejs';
  delete process.env.NEXT_PUBLIC_ERROR_TRACKING;
  await onRequestError(new Error('db down'), request, context);
  expect(out.raw()).toBe('');
});

test('edge runtime: nothing loaded, nothing written', async () => {
  process.env.NEXT_RUNTIME = 'edge';
  process.env.NEXT_PUBLIC_ERROR_TRACKING = 'on';
  await onRequestError(new Error('db down'), request, context);
  expect(out.raw()).toBe('');
});
