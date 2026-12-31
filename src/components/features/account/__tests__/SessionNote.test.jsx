/** @jest-environment jsdom */
import { act, fireEvent, render, screen } from '@testing-library/react';
import '@testing-library/jest-dom';

const mockSave = jest.fn();
jest.mock('../../../../lib/api/client', () => ({ clientApi: { saveSessionNote: (...a) => mockSave(...a) } }));

// eslint-disable-next-line import/first
import SessionNote, { NOTE_KEPT, NOTE_RETRY, NOTE_STARTERS } from '@/components/features/account/SessionNote';

const irene = { first_name: 'Irene', last_name: 'Cherian' };
const session = { id: 's1', client_note: null, psychologist: irene };
const start = () => fireEvent.click(screen.getByRole('button', { name: 'Write a note for Irene' }));
const box = () => screen.getByRole('textbox', { name: 'Note for Irene' });
const save = () => screen.getByRole('button', { name: 'Save note' });

beforeEach(() => mockSave.mockReset());

it('saves the typed note to the session and hands it back', async () => {
  mockSave.mockResolvedValue({ data: { id: 's1', client_note: 'Running late' } });
  const onSaved = jest.fn();
  render(<SessionNote session={session} onSaved={onSaved} />);
  start();
  fireEvent.change(box(), { target: { value: 'Running late' } });
  await act(async () => { fireEvent.click(save()); });
  expect(mockSave).toHaveBeenCalledWith('s1', 'Running late');
  expect(onSaved).toHaveBeenCalledWith('Running late');
});

it('shows a saved note, and tapping it opens the sheet with the note', () => {
  render(<SessionNote session={{ ...session, client_note: 'Running late' }} />);
  fireEvent.click(screen.getByRole('button', { name: /^Your note for Irene: Running late/ }));
  expect(box()).toHaveValue('Running late');
});

it('keeps the text and says so when the save fails', async () => {
  mockSave.mockRejectedValue(new TypeError('Failed to fetch'));
  const onSaved = jest.fn();
  render(<SessionNote session={session} onSaved={onSaved} />);
  start();
  fireEvent.change(box(), { target: { value: 'Hello' } });
  await act(async () => { fireEvent.click(save()); });
  expect(screen.getByRole('alert')).toHaveTextContent(NOTE_RETRY);
  expect(box()).toHaveValue('Hello');
  expect(onSaved).not.toHaveBeenCalled();
});

it('does not save until something changed; a starter writes its words', () => {
  render(<SessionNote session={session} />);
  start();
  expect(save()).toBeDisabled();
  fireEvent.click(screen.getByRole('button', { name: NOTE_STARTERS[0] }));
  expect(box().value).toContain(NOTE_STARTERS[0]);
  expect(save()).toBeEnabled();
});

it('names the therapist, promises only what is true of who reads it, and Escape closes without saving', async () => {
  render(<SessionNote session={session} />);
  start();
  const sheet = screen.getByRole('dialog', { name: 'Note for Irene' });
  expect(sheet).toHaveTextContent(NOTE_KEPT);
  expect(sheet).not.toHaveTextContent(/Only Irene/);
  await act(async () => { fireEvent.keyDown(sheet, { key: 'Escape' }); });
  expect(mockSave).not.toHaveBeenCalled();
});
