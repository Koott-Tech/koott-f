/** @jest-environment jsdom */
// Therapist Earnings reads its list again after a save. A read of the same dates that is still on its way
// began before the save, so its answer may not be taken for the new one.
import { financeApi } from '../staff';

afterEach(() => { delete global.fetch; });

test('getCommissions: two reads at once share one request, a fresh one asks again', async () => {
  const waiting = [];
  global.fetch = jest.fn(() => new Promise((resolve) => { waiting.push(resolve); }));
  const dates = { dateFrom: '2026-12-01', dateTo: '2026-12-31' };
  const reads = [financeApi.getCommissions(dates), financeApi.getCommissions(dates), financeApi.getCommissions(dates, { fresh: true })];
  await new Promise((resolve) => { setTimeout(resolve, 0); });
  expect(global.fetch).toHaveBeenCalledTimes(2);
  waiting.forEach((resolve, i) => {
    const body = { success: true, data: { commissions: [i] } };
    resolve({ ok: true, status: 200, statusText: '', headers: { get: () => null }, json: async () => body, text: async () => JSON.stringify(body) });
  });
  expect((await Promise.all(reads)).map((r) => r.data.commissions[0])).toEqual([0, 0, 1]);
});
