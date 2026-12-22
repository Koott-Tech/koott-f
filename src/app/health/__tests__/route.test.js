/** @jest-environment node */
// Story 1.3, criterion 3: /health names the commit as koott-b's does, and needs nobody else.
import { GET, dynamic } from '../route';

const ENV = { ...process.env };
afterEach(() => { process.env = { ...ENV }; });

it('answers ok and the first 7 characters of the commit, never cached', async () => {
  process.env.KOOTT_GIT_COMMIT = ' 0123456789abcdef0123456789abcdef01234567\n';
  global.fetch = jest.fn();
  const res = GET();
  expect(res.status).toBe(200);
  expect(res.headers.get('cache-control')).toBe('no-store');
  expect(res.headers.get('content-type')).toMatch(/^application\/json/);
  expect(await res.json()).toEqual({ status: 'ok', commit: '0123456' });
  // koott-b may be down: it is not asked.
  expect(fetch).not.toHaveBeenCalled();
});

it('says unknown when the build named no commit', async () => {
  for (const value of [undefined, '', '  ']) {
    if (value === undefined) delete process.env.KOOTT_GIT_COMMIT; else process.env.KOOTT_GIT_COMMIT = value;
    expect(await GET().json()).toEqual({ status: 'ok', commit: 'unknown' });
  }
});

it('is worked out per request, so the image\'s own commit shows and not the build\'s', () => {
  expect(dynamic).toBe('force-dynamic');
});
