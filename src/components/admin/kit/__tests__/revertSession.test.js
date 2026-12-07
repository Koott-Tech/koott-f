/** @jest-environment jsdom */
import { adminApi } from '@/lib/backendApi';

const reply = (status, body) => ({
  ok: status >= 200 && status < 300,
  status,
  statusText: '',
  json: async () => body,
  text: async () => JSON.stringify(body),
});

afterEach(() => {
  delete global.fetch;
});

test('revertSession posts { field, to } and resolves the data', async () => {
  global.fetch = jest.fn(async () =>
    reply(200, { success: true, data: { session: { id: 's1', status: 'booked' }, reverted: { field: 'status', from: 'no_show', to: 'booked', change_id: 'c1' } } }));
  const out = await adminApi.revertSession('s1', { field: 'status', to: 'booked' });
  expect(global.fetch.mock.calls[0][0]).toMatch(/\/admin\/sessions\/s1\/revert$/);
  expect(global.fetch.mock.calls[0][1].method).toBe('POST');
  expect(JSON.parse(global.fetch.mock.calls[0][1].body)).toEqual({ field: 'status', to: 'booked' });
  expect(out.reverted.change_id).toBe('c1');
});

test('a 409 throws with the server message, code and status', async () => {
  global.fetch = jest.fn(async () =>
    reply(409, { success: false, message: 'Too late to undo this change.', code: 'too_late' }));
  const error = await adminApi.revertSession('s1', { field: 'status', to: 'booked' }).catch((e) => e);
  expect(error).toBeInstanceOf(Error);
  expect(error.message).toBe('Too late to undo this change.');
  expect(error.code).toBe('too_late');
  expect(error.status).toBe(409);
  expect(global.fetch).toHaveBeenCalledTimes(1);
});

test('getRecordHistory: entries, and a 403 throws without signing out', async () => {
  global.fetch = jest.fn(async () => reply(200, { success: true, data: { entries: [{ id: 'e1' }] } }));
  await expect(adminApi.getRecordHistory('s1')).resolves.toEqual([{ id: 'e1' }]);
  expect(global.fetch.mock.calls[0][0]).toMatch(/\/leads\/access-log\?record=s1$/);

  localStorage.setItem('keep', '1');
  global.fetch = jest.fn(async () => reply(403, { success: false, message: 'Admins only' }));
  const error = await adminApi.getRecordHistory('s1').catch((e) => e);
  expect(error.status).toBe(403);
  expect(localStorage.getItem('auth_error')).toBeNull();
});

test('revertSession: a 403 (someone else’s change) throws without signing out', async () => {
  localStorage.setItem('keep', '1');
  global.fetch = jest.fn(async () =>
    reply(403, { success: false, message: 'Only an admin can undo someone else’s change.', code: 'not_yours' }));
  const error = await adminApi.revertSession('s1', { field: 'psychologist_id', to: 't1' }).catch((e) => e);
  expect(error).toBeInstanceOf(Error);
  expect(error.status).toBe(403);
  expect(error.code).toBe('not_yours');
  expect(error.message).toBe('Only an admin can undo someone else’s change.');
  expect(localStorage.getItem('auth_error')).toBeNull();
  expect(localStorage.getItem('keep')).toBe('1');
  expect(global.fetch).toHaveBeenCalledTimes(1);
});

test('revertSession: a 200 with success:false throws with its code', async () => {
  global.fetch = jest.fn(async () => reply(200, { success: false, message: 'Already undone.', code: 'already_undone' }));
  const error = await adminApi.revertSession('s1', { field: 'status', to: 'booked' }).catch((e) => e);
  expect(error.code).toBe('already_undone');
  expect(error.message).toBe('Already undone.');
});
