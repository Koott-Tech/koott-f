/** @jest-environment jsdom */
// Story 11.1 (requirement 7; SB-16): the therapist screens show private notes only
// after the server-side unlock, read from GET /psychologists/sessions/:id/private-notes.
// "Unlock" shows when has_private_notes is true; NOTES_LOCKED brings the prompt back;
// a completion without the unlock sends no private notes. Same wording as before.
import { fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import SessionNotesModal from '@/components/staff/SessionNotesModal';
import SessionDetailsModal from '@/components/staff/SessionDetailsModal';
import SessionCompletionModal from '@/components/staff/SessionCompletionModal';
import { ApiError } from '@/lib/api/errors';

jest.mock('../../lib/api/staff', () => ({
  psychologistApi: {
    getPrivateNotePasswordStatus: jest.fn(),
    verifyPrivateNotePassword: jest.fn(),
    getPrivateNotes: jest.fn(),
    uploadAttachment: jest.fn(),
  },
}));
import { psychologistApi } from '@/lib/api/staff';

const LOCKED = () => new ApiError('Enter your private notes password to see these notes.', { status: 403, code: 'NOTES_LOCKED' });

const completed = {
  id: 's1',
  status: 'completed',
  psychologist_name: 'Ravi Rao',
  client: { first_name: 'Asha', last_name: 'Menon' },
  scheduled_date: '2026-12-01',
  scheduled_time: '10:00:00',
  summary: 'Shared with the client',
  report: 'For the team',
  has_private_notes: true,
};

beforeEach(() => {
  jest.clearAllMocks();
  psychologistApi.getPrivateNotePasswordStatus.mockResolvedValue({ success: true, data: { hasPassword: true } });
  psychologistApi.verifyPrivateNotePassword.mockResolvedValue({ success: true, data: { valid: true } });
  psychologistApi.getPrivateNotes.mockResolvedValue({ success: true, data: { private_notes: 'Only for me' } });
});

async function enterPassword(scope, password = 'pw') {
  fireEvent.change(scope.getByPlaceholderText('Password'), { target: { value: password } });
  fireEvent.click(scope.getAllByRole('button', { name: /Unlock/ }).at(-1));
}

describe('SessionNotesModal', () => {
  it('locked until the password is checked, then the notes come from koott-b', async () => {
    render(<SessionNotesModal isOpen session={completed} onClose={() => {}} />);
    expect(screen.getByText('These private notes are locked. Unlock to view.')).toBeTruthy();
    expect(screen.queryByText('Only for me')).toBeNull();
    fireEvent.click(await screen.findByRole('button', { name: /Unlock/ }));
    expect(screen.getByText('Unlock Private Notes')).toBeTruthy();
    await enterPassword(screen);
    expect(await screen.findByText('Only for me')).toBeTruthy();
    expect(psychologistApi.verifyPrivateNotePassword).toHaveBeenCalledWith('pw');
    expect(psychologistApi.getPrivateNotes).toHaveBeenCalledWith('s1');
    expect(screen.queryByText('Unlock Private Notes')).toBeNull();
  });

  it('no has_private_notes: "No private notes added." and no Unlock', async () => {
    render(<SessionNotesModal isOpen session={{ ...completed, has_private_notes: false }} onClose={() => {}} />);
    expect(screen.getByText('No private notes added.')).toBeTruthy();
    await waitFor(() => expect(psychologistApi.getPrivateNotePasswordStatus).toHaveBeenCalled());
    expect(screen.queryByRole('button', { name: /Unlock/ })).toBeNull();
  });

  it('NOTES_LOCKED keeps the password prompt up', async () => {
    psychologistApi.getPrivateNotes.mockRejectedValue(LOCKED());
    render(<SessionNotesModal isOpen session={completed} onClose={() => {}} />);
    fireEvent.click(await screen.findByRole('button', { name: /Unlock/ }));
    await enterPassword(screen);
    expect(await screen.findByText('Enter your private notes password to see these notes.')).toBeTruthy();
    expect(screen.getByText('Unlock Private Notes')).toBeTruthy();
    expect(screen.queryByText('Only for me')).toBeNull();
  });

  it('a wrong password shows koott-b\'s message', async () => {
    psychologistApi.verifyPrivateNotePassword.mockRejectedValue(new ApiError('Incorrect password', { status: 400 }));
    render(<SessionNotesModal isOpen session={completed} onClose={() => {}} />);
    fireEvent.click(await screen.findByRole('button', { name: /Unlock/ }));
    await enterPassword(screen, 'nope');
    expect(await screen.findByText('Incorrect password')).toBeTruthy();
    expect(psychologistApi.getPrivateNotes).not.toHaveBeenCalled();
  });
});

describe('SessionDetailsModal (therapist)', () => {
  it('Show reads the notes with the unlock the login holds', async () => {
    render(<SessionDetailsModal isOpen isPsychologist session={completed} onClose={() => {}} />);
    fireEvent.click(screen.getByRole('button', { name: /Show/ }));
    expect(await screen.findByText('Only for me')).toBeTruthy();
    expect(psychologistApi.verifyPrivateNotePassword).not.toHaveBeenCalled();
  });

  it('NOTES_LOCKED asks for the password, then shows the notes', async () => {
    psychologistApi.getPrivateNotes.mockRejectedValueOnce(LOCKED());
    render(<SessionDetailsModal isOpen isPsychologist session={completed} onClose={() => {}} />);
    fireEvent.click(screen.getByRole('button', { name: /Show/ }));
    const prompt = await screen.findByRole('dialog', { name: 'Unlock Private Notes' });
    await enterPassword(within(prompt));
    expect(await screen.findByText('Only for me')).toBeTruthy();
    expect(screen.queryByRole('dialog', { name: 'Unlock Private Notes' })).toBeNull();
  });

  it('no section without has_private_notes; never for a non-therapist view', () => {
    const { rerender } = render(<SessionDetailsModal isOpen isPsychologist session={{ ...completed, has_private_notes: false }} onClose={() => {}} />);
    expect(screen.queryByText('Private Notes')).toBeNull();
    rerender(<SessionDetailsModal isOpen session={completed} onClose={() => {}} />);
    expect(screen.queryByText('Private Notes')).toBeNull();
    expect(psychologistApi.getPrivateNotes).not.toHaveBeenCalled();
  });
});

describe('SessionCompletionModal', () => {
  const booked = { ...completed, status: 'booked', has_private_notes: false };

  it('locked: completing sends no private notes', async () => {
    const onSubmit = jest.fn().mockResolvedValue();
    render(<SessionCompletionModal isOpen session={booked} onClose={() => {}} onSubmit={onSubmit} />);
    fireEvent.change(screen.getByPlaceholderText(/Message regarding booking/), { target: { value: 'All good' } });
    fireEvent.click(screen.getByRole('button', { name: 'Complete Session' }));
    await waitFor(() => expect(onSubmit).toHaveBeenCalled());
    expect(onSubmit.mock.calls[0][0].summary_notes).toBeUndefined();
  });

  it('unlocked: the notes typed are sent', async () => {
    const onSubmit = jest.fn().mockResolvedValue();
    render(<SessionCompletionModal isOpen session={booked} onClose={() => {}} onSubmit={onSubmit} />);
    fireEvent.click(await screen.findByRole('button', { name: /Unlock to type/ }));
    await enterPassword(screen);
    await screen.findByText('Unlocked for this session');
    fireEvent.change(screen.getByPlaceholderText(/Private clinical observations/), { target: { value: 'Mine' } });
    fireEvent.change(screen.getByPlaceholderText(/Message regarding booking/), { target: { value: 'All good' } });
    fireEvent.click(screen.getByRole('button', { name: 'Complete Session' }));
    await waitFor(() => expect(onSubmit).toHaveBeenCalled());
    expect(onSubmit.mock.calls[0][0].summary_notes).toBe('Mine');
    expect(psychologistApi.getPrivateNotes).not.toHaveBeenCalled();
  });

  it('existing private notes show in the form only after the unlock', async () => {
    render(<SessionCompletionModal isOpen session={{ ...booked, has_private_notes: true }} onClose={() => {}} onSubmit={jest.fn()} />);
    expect(screen.queryByText('Only for me')).toBeNull();
    fireEvent.click(await screen.findByRole('button', { name: /Unlock to type/ }));
    await enterPassword(screen);
    await waitFor(() => expect(screen.getByPlaceholderText(/Private clinical observations/).value).toBe('Only for me'));
    expect(psychologistApi.getPrivateNotes).toHaveBeenCalledWith('s1');
  });
});
