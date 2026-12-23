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
const mockDetails = jest.fn();
jest.mock('../../../../lib/api/staff', () => ({
  adminApi: { uploadImage: (...a) => mockUpload(...a) },
  sessionsApi: { getSessionDetails: (...a) => mockDetails(...a) },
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
const ready = () => waitFor(() => expect(screen.queryByLabelText('Loading session')).toBeNull());
const setup = async (booking = MEERA) => {
  const actions = { completeSession: jest.fn().mockResolvedValue() };
  const all = { actions, ...render(ui(booking, actions)) };
  await ready();
  return all;
};
const text = (name) => screen.getByRole('textbox', { name });
const choice = (name) => screen.getByRole('button', { name });
const pick = async (name, option) => {
  fireEvent.click(choice(name));
  fireEvent.click(await screen.findByRole('option', { name: option }));
};
const save = () => act(async () => { fireEvent.click(screen.getByRole('button', { name: 'Complete session' })); });

beforeEach(() => {
  jest.clearAllMocks();
  mockDetails.mockImplementation(async (id) => ({ success: true, data: { session: { ...MEERA, id } } }));
});

test('asks the therapist form’s questions, in its order, and nothing for a partner', async () => {
  await setup();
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
  const { actions } = await setup();
  await save();
  expect(actions.completeSession).toHaveBeenCalledTimes(1);
  expect(actions.completeSession.mock.calls[0][0]).toBe(MEERA);
});

test('Enter in the one-line box does not complete the session; in a text it is a new line', async () => {
  const user = userEvent.setup();
  const { actions } = await setup();
  await user.type(text('Location'), 'Kochi{Enter}');
  await user.type(text('To Operation'), 'a{Enter}b');
  await act(async () => {});
  expect(actions.completeSession).not.toHaveBeenCalled();
  expect(text('Location')).toHaveValue('Kochi');
  expect(text('To Operation')).toHaveValue('a\nb');
});

test('answers are passed on, and a choice can be taken back', async () => {
  const { actions } = await setup();
  fireEvent.change(text('5. Main Concern'), { target: { value: 'Trouble sleeping' } });
  fireEvent.change(text('To Operation'), { target: { value: 'Book the next one' } });
  await pick(/Gender/, 'Female');
  await pick(/Age Group/, '25-34');
  await pick(/Gender/, 'No answer');
  await save();
  expect(actions.completeSession.mock.calls[0][1]).toMatchObject({
    condition: 'Trouble sleeping', client_age_group: '25-34', client_sex: '', message_to_operations: 'Book the next one',
  });
});

test('a couple booking asks for both people', async () => {
  await setup(COUPLE);
  const partner = screen.getByRole('group', { name: 'Person 2' });
  expect(within(partner).getByRole('textbox', { name: 'Location' })).toBeInTheDocument();
});

test('a server refusal shows beside its field, which gets focus; everything typed stays', async () => {
  const { actions } = await setup();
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
  const { actions, rerender } = await setup();
  fireEvent.change(text('5. Main Concern'), { target: { value: 'Meera’s answer' } });
  fireEvent.change(document.querySelector('input[type="file"]'), { target: { files: [new File(['x'], 'meera.pdf', { type: 'application/pdf' })] } });
  await waitFor(() => expect(mockUpload).toHaveBeenCalled());
  rerender(ui(DEVAN, actions));
  await ready();
  expect(text('5. Main Concern')).toHaveValue('');
  await act(async () => { uploaded({ success: true, url: '/x/meera.pdf', data: { url: '/x/meera.pdf' } }); });
  expect(screen.queryByText(/meera\.pdf/)).toBeNull();
  await save();
  expect(actions.completeSession.mock.calls[0][0]).toBe(DEVAN);
  expect(actions.completeSession.mock.calls[0][1]).toMatchObject({ condition: '', attachments: [] });
});

describe('a session that was completed before and undone', () => {
  const REPORT = 'Sleep diary helps\n\n--- Message to Operations ---\nBook the next one\n\n--- Client Opening Statement ---\nI am always tired\n\n--- Operation Attachments ---\n- [plan.pdf]: /files/plan.pdf';
  const STORED = { ...MEERA, summary: 'We spoke about sleep', report: REPORT, condition: 'Trouble sleeping' };
  const answer = (session) => mockDetails.mockResolvedValue({ success: true, data: { session } });

  test('opens with its saved texts, from the full record and not the list row; files stay, without a remove button', async () => {
    answer(STORED);
    const { actions } = await setup(MEERA); // the row holds none of them
    expect(text('Visible to client')).toHaveValue('We spoke about sleep');
    expect(text('Message to other therapists')).toHaveValue('Sleep diary helps');
    expect(text('To Operation')).toHaveValue('Book the next one');
    expect(text('11. Opening Statement')).toHaveValue('I am always tired');
    expect(text('5. Main Concern')).toHaveValue('Trouble sleeping');
    expect(screen.getByText('plan.pdf').closest('li')).toHaveTextContent('Saved');
    expect(screen.queryByRole('button', { name: /^Remove/ })).toBeNull();
    expect(screen.queryByRole('button', { name: /Client$/ })).toHaveTextContent('Select one'); // the record does not say
    await save();
    const [, sent] = actions.completeSession.mock.calls[0];
    expect(sent.attachments).toEqual([]);
    expect(sent.filled).toEqual({
      summary: 'We spoke about sleep', report: 'Sleep diary helps', message_to_operations: 'Book the next one',
      client_opening_statement: 'I am always tired', condition: 'Trouble sleeping',
    });
  });

  test('the summary as the therapist’s route stores it', async () => {
    answer({ ...MEERA, session_summary: 'From the therapist' });
    await setup();
    expect(text('Visible to client')).toHaveValue('From the therapist');
  });

  test('an emptied text: it says beside the box that the saved one stays', async () => {
    answer(STORED);
    await setup();
    expect(text('Visible to client')).toHaveAccessibleDescription('Sent to the client on WhatsApp.');
    for (const name of ['Visible to client', 'To Operation', '5. Main Concern']) {
      fireEvent.change(text(name), { target: { value: '' } });
      expect(text(name)).toHaveAccessibleDescription('Left empty, the saved text stays.');
    }
  });

  test('no empty boxes while it is read, nor a save; each opening reads it again', async () => {
    let come;
    mockDetails.mockReturnValue(new Promise((r) => { come = r; }));
    const actions = { completeSession: jest.fn() };
    const { rerender } = render(ui(MEERA, actions));
    expect(screen.queryByRole('textbox')).toBeNull();
    expect(screen.getByRole('button', { name: 'Loading…' })).toBeDisabled();
    await act(async () => { come({ success: true, data: { session: MEERA } }); });
    expect(text('Visible to client')).toHaveValue('');
    fireEvent.change(text('Visible to client'), { target: { value: 'Typed' } });
    rerender(ui(MEERA, actions, false));
    answer(STORED); // completed and undone meanwhile
    rerender(ui(MEERA, actions));
    await ready();
    expect(text('Visible to client')).toHaveValue('We spoke about sleep');
    expect(mockDetails).toHaveBeenCalledTimes(2);
  });

  test('when it can’t be read, it says that saved texts are not shown, and the session can be completed', async () => {
    mockDetails.mockRejectedValue(new Error('No connection'));
    const { actions } = await setup();
    expect(screen.getByText('We couldn’t load this session’s saved texts, so none are shown. What is saved stays, and a new text replaces it.')).toBeInTheDocument();
    await save();
    expect(actions.completeSession).toHaveBeenCalledTimes(1);
  });
});
