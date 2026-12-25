/** @jest-environment jsdom */
import { act, renderHook } from '@testing-library/react';

const mockToast = Object.assign(jest.fn(), { success: jest.fn(), error: jest.fn(), info: jest.fn() });
jest.mock('../../../board/base/toast/toast.tsx', () => ({
  get toast() {
    return mockToast;
  },
  Toaster: () => null,
}));

const mockAdmin = {
  markNoShow: jest.fn(),
  cancelOnlySession: jest.fn(),
  completeSession: jest.fn(),
  cancelRefundSession: jest.fn(),
  deleteAssessmentSession: jest.fn(),
  revertSession: jest.fn(),
  getRecordHistory: jest.fn(),
};
const mockSessions = { deleteSession: jest.fn(), getSessionDetails: jest.fn() };
jest.mock('../../../../lib/api/staff', () => ({
  get adminApi() {
    return mockAdmin;
  },
  get sessionsApi() {
    return mockSessions;
  },
}));

import useBookingActions from '@/components/admin/bookings/useBookingActions';
import { clearBookingCache, loadBooking } from '@/components/admin/bookings/BookingDrawer';

const booked = {
  id: 's1',
  status: 'booked',
  client_id: 'c1',
  psychologist_id: 'p1',
  client: { first_name: 'Asha', last_name: 'Menon' },
  scheduled_date: '2099-01-01',
  scheduled_time: '10:00:00',
};

function setup(overrides = {}) {
  const callbacks = {
    onPatch: jest.fn(),
    onReload: jest.fn(),
    onRemoved: jest.fn(),
    onOpen: jest.fn(),
    beforeModal: jest.fn(),
    afterModal: jest.fn(),
    role: 'admin',
    ...overrides,
  };
  const hook = renderHook(() => useBookingActions(callbacks));
  return { ...hook, callbacks };
}

/** The Undo button of the newest success toast. */
const lastUndo = () => {
  const calls = mockToast.success.mock.calls;
  return calls[calls.length - 1][1]?.actions?.[0];
};

beforeEach(() => {
  jest.useFakeTimers();
  Object.values(mockAdmin).forEach((fn) => fn.mockReset());
  mockSessions.deleteSession.mockReset();
  mockToast.success.mockReset();
  mockToast.error.mockReset();
  mockToast.info.mockReset();
  mockToast.info.mockReset();
});
afterEach(() => jest.useRealTimers());

describe('no-show', () => {
  test('marks a therapist no-show at once, then Undo reverts the status', async () => {
    mockAdmin.markNoShow.mockResolvedValue({ success: true });
    mockAdmin.revertSession.mockResolvedValue({ reverted: true });
    const { result, callbacks } = setup();

    let out;
    await act(async () => {
      out = await result.current.markNoShow(booked, 'therapist');
    });
    expect(out.ok).toBe(true);
    expect(mockAdmin.markNoShow).toHaveBeenCalledWith('s1', 'therapist');
    expect(callbacks.onPatch).toHaveBeenCalledWith('s1', { status: 'no_show', no_show_by: 'therapist' });
    expect(mockToast.success).toHaveBeenCalledWith('Asha Menon: therapist no-show', expect.anything());
    expect(result.current.version).toBe(1);

    await act(async () => {
      await lastUndo().onClick();
    });
    expect(mockAdmin.revertSession).toHaveBeenCalledWith('s1', { field: 'status', to: 'booked' });
    expect(callbacks.onPatch).toHaveBeenLastCalledWith('s1', { status: 'booked', no_show_by: null });
    expect(result.current.version).toBe(2);
  });

  const BACK = { restored: true, price: 1500, message: 'The price is ₹1,500 again, as before the cancellation.' };
  const STAYS = { restored: false, code: 'REFUNDED', message: 'The price stays ₹0: it was refunded. Please check it.' };

  test('a cancelled session that gets its price back: said, shown in the list, and taken away again by Undo', async () => {
    mockAdmin.markNoShow.mockResolvedValue({ success: true, data: { price_back: BACK } });
    mockAdmin.revertSession.mockResolvedValue({ reverted: true });
    const { result, callbacks } = setup();
    await act(async () => { await result.current.markNoShow({ ...booked, status: 'cancelled', price: 0 }, 'client'); });
    expect(mockToast.info.mock.calls).toEqual([[BACK.message]]);
    expect(callbacks.onPatch).toHaveBeenLastCalledWith('s1', { price: 1500 });
    await act(async () => { await lastUndo().onClick(); });
    expect(callbacks.onPatch).toHaveBeenLastCalledWith('s1', { status: 'cancelled', no_show_by: null, price: 0 });
  });

  test('a price that stays ₹0 is said until somebody closes it, also after Edit and Mark complete', async () => {
    mockAdmin.markNoShow.mockResolvedValue({ success: true, data: { price_back: STAYS } });
    mockAdmin.completeSession.mockResolvedValue({ success: true, data: { price_back: STAYS } });
    const { result, callbacks } = setup();
    const stays = [STAYS.message, { duration: Infinity }];
    await act(async () => { await result.current.markNoShow(booked, 'client'); });
    await act(async () => { await result.current.completeSession(booked, {}); });
    act(() => { result.current.editSaved(booked, { status: 'no_show', price_back: STAYS }); });
    expect(mockToast.info.mock.calls).toEqual([stays, stays, stays]);
    expect(callbacks.onPatch.mock.calls.filter(([, patch]) => 'price' in patch)).toEqual([]);
  });

  test('anything but "therapist" is a client no-show', async () => {
    mockAdmin.markNoShow.mockResolvedValue({ success: true });
    const { result } = setup();
    await act(async () => {
      await result.current.markNoShow(booked, 'whoever');
    });
    expect(mockAdmin.markNoShow).toHaveBeenCalledWith('s1', 'client');
  });

  test('a failure rolls back and says so', async () => {
    mockAdmin.markNoShow.mockResolvedValue({ success: false, message: 'Session is in the future' });
    const { result, callbacks } = setup();
    let out;
    await act(async () => {
      out = await result.current.markNoShow(booked, 'client');
    });
    expect(out.ok).toBe(false);
    expect(callbacks.onPatch).toHaveBeenLastCalledWith('s1', { status: 'booked', no_show_by: null });
    expect(mockToast.error).toHaveBeenCalledWith(expect.any(String), { description: 'Session is in the future' });
    expect(result.current.version).toBe(0);
  });
});

test('put on hold: cancel without refund, with Undo', async () => {
  mockAdmin.cancelOnlySession.mockResolvedValue({ success: true });
  mockAdmin.revertSession.mockResolvedValue({});
  const { result, callbacks } = setup();
  await act(async () => {
    await result.current.putOnHold(booked);
  });
  expect(mockAdmin.cancelOnlySession).toHaveBeenCalledWith('s1');
  expect(callbacks.onPatch).toHaveBeenCalledWith('s1', { status: 'on_hold' });
  await act(async () => {
    await lastUndo().onClick();
  });
  expect(mockAdmin.revertSession).toHaveBeenCalledWith('s1', { field: 'status', to: 'booked' });
});

describe('mark complete', () => {
  test('opens the completion modal, then completes with the form', async () => {
    mockAdmin.completeSession.mockResolvedValue({ success: true });
    const { result, callbacks } = setup();
    act(() => result.current.markComplete(booked));
    expect(result.current.modal).toEqual({ kind: 'complete', booking: booked });
    expect(callbacks.beforeModal).toHaveBeenCalledWith('complete', booked);

    await act(async () => {
      await result.current.completeSession(booked, { summary: ' ok ', report: 'r', completion_date: '2099-01-01' });
    });
    expect(mockAdmin.completeSession).toHaveBeenCalledWith('s1', {
      summary: 'ok',
      report: 'r',
      completion_date: '2099-01-01',
    });
    expect(callbacks.onPatch).toHaveBeenCalledWith('s1', { status: 'completed' });
    expect(result.current.modal).toBeNull();
    expect(callbacks.afterModal).toHaveBeenCalledWith('complete', booked);
    expect(mockToast.success.mock.calls.at(-1)[0]).toBe('Asha Menon: completed');

    // Undo puts the status back to what it was (koott-b reverses the commission too).
    mockAdmin.revertSession.mockResolvedValue({ reverted: { field: 'status', from: 'completed', to: 'booked' } });
    await act(async () => {
      await lastUndo().onClick();
    });
    expect(mockAdmin.revertSession).toHaveBeenCalledWith('s1', { field: 'status', to: 'booked' });
    expect(callbacks.onPatch).toHaveBeenLastCalledWith('s1', { status: 'booked' });
  });

  // Story 5.2: an empty answer is left out, so that it can't blank a stored one.
  test('sends the form’s texts and answers without the empty ones; a partner’s only for a couple', async () => {
    mockAdmin.completeSession.mockResolvedValue({ success: true });
    const { result } = setup();
    const form = { summary: '  ', report: '', summary_notes: '', condition: ' Stress ', therapy_trigger: '', client_sex: 'Female', partner_sex: 'Male', attachments: [], completion_date: '2099-01-01' };
    await act(async () => { await result.current.completeSession(booked, form); });
    expect(mockAdmin.completeSession).toHaveBeenLastCalledWith('s1', {
      completion_date: '2099-01-01', condition: 'Stress', client_sex: 'Female',
    });
    await act(async () => { await result.current.completeSession({ ...booked, session_type: 'couple' }, form); });
    expect(mockAdmin.completeSession.mock.calls.at(-1)[1]).toMatchObject({ client_sex: 'Female', partner_sex: 'Male' });
  });

  test('the report joins the messages, the opening statement and the files; a saved text left alone is not sent', async () => {
    mockAdmin.completeSession.mockResolvedValue({ success: true });
    const { result } = setup();
    const filled = { summary: 'We spoke\n', report: ' Diary' };
    const form = { ...filled, report: ' Diary 2 ', saved: { filled, keepsLeftOut: true }, message_to_operations: ' Book ', client_opening_statement: 'Tired', attachments: [{ filename: 'plan.pdf', url: '/files/plan.pdf' }], completion_date: '2099-01-01' };
    await act(async () => { await result.current.completeSession(booked, form); });
    expect(mockAdmin.completeSession.mock.calls[0][1]).toEqual({
      completion_date: '2099-01-01', message_to_operations: 'Book', client_opening_statement: 'Tired',
      report: 'Diary 2\n\n--- Message to Operations ---\nBook\n\n--- Client Opening Statement ---\nTired\n\n--- Operation Attachments ---\n- [plan.pdf]: /files/plan.pdf',
    });
  });

  test('a detail the client record kept is named in the toast, which stays with its Undo', async () => {
    mockAdmin.completeSession.mockResolvedValue({ success: true, data: { details_kept: ['client_location', 'partner_sex'] } });
    const { result } = setup();
    await act(async () => { await result.current.completeSession({ ...booked, session_type: 'couple' }, { client_location: 'Kochi', partner_sex: 'Male' }); });
    const [title, { duration }] = mockToast.success.mock.calls.at(-1);
    expect(title).toBe('Asha Menon: completed. The client record kept the Location (Person 1) and Gender (Person 2) it already had, not the ones in the form.');
    expect(duration).toBeGreaterThanOrEqual(10000);
    // Opened without the client's details: nothing says which stored one may be replaced.
    expect(mockAdmin.completeSession.mock.calls[0][1]).not.toHaveProperty('prefilled');
  });

  test.each([
    ['commission_paid', /already been paid/],
    ['slot_taken', /booked this slot/],
  ])('Undo refused with %s says why and keeps it completed', async (code, message) => {
    mockAdmin.completeSession.mockResolvedValue({ success: true });
    const refused = Object.assign(new Error('Conflict'), { code, status: 409 });
    mockAdmin.revertSession.mockRejectedValue(refused);
    const { result, callbacks } = setup();
    act(() => result.current.markComplete(booked));
    await act(async () => {
      await result.current.completeSession(booked, {});
    });
    await act(async () => {
      await lastUndo().onClick();
    });
    const [title, opts] = mockToast.error.mock.calls.at(-1);
    expect(title).toBe('Couldn’t undo that.');
    expect(opts.description).toMatch(message);
    expect(callbacks.onPatch).toHaveBeenLastCalledWith('s1', { status: 'completed' });
  });

  test('other undo codes keep the server’s message', async () => {
    mockAdmin.completeSession.mockResolvedValue({ success: true });
    mockAdmin.revertSession.mockRejectedValue(Object.assign(new Error('Too late to undo.'), { code: 'too_late' }));
    const { result } = setup();
    act(() => result.current.markComplete(booked));
    await act(async () => {
      await result.current.completeSession(booked, {});
    });
    await act(async () => {
      await lastUndo().onClick();
    });
    expect(mockToast.error.mock.calls.at(-1)[1].description).toBe('Too late to undo.');
  });

  test('a failure throws (the form stays open with the error) and changes nothing', async () => {
    const nope = Object.assign(new Error('nope'), { status: 400, errors: { condition: 'Too long.' } });
    mockAdmin.completeSession.mockRejectedValue(nope);
    const { result, callbacks } = setup();
    act(() => result.current.markComplete(booked));
    await act(async () => {
      await expect(result.current.completeSession(booked, {})).rejects.toBe(nope); // as it is, with its field errors
    });
    expect(callbacks.onPatch).not.toHaveBeenCalled();
    expect(result.current.modal?.kind).toBe('complete');
  });

  test.each([[0], [502], [504]])('no clear answer (%i): the form stays, and says that it may have been saved', async (status) => {
    mockAdmin.completeSession.mockRejectedValue(Object.assign(new Error('Request timeout'), { status }));
    const { result, callbacks } = setup();
    act(() => result.current.markComplete(booked));
    await act(async () => {
      await expect(result.current.completeSession(booked, {})).rejects.toMatchObject({ status, message: expect.stringMatching(/may have been saved.*still here.*Check the list/) });
    });
    expect(result.current.modal?.kind).toBe('complete');
    expect(callbacks.onReload).not.toHaveBeenCalled();
  });

  // Edit opens on the details that Mark complete read a moment ago, and saves every text: from
  // before the completion they would blank the ones just saved.
  test.each([
    ['a completion', () => mockAdmin.completeSession.mockResolvedValue({ success: true })],
    ['a save without a clear answer', () => mockAdmin.completeSession.mockRejectedValue(Object.assign(new Error('Request timeout'), { status: 0 }))],
  ])('after %s the kept details are forgotten: Edit reads the session anew', async (_, answers) => {
    clearBookingCache();
    const stored = (summary) => ({ success: true, data: { session: { ...booked, summary } } });
    mockSessions.getSessionDetails.mockReset().mockResolvedValueOnce(stored(null)).mockResolvedValueOnce(stored('Saved just now'));
    answers();
    await loadBooking('s1', true); // Mark complete, on opening
    const { result } = setup();
    await act(async () => { await result.current.completeSession(booked, { summary: 'Saved just now' }).catch(() => {}); });
    expect(await loadBooking('s1')).toMatchObject({ summary: 'Saved just now' }); // Edit, on opening
  });

  test('completed meanwhile: it says so, the form stays, and the list and the drawer behind it are read again', async () => {
    mockAdmin.completeSession.mockRejectedValue(Object.assign(new Error('Session is already completed'), { status: 400 }));
    const { result, callbacks } = setup();
    act(() => result.current.markComplete(booked));
    const { version } = result.current;
    await act(async () => {
      await expect(result.current.completeSession(booked, {})).rejects.toMatchObject({
        status: 400, message: expect.stringContaining('This session is already completed, so nothing was saved this time.'),
      });
    });
    expect(callbacks.onReload).toHaveBeenCalledTimes(1);
    expect(result.current.version).toBe(version + 1);
    expect(result.current.modal).toEqual({ kind: 'complete', booking: booked });
  });

  test('an already completed session is refused', () => {
    const { result } = setup();
    act(() => result.current.markComplete({ ...booked, status: 'completed' }));
    expect(result.current.modal).toBeNull();
    expect(mockToast.error).toHaveBeenCalled();
  });
});

describe('cancel + refund', () => {
  test('asks first, then cancels, reloads and offers no Undo', async () => {
    mockAdmin.cancelRefundSession.mockResolvedValue({ success: true, message: 'Refund sent to Operations.' });
    const { result, callbacks } = setup();
    act(() => result.current.askCancelRefund(booked));
    expect(result.current.confirm).toEqual({ kind: 'refund', booking: booked });
    expect(result.current.confirmOpen).toBe(true);

    await act(async () => {
      await result.current.cancelRefund(booked);
    });
    expect(mockAdmin.cancelRefundSession).toHaveBeenCalledWith('s1');
    expect(callbacks.onPatch).toHaveBeenCalledWith('s1', { status: 'cancelled' });
    expect(callbacks.onReload).toHaveBeenCalled();
    expect(mockToast.success).toHaveBeenCalledWith('Refund sent to Operations.');
    expect(lastUndo()).toBeUndefined();
  });

  test('a refused cancel throws so the dialog stays open', async () => {
    mockAdmin.cancelRefundSession.mockResolvedValue({ success: false, error: 'Already refunded' });
    const { result, callbacks } = setup();
    await act(async () => {
      await expect(result.current.cancelRefund(booked)).rejects.toThrow('Already refunded');
    });
    expect(callbacks.onPatch).not.toHaveBeenCalled();
  });
});

describe('delete', () => {
  test('a session goes through sessionsApi, an assessment through its own endpoint', async () => {
    mockSessions.deleteSession.mockResolvedValue({ success: true });
    mockAdmin.deleteAssessmentSession.mockResolvedValue({ success: true });
    const { result, callbacks } = setup();
    act(() => result.current.askDelete(booked));
    expect(result.current.confirm).toEqual({ kind: 'delete', booking: booked });

    await act(async () => {
      await result.current.deleteBooking(booked);
    });
    expect(mockSessions.deleteSession).toHaveBeenCalledWith('s1');
    expect(callbacks.onRemoved).toHaveBeenCalledWith('s1');

    await act(async () => {
      await result.current.deleteBooking({ ...booked, id: 'a1', session_type: 'assessment' });
    });
    expect(mockAdmin.deleteAssessmentSession).toHaveBeenCalledWith('a1');
  });

  test('a failed delete throws and keeps the row', async () => {
    mockSessions.deleteSession.mockResolvedValue({ success: false, message: 'Has payments' });
    const { result, callbacks } = setup();
    await act(async () => {
      await expect(result.current.deleteBooking(booked)).rejects.toThrow('Has payments');
    });
    expect(callbacks.onRemoved).not.toHaveBeenCalled();
  });
});

describe('modals', () => {
  test('transfer passes the therapist id from the nested record', () => {
    const { result } = setup();
    act(() => result.current.transfer({ ...booked, psychologist_id: null, psychologist: { id: 'p9' } }));
    expect(result.current.modal.kind).toBe('transfer');
    expect(result.current.modal.booking.psychologist_id).toBe('p9');
  });

  test('transferred and bookedNext close the modal and reload', () => {
    const { result, callbacks } = setup();
    act(() => result.current.transfer(booked));
    act(() => result.current.transferred(booked));
    expect(result.current.modal).toBeNull();
    expect(callbacks.onReload).toHaveBeenCalledTimes(1);
    act(() => result.current.bookNext(booked));
    act(() => result.current.bookedNext(booked));
    expect(result.current.modal).toBeNull();
    expect(callbacks.onReload).toHaveBeenCalledTimes(2);
  });

  test('reschedule merges the updated session into the row', () => {
    const { result, callbacks } = setup();
    act(() => result.current.reschedule(booked));
    expect(result.current.modal).toEqual({ kind: 'reschedule', booking: booked });
    act(() => result.current.rescheduled(booked, { id: 's1', status: 'rescheduled', scheduled_date: '2099-02-02' }));
    expect(callbacks.onPatch).toHaveBeenCalledWith('s1', { id: 's1', status: 'rescheduled', scheduled_date: '2099-02-02' });
  });

  test('new booking and add record open their modals; created reloads', () => {
    const { result, callbacks } = setup();
    act(() => result.current.newBooking());
    expect(result.current.modal).toEqual({ kind: 'newBooking', booking: null });
    act(() => result.current.closeModal());
    act(() => result.current.addRecord());
    expect(result.current.modal.kind).toBe('addRecord');
    act(() => result.current.created('addRecord'));
    expect(callbacks.onReload).toHaveBeenCalled();
    expect(mockToast.success).toHaveBeenCalledWith('Session record added.');
  });

  test('closeModal twice calls afterModal once', () => {
    const { result, callbacks } = setup();
    act(() => result.current.edit(booked));
    act(() => result.current.closeModal());
    act(() => result.current.closeModal());
    expect(callbacks.afterModal).toHaveBeenCalledTimes(1);
  });
});

describe('edit', () => {
  test('a therapist-only change offers Undo through revertSession', async () => {
    mockAdmin.revertSession.mockResolvedValue({});
    const { result, callbacks } = setup();
    await act(async () => {
      result.current.editSaved(booked, { ...booked, psychologist_id: 'p2' });
    });
    expect(callbacks.onReload).toHaveBeenCalledTimes(1);
    await act(async () => {
      await lastUndo().onClick();
    });
    expect(mockAdmin.revertSession).toHaveBeenCalledWith('s1', { field: 'psychologist_id', to: 'p1' });
    expect(callbacks.onReload).toHaveBeenCalledTimes(2);
  });

  test('a status-only change offers Undo of the status', async () => {
    mockAdmin.revertSession.mockResolvedValue({});
    const { result } = setup();
    await act(async () => {
      result.current.editSaved(booked, { ...booked, status: 'cancelled' });
    });
    await act(async () => {
      await lastUndo().onClick();
    });
    expect(mockAdmin.revertSession).toHaveBeenCalledWith('s1', { field: 'status', to: 'booked' });
  });

  test('both changed, or neither: no Undo', async () => {
    const { result } = setup();
    await act(async () => {
      result.current.editSaved(booked, { ...booked, status: 'cancelled', psychologist_id: 'p2' });
      result.current.editSaved(booked, { ...booked });
    });
    expect(mockToast.success).not.toHaveBeenCalled();
  });
});

describe('menus', () => {
  const ids = (items) => items.map((i) => i.id);

  test('an upcoming booking offers the full set', () => {
    const { result } = setup();
    expect(ids(result.current.menuFor({ ...booked, google_meet_link: 'meet.google.com/x' }))).toEqual([
      'view', 'meet', 'edit', 'reschedule', 'complete', 'noShowClient', 'noShowTherapist', 'transfer', 'hold', 'cancelRefund', 'delete',
    ]);
  });

  test('a completed package session: message, feedback, book next; no status actions', () => {
    const { result } = setup();
    const done = { ...booked, status: 'completed', session_type: 'package', session_count: 4, package_session_number: 1, rating: 5 };
    expect(ids(result.current.menuFor(done))).toEqual(['view', 'edit', 'feedback', 'message', 'bookNext', 'delete']);
    expect(result.current.primaryFor(done)).toMatchObject({ id: 'bookNext' });
  });

  test('in the drawer, the view items are left out', () => {
    const { result } = setup();
    expect(ids(result.current.menuFor(booked, { inDrawer: true }))).not.toContain('view');
  });

  test('an overdue session’s row action is Mark complete; a future one has none', () => {
    const { result } = setup();
    expect(result.current.primaryFor({ ...booked, scheduled_date: '2000-01-01' })).toMatchObject({ id: 'complete' });
    expect(result.current.primaryFor(booked)).toBeNull();
  });

  test('Operations gets no Mark complete: not in the menu, the drawer or the row, and it won’t open', async () => {
    const { result, callbacks } = setup({ role: 'operations' });
    const overdue = { ...booked, scheduled_date: '2000-01-01' };
    expect(ids(result.current.menuFor(overdue))).not.toContain('complete');
    expect(ids(result.current.menuFor(overdue, { inDrawer: true }))).not.toContain('complete');
    expect(result.current.primaryFor(overdue)).toBeNull();
    act(() => result.current.markComplete(overdue));
    expect(result.current.modal).toBeNull();
    expect(callbacks.beforeModal).not.toHaveBeenCalled();
    await expect(result.current.completeSession(overdue, {})).rejects.toThrow();
    expect(mockAdmin.completeSession).not.toHaveBeenCalled();
    // Superadmins and admins keep it; an unknown role doesn't get it.
    expect(ids(setup({ role: 'superadmin' }).result.current.menuFor(overdue))).toContain('complete');
    expect(ids(setup({ role: undefined }).result.current.menuFor(overdue))).not.toContain('complete');
  });

  test('on hold is not offered again; cancelled offers only edit and delete', () => {
    const { result } = setup();
    expect(ids(result.current.menuFor({ ...booked, status: 'on_hold' }))).not.toContain('hold');
    expect(ids(result.current.menuFor({ ...booked, status: 'cancelled' }))).toEqual([
      'view', 'edit', 'complete', 'noShowClient', 'noShowTherapist', 'delete',
    ]);
  });

  test('menu items run their actions', async () => {
    mockAdmin.markNoShow.mockResolvedValue({ success: true });
    const { result, callbacks } = setup();
    const items = result.current.menuFor(booked);
    act(() => items.find((i) => i.id === 'view').onAction());
    expect(callbacks.onOpen).toHaveBeenCalledWith(booked);
    await act(async () => {
      await items.find((i) => i.id === 'noShowTherapist').onAction();
    });
    expect(mockAdmin.markNoShow).toHaveBeenCalledWith('s1', 'therapist');
    act(() => items.find((i) => i.id === 'cancelRefund').onAction());
    expect(result.current.confirm.kind).toBe('refund');
  });
});

test('openMeet opens the link in a new tab, or says there is none', () => {
  const open = jest.spyOn(window, 'open').mockImplementation(() => null);
  const { result } = setup();
  act(() => result.current.openMeet({ ...booked, google_meet_link: 'meet.google.com/abc' }));
  expect(open).toHaveBeenCalledWith('https://meet.google.com/abc', '_blank', 'noopener,noreferrer');
  act(() => result.current.openMeet(booked));
  expect(mockToast.error).toHaveBeenCalled();
  open.mockRestore();
});
