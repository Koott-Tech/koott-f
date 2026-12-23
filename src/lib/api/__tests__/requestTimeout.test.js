/** @jest-environment node */
// Story 2.4: a call's time limit holds although Next's fetch drops the signal when it reads
// again what it has kept.
import { request } from '@/lib/api/request';

const realFetch = global.fetch;
afterEach(() => { global.fetch = realFetch; });

test('a fetch that ignores its signal and never answers is given up at the limit', async () => {
  global.fetch = jest.fn(() => new Promise(() => {}));
  await expect(request('/public/psychologists', { timeout: 20 })).rejects.toMatchObject({ status: 0, code: 'timeout' });
});

test('an answer in time is the answer', async () => {
  global.fetch = jest.fn(async () => new Response('{"success":true}', { status: 200 }));
  await expect(request('/public/psychologists', { timeout: 1000 })).resolves.toEqual({ success: true });
});
