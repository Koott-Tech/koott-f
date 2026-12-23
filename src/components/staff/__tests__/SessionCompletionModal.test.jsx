/** @jest-environment jsdom */
// Story 5.2: the therapist's Complete Session window: its questions, the pre-fill and its
// messages, what is required, and what is sent. People are made up. The private notes lock
// is covered in components/__tests__/privateNotesScreens.test.jsx.
import { StrictMode } from 'react';
import { act, fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import '@testing-library/jest-dom';
import SessionCompletionModal from '@/components/staff/SessionCompletionModal';

jest.mock('../../../lib/api/staff', () => ({
  psychologistApi: {
    getPrivateNotePasswordStatus: jest.fn(),
    verifyPrivateNotePassword: jest.fn(),
    getPrivateNotes: jest.fn(),
    uploadAttachment: jest.fn(),
    getCompletionPrefill: jest.fn(),
  },
}));
import { psychologistApi } from '@/lib/api/staff';

const MEERA = { id: 's1', client: { first_name: 'Meera', last_name: 'Nair' }, session_type: 'individual', scheduled_date: '2027-01-11', scheduled_time: '10:00:00' };
const DEVAN = { ...MEERA, id: 's2', client: { first_name: 'Devan', last_name: 'Pillai' } };
const COUPLE = { ...MEERA, id: 's3', session_type: 'couple' };
const INTAKE = {
  condition: 'Trouble sleeping', concern_duration: '3-6 months', therapy_trigger: 'A new job',
  therapy_awareness: 'Somewhat aware', tried_therapy_before: 'No', therapy_hesitation: 'Being judged',
  client_opening_statement: 'I am always tired',
};
const FOLLOW_UP = {
  client: { sex: 'Female', age_group: '25-34', location: 'Kochi', partner_sex: null, partner_age_group: null, partner_location: null },
  previous: { session_id: 's0', date: '2027-01-04', intake: INTAKE },
};
const FIRST = { client: {}, previous: null };
/** GET …/completion-prefill as koott-b answers it: with the session that was asked for. */
const prefillWith = (data) => psychologistApi.getCompletionPrefill.mockImplementation(async (session_id) => ({ session_id, ...data }));

const later = () => {
  let resolve; let reject;
  const promise = new Promise((a, b) => { resolve = a; reject = b; });
  return { promise, resolve, reject };
};
const LABELS = {
  condition: 'Main Concern',
  concern_duration: 'How long has the client been experiencing this concern?',
  therapy_trigger: 'What made them seek therapy at this point?',
  therapy_awareness: 'How aware were they about therapy before starting?',
  tried_therapy_before: 'Have they tried therapy before?',
  therapy_hesitation: 'What is one common thought, fear, or hesitation they had about seeking therapy?',
  client_opening_statement: 'Opening Statement',
};
const field = (name) => screen.getByLabelText((text) => text.replace(/^\d+\.|\*$/g, '').replace(/^\d+\./, '') === name);
const fill = (name, value) => fireEvent.change(field(name), { target: { value } });
const fillAll = () => {
  fill('Age Group', '35-44'); fill('Gender', 'Male'); fill('Location', 'Kollam');
  for (const [f, label] of Object.entries(LABELS)) fill(label, INTAKE[f]);
  fill('To Operation', 'Book the next one');
};
const complete = () => screen.getByRole('button', { name: 'Complete Session' });
const show = (props = {}) => {
  const all = { isOpen: true, askQuestions: true, session: MEERA, onClose: jest.fn(), onSubmit: jest.fn().mockResolvedValue(), ...props };
  return { ...all, ...render(<SessionCompletionModal {...all} />) };
};

beforeEach(() => {
  jest.resetAllMocks();
  psychologistApi.getPrivateNotePasswordStatus.mockResolvedValue({ data: { hasPassword: true } });
  prefillWith(FIRST);
});

describe('the questions', () => {
  test('production’s, in its order, each named by its label', async () => {
    const { container } = show();
    await waitFor(() => expect(screen.getByRole('status')).toBeEmptyDOMElement());
    const labels = [...container.querySelectorAll('form label')].map((l) => l.textContent.trim());
    expect(labels).toEqual([
      'Age Group*', 'Gender*', 'Location*',
      '5.Main Concern*', '6.How long has the client been experiencing this concern?*', '7.What made them seek therapy at this point?*',
      '8.How aware were they about therapy before starting?*', '9.Have they tried therapy before?*',
      '10.What is one common thought, fear, or hesitation they had about seeking therapy?*', '11.Opening Statement*',
      'Visible to Client(optional)', 'Message to other therapist(optional)', 'To Operation*', 'Attach file',
      'Therapist Notes — Only Visible to You (optional)', 'Actual Completion Date *',
    ]);
    const status = screen.getByRole('group', { name: 'Client' });
    expect(within(status).getAllByRole('button').map((b) => b.textContent)).toEqual(['New', 'Follow up', 'Resumed after a pause']);
    expect(screen.queryByText('Person 2')).toBeNull();
    // The browser must not offer another client's answer.
    for (const el of container.querySelectorAll('form input[type="text"], form select')) expect(el).toHaveAttribute('autocomplete', 'off');
  });

  test('a couple session asks for the partner too', async () => {
    const { onSubmit } = show({ session: COUPLE });
    const partner = await screen.findByRole('group', { name: 'Person 2' });
    fireEvent.click(complete());
    for (const name of [/^Age Group/, /^Gender/, /^Location/]) expect(within(partner).getByLabelText(name)).toHaveAttribute('aria-invalid', 'true');
    expect(onSubmit).not.toHaveBeenCalled();
  });

  test('without askQuestions (an assessment session) the form is as it was, and asks koott-b nothing', async () => {
    const { onSubmit } = show({ askQuestions: false });
    expect(screen.queryByText('Intake')).toBeNull();
    expect(screen.queryByText('Client Details')).toBeNull();
    fireEvent.change(screen.getByLabelText(/^Message to operation/), { target: { value: 'All good' } });
    await act(async () => { fireEvent.click(complete()); });
    expect(onSubmit.mock.calls[0][0].report).toBe('--- Message to Operations ---\nAll good');
    expect(onSubmit.mock.calls[0][0]).not.toHaveProperty('answers');
    expect(psychologistApi.getCompletionPrefill).not.toHaveBeenCalled();
  });
});

describe('completing', () => {
  test('unanswered: every error is beside its field, focus is on the first, nothing is sent', async () => {
    const { onSubmit } = show();
    fill('Age Group', '25-34');
    fireEvent.click(complete());
    const names = ['Gender', 'Location', ...Object.values(LABELS), 'To Operation'];
    for (const name of names) {
      const el = field(name);
      expect(el).toHaveAttribute('aria-invalid', 'true');
      expect(el).toHaveAttribute('aria-required', 'true');
      expect(el).toHaveAccessibleDescription(/^(Required|Pick one)$/);
    }
    expect(field('Gender')).toHaveFocus();
    expect(field('Age Group')).not.toHaveAttribute('aria-invalid');
    expect(onSubmit).not.toHaveBeenCalled();
    fill('Gender', 'Female');
    expect(field('Gender')).not.toHaveAttribute('aria-invalid');
  });

  test('sends the answers, without the empty ones; the summary, the report and the lock as before', async () => {
    const { onSubmit, onClose } = show();
    fillAll();
    await act(async () => { fireEvent.click(complete()); });
    const sent = onSubmit.mock.calls[0][0];
    expect(sent.answers).toEqual({ client_age_group: '35-44', client_sex: 'Male', client_location: 'Kollam', ...INTAKE, message_to_operations: 'Book the next one' });
    expect(sent.report).toBe('--- Message to Operations ---\nBook the next one\n\n--- Client Opening Statement ---\nI am always tired');
    expect(sent.summary_notes).toBeUndefined();
    expect(onClose).toHaveBeenCalledTimes(1);
  });

  test('waits for a file that is still uploading', async () => {
    const upload = later();
    psychologistApi.uploadAttachment.mockReturnValue(upload.promise);
    const { onSubmit } = show();
    fillAll();
    fireEvent.change(screen.getByLabelText('Attach file'), { target: { files: [new File(['x'], 'plan.pdf')] } });
    const waiting = screen.getByRole('button', { name: 'Uploading…' });
    expect(waiting).toBeDisabled();
    expect(screen.queryByRole('button', { name: 'Complete Session' })).toBeNull();
    await act(async () => { upload.resolve({ success: true, url: '/files/plan.pdf', filename: 'plan.pdf' }); });
    await act(async () => { fireEvent.click(complete()); });
    expect(onSubmit).toHaveBeenCalledTimes(1);
    expect(onSubmit.mock.calls[0][0].report).toMatch(/- \[plan\.pdf\]: \/files\/plan\.pdf$/);
  });

  test('Enter in a one-line box does not complete the session', async () => {
    const user = userEvent.setup();
    const { onSubmit } = show();
    fillAll();
    for (const box of [field('Location'), screen.getByLabelText(/^Actual Completion Date/)]) await user.type(box, '{Enter}');
    expect(onSubmit).not.toHaveBeenCalled();
    expect(field('Location')).toHaveValue('Kollam');
  });

  test('nor in the date of the form without the questions, its only one-line box', async () => {
    const { container, onSubmit } = show({ askQuestions: false });
    fireEvent.change(screen.getByLabelText(/^Message to operation/), { target: { value: 'All good' } });
    fireEvent.submit(container.querySelector('form')); // what a browser does there; jsdom's Enter does not
    await act(async () => {});
    expect(onSubmit).not.toHaveBeenCalled();
  });

  test('gives the completion date along, and asks for one that was taken out', async () => {
    const { onSubmit } = show();
    fillAll();
    const date = screen.getByLabelText(/^Actual Completion Date/);
    fireEvent.change(date, { target: { value: '' } });
    fireEvent.click(complete());
    expect(date).toHaveFocus();
    expect(date).toHaveAccessibleDescription('Required');
    expect(onSubmit).not.toHaveBeenCalled();
    fireEvent.change(date, { target: { value: '2027-01-12' } });
    await act(async () => { fireEvent.click(complete()); });
    expect(onSubmit.mock.calls[0][0].completion_date).toBe('2027-01-12');
  });

  test('a double tap sends once', async () => {
    const save = later();
    const { onSubmit } = show({ onSubmit: jest.fn(() => save.promise) });
    fillAll();
    // Both before React has drawn the button as off.
    act(() => { complete().click(); complete().click(); });
    await act(async () => { save.resolve(); });
    expect(onSubmit).toHaveBeenCalledTimes(1);
  });

  test('a failed save says so, keeps everything typed, and can be sent again', async () => {
    const log = jest.spyOn(console, 'error').mockImplementation(() => {});
    const { onSubmit, onClose } = show({ onSubmit: jest.fn().mockRejectedValueOnce(Object.assign(new Error('Session not found'), { status: 404 })).mockResolvedValueOnce() });
    fillAll();
    fill('Visible to Client(optional)', 'See you soon');
    await act(async () => { fireEvent.click(complete()); });
    expect(screen.getByRole('alert')).toHaveTextContent('The session was not completed: Session not found. Everything you typed is still here.');
    expect(onClose).not.toHaveBeenCalled();
    expect(field('Main Concern')).toHaveValue('Trouble sleeping');
    expect(field('Visible to Client(optional)')).toHaveValue('See you soon');
    expect(complete()).toHaveFocus();
    expect(log).not.toHaveBeenCalled();
    await act(async () => { fireEvent.click(complete()); });
    expect(onSubmit).toHaveBeenCalledTimes(2);
    expect(onSubmit.mock.calls[1][0]).toEqual(onSubmit.mock.calls[0][0]);
    expect(onClose).toHaveBeenCalledTimes(1);
    log.mockRestore();
  });
});

test('a save without an answer: it may have been saved, and everything typed stays', async () => {
  const { onClose } = show({ onSubmit: jest.fn().mockRejectedValue(Object.assign(new Error('Request timeout'), { status: 0 })) });
  fillAll();
  await act(async () => { fireEvent.click(complete()); });
  expect(screen.getByRole('alert')).toHaveTextContent('the session may have been saved. Everything you typed is still here. Check the list in another tab before you save again.');
  expect(screen.getByRole('alert')).not.toHaveTextContent('not completed');
  expect(field('Main Concern')).toHaveValue('Trouble sleeping');
  expect(onClose).not.toHaveBeenCalled();
});

describe('a tap outside the window', () => {
  const tapOutside = (container) => fireEvent.click(container.querySelector('[aria-hidden="true"].absolute.inset-0'));

  test.each([
    ['a text', () => fill('Main Concern', 'Typed')],
    ['a choice', () => fireEvent.click(screen.getByRole('button', { name: 'New' }))],
    ['a pre-filled answer changed', () => fill('Location', 'Thrissur')],
    ['a pre-filled answer emptied', () => fill('Location', '')],
    ['a file', () => fireEvent.change(screen.getByLabelText('Attach file'), { target: { files: [new File(['x'], 'a.pdf')] } })],
  ])('is ignored after %s, and so is Escape; Go Back and the close button ask first', async (_, change) => {
    prefillWith(FOLLOW_UP);
    psychologistApi.uploadAttachment.mockResolvedValue({ success: true, url: '/x', filename: 'a.pdf' });
    const { container, onClose } = show();
    await waitFor(() => expect(field('Location')).toHaveValue('Kochi'));
    await act(async () => { change(); });
    tapOutside(container);
    fireEvent.keyDown(screen.getByRole('dialog'), { key: 'Escape' });
    expect(onClose).not.toHaveBeenCalled();
    for (const button of ['Go Back', 'Close']) {
      fireEvent.click(screen.getByRole('button', { name: button }));
      expect(screen.getByRole('alertdialog', { name: 'Discard changes?' })).toHaveAccessibleDescription('Your changes haven’t been saved.');
      await act(async () => { fireEvent.click(screen.getByRole('button', { name: 'Keep editing' })); });
      expect(screen.queryByRole('alertdialog')).toBeNull();
    }
    expect(onClose).not.toHaveBeenCalled();
    fireEvent.click(screen.getByRole('button', { name: 'Go Back' }));
    await act(async () => { fireEvent.click(screen.getByRole('button', { name: 'Discard' })); });
    expect(onClose).toHaveBeenCalledTimes(1);
  });

  test('Go Back and the close button close at once while nothing was typed', async () => {
    prefillWith(FOLLOW_UP);
    const { onClose } = show();
    await waitFor(() => expect(field('Location')).toHaveValue('Kochi'));
    fireEvent.click(screen.getByRole('button', { name: 'Go Back' }));
    fireEvent.click(screen.getByRole('button', { name: 'Close' }));
    expect(onClose).toHaveBeenCalledTimes(2);
    expect(screen.queryByRole('alertdialog')).toBeNull();
  });

  test('closes a form that holds only pre-filled answers, and the assessments form as today', async () => {
    prefillWith(FOLLOW_UP);
    const { container, onClose, unmount } = show();
    await waitFor(() => expect(field('Location')).toHaveValue('Kochi'));
    tapOutside(container);
    expect(onClose).toHaveBeenCalledTimes(1);
    unmount();
    const old = show({ askQuestions: false });
    fireEvent.change(screen.getByLabelText(/^Message to operation/), { target: { value: 'x' } });
    tapOutside(old.container);
    expect(old.onClose).toHaveBeenCalledTimes(1);
    await act(async () => {});
  });
});

describe('the pre-fill', () => {
  test('a follow-up opens filled in; what is about this session stays empty; each can be changed', async () => {
    prefillWith(FOLLOW_UP);
    const { onSubmit } = show();
    expect(screen.getByRole('status')).toHaveTextContent('Fetching client details…');
    await waitFor(() => expect(field('Location')).toHaveValue('Kochi'));
    expect(psychologistApi.getCompletionPrefill).toHaveBeenCalledWith('s1');
    expect(field('Age Group')).toHaveValue('25-34');
    expect(field('Gender')).toHaveValue('Female');
    for (const [f, label] of Object.entries(LABELS)) expect(field(label)).toHaveValue(INTAKE[f]);
    expect(screen.getByRole('button', { name: 'Follow up' })).toHaveAttribute('aria-pressed', 'true');
    for (const name of ['Visible to Client(optional)', 'Message to other therapist(optional)', 'To Operation', 'Therapist Notes — Only Visible to You (optional)']) expect(field(name)).toHaveValue('');
    expect(screen.getByRole('status')).toHaveTextContent('client details and intake answers are filled in from your last session on 4 Jan 2027');

    fill('Main Concern', 'Work stress');
    fireEvent.click(screen.getByRole('button', { name: 'Resumed after a pause' }));
    fill('To Operation', 'None');
    await act(async () => { fireEvent.click(complete()); });
    expect(onSubmit.mock.calls[0][0].answers).toMatchObject({ condition: 'Work stress', client_status: 'Resumed after a pause' });
  });

  test('what was typed, or emptied again, while it loaded is kept', async () => {
    const answer = later();
    psychologistApi.getCompletionPrefill.mockReturnValue(answer.promise);
    show();
    fill('Main Concern', 'Typed first');
    fill('Location', 'x'); fill('Location', '');
    fireEvent.click(screen.getByRole('button', { name: 'New' }));
    fireEvent.click(complete()); // errors on the rest
    await act(async () => { answer.resolve({ session_id: 's1', ...FOLLOW_UP }); });
    expect(field('Main Concern')).toHaveValue('Typed first');
    expect(field('Location')).toHaveValue('');
    expect(screen.getByRole('button', { name: 'New' })).toHaveAttribute('aria-pressed', 'true');
    expect(field('Gender')).toHaveValue('Female');
    // A field it filled in is no longer missing; the emptied one still is.
    expect(field('Gender')).not.toHaveAttribute('aria-invalid');
    expect(field('Location')).toHaveAttribute('aria-invalid', 'true');
  });

  test('the form can be sent before it is in, and what comes after changes nothing sent', async () => {
    const answer = later();
    psychologistApi.getCompletionPrefill.mockReturnValue(answer.promise);
    const { onSubmit } = show();
    fillAll();
    await act(async () => { fireEvent.click(complete()); });
    await act(async () => { answer.resolve({ session_id: 's1', ...FOLLOW_UP }); });
    expect(onSubmit.mock.calls[0][0].answers).toMatchObject({ client_location: 'Kollam' });
    expect(onSubmit.mock.calls[0][0].answers).not.toHaveProperty('client_status');
  });

  test.each([
    ['an API without the route (404)', () => Promise.reject(Object.assign(new Error('Not found'), { status: 404 }))],
    ['a lost connection', () => Promise.reject(new Error('Couldn’t reach the server.'))],
    ['an answer without data', () => Promise.resolve(null)],
    ['an answer for another session', () => Promise.resolve({ ...FOLLOW_UP, session_id: 's2' })],
    ['an answer that names no session', () => Promise.resolve(FOLLOW_UP)],
  ])('%s: says nothing was filled in, keeps what was typed, and the session can be completed', async (_, answer) => {
    psychologistApi.getCompletionPrefill.mockImplementation(answer);
    const { onSubmit } = show();
    fill('Main Concern', 'Typed first');
    await waitFor(() => expect(screen.getByRole('status')).toHaveTextContent(/We couldn’t load this client’s details, earlier answers and any texts already saved for this session, so nothing was filled in/));
    expect(field('Main Concern')).toHaveValue('Typed first');
    expect(field('Location')).toHaveValue('');
    expect(screen.getByRole('button', { name: 'Follow up' })).toHaveAttribute('aria-pressed', 'false');
    fillAll();
    await act(async () => { fireEvent.click(complete()); });
    expect(onSubmit).toHaveBeenCalledTimes(1);
  });

  test('a stored gender that is not a choice is shown and selected', async () => {
    prefillWith({ client: { sex: 'Prefer not to say' }, previous: null });
    show();
    await waitFor(() => expect(field('Gender')).toHaveDisplayValue('Prefer not to say'));
  });
});

describe('prefilled, sent along so that koott-b can replace a detail', () => {
  const GIVEN = { client_sex: 'Female', client_age_group: '25-34', client_location: 'Kochi' };
  const send = async (onSubmit) => {
    fill('To Operation', 'None');
    await act(async () => { fireEvent.click(complete()); });
    return onSubmit.mock.calls.at(-1)?.[0].answers;
  };
  const filledIn = () => waitFor(() => expect(field('Gender')).toHaveValue('Female'));

  test('an edited detail: the new one is sent, and what the pre-fill gave', async () => {
    prefillWith(FOLLOW_UP);
    const { onSubmit } = show();
    await filledIn();
    fill('Location', 'Thrissur');
    const sent = await send(onSubmit);
    expect(sent).toMatchObject({ client_location: 'Thrissur' });
    expect(sent.prefilled).toEqual(GIVEN); // and no intake answer
  });

  test('a detail emptied by hand must be answered first; prefilled still names the old one', async () => {
    prefillWith(FOLLOW_UP);
    const { onSubmit } = show();
    await filledIn();
    fill('Location', '');
    expect(await send(onSubmit)).toBeUndefined();
    expect(field('Location')).toHaveFocus();
    fill('Location', 'Thrissur');
    expect((await send(onSubmit)).prefilled).toEqual(GIVEN);
  });

  test('a detail typed before the answer came is not in prefilled: koott-b keeps a stored one and says so', async () => {
    const answer = later();
    psychologistApi.getCompletionPrefill.mockReturnValue(answer.promise);
    const { onSubmit } = show();
    fill('Location', 'Thrissur');
    await act(async () => { answer.resolve({ session_id: 's1', ...FOLLOW_UP }); });
    const sent = await send(onSubmit);
    expect(sent.client_location).toBe('Thrissur');
    expect(sent.prefilled).toEqual({ client_sex: 'Female', client_age_group: '25-34' });
  });

  test('a detail filled in and left alone goes exactly as it is stored', async () => {
    prefillWith({ ...FOLLOW_UP, client: { ...FOLLOW_UP.client, sex: 'female', location: 'Kochi ' } });
    const { onSubmit } = show();
    await filledIn();
    const sent = await send(onSubmit);
    expect(sent).toMatchObject({ client_sex: 'female', client_location: 'Kochi ', prefilled: { client_sex: 'female', client_location: 'Kochi ' } });
  });

  test('a couple: the partner’s details too', async () => {
    const partner = { partner_sex: 'Male', partner_age_group: '35-44', partner_location: 'Thrissur' };
    prefillWith({ ...FOLLOW_UP, client: { ...FOLLOW_UP.client, ...partner } });
    const { onSubmit } = show({ session: COUPLE });
    const person2 = await screen.findByRole('group', { name: 'Person 2' });
    await waitFor(() => expect(within(person2).getByLabelText(/^Location/)).toHaveValue('Thrissur'));
    fireEvent.change(within(person2).getByLabelText(/^Location/), { target: { value: 'Kollam' } });
    const sent = await send(onSubmit);
    expect(sent).toMatchObject({ partner_location: 'Kollam', prefilled: { ...GIVEN, ...partner } });
  });

  test.each([
    ['nothing is stored', () => Promise.resolve({ session_id: 's1', ...FIRST })],
    ['the pre-fill failed or is not there', () => Promise.reject(Object.assign(new Error('Not found'), { status: 404 }))],
    ['it came from another session', () => Promise.resolve({ ...FOLLOW_UP, session_id: 's2' })],
    ['it has not come yet', () => new Promise(() => {})],
  ])('is not sent when %s', async (_, answer) => {
    psychologistApi.getCompletionPrefill.mockImplementation(answer);
    const { onSubmit } = show();
    await act(async () => {});
    fillAll();
    expect(await send(onSubmit)).not.toHaveProperty('prefilled');
  });
});

describe('a session that was completed before and undone', () => {
  const OWN = {
    summary: 'We spoke about sleep', message_to_therapists: 'Sleep diary helps', message_to_operations: 'Book the next one',
    attachments: [{ filename: 'plan.pdf', url: '/files/plan.pdf' }], intake: { ...INTAKE, condition: 'Own concern' },
  };
  const SUMMARY = 'Visible to Client(optional)'; const MESSAGE = 'Message to other therapist(optional)';
  const opened = async (data = {}) => {
    prefillWith({ ...FOLLOW_UP, own: OWN, ...data });
    const all = show();
    await waitFor(() => expect(field(SUMMARY)).toHaveValue('We spoke about sleep'));
    return all;
  };

  test('opens with its own texts, answers and files; the files stay and are not sent again', async () => {
    const { onSubmit } = await opened();
    expect(field(MESSAGE)).toHaveValue('Sleep diary helps');
    expect(field('To Operation')).toHaveValue('Book the next one');
    expect(field('Main Concern')).toHaveValue('Own concern');
    expect(screen.getByRole('button', { name: 'Follow up' })).toHaveAttribute('aria-pressed', 'false');
    expect(screen.getByText('plan.pdf').parentElement).toHaveTextContent('Saved');
    expect(screen.queryByRole('button', { name: /^Remove/ })).toBeNull();
    expect(screen.getByRole('status')).toHaveTextContent('This session was completed before — what was saved then is filled in.');
    psychologistApi.uploadAttachment.mockResolvedValue({ success: true, url: '/files/new.pdf', filename: 'new.pdf' });
    await act(async () => { fireEvent.change(screen.getByLabelText('Attach file'), { target: { files: [new File(['x'], 'new.pdf')] } }); });
    expect(screen.getByRole('button', { name: 'Remove new.pdf' })).toBeInTheDocument();
    await act(async () => { fireEvent.click(complete()); });
    expect(onSubmit.mock.calls[0][0]).toMatchObject({
      summary: 'We spoke about sleep',
      report: 'Sleep diary helps\n\n--- Message to Operations ---\nBook the next one\n\n--- Client Opening Statement ---\nI am always tired\n\n--- Operation Attachments ---\n- [new.pdf]: /files/new.pdf',
    });
  });

  test('a text that is emptied: it says beside the box that the saved one stays, and sends none', async () => {
    const { onSubmit } = await opened();
    fill(SUMMARY, ''); fill(MESSAGE, '');
    for (const name of [SUMMARY, MESSAGE]) expect(field(name)).toHaveAccessibleDescription('Left empty, the saved text stays.');
    await act(async () => { fireEvent.click(complete()); });
    expect(onSubmit.mock.calls[0][0].summary).toBe('');
    expect(onSubmit.mock.calls[0][0].report).toMatch(/^--- Message to Operations ---/);
    // One that must be answered is not sent empty, so nothing is said there.
    fill('Main Concern', '');
    expect(field('Main Concern')).not.toHaveAccessibleDescription();
  });

  test('its own status is selected; taken out, a line says that the saved one stays; a follow-up’s is only proposed', async () => {
    const { onSubmit, unmount } = await opened({ own: { ...OWN, client_status: 'Resumed after a pause' } });
    const status = () => screen.getByRole('group', { name: 'Client' });
    const own = screen.getByRole('button', { name: 'Resumed after a pause' });
    expect(own).toHaveAttribute('aria-pressed', 'true');
    expect(status()).not.toHaveAccessibleDescription();
    fireEvent.click(own);
    expect(status()).toHaveAccessibleDescription('Left empty, the saved text stays.');
    await act(async () => { fireEvent.click(complete()); });
    expect(onSubmit.mock.calls[0][0].answers).not.toHaveProperty('client_status');
    unmount();
    prefillWith(FOLLOW_UP);
    show();
    await waitFor(() => expect(screen.getByRole('button', { name: 'Follow up' })).toHaveAttribute('aria-pressed', 'true'));
    fireEvent.click(screen.getByRole('button', { name: 'Follow up' }));
    expect(status()).not.toHaveAccessibleDescription();
  });

  test('a text typed before it came is kept, and the saved one is shown beside it', async () => {
    const answer = later();
    psychologistApi.getCompletionPrefill.mockReturnValue(answer.promise);
    show();
    fill(SUMMARY, 'Typed first');
    await act(async () => { answer.resolve({ session_id: 's1', ...FOLLOW_UP, own: OWN }); });
    expect(field(SUMMARY)).toHaveValue('Typed first');
    expect(field(SUMMARY)).toHaveAccessibleDescription('Already saved for this session: “We spoke about sleep”. What you write here replaces it.');
    expect(field(MESSAGE)).not.toHaveAccessibleDescription();
  });

  test.each([
    ['beside its own texts', { has_private_notes: true }], ['with them', { own: { ...OWN, has_private_notes: true } }],
  ])('private notes that only the pre-fill names, %s, are read after the unlock; emptied, they stay', async (_, data) => {
    psychologistApi.verifyPrivateNotePassword.mockResolvedValue({ success: true });
    psychologistApi.getPrivateNotes.mockResolvedValue({ data: { private_notes: 'Mine' } });
    const { onSubmit } = await opened(data);
    fireEvent.click(await screen.findByRole('button', { name: 'Unlock to type' }));
    fireEvent.change(screen.getByLabelText('Password'), { target: { value: 'pw' } });
    await act(async () => { fireEvent.click(screen.getByRole('button', { name: 'Unlock' })); });
    const notes = field('Therapist Notes — Only Visible to You (optional)');
    expect(notes).toHaveValue('Mine');
    // Only read: sent back, they could undo a change made elsewhere since.
    await act(async () => { fireEvent.click(complete()); });
    expect(onSubmit.mock.calls[0][0].summary_notes).toBeUndefined();
    fireEvent.change(notes, { target: { value: '' } });
    expect(notes).toHaveAccessibleDescription('Left empty, the saved text stays.');
    await act(async () => { fireEvent.click(complete()); });
    expect(onSubmit.mock.calls[1][0].summary_notes).toBeUndefined();
    fireEvent.change(notes, { target: { value: 'Mine, and more' } });
    await act(async () => { fireEvent.click(complete()); });
    expect(onSubmit.mock.calls[2][0].summary_notes).toBe('Mine, and more');
  });
});

describe('what was typed, or opened, before the session’s own record was in', () => {
  const OWN = { summary: 'Stored summary', message_to_therapists: 'Stored message', message_to_operations: 'Stored note', attachments: [], intake: { ...INTAKE, condition: 'Stored concern' } };
  const record = { session_id: 's1', ...FOLLOW_UP, own: OWN, has_private_notes: true };

  test('only what was typed, or stands in the form, is sent', async () => {
    const answer = later();
    psychologistApi.getCompletionPrefill.mockReturnValue(answer.promise);
    const { onSubmit } = show();
    fill('Main Concern', 'Typed concern'); fill('Location', 'Kollam'); fill('To Operation', 'x'); fill('To Operation', '');
    await act(async () => { answer.resolve(record); });
    expect(field('To Operation')).toHaveValue(''); // emptied by hand: not filled in again
    fill('To Operation', 'Typed note');
    await act(async () => { fireEvent.click(complete()); });
    const sent = onSubmit.mock.calls[0][0];
    expect(sent.answers).toEqual({
      ...INTAKE, condition: 'Typed concern', client_sex: 'Female', client_age_group: '25-34', client_location: 'Kollam', message_to_operations: 'Typed note',
      prefilled: { client_sex: 'Female', client_age_group: '25-34' },
      // The stored ones nobody touched, by name: not those that were typed first.
      unchanged: ['summary', 'message_to_therapists', ...Object.keys(INTAKE).filter((f) => f !== 'condition')],
    });
    expect(sent.summary).toBe('Stored summary');
    expect(sent.report).toBe('Stored message\n\n--- Message to Operations ---\nTyped note\n\n--- Client Opening Statement ---\nI am always tired');
  });

  test('the same session opened again: the answer to the first opening changes nothing', async () => {
    const answers = [later(), later()];
    psychologistApi.getCompletionPrefill.mockReturnValueOnce(answers[0].promise).mockReturnValueOnce(answers[1].promise);
    const props = { askQuestions: true, onClose: jest.fn(), onSubmit: jest.fn(), session: MEERA };
    const { rerender } = render(<SessionCompletionModal {...props} isOpen />);
    fill('Main Concern', 'Typed at first');
    rerender(<SessionCompletionModal {...props} isOpen={false} />);
    rerender(<SessionCompletionModal {...props} isOpen />);
    expect(field('Main Concern')).toHaveValue('');
    await act(async () => { answers[0].resolve(record); });
    expect(field('Main Concern')).toHaveValue('');
    expect(screen.getByRole('status')).toHaveTextContent('Fetching client details…');
    await act(async () => { answers[1].resolve({ ...record, own: { ...OWN, summary: 'Newer summary' } }); });
    expect(field('Main Concern')).toHaveValue('Stored concern');
    expect(field('Visible to Client(optional)')).toHaveValue('Newer summary');
  });

  test.each([
    ['is still coming', () => new Promise(() => {})],
    ['failed', () => Promise.reject(Object.assign(new Error('Not found'), { status: 404 }))],
  ])('private notes unlocked while it %s: the stored ones are read, not replaced unseen', async (_, answer) => {
    psychologistApi.getCompletionPrefill.mockImplementation(answer);
    psychologistApi.verifyPrivateNotePassword.mockResolvedValue({ success: true });
    psychologistApi.getPrivateNotes.mockResolvedValue({ data: { private_notes: 'Mine' } });
    show();
    fireEvent.click(await screen.findByRole('button', { name: 'Unlock to type' }));
    fireEvent.change(screen.getByLabelText('Password'), { target: { value: 'pw' } });
    await act(async () => { fireEvent.click(screen.getByRole('button', { name: 'Unlock' })); });
    expect(field('Therapist Notes — Only Visible to You (optional)')).toHaveValue('Mine');
  });
});

describe('one client’s answers never reach another’s form', () => {
  test('forms opened quickly one after another, the answers coming in the wrong order', async () => {
    const answers = { s1: later(), s2: later(), s3: later() };
    psychologistApi.getCompletionPrefill.mockImplementation((id) => answers[id].promise);
    const props = { askQuestions: true, onClose: jest.fn(), onSubmit: jest.fn() };
    const ui = (session, isOpen = true) => <StrictMode><SessionCompletionModal {...props} isOpen={isOpen} session={session} /></StrictMode>;
    const { rerender } = render(ui(MEERA));
    fill('Main Concern', 'Meera’s, typed');
    rerender(ui(null, false));
    rerender(ui(DEVAN));
    expect(field('Main Concern')).toHaveValue('');
    await act(async () => { answers.s2.resolve({ session_id: 's2', ...FIRST }); });
    await act(async () => { answers.s1.resolve({ session_id: 's1', ...FOLLOW_UP }); });
    expect(field('Main Concern')).toHaveValue('');
    expect(field('Location')).toHaveValue('');
    expect(screen.getByRole('status')).toBeEmptyDOMElement();
    // Straight from one session to the other, without closing.
    fill('Location', 'Devan’s');
    rerender(ui(COUPLE));
    expect(screen.queryByDisplayValue('Devan’s')).toBeNull();
  });

  test('nor private notes unlocked, or a file uploaded, just before the other form opened', async () => {
    const notes = later(); const upload = later();
    psychologistApi.verifyPrivateNotePassword.mockResolvedValue({ success: true });
    psychologistApi.getPrivateNotes.mockReturnValue(notes.promise);
    psychologistApi.uploadAttachment.mockReturnValue(upload.promise);
    const props = { askQuestions: true, isOpen: true, onClose: jest.fn(), onSubmit: jest.fn() };
    const { rerender } = render(<SessionCompletionModal {...props} session={{ ...MEERA, has_private_notes: true }} />);
    fireEvent.change(screen.getByLabelText('Attach file'), { target: { files: [new File(['x'], 'meera.pdf')] } });
    fireEvent.click(await screen.findByRole('button', { name: 'Unlock to type' }));
    fireEvent.change(screen.getByLabelText('Password'), { target: { value: 'pw' } });
    await act(async () => { fireEvent.click(screen.getByRole('button', { name: 'Unlock' })); });
    rerender(<SessionCompletionModal {...props} session={DEVAN} />);
    await act(async () => { notes.resolve({ data: { private_notes: 'Meera’s private notes' } }); upload.resolve({ success: true, url: '/x', filename: 'meera.pdf' }); });
    expect(screen.queryByText('meera.pdf')).toBeNull();
    expect(screen.queryByDisplayValue('Meera’s private notes')).toBeNull();
    expect(screen.queryByText('Unlocked for this session')).toBeNull();
  });
});

test('a dialog: focus starts in it and goes back to the button that opened it', async () => {
  const opener = document.body.appendChild(document.createElement('button'));
  opener.focus();
  const { rerender } = render(<SessionCompletionModal isOpen askQuestions session={MEERA} onClose={jest.fn()} onSubmit={jest.fn()} />);
  expect(screen.getByRole('dialog', { name: 'Complete Session' })).toHaveFocus();
  rerender(<SessionCompletionModal isOpen={false} askQuestions session={null} onClose={jest.fn()} onSubmit={jest.fn()} />);
  await waitFor(() => expect(opener).toHaveFocus());
  opener.remove();
});
