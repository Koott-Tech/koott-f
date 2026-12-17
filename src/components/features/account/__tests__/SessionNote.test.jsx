/** @jest-environment jsdom */
import { act, fireEvent, render, screen } from '@testing-library/react';
import '@testing-library/jest-dom';

jest.mock('next/font/google', () => ({ Gochi_Hand: () => ({ className: 'hand' }) }));
const mockSave = jest.fn();
jest.mock('../../../../lib/api/client', () => ({ clientApi: { saveSessionNote: (...a) => mockSave(...a) } }));

// eslint-disable-next-line import/first
import SessionNote, { NOTE_RETRY } from '@/components/features/account/SessionNote';

const session = { id: 's1', client_note: null };

beforeEach(() => mockSave.mockReset());

it('saves the typed note to the session and then shows it as the NOTES block', async () => {
  mockSave.mockResolvedValue({ data: { id: 's1', client_note: 'Running late' } });
  const onSaved = jest.fn();
  render(<SessionNote session={session} onSaved={onSaved} />);

  fireEvent.click(screen.getByRole('button', { name: 'Send a note...' }));
  fireEvent.change(screen.getByLabelText('Send a note to your therapist'), { target: { value: 'Running late' } });
  await act(async () => { fireEvent.click(screen.getByRole('button', { name: 'Send' })); });

  expect(mockSave).toHaveBeenCalledWith('s1', 'Running late');
  expect(onSaved).toHaveBeenCalledWith('Running late');
});

it('shows a saved note as the NOTES block, and tapping it opens the sheet with the note', () => {
  render(<SessionNote session={{ id: 's1', client_note: 'Running late' }} />);
  fireEvent.click(screen.getByRole('button', { name: /Your note to your therapist: Running late/ }));
  expect(screen.getByLabelText('Send a note to your therapist')).toHaveValue('Running late');
});

it('keeps the text and says so when the save fails', async () => {
  mockSave.mockRejectedValue(new TypeError('Failed to fetch'));
  const onSaved = jest.fn();
  render(<SessionNote session={session} onSaved={onSaved} />);

  fireEvent.click(screen.getByRole('button', { name: 'Send a note...' }));
  fireEvent.change(screen.getByLabelText('Send a note to your therapist'), { target: { value: 'Hello' } });
  await act(async () => { fireEvent.click(screen.getByRole('button', { name: 'Send' })); });

  expect(screen.getByRole('alert')).toHaveTextContent(NOTE_RETRY);
  expect(screen.getByLabelText('Send a note to your therapist')).toHaveValue('Hello');
  expect(onSaved).not.toHaveBeenCalled();
});

it('does not send until something changed', () => {
  render(<SessionNote session={session} />);
  fireEvent.click(screen.getByRole('button', { name: 'Send a note...' }));
  expect(screen.getByRole('button', { name: 'Send' })).toBeDisabled();
});

it('names the therapist in the sheet and closes on Escape without saving', () => {
  render(<SessionNote session={{ id: 's1', client_note: null, psychologist: { first_name: 'Irene', last_name: 'Cherian' } }} />);
  fireEvent.click(screen.getByRole('button', { name: 'Send a note...' }));
  expect(screen.getByRole('dialog', { name: 'Notes to Irene' })).toBeInTheDocument();
  fireEvent.keyDown(document, { key: 'Escape' });
  expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
  expect(mockSave).not.toHaveBeenCalled();
});
