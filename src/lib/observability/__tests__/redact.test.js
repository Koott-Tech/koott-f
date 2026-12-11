import { REDACTED, redact, scrub } from '../redact';

describe('scrub (strings)', () => {
  test.each([
    ['an email', 'failed for asha.k+test@example.co.in today', 'asha.k+test@example.co.in'],
    ['a phone number', 'call +91 95390 07766 now', '+91 95390 07766'],
    ['a plain 10-digit phone', 'phone 9876543210 failed', '9876543210'],
    ['a Bearer token', 'header was Bearer abc.DEF-123_xyz', 'abc.DEF-123_xyz'],
    ['a JWT', 'token eyJhbGciOiJIUzI1NiJ9.eyJzdWIiOiIxMjMifQ.sig_nature-1 bad', 'eyJhbGciOiJIUzI1NiJ9'],
  ])('takes out %s', (_kind, text, secret) => {
    const out = scrub(text);
    expect(out).not.toContain(secret);
    expect(out).toContain(REDACTED);
  });

  test('leaves stack positions and plain words alone', () => {
    const stack = 'TypeError: x is undefined\n    at load (webpack://_N_E/src/app/page.js:123:45)';
    expect(scrub(stack)).toBe(stack);
  });
});

describe('redact (objects, any depth)', () => {
  test('sensitive keys keep their place and read [redacted]', () => {
    const input = {
      password: 'hunter2',
      deep: { headers: { authorization: 'Bearer t0ken', cookie: 'sid=1' }, list: [{ otp: '123456' }] },
      phone: '9876543210',
      email: 'a@b.co',
      body: { anything: 'at all' },
      accessToken: 'zzz',
      name: 'Asha Kumar',
      id: 'u-1',
      role: 'client',
    };
    const out = redact(input);
    expect(out.password).toBe(REDACTED);
    expect(out.deep.headers.authorization).toBe(REDACTED);
    expect(out.deep.headers.cookie).toBe(REDACTED);
    expect(out.deep.list[0].otp).toBe(REDACTED);
    expect(out.phone).toBe(REDACTED);
    expect(out.email).toBe(REDACTED);
    expect(out.body).toBe(REDACTED);
    expect(out.accessToken).toBe(REDACTED);
    expect(out.name).toBe(REDACTED);
    expect(out.id).toBe('u-1');
    expect(out.role).toBe('client');
    const text = JSON.stringify(out);
    for (const secret of ['hunter2', 't0ken', 'sid=1', '123456', '9876543210', 'a@b.co', 'at all', 'zzz', 'Asha']) {
      expect(text).not.toContain(secret);
    }
  });

  test('strings under ordinary keys are scrubbed', () => {
    expect(redact({ note: 'mail x@y.com' }).note).toBe(`mail ${REDACTED}`);
  });

  test('copes with cycles', () => {
    const a = { id: 1 };
    a.self = a;
    expect(() => JSON.stringify(redact(a))).not.toThrow();
  });
});
