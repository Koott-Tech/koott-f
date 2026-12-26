/** @jest-environment jsdom */
import { act, fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import '@testing-library/jest-dom';

globalThis.ResizeObserver ??= class {
  observe() {}
  unobserve() {}
  disconnect() {}
};
globalThis.CSS ??= { escape: (s) => String(s) };

const mockToast = Object.assign(jest.fn(), { success: jest.fn(), error: jest.fn(), info: jest.fn() });
jest.mock('../../../board/base/toast/toast.tsx', () => ({ get toast() { return mockToast; }, Toaster: () => null }));

const mockApi = {
  getTherapistsSummary: jest.fn(),
  getTherapistGroups: jest.fn(),
  getWorkingHours: jest.fn(),
  createPsychologist: jest.fn(),
  updatePsychologist: jest.fn(),
  setTherapistGroup: jest.fn(),
  listViews: async () => ({ success: true, data: { shared: [], mine: [] } }),
  getRecordHistory: async () => [],
};
const mockMake = jest.fn();
let mockMe = { id: 'me', role: 'admin' };
jest.mock('../../../../contexts/AuthContext.js', () => ({ useOptionalAuth: () => ({ user: mockMe }) }));
jest.mock('../../../../lib/api/staff', () => ({
  newPasswordApi: { make: (...a) => mockMake(...a) },
  adminApi: new Proxy({}, { get: (_t, k) => (...a) => mockApi[k](...a) }),
}));

jest.mock('next/navigation', () => {
  const React = require('react');
  const listeners = new Set();
  const notify = () => listeners.forEach((l) => l());
  for (const name of ['replaceState', 'pushState']) {
    const original = window.history[name].bind(window.history);
    window.history[name] = (...args) => {
      original(...args);
      notify();
    };
  }
  window.addEventListener('popstate', notify);
  const subscribe = (l) => {
    listeners.add(l);
    return () => listeners.delete(l);
  };
  return {
    useSearchParams: () => {
      const search = React.useSyncExternalStore(subscribe, () => window.location.search);
      return React.useMemo(() => new URLSearchParams(search), [search]);
    },
    usePathname: () => React.useSyncExternalStore(subscribe, () => window.location.pathname),
  };
});

import TherapistsPage from '../TherapistsPage';
import { clearTherapistCaches } from '../therapistsData';

const therapist = (id, name, over = {}) => ({
  name,
  email: `${id}@koott.in`,
  phone: '+919000000000',
  bookingsCount: 3,
  completedCount: 2,
  revenue: 4500,
  latestBookingAt: '2026-12-02T10:00:00Z',
  psychologist: { id, email: `${id}@koott.in`, firstName: name.split(' ')[0], lastName: name.split(' ')[1] || '', designation: 'Psychologist' },
  ...over,
});

const go = (url) => window.history.replaceState(null, '', url);
const qs = () => new URLSearchParams(window.location.search);

beforeEach(() => {
  go('/admin/therapists');
  clearTherapistCaches();
  Object.values(mockApi).forEach((fn) => fn.mockReset?.());
  mockToast.success.mockReset();
  mockApi.getTherapistsSummary.mockResolvedValue({
    success: true,
    data: {
      therapists: [
        therapist('p1', 'Asha Menon', { psychologist: { id: 'p1', email: 'p1@koott.in', firstName: 'Asha', lastName: 'Menon', designation: 'Psychologist', google_calendar_connected: true } }),
        therapist('p2', 'Ravi Rao'),
        therapist('p3', 'Dr Ravi Rao', { bookingsCount: 0 }),
      ],
      summary: { unassignedBookings: 0 },
    },
  });
  mockApi.getTherapistGroups.mockResolvedValue({
    success: true,
    data: {
      ready: true,
      groups: [{ id: 'g1', name: 'Group A' }],
      therapists: [
        { id: 'p1', groupId: 'g1', active: true },
        { id: 'p2', groupId: null, active: false },
        { id: 'p3', groupId: null, active: true },
      ],
    },
  });
});

test('lists every therapist for this month, flags duplicates, one summary request', async () => {
  render(<TherapistsPage />);
  const table = await screen.findByRole('table', { name: 'Therapists' });
  expect(await within(table).findByText('Asha Menon')).toBeInTheDocument();
  expect(within(table).getAllByText('Possible duplicate')).toHaveLength(2);
  expect(screen.getByText(/Possible duplicate profiles: 2 rows/)).toBeInTheDocument();
  expect(mockApi.getTherapistsSummary).toHaveBeenCalledTimes(1);
  const [params] = mockApi.getTherapistsSummary.mock.calls[0];
  expect(params.dateFrom).toMatch(/^\d{4}-\d{2}-01$/);
  expect(params.dateTo).toMatch(/^\d{4}-\d{2}-\d{2}$/);
  expect(screen.getByText('Showing 3 of 3 therapists')).toBeInTheDocument();
});

test('filters from the URL apply in the browser, with no new request', async () => {
  go('/admin/therapists?status=inactive');
  render(<TherapistsPage />);
  const table = await screen.findByRole('table', { name: 'Therapists' });
  await within(table).findByText('Ravi Rao');
  expect(within(table).queryByText('Asha Menon')).not.toBeInTheDocument();
  fireEvent.click(screen.getByRole('button', { name: 'Show them' }));
  await waitFor(() => expect(qs().get('flags')).toBe('duplicate'));
  expect(mockApi.getTherapistsSummary).toHaveBeenCalledTimes(1);
});

test('search is debounced into ?q=', async () => {
  jest.useFakeTimers();
  try {
    render(<TherapistsPage />);
    await act(async () => {
      await Promise.resolve();
    });
    fireEvent.change(screen.getByRole('searchbox', { name: 'Search therapists' }), { target: { value: 'asha' } });
    act(() => {
      jest.advanceTimersByTime(400);
    });
    expect(qs().get('q')).toBe('asha');
  } finally {
    jest.useRealTimers();
  }
  const table = await screen.findByRole('table', { name: 'Therapists' });
  await waitFor(() => expect(within(table).queryByText('Ravi Rao')).not.toBeInTheDocument());
  expect(within(table).getByText('Asha Menon')).toBeInTheDocument();
});

test('?open=<id> becomes ?therapist=<id> and opens the drawer; Hours loads on its tab', async () => {
  mockApi.getWorkingHours.mockResolvedValue({ data: { workingHours: { days: { mon: [{ start: '08:00', end: '17:00' }] } }, isCustom: true } });
  go('/admin/therapists?open=p1');
  render(<TherapistsPage />);
  const dialog = await screen.findByRole('dialog', { name: 'Asha Menon' });
  expect(qs().get('open')).toBeNull();
  expect(qs().get('therapist')).toBe('p1');
  expect(within(dialog).getByText('Calendar synced')).toBeInTheDocument();
  expect(within(dialog).getAllByText('Group A').length).toBeGreaterThan(0);
  expect(mockApi.getWorkingHours).not.toHaveBeenCalled();
  fireEvent.click(within(dialog).getByRole('tab', { name: 'Hours' }));
  expect(await within(dialog).findByText('8am–5pm')).toBeInTheDocument();
  expect(mockApi.getWorkingHours).toHaveBeenCalledWith('p1');
});

test('Add therapist checks the required fields, posts the old body and shows the password once', async () => {
  mockApi.createPsychologist.mockResolvedValue({ success: true, data: { tempPassword: 'Tmp-123' } });
  render(<TherapistsPage />);
  await screen.findByRole('table', { name: 'Therapists' });
  fireEvent.click(screen.getByRole('button', { name: 'Add therapist' }));
  const form = await screen.findByRole('dialog', { name: 'Add therapist' });
  fireEvent.click(within(form).getByRole('button', { name: 'Add therapist' }));
  expect(await within(form).findByText('First name is required')).toBeInTheDocument();
  expect(mockApi.createPsychologist).not.toHaveBeenCalled();

  fireEvent.change(within(form).getByRole('textbox', { name: /First name/ }), { target: { value: 'Meera' } });
  fireEvent.change(within(form).getByRole('textbox', { name: /Last name/ }), { target: { value: 'Nair' } });
  fireEvent.change(within(form).getByRole('textbox', { name: /Phone/ }), { target: { value: '90000 00009' } });
  fireEvent.change(within(form).getByRole('textbox', { name: /^Email/ }), { target: { value: 'meera@koott.in' } });
  fireEvent.click(within(form).getByRole('button', { name: 'Add therapist' }));
  await waitFor(() => expect(mockApi.createPsychologist).toHaveBeenCalledTimes(1));
  expect(mockApi.createPsychologist.mock.calls[0][0]).toMatchObject({
    first_name: 'Meera',
    last_name: 'Nair',
    email: 'meera@koott.in',
    phone: '+919000000009',
    session_modes: ['online'],
    password: '',
  });
  const pw = await screen.findByRole('dialog', { name: 'Temporary password' });
  expect(within(pw).getByDisplayValue('Tmp-123')).toBeInTheDocument();
  expect(mockToast.success).toHaveBeenCalledWith('Therapist added.');
});

// Story 5.8: koott-b `utils/therapistPlans.js`, savedMessage and notSaved.
test.each([
  ['Saved. Not changed: “Single Session” at ₹1,200. It was not at the old price, so it may be meant. Please check it.'],
  ['Psychologist updated successfully. Not saved: ₹0 for “6 sessions”. A plan needs a price.'],
  ['Psychologist updated successfully', null],
  ['Saved.', null],
  [undefined, null],
])('Edit profile: what koott-b says beyond a plain save stays until it is closed (%s)', async (message, note = message) => {
  mockApi.updatePsychologist.mockResolvedValue({ success: true, message, data: {} });
  go('/admin/therapists?therapist=p2');
  render(<TherapistsPage />);
  fireEvent.click(await screen.findByRole('button', { name: 'Edit profile' }));
  const form = await screen.findByRole('dialog', { name: 'Edit profile' });
  const save = within(form).getByRole('button', { name: 'Update profile' });
  await waitFor(() => expect(save).toBeEnabled());
  fireEvent.click(save);
  await waitFor(() => expect(mockToast.success).toHaveBeenCalledTimes(1));
  expect(mockToast.success.mock.calls[0]).toEqual(note ? ['Profile updated.', { description: note, duration: Infinity }] : ['Profile updated.']);
});

// koott-b's 500 PASSWORD_NOT_SET: the new email is saved, the new password is not.
test('Edit profile saved only in part: opened again it shows what is stored now', async () => {
  const stored = therapist('p2', 'Ravi Rao');
  mockApi.updatePsychologist.mockImplementationOnce(async (_id, body) => {
    stored.email = body.email;
    stored.psychologist = { ...stored.psychologist, email: body.email };
    throw new Error('The details were saved, but the new password was not. The old password still works. Please try again.');
  });
  mockApi.getTherapistsSummary.mockImplementation(async () => ({ success: true, data: { therapists: [JSON.parse(JSON.stringify(stored))], summary: { unassignedBookings: 0 } } }));
  go('/admin/therapists?therapist=p2');
  render(<TherapistsPage />);
  const openForm = async () => {
    fireEvent.click(await screen.findByRole('button', { name: 'Edit profile' }));
    const form = await screen.findByRole('dialog', { name: 'Edit profile' });
    await waitFor(() => expect(within(form).getByRole('button', { name: 'Update profile' })).toBeEnabled());
    return form;
  };
  let form = await openForm();
  fireEvent.change(within(form).getByRole('textbox', { name: /^Email/ }), { target: { value: 'new@koott.in' } });
  fireEvent.click(within(form).getByRole('button', { name: 'Update profile' }));
  expect(await within(form).findByText(/^The details were saved/)).toBeInTheDocument();
  expect(within(form).getByRole('textbox', { name: /^Email/ })).toHaveValue('new@koott.in');
  await waitFor(() => expect(mockApi.getTherapistsSummary).toHaveBeenCalledTimes(2));

  fireEvent.click(within(form).getByRole('button', { name: 'Cancel' }));
  fireEvent.click(await screen.findByRole('button', { name: /^Discard/ }));
  await waitFor(() => expect(screen.queryByRole('dialog', { name: 'Edit profile' })).not.toBeInTheDocument());
  form = await openForm();
  expect(within(form).getByRole('textbox', { name: /^Email/ })).toHaveValue('new@koott.in');
});

test('Edit profile sends only what changed: an old email still on the screen is not written back', async () => {
  mockApi.updatePsychologist
    .mockRejectedValueOnce(new Error('The details were saved, but the new password was not. The old password still works. Please try again.'))
    .mockResolvedValue({ success: true, message: 'Psychologist updated successfully', data: {} });
  go('/admin/therapists?therapist=p2');
  render(<TherapistsPage />);
  const openForm = async () => {
    fireEvent.click(await screen.findByRole('button', { name: 'Edit profile' }));
    return screen.findByRole('dialog', { name: 'Edit profile' });
  };
  const change = async (form, name, value) => {
    await waitFor(() => expect(within(form).getByRole('button', { name: 'Update profile' })).toBeEnabled());
    fireEvent.change(within(form).getByRole('textbox', { name }), { target: { value } });
    fireEvent.click(within(form).getByRole('button', { name: 'Update profile' }));
  };
  let form = await openForm();
  mockApi.getTherapistsSummary.mockReturnValue(new Promise(() => {})); // the list never answers again
  await change(form, /^Email/, 'new@koott.in');
  await within(form).findByText(/^The details were saved/);
  expect(mockApi.updatePsychologist).toHaveBeenLastCalledWith('p2', { email: 'new@koott.in' });
  fireEvent.click(within(form).getByRole('button', { name: 'Cancel' }));
  fireEvent.click(await screen.findByRole('button', { name: /^Discard/ }));
  await waitFor(() => expect(screen.queryByRole('dialog', { name: 'Edit profile' })).not.toBeInTheDocument());

  form = await openForm();
  expect(within(form).getByRole('textbox', { name: /^Email/ })).toHaveValue('p2@koott.in');
  await change(form, 'Area of expertise', 'Grief');
  await waitFor(() => expect(mockApi.updatePsychologist).toHaveBeenCalledTimes(2));
  expect(mockApi.updatePsychologist).toHaveBeenLastCalledWith('p2', { area_of_expertise: 'Grief' });
});

// Story 5.10.
test('New password: from the row, by the therapist’s id; not for an inactive one, nor for other roles', async () => {
  mockMake.mockReset().mockResolvedValue({ tempPassword: 'Made-up-Pa55!', email: 'p1@example.test' });
  mockMe = { id: 'me', role: 'admin' };
  const { rerender } = render(<TherapistsPage />);
  const table = await screen.findByRole('table', { name: 'Therapists' });
  await within(table).findByText('Asha Menon');
  const menuOf = async (name) => {
    fireEvent.click(within(table).getByRole('button', { name: new RegExp(`Actions for ${name}$`, 'i') }));
    return screen.findByRole('dialog', { name: /^More actions for/ });
  };
  const close = async (menu) => {
    fireEvent.keyDown(menu, { key: 'Escape' });
    await waitFor(() => expect(screen.queryByRole('dialog', { name: /^More actions for/ })).toBeNull());
  };
  let menu = await menuOf('Ravi Rao');
  expect(within(menu).queryByText('New password…')).toBeNull();
  await close(menu);
  menu = await menuOf('Asha Menon');
  fireEvent.click(within(menu).getByText('New password…'));
  const question = await screen.findByRole('alertdialog', { name: 'New password for Asha Menon?' });
  fireEvent.click(within(question).getByRole('button', { name: 'New password' }));
  const shown = await screen.findByRole('dialog', { name: 'Temporary password' });
  expect(mockMake.mock.calls).toEqual([['admin', 'psychologist', 'p1']]);
  fireEvent.click(within(shown).getByRole('button', { name: 'Done' }));
  await waitFor(() => expect(screen.queryByRole('dialog')).toBeNull());

  mockMe = { id: 'me', role: 'operations' };
  rerender(<TherapistsPage />);
  menu = await menuOf('Asha Menon');
  expect(within(menu).queryByText('New password…')).toBeNull();
});

test('New password: from the drawer; not for a therapist without a login, there or in the row', async () => {
  mockMake.mockReset().mockResolvedValue({ tempPassword: 'Made-up-Pa55!', email: 'p1@example.test' });
  mockMe = { id: 'me', role: 'admin' };
  mockApi.getTherapistsSummary.mockResolvedValue({
    success: true,
    data: { therapists: [therapist('p1', 'Asha Menon'), therapist('t9', 'Nila Das', { psychologist: null })], summary: { unassignedBookings: 0 } },
  });
  const drawerMenu = async (name) => {
    const table = await screen.findByRole('table', { name: 'Therapists' });
    fireEvent.click(await within(table).findByText(name));
    const drawer = await screen.findByRole('dialog', { name });
    const more = within(drawer).queryByRole('button', { name: 'More actions' });
    if (more) fireEvent.click(more);
    return drawer;
  };
  const { unmount } = render(<TherapistsPage />);
  await drawerMenu('Asha Menon');
  fireEvent.click(await screen.findByText('New password…'));
  const question = await screen.findByRole('alertdialog', { name: 'New password for Asha Menon?' });
  fireEvent.click(within(question).getByRole('button', { name: 'New password' }));
  await screen.findByRole('dialog', { name: 'Temporary password' });
  expect(mockMake.mock.calls).toEqual([['admin', 'psychologist', 'p1']]);
  unmount();

  go('/admin/therapists');
  const again = render(<TherapistsPage />);
  await drawerMenu('Nila Das');
  expect(await screen.findByText('Copy email')).toBeInTheDocument(); // the menu is open
  expect(screen.queryByText('New password…')).toBeNull();
  again.unmount();

  go('/admin/therapists');
  render(<TherapistsPage />);
  const table = await screen.findByRole('table', { name: 'Therapists' });
  await within(table).findByText('Nila Das');
  fireEvent.click(within(table).getByRole('button', { name: /Actions for Nila Das/i }));
  const menu = await screen.findByRole('dialog', { name: /^More actions for/ });
  expect(within(menu).getByText('Link profile')).toBeInTheDocument();
  expect(within(menu).queryByText('New password…')).toBeNull();
});
