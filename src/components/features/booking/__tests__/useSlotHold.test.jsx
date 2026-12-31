/** @jest-environment jsdom */
/** Review's hold (31 Dec design): asked once per time, its clock, its end, and what a refusal does. */
import { act, renderHook } from '@testing-library/react';
import { useState } from 'react';

jest.mock('../../../../lib/api/client', () => ({ checkoutApi: { holdSlot: jest.fn() } }));
const { checkoutApi } = require('../../../../lib/api/client');
const { useSlotHold } = require('../useSlotHold');

const NOW = Date.parse('2026-12-08T10:00:00Z');
const held = (min) => ({ ok: true, status: 200, json: async () => ({ success: true, data: { slotHeldUntil: new Date(Date.now() + min * 60000).toISOString() } }) });
const no = (status, body = {}) => ({ ok: false, status, json: async () => ({ success: false, ...body }) });
const tick = async (ms) => { await act(async () => { jest.advanceTimersByTime(ms); }); };
const body = (time) => ({ psychologistId: 't-1', scheduledDate: '2026-12-09', scheduledTime: time });

const onTaken = jest.fn();
async function setup(over = {}) {
  const hook = renderHook((p) => {
    const [heldUntil, setHeldUntil] = useState(null);
    return useSlotHold({ heldUntil, setHeldUntil, onTaken, ...p });
  }, { initialProps: { wanted: true, busy: false, slot: { time: '15:00' }, body: body('15:00'), ...over } });
  await tick(0);
  return hook;
}

beforeEach(() => { jest.useFakeTimers({ now: NOW }); checkoutApi.holdSlot.mockReset(); onTaken.mockReset(); });
afterEach(() => jest.useRealTimers());

test('one call however often it is drawn; another time asks again; the clock runs to koott-b\'s end', async () => {
  checkoutApi.holdSlot.mockImplementation(async () => held(15));
  const { result, rerender } = await setup();
  expect(result.current.left).toBe('15:00');
  for (let i = 0; i < 5; i += 1) rerender({ wanted: true, busy: false, slot: { time: '15:00' }, body: body('15:00') });
  await tick(12000);
  expect(checkoutApi.holdSlot).toHaveBeenCalledTimes(1);
  expect(result.current.left).toBe('14:48');
  rerender({ wanted: true, busy: false, slot: { time: '17:00' }, body: body('17:00') });
  await tick(0);
  expect(checkoutApi.holdSlot).toHaveBeenCalledTimes(2);
  expect(result.current.left).toBe('15:00');
});

test('it runs out: asked whether to keep it, for as long as it was held; Keep holds it again', async () => {
  checkoutApi.holdSlot.mockImplementation(async () => held(15));
  const { result } = await setup();
  await tick(15 * 60000);
  expect(result.current).toMatchObject({ left: '', over: true, minutes: 15 });
  await act(async () => { await result.current.keep(); });
  expect(checkoutApi.holdSlot).toHaveBeenCalledTimes(2);
  expect(result.current).toMatchObject({ left: '15:00', over: false });
});

test('closing the question leaves Review; it is not asked twice', async () => {
  checkoutApi.holdSlot.mockImplementation(async () => held(1));
  const { result } = await setup();
  await tick(60000);
  act(() => result.current.dismiss());
  await tick(5000);
  expect(result.current.over).toBe(false);
});

test('taken meanwhile: back to the times', async () => {
  checkoutApi.holdSlot.mockResolvedValue(no(409, { code: 'SLOT_TAKEN', conflict: true, message: 'Taken' }));
  const { result } = await setup();
  expect(onTaken).toHaveBeenCalledWith({ time: '15:00' });
  expect(result.current.left).toBe('');
});

test.each([[404], [400], [401], [429]])('%s: no pill, nothing said, no second call', async (status) => {
  checkoutApi.holdSlot.mockResolvedValue(no(status));
  const { result } = await setup();
  await tick(60000);
  expect(result.current).toMatchObject({ left: '', over: false });
  expect(onTaken).not.toHaveBeenCalled();
  expect(checkoutApi.holdSlot).toHaveBeenCalledTimes(1);
});

test('no connection: the same', async () => {
  checkoutApi.holdSlot.mockRejectedValue(new Error('down'));
  const { result } = await setup();
  expect(result.current).toMatchObject({ left: '', over: false });
});

test('not on Review, or while an order is being paid: no call', async () => {
  await setup({ wanted: false });
  await setup({ busy: true });
  expect(checkoutApi.holdSlot).not.toHaveBeenCalled();
});
