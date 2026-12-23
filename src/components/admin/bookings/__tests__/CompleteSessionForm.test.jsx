/** @jest-environment jsdom */
// Story 5.2: the admin's Mark complete form asks what the therapist's does, requires none
// of it, and keeps one client's answers out of another's form. People are made up.
import { act, fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import '@testing-library/jest-dom';

globalThis.ResizeObserver ??= class {
  observe() {}
  unobserve() {}
  disconnect() {}
};
const mockUpload = jest.fn();
const mockPrefill = jest.fn();
jest.mock('../../../../lib/api/staff', () => ({
  adminApi: { uploadImage: (...a) => mockUpload(...a) },
  sessionsApi: {},
  psychologistApi: { getCompletionPrefill: (...a) => mockPrefill(...a) },
}));

import BoardRoot from '@/components/admin/BoardRoot';
import CompleteSessionForm from '../forms/CompleteSessionForm';

const MEERA = { id: 's1', session_type: 'individual', client: { first_name: 'Meera', last_name: 'Nair' }, scheduled_date: '2027-01-11', scheduled_time: '10:00:00' };
const DEVAN = { ...MEERA, id: 's2', client: { first_name: 'Devan', last_name: 'Pillai' } };
const COUPLE = { ...MEERA, id: 's3', session_type: 'couple' };

const ui = (booking, actions, isOpen = true) => (
  <BoardRoot><CompleteSessionForm isOpen={isOpen} booking={booking} onClose={() => {}} actions={actions} /></BoardRoot>
);
const setup = (booking = MEERA) => {
  const actions = { completeSession: jest.fn().mockResolvedValue() };
  return { actions, ...render(ui(booking, actions)) };
};
const text = (name) => screen.getByRole('textbox', { name });
const choice = (name) => screen.getByRole('button', { name });
const pick = async (name, option) => {
  fireEvent.click(choice(name));
  fireEvent.click(await screen.findByRole('option', { name: option }));
};
const save = () => act(async () => { fireEvent.click(screen.getByRole('button', { name: 'Complete session' })); });

beforeEach(() => jest.clearAllMocks());

test('asks the therapist form’s questions, in its order, and nothing for a partner', () => {
  setup();
  const asked = [
    choice(/ Client$/), choice(/Age Group/), choice(/Gender/), text('Location'), text('5. Main Concern'), choice(/^.*6\. How long/), text(/^7\./),
    choice(/8\. How aware/), choice(/9\. Have they/), text(/^10\./), text('11. Opening Statement'), text('Visible to client'),
    text('Message to other therapists'), text('To Operation'), text('Therapist notes (private)'),
  ];
  const inPage = [...document.querySelectorAll('button, input, textarea')];
  const at = asked.map((el) => inPage.indexOf(el));
  expect(at).toEqual([...at].sort((x, y) => x - y));
  expect(screen.queryByRole('group', { name: 'Person 2' })).toBeNull();
  for (const name of ['Location', '5. Main Concern', '11. Opening Statement', 'To Operation']) expect(text(name)).toHaveAttribute('autocomplete', 'off');
  expect(mockPrefill).not.toHaveBeenCalled(); // the route is the therapist's only
});

test('none is required: it saves with no answer', async () => {
  const { actions } = setup();
  await save();
  expect(actions.completeSession).toHaveBeenCalledTimes(1);
  expect(actions.completeSession.mock.calls[0][0]).toBe(MEERA);
});

test('Enter in the one-line box does not complete the session; in a text it is a new line', async () => {
  const user = userEvent.setup();
  const { actions } = setup();
  await user.type(text('Location'), 'Kochi{Enter}');
  await user.type(text('To Operation'), 'a{Enter}b');
  await act(async () => {});
  expect(actions.completeSession).not.toHaveBeenCalled();
  expect(text('Location')).toHaveValue('Kochi');
  expect(text('To Operation')).toHaveValue('a\nb');
});

test('answers are passed on, and a choice can be taken back', async () => {
  const { actions } = setup();
  fireEvent.change(text('5. Main Concern'), { target: { value: 'Trouble sleeping' } });
  fireEvent.change(text('To Operation'), { target: { value: 'Book the next one' } });
  await pick(/Gender/, 'Female');
  await pick(/Age Group/, '25-34');
  await pick(/Gender/, 'No answer');
  await save();
  expect(actions.completeSession.mock.calls[0][1]).toMatchObject({
    condition: 'Trouble sleeping', client_age_group: '25-34', client_sex: '', message_to_operations: 'Book the next one',
    report: expect.stringMatching(/--- Message to Operations ---\nBook the next one$/),
  });
});

test('a couple booking asks for both people', () => {
  setup(COUPLE);
  const partner = screen.getByRole('group', { name: 'Person 2' });
  expect(within(partner).getByRole('textbox', { name: 'Location' })).toBeInTheDocument();
});

test('a server refusal shows beside its field, which gets focus; everything typed stays', async () => {
  const { actions } = setup();
  actions.completeSession.mockRejectedValue(Object.assign(new Error('Check the form'), { errors: { condition: 'Too long.', client_sex: 'Pick one of the list.' } }));
  fireEvent.change(text('5. Main Concern'), { target: { value: 'Trouble sleeping' } });
  await save();
  expect(await screen.findByText('Too long.')).toBeInTheDocument();
  await waitFor(() => expect(choice(/Gender/)).toHaveFocus()); // it comes first in the form
  expect(text('5. Main Concern')).toHaveValue('Trouble sleeping');
  expect(text('5. Main Concern')).toHaveAttribute('aria-invalid', 'true');
});

test('one client’s answers, or a file still uploading, never reach the next client’s form', async () => {
  let uploaded;
  mockUpload.mockReturnValue(new Promise((r) => { uploaded = r; }));
  const { actions, rerender } = setup();
  fireEvent.change(text('5. Main Concern'), { target: { value: 'Meera’s answer' } });
  fireEvent.change(document.querySelector('input[type="file"]'), { target: { files: [new File(['x'], 'meera.pdf', { type: 'application/pdf' })] } });
  await waitFor(() => expect(mockUpload).toHaveBeenCalled());
  rerender(ui(DEVAN, actions));
  expect(text('5. Main Concern')).toHaveValue('');
  await act(async () => { uploaded({ success: true, url: '/x/meera.pdf', data: { url: '/x/meera.pdf' } }); });
  expect(screen.queryByText(/meera\.pdf/)).toBeNull();
  await save();
  expect(actions.completeSession.mock.calls[0][0]).toBe(DEVAN);
  expect(actions.completeSession.mock.calls[0][1]).toMatchObject({ condition: '', attachments: [] });
});
