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
    getCompletionPrefill: jest.fn(), getPrivateNotePasswordStatus: jest.fn(),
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
const listed = (...sessions) => ({ data: { sessions } });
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
