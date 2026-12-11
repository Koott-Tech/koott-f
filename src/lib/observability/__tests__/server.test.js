/** @jest-environment node */
import { captureStdout } from '@/lib/testing/captureStdout';
import {
  captureClientReport,
  captureException,
  captureRequestError,
  getLogger,
  resetLoggerForTests,
  setUser,
} from '../server';

const ORIGINAL = process.env.NEXT_PUBLIC_ERROR_TRACKING;
let out;

beforeEach(() => {
  resetLoggerForTests();
  out = captureStdout();
});
afterEach(() => {
  out.restore();
  if (ORIGINAL === undefined) delete process.env.NEXT_PUBLIC_ERROR_TRACKING;
  else process.env.NEXT_PUBLIC_ERROR_TRACKING = ORIGINAL;
});

describe('with NEXT_PUBLIC_ERROR_TRACKING=on', () => {
  beforeEach(() => { process.env.NEXT_PUBLIC_ERROR_TRACKING = 'on'; });

  test('captureException writes one JSON exception line', () => {
    const err = new TypeError('boom');
    err.digest = '12345';
    expect(captureException(err, { route: '/blog/[slug]', method: 'get' })).toBe(true);
    const lines = out.lines();
    expect(lines).toHaveLength(1);
    const [line] = lines;
    expect(line).toMatchObject({
      level: 'error',
      event: 'exception',
      source: 'server',
      error: { name: 'TypeError', message: 'boom' },
      digest: '12345',
      route: '/blog/[slug]',
      method: 'GET',
    });
    expect(typeof line.time).toBe('string');
    expect(line.error.stack).toContain('TypeError: boom');
    expect(out.raw().split('\n').filter(Boolean)).toHaveLength(1);
  });

  test('no name, phone, email or token reaches the line', () => {
    const err = new Error('save failed for asha@example.com, phone 9876543210, Bearer abc123');
    captureException(err, {
      user: { id: 'u-7', role: 'client', name: 'Asha Kumar', email: 'asha@example.com' },
      name: 'Asha Kumar',
      phone: '+91 98765 43210',
      headers: { authorization: 'Bearer abc123', cookie: 'sid=s3cret' },
      body: { otp: '424242' },
    });
    const raw = out.raw();
    for (const secret of ['asha@example.com', '9876543210', '98765 43210', 'abc123', 'Asha', 's3cret', '424242']) {
      expect(raw).not.toContain(secret);
    }
    const [line] = out.lines();
    expect(line.user).toEqual({ id: 'u-7', role: 'client' });
    expect(line.context.phone).toBe('[redacted]');
  });

  test('setUser adds the id and role for the current async context', async () => {
    await (async () => {
      setUser('u-9', 'psychologist');
      captureException(new Error('x'));
    })();
    expect(out.lines()[0].user).toEqual({ id: 'u-9', role: 'psychologist' });
  });

  test('onRequestError: route pattern and digest, not the URL or query', () => {
    const err = Object.assign(new Error('render failed'), { digest: '998877' });
    captureRequestError(
      err,
      { path: '/blog/hello?email=a@b.co', method: 'GET', headers: { cookie: 'sid=1' } },
      { routerKind: 'App Router', routePath: '/blog/[slug]', routeType: 'render' },
    );
    const raw = out.raw();
    expect(raw).not.toContain('a@b.co');
    expect(raw).not.toContain('sid=1');
    expect(out.lines()[0]).toMatchObject({ event: 'exception', route: '/blog/[slug]', digest: '998877', method: 'GET' });
  });

  test("Next's notFound and redirect are not reported", () => {
    captureRequestError(Object.assign(new Error('NEXT_NOT_FOUND'), { digest: 'NEXT_HTTP_ERROR_FALLBACK;404' }), {}, {});
    captureRequestError(Object.assign(new Error('NEXT_REDIRECT'), { digest: 'NEXT_REDIRECT;replace;/x;307;' }), {}, {});
    expect(out.raw()).toBe('');
  });

  test('a browser report becomes a browser exception line', () => {
    captureClientReport({ name: 'Error', message: 'x', stack: 'Error: x', digest: 'd1', path: '/book/asha?coupon=1', user: { id: 'u-1', role: 'client' } });
    expect(out.lines()[0]).toMatchObject({ source: 'browser', path: '/book/asha', digest: 'd1', user: { id: 'u-1', role: 'client' } });
  });
});

describe('with the setting unset or off', () => {
  test.each([[undefined], ['off'], ['true']])('NEXT_PUBLIC_ERROR_TRACKING=%s writes nothing', (value) => {
    if (value === undefined) delete process.env.NEXT_PUBLIC_ERROR_TRACKING;
    else process.env.NEXT_PUBLIC_ERROR_TRACKING = value;
    expect(captureException(new Error('boom'))).toBe(false);
    captureRequestError(new Error('boom'), { method: 'GET' }, { routePath: '/x' });
    expect(out.raw()).toBe('');
  });
});

test('the logger writes JSON lines with time, level and message, redacting known paths', () => {
  getLogger().info({ headers: { authorization: 'Bearer zz' }, password: 'p' }, 'hello');
  const [line] = out.lines();
  expect(line).toMatchObject({ level: 'info', msg: 'hello', password: '[redacted]', headers: { authorization: '[redacted]' } });
  expect(typeof line.time).toBe('string');
});
