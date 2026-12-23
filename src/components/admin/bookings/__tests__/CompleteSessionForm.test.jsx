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
const DETAILS = { sex: null, pronouns: null, age: null, age_group: null, location: null, partner_sex: null, partner_age_group: null, partner_location: null };
/** The session's own record as GET /admin/sessions/:id gives it since story 5.2; `client` adds to the client. */
const record = ({ client, ...stored } = {}, of = MEERA) => ({
  ...of, client: { ...of.client, ...DETAILS, ...client }, summary: null, report: null, client_status: null, to_operation: null,
  condition: null, concern_duration: null, therapy_trigger: null, therapy_awareness: null, tried_therapy_before: null, therapy_hesitation: null,
  client_opening_statement: null, has_private_notes: false, ...stored,
});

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
  mockDetails.mockImplementation(async (id) => ({ success: true, data: { session: record({ id }) } }));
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

describe('already completed', () => {
  // As useBookingActions.completeSession throws them, in its words and with koott-b's status.
  const unclear = () => Object.assign(new Error('We got no clear answer.'), { status: 0 });
  const already = () => Object.assign(new Error('This session is already completed, so nothing was saved this time.'), { status: 400 });

  test('after a save without a clear answer: told as saved, and the form stays', async () => {
    const { actions } = await setup();
    actions.completeSession.mockRejectedValueOnce(unclear()).mockRejectedValueOnce(already());
    await save();
    expect(screen.getByRole('alert')).toHaveTextContent('We got no clear answer.');
    fireEvent.change(text('To Operation'), { target: { value: 'Changed after it' } });
    await save();
    expect(screen.getByRole('alert')).toHaveTextContent('This session is completed now, probably by your earlier save. Before you close this form, compare what is saved with what you typed: anything missing there was not saved.');
    expect(screen.getByRole('alert')).toHaveClass('text-notification-success-foreground');
    expect(text('To Operation')).toHaveValue('Changed after it');
  });

  test('without one before it, or after one in an earlier opening: a refusal', async () => {
    const { actions, rerender } = await setup();
    actions.completeSession.mockRejectedValueOnce(unclear()).mockRejectedValueOnce(already());
    await save();
    rerender(ui(MEERA, actions, false));
    rerender(ui(MEERA, actions));
    await ready();
    await save();
    expect(screen.getByRole('alert')).toHaveTextContent('This session is already completed, so nothing was saved this time.');
    expect(screen.getByRole('alert')).toHaveClass('text-notification-error-foreground');
  });
});

describe('a session that was completed before and undone', () => {
  const REPORT = 'Sleep diary helps\n\n--- Message to Operations ---\nBook the next one\n\n--- Client Opening Statement ---\nI am always tired\n\n--- Operation Attachments ---\n- [plan.pdf]: /files/plan.pdf';
  const STORED = record({ summary: 'We spoke about sleep', report: REPORT, condition: 'Trouble sleeping' });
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
    expect(screen.queryByRole('button', { name: /Client$/ })).toHaveTextContent('Select one'); // none was stored
    expect(screen.queryByText(/^We couldn’t/)).toBeNull();
    await save();
    const [, sent] = actions.completeSession.mock.calls[0];
    expect(sent.attachments).toEqual([]);
    expect(sent.saved.filled).toEqual({
      summary: 'We spoke about sleep', report: 'Sleep diary helps', message_to_operations: 'Book the next one',
      client_opening_statement: 'I am always tired', condition: 'Trouble sleeping',
    });
  });

  test('and with its status, the client’s details and the note to operations; an emptied one stays stored', async () => {
    answer(record({
      client_status: 'Resumed after a pause', to_operation: 'Call on Monday', concern_duration: '3-6 months',
      client: { sex: 'female', age_group: '25-34', location: 'Kochi', partner_location: 'Thrissur' },
    }));
    await setup();
    expect(choice(/ Client$/)).toHaveTextContent('Resumed after a pause');
    expect(choice(/Age Group/)).toHaveTextContent('25-34');
    expect(choice(/Gender/)).toHaveTextContent('Female');
    expect(choice(/6\. How long/)).toHaveTextContent('3-6 months');
    expect(text('Location')).toHaveValue('Kochi');
    expect(text('To Operation')).toHaveValue('Call on Monday');
    fireEvent.change(text('Location'), { target: { value: '' } });
    expect(text('Location')).toHaveAccessibleDescription('Left empty, the saved text stays.');
    await pick(/ Client$/, 'No answer');
    expect(screen.getAllByText('Left empty, the saved text stays.')).toHaveLength(2);
  });

  test('a stored choice that is not one of the form’s is shown, and can be picked again', async () => {
    mockDetails.mockResolvedValue({ success: true, data: { session: record({ client: { sex: 'Prefer not to say' }, client_status: 'Paused' }) } });
    const { actions } = await setup();
    expect(choice(/Gender/)).toHaveTextContent('Prefer not to say');
    expect(choice(/ Client$/)).toHaveTextContent('Paused');
    await pick(/Gender/, 'Male');
    await pick(/Gender/, 'Prefer not to say');
    await save();
    expect(actions.completeSession.mock.calls[0][1]).toMatchObject({ client_sex: 'Prefer not to say', client_status: 'Paused' });
  });

  test('a couple: the partner’s details too', async () => {
    answer(record({ client: { location: 'Kochi', partner_location: 'Thrissur' } }, COUPLE));
    await setup(COUPLE);
    expect(within(screen.getByRole('group', { name: 'Person 1' })).getByRole('textbox', { name: 'Location' })).toHaveValue('Kochi');
    expect(within(screen.getByRole('group', { name: 'Person 2' })).getByRole('textbox', { name: 'Location' })).toHaveValue('Thrissur');
  });

  test('private notes that are stored: a line at the box says that new ones are added', async () => {
    answer(record({ has_private_notes: true }));
    await setup();
    expect(text('Therapist notes (private)')).toHaveValue('');
    expect(text('Therapist notes (private)')).toHaveAccessibleDescription('Private notes are already saved for this session. What you write here is added below them.');
  });

  test('none stored, or an API that does not say: no such line', async () => {
    const { unmount } = await setup();
    expect(text('Therapist notes (private)')).not.toHaveAccessibleDescription();
    unmount();
    answer(MEERA);
    await setup();
    expect(text('Therapist notes (private)')).not.toHaveAccessibleDescription();
  });

  test('an API without the answers’ fields: it says that they could not be read; the texts are still filled in', async () => {
    const SAYS = 'We couldn’t read this session’s earlier answers, so they are not filled in. What is saved stays if you leave a box empty.';
    answer({ ...MEERA, summary: 'We spoke about sleep' });
    const { unmount } = await setup();
    expect(screen.getByText(SAYS)).toBeInTheDocument();
    expect(text('Visible to client')).toHaveValue('We spoke about sleep');
    unmount();
    answer({ ...MEERA, condition: null }); // there, and empty: nothing stored
    await setup();
    expect(screen.queryByText(SAYS)).toBeNull();
  });

  test('the summary as the therapist’s route stores it', async () => {
    answer(record({ session_summary: 'From the therapist' }));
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
    expect(screen.getByText('We couldn’t load this session’s saved texts, so none are shown. If it was completed before, close this form and open it again first: saving now could replace or erase them.')).toBeInTheDocument();
    await save();
    expect(actions.completeSession).toHaveBeenCalledTimes(1);
  });
});

describe('before the session’s own record is in', () => {
  const later = () => { let resolve; const promise = new Promise((r) => { resolve = (session) => r({ success: true, data: { session } }); }); return { promise, resolve }; };
  const waiting = () => {
    expect(screen.queryByRole('textbox')).toBeNull();
    expect(screen.queryByRole('button', { name: / Client$/ })).toBeNull();
    expect(screen.getByRole('button', { name: 'Loading…' })).toBeDisabled();
  };

  test('a second session opened while the first one’s record is still coming shows only its own', async () => {
    const records = { s1: later(), s2: later() };
    mockDetails.mockImplementation((id) => records[id].promise);
    const actions = { completeSession: jest.fn() };
    const { rerender } = render(ui(MEERA, actions));
    rerender(ui(DEVAN, actions));
    await act(async () => { records.s1.resolve(record({ condition: 'Meera’s concern', summary: 'Meera’s summary' })); });
    waiting();
    await act(async () => { records.s2.resolve(record({ summary: 'Devan’s summary' }, DEVAN)); });
    expect(text('Visible to client')).toHaveValue('Devan’s summary');
    expect(text('5. Main Concern')).toHaveValue('');
    await save();
    expect(actions.completeSession.mock.calls[0][0]).toBe(DEVAN);
    expect(actions.completeSession.mock.calls[0][1].saved.filled).toEqual({ summary: 'Devan’s summary' });
  });

  test('the same session opened again: the record asked for at the first opening changes nothing', async () => {
    const records = [later(), later()];
    mockDetails.mockReturnValueOnce(records[0].promise).mockReturnValueOnce(records[1].promise);
    const actions = { completeSession: jest.fn() };
    const { rerender } = render(ui(MEERA, actions));
    rerender(ui(MEERA, actions, false));
    rerender(ui(MEERA, actions));
    await act(async () => { records[0].resolve(record({ summary: 'Old summary' })); });
    waiting();
    await act(async () => { records[1].resolve(record({ summary: 'Newer summary' })); });
    expect(text('Visible to client')).toHaveValue('Newer summary');
    fireEvent.change(text('Visible to client'), { target: { value: 'Typed' } });
    await save();
    expect(actions.completeSession.mock.calls[0][1]).toMatchObject({ summary: 'Typed', saved: { filled: { summary: 'Newer summary' } } });
  });

  test('a record that names another session is not used', async () => {
    mockDetails.mockResolvedValue({ success: true, data: { session: record({ summary: 'Devan’s summary' }, DEVAN) } });
    await setup(MEERA);
    expect(text('Visible to client')).toHaveValue('');
    expect(screen.getByText(/^We couldn’t load this session’s saved texts/)).toBeInTheDocument();
  });
});
