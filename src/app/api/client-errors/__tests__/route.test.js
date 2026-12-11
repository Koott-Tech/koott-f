/** @jest-environment node */
import { captureStdout } from '@/lib/testing/captureStdout';
import { resetLoggerForTests } from '@/lib/observability/server';
import { resetReportLimitForTests } from '@/lib/observability/clientReport';
import { POST } from '../route';

const ORIGINAL = process.env.NEXT_PUBLIC_ERROR_TRACKING;
const NOW = new Date('2026-12-11T06:00:00Z');
let out;

const post = (body, headers = {}) =>
  POST(new Request('http://localhost/api/client-errors', {
    method: 'POST',
    headers: { 'content-type': 'application/json', ...headers },
    body: typeof body === 'string' ? body : JSON.stringify(body),
  }));

const report = {
  name: 'TypeError',
  message: 'x is undefined',
  stack: 'TypeError: x is undefined\n    at a (b.js:1:2)',
  digest: '777',
  path: '/profile/sessions',
  user: { id: 'u-1', role: 'client' },
};

beforeEach(() => {
  jest.useFakeTimers({ now: NOW, doNotFake: ['setTimeout', 'setImmediate', 'nextTick', 'queueMicrotask'] });
  resetLoggerForTests();
  resetReportLimitForTests();
  process.env.NEXT_PUBLIC_ERROR_TRACKING = 'on';
  out = captureStdout();
});
afterEach(() => {
  out.restore();
  jest.useRealTimers();
  if (ORIGINAL === undefined) delete process.env.NEXT_PUBLIC_ERROR_TRACKING;
  else process.env.NEXT_PUBLIC_ERROR_TRACKING = ORIGINAL;
});

test('a valid report: one redacted exception line, 204', async () => {
  const res = await post({ ...report, message: 'failed for asha@example.com' });
  expect(res.status).toBe(204);
  expect(await res.text()).toBe('');
  const lines = out.lines();
  expect(lines).toHaveLength(1);
  expect(lines[0]).toMatchObject({
    level: 'error',
    event: 'exception',
    source: 'browser',
    error: { name: 'TypeError', message: 'failed for [redacted]' },
    digest: '777',
    path: '/profile/sessions',
    user: { id: 'u-1', role: 'client' },
  });
  expect(out.raw()).not.toContain('asha@example.com');
});

test('a body over 8 KB gets 413 and logs nothing', async () => {
  const res = await post({ ...report, stack: 'x'.repeat(9000) });
  expect(res.status).toBe(413);
  expect(out.raw()).toBe('');
});

test('a declared length over 8 KB gets 413 before the body is read', async () => {
  const res = await post(report, { 'content-length': '9000' });
  expect(res.status).toBe(413);
  expect(out.raw()).toBe('');
});

test('unknown fields are dropped', async () => {
  const res = await post({ ...report, email: 'asha@example.com', phone: '9876543210', extra: { a: 1 }, user: { ...report.user, name: 'Asha' } });
  expect(res.status).toBe(204);
  const [line] = out.lines();
  expect(line.context).toBeUndefined();
  expect(line.user).toEqual({ id: 'u-1', role: 'client' });
  for (const s of ['asha@example.com', '9876543210', 'extra', 'Asha']) expect(out.raw()).not.toContain(s);
});

test('past 60 reports a minute: 429 and nothing logged; the next minute is open again', async () => {
  for (let i = 0; i < 60; i += 1) expect((await post(report)).status).toBe(204);
  expect(out.lines()).toHaveLength(60);
  const res = await post(report);
  expect(res.status).toBe(429);
  expect(out.lines()).toHaveLength(60);

  jest.setSystemTime(new Date('2026-12-11T06:01:00Z'));
  expect((await post(report)).status).toBe(204);
  expect(out.lines()).toHaveLength(61);
});

test('not a JSON object: 400, nothing logged', async () => {
  expect((await post('not json')).status).toBe(400);
  expect((await post([1, 2])).status).toBe(400);
  expect((await post({})).status).toBe(400);
  expect((await post({ evil: 1 })).status).toBe(400);
  expect(out.raw()).toBe('');
});

test.each([[undefined], ['off']])('with NEXT_PUBLIC_ERROR_TRACKING=%s: 204 and nothing logged', async (value) => {
  if (value === undefined) delete process.env.NEXT_PUBLIC_ERROR_TRACKING;
  else process.env.NEXT_PUBLIC_ERROR_TRACKING = value;
  expect((await post(report)).status).toBe(204);
  expect((await post({ stack: 'x'.repeat(9000) })).status).toBe(204);
  expect(out.raw()).toBe('');
});
