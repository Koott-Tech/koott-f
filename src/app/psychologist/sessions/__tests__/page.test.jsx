/** @jest-environment jsdom */
// Story 5.2: the therapist's sessions page around the Complete Session window: what it sends,
// and what keeps an open form open. The window itself: components/staff/__tests__. People are
// made up.
import { act, fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import '@testing-library/jest-dom';

const mockUser = { id: 'p1', role: 'psychologist' };
const mockNotify = { showError: jest.fn(), showSuccess: jest.fn() };
jest.mock('../../../../contexts/AuthContext', () => ({ useAuth: () => ({ user: mockUser }) }));
jest.mock('../../../../contexts/NotificationContext', () => ({ useNotification: () => mockNotify }));
jest.mock('../../../../lib/api/staff', () => ({
  psychologistApi: {
    getSessions: jest.fn(), completeSession: jest.fn(), markSessionAsNoShow: jest.fn(),
    getCompletionPrefill: jest.fn(), getPrivateNotePasswordStatus: jest.fn(), getClientSessionHistory: jest.fn(),
  },
}));
import { psychologistApi } from '@/lib/api/staff';
import Page from '../page';

const FILLED = {
  sex: 'Female', age_group: '25-34', location: 'Kochi',
  intake: {
    condition: 'Trouble sleeping', concern_duration: '3-6 months', therapy_trigger: 'A new job', therapy_awareness: 'Somewhat aware',
    tried_therapy_before: 'No', therapy_hesitation: 'Being judged', client_opening_statement: 'I am always tired',
  },
};
const session = (id, first_name, extra = {}) => ({
  id, psychologist_id: 'p1', status: 'booked', session_type: 'individual', client: { first_name, last_name: 'Nair' },
  scheduled_date: '2027-01-11', scheduled_time: '10:00:00', ...extra,
});
const MEERA = session('s1', 'Meera'); const DEVAN = session('s2', 'Devan');
const listed = (...sessions) => ({ success: true, data: { sessions, pagination: { page: 1, limit: 1000, total: sessions.length, totalPages: 1 } } });
const later = () => { let resolve; let reject; const promise = new Promise((a, b) => { resolve = a; reject = b; }); return { promise, resolve, reject }; };

const row = (name) => screen.getAllByRole('row', { hidden: true }).find((r) => within(r).queryByText(new RegExp(name)));
const finish = async (name) => {
  await waitFor(() => expect(row(name)).toBeTruthy());
  await act(async () => { fireEvent.click(within(row(name)).getByRole('button', { name: /Finish/, hidden: true })); });
};
const form = () => screen.queryByRole('dialog', { name: 'Complete Session' });
const box = (name) => within(form()).getByLabelText(name);
const complete = () => act(async () => { fireEvent.click(within(form()).getByRole('button', { name: 'Complete Session' })); });

beforeAll(() => {
  jest.useFakeTimers({ now: new Date('2027-01-11T12:00:00Z'), advanceTimers: true, doNotFake: ['setTimeout', 'setInterval', 'queueMicrotask'] });
  globalThis.ResizeObserver ??= class { observe() {} unobserve() {} disconnect() {} };
});
afterAll(() => jest.useRealTimers());
beforeEach(() => {
  jest.resetAllMocks();
  psychologistApi.getSessions.mockResolvedValue(listed(MEERA, DEVAN));
  psychologistApi.getPrivateNotePasswordStatus.mockResolvedValue({ data: { hasPassword: true } });
  psychologistApi.getCompletionPrefill.mockImplementation(async (session_id) => ({ session_id, client: FILLED, previous: { session_id: 's0', date: '2027-01-04', intake: FILLED.intake } }));
  psychologistApi.completeSession.mockResolvedValue({ success: true, data: { details_kept: [] } });
});

test('a detail the client record kept is named where the therapist sees it, for longer', async () => {
  psychologistApi.completeSession.mockResolvedValue({ success: true, data: { details_kept: ['client_location'] } });
  render(<Page />);
  await finish('Meera');
  await waitFor(() => expect(box(/^Location/)).toHaveValue('Kochi'));
  fireEvent.change(box(/^To Operation/), { target: { value: 'Book the next one' } });
  await complete();
  const [message, , options] = mockNotify.showSuccess.mock.calls.at(-1);
  expect(message).toBe('Session completed successfully! The client record kept the Location it already had, not the one in the form.');
  expect(options).toEqual({ duration: 10000 });
});

test('a completion sends the texts, the date and the answers, and no empty text', async () => {
  render(<Page />);
  await finish('Meera');
  fireEvent.change(box(/^To Operation/), { target: { value: 'Book the next one' } });
  fireEvent.change(box(/^Actual Completion Date/), { target: { value: '2027-01-12' } });
  await complete();
  expect(form()).toBeNull();
  const [id, body] = psychologistApi.completeSession.mock.calls[0];
  expect(id).toBe('s1');
  expect(body).toEqual({
    completion_date: '2027-01-12', client_status: 'Follow up', client_sex: 'Female', client_age_group: '25-34', client_location: 'Kochi',
    ...FILLED.intake, message_to_operations: 'Book the next one',
    report: '--- Message to Operations ---\nBook the next one\n\n--- Client Opening Statement ---\nI am always tired',
    prefilled: { client_sex: 'Female', client_age_group: '25-34', client_location: 'Kochi' },
  });
});

test('an assessment session is not asked the questions', async () => {
  psychologistApi.getSessions.mockResolvedValue(listed(session('s3', 'Anu', { session_type: 'assessment' })));
  render(<Page />);
  await finish('Anu');
  expect(within(form()).queryByText('Intake')).toBeNull();
  expect(psychologistApi.getCompletionPrefill).not.toHaveBeenCalled();
  fireEvent.change(box(/^Message to operation/), { target: { value: 'All good' } });
  await complete();
  expect(psychologistApi.completeSession.mock.calls[0]).toEqual(['s3', { completion_date: '2027-01-11', report: '--- Message to Operations ---\nAll good' }]);
});

describe('an open form stays open, with everything typed', () => {
  const TYPED = 'We spoke about sleep';
  const typeIn = async (name) => {
    await finish(name);
    fireEvent.change(box(/^Visible to Client/), { target: { value: TYPED } });
  };
  /** Another session is marked as a no-show, and its answer is still out. */
  const noShowOf = async (name) => {
    const answer = later();
    jest.spyOn(window, 'confirm').mockReturnValue(true);
    psychologistApi.markSessionAsNoShow.mockReturnValue(answer.promise);
    const user = userEvent.setup({ pointerEventsCheck: 0, delay: null });
    await waitFor(() => expect(row(name)).toBeTruthy());
    await user.click(within(row(name)).getByRole('button', { name: 'More actions' }));
    await user.click(await screen.findByRole('menuitem', { name: /No Show/ }));
    expect(psychologistApi.markSessionAsNoShow).toHaveBeenCalledWith('s1', '');
    return answer;
  };

  test('when a no-show of another session is answered late, while the list is read again and after', async () => {
    render(<Page />);
    const answer = await noShowOf('Meera');
    await typeIn('Devan');
    const list = later();
    psychologistApi.getSessions.mockReturnValue(list.promise);
    await act(async () => { answer.resolve({}); });
    expect(box(/^Visible to Client/)).toHaveValue(TYPED);
    await act(async () => { list.resolve(listed({ ...MEERA, status: 'no_show' }, DEVAN)); });
    expect(box(/^Visible to Client/)).toHaveValue(TYPED);
    expect(row('Meera')).toBeUndefined(); // under "No show" now
  });

  test.each([
    ['the no-show is refused', (answer) => answer.reject(new Error('Too late')), 'Failed to mark session as no-show: Too late'],
    ['the list can’t be read again', (answer) => { psychologistApi.getSessions.mockRejectedValue(new Error('No connection')); answer.resolve({}); }, 'Couldn’t reload the sessions: No connection'],
  ])('when %s: a toast says so', async (_, happens, says) => {
    jest.spyOn(console, 'error').mockImplementation(() => {});
    render(<Page />);
    const answer = await noShowOf('Meera');
    await typeIn('Devan');
    await act(async () => { happens(answer); });
    expect(mockNotify.showError.mock.calls.at(-1)[0]).toBe(says);
    expect(box(/^Visible to Client/)).toHaveValue(TYPED);
  });

  test('when the session was completed meanwhile: it says so, and the list behind the form is read again', async () => {
    render(<Page />);
    await typeIn('Meera');
    fireEvent.change(box(/^To Operation/), { target: { value: 'Book the next one' } });
    psychologistApi.completeSession.mockRejectedValue(Object.assign(new Error('Session is already completed'), { status: 400 }));
    psychologistApi.getSessions.mockResolvedValue(listed({ ...MEERA, status: 'completed' }, DEVAN));
    await complete();
    expect(within(form()).getByRole('alert')).toHaveTextContent('This session is already completed, so nothing was saved this time. Everything you typed is still here.');
    expect(box(/^Visible to Client/)).toHaveValue(TYPED);
    expect(row('Meera')).toBeUndefined();
  });

  test('when an earlier save without an answer worked after all: told as saved, nothing closes, the list is read again', async () => {
    render(<Page />);
    await typeIn('Meera');
    fireEvent.change(box(/^To Operation/), { target: { value: 'Book the next one' } });
    psychologistApi.completeSession.mockRejectedValueOnce(Object.assign(new Error('Request timeout'), { status: 0 }));
    await complete();
    fireEvent.change(box(/^To Operation/), { target: { value: 'Changed after it' } });
    psychologistApi.completeSession.mockRejectedValueOnce(Object.assign(new Error('Session is already completed'), { status: 400 }));
    psychologistApi.getSessions.mockResolvedValue(listed({ ...MEERA, status: 'completed' }, DEVAN));
    await complete();
    const said = within(form()).getByRole('alert');
    expect(said).toHaveTextContent('This session is completed now, probably by your earlier save. Before you close this form, compare what is saved with what you typed: anything missing there was not saved.');
    expect(said).toHaveClass('text-emerald-800');
    expect(box(/^To Operation/)).toHaveValue('Changed after it');
    expect(row('Meera')).toBeUndefined();
  });
});

test('a first list that can’t be read is still told in the page', async () => {
  jest.spyOn(console, 'error').mockImplementation(() => {});
  psychologistApi.getSessions.mockRejectedValue(new Error('No connection'));
  render(<Page />);
  expect(await screen.findByText('No connection')).toBeInTheDocument();
});

describe("another therapist's session in the client's history", () => {
  const theirs = (extra) => ({ id: 'h1', psychologist_id: 'p2', psychologist_name: 'Ravi Rao', scheduled_date: '2026-12-03', scheduled_time: '10:00:00', status: 'completed', summary: null, report: null, has_private_notes: false, ...extra });
  const open = async (past) => {
    psychologistApi.getSessions.mockResolvedValue(listed({ ...MEERA, client_id: 'c1' }));
    psychologistApi.getClientSessionHistory.mockResolvedValue(listed(past));
    render(<Page />);
    await waitFor(() => expect(row('Meera')).toBeTruthy());
    const user = userEvent.setup();
    await user.click(within(row('Meera')).getByRole('button', { name: 'More actions' }));
    await user.click(await screen.findByRole('menuitem', { name: 'History' }));
    await user.click(await screen.findByRole('button', { name: 'View' }));
    return screen.getByRole('dialog', { name: 'Session details' });
  };
  const headings = (dialog) => within(dialog).getAllByRole('heading', { level: 2 }).map((h) => h.textContent).filter((t) => t !== 'Session details');

  test('shows the summary and the message to other therapists, and nothing else of the report', async () => {
    const dialog = await open(theirs({
      summary: 'We worked on sleep',
      report: '--- Message to Therapists ---\nGo slowly at first\n\n--- Message to Operations ---\nCall about the fee\n\n--- Client Opening Statement ---\nI am always tired',
    }));
    expect(headings(dialog)).toEqual(['Session', 'Visible to Client', 'Message to other therapist']);
    expect(dialog).toHaveTextContent('We worked on sleep');
    expect(dialog).toHaveTextContent('Go slowly at first');
    expect(dialog).not.toHaveTextContent(/Call about the fee|always tired/);
  });

  test('has no heading without a text', async () => {
    expect(headings(await open(theirs()))).toEqual(['Session']);
  });
});
