/** @jest-environment jsdom */
// A therapist changes their own public profile; HR or Admin approves all but videos and articles.
import { fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import '@testing-library/jest-dom';

globalThis.ResizeObserver ??= class { observe() {} unobserve() {} disconnect() {} };
globalThis.CSS ??= { escape: (s) => String(s) };
const mockToast = Object.assign(jest.fn(), { success: jest.fn(), error: jest.fn(), info: jest.fn() });
jest.mock('../../../board/base/toast/toast.tsx', () => ({ get toast() { return mockToast; }, Toaster: () => null }));
const mockApi = { getOwnProfile: jest.fn(), updateProfile: jest.fn(), uploadProfileImage: jest.fn(), getProfileChanges: jest.fn(), decideProfileChanges: jest.fn(), getTagOptions: jest.fn(), uploadImage: jest.fn() };
jest.mock('../../../../lib/api/staff', () => {
  const api = new Proxy({}, { get: (_t, k) => (...a) => mockApi[k](...a) });
  return { adminApi: api, psychologistApi: api };
});

import MyProfilePage from '../MyProfilePage';
import ProfileChangesPage from '../ProfileChangesPage';

const PROFILE = {
  first_name: 'Tara', last_name: 'K', designation: 'Psychologist', experience_years: 4, cover_image_url: '/old.webp', card_intro: 'Hi', description: 'About me',
  languages: ['English'], card_tags: ['Psychologist'], profile_videos: null, profile_media: 'article | On sleep | 5 min | https://koott.in/post/sleep', slug: 'tara', shown_on_site: true,
};
const change = (over) => ({ id: 'c1', field: 'card_intro', old_value: 'Hi', new_value: 'Hello there', status: 'open', outdated: false, suggested_at: '2027-01-02T08:00:00Z', decided_at: null, decided_by: null, note: null, therapist: { id: 't1', name: 'Tara K' }, ...over });
const own = (changes = []) => mockApi.getOwnProfile.mockResolvedValue({ success: true, data: { profile: PROFILE, changes, tags: { language: [], method: [], expertise: [] } } });
const listed = (...changes) => mockApi.getProfileChanges.mockResolvedValue({ success: true, data: { changes, pagination: { page: 1, totalPages: 1 } } });

beforeEach(() => {
  Object.values(mockApi).forEach((m) => m.mockReset());
  mockToast.success.mockReset();
  mockToast.error.mockReset();
  mockApi.updateProfile.mockResolvedValue({ success: true, message: 'Sent for approval.' });
  mockApi.decideProfileChanges.mockResolvedValue({ success: true, message: 'Done.' });
  mockApi.getTagOptions.mockResolvedValue({ data: { tags: { expertise: [{ value: 'trauma', label: 'Trauma' }] } } });
});

describe('the therapist', () => {
  test('sends a new photo, by their own upload, and only what was changed', async () => {
    own();
    mockApi.uploadProfileImage.mockResolvedValue({ success: true, url: '/api/images/profile-pictures/new.png' });
    render(<MyProfilePage />);
    fireEvent.click(await screen.findByRole('button', { name: 'Edit profile' }));
    const dialog = await screen.findByRole('dialog');
    fireEvent.change(dialog.querySelector('input[type=file]'), { target: { files: [new File(['x'], 'new.png', { type: 'image/png' })] } });
    await waitFor(() => expect(within(dialog).getByAltText('Photo preview')).toHaveAttribute('src', '/api/images/profile-pictures/new.png'));
    fireEvent.change(within(dialog).getByLabelText(/Short intro/), { target: { value: 'New intro' } });
    fireEvent.click(within(dialog).getByRole('button', { name: 'Send for approval' }));
    await waitFor(() => expect(mockApi.updateProfile).toHaveBeenCalledWith({ cover_image_url: '/api/images/profile-pictures/new.png', card_intro: 'New intro' }));
    expect(mockApi.uploadImage).not.toHaveBeenCalled();
  });

  test('no price, email or phone to fill in; videos and articles have a form of their own', async () => {
    own();
    render(<MyProfilePage />);
    fireEvent.click(await screen.findByRole('button', { name: 'Edit profile' }));
    const dialog = await screen.findByRole('dialog');
    expect(within(dialog).queryByLabelText(/price|email|phone/i)).toBeNull();
    expect(within(dialog).queryByRole('button', { name: 'Add video' })).toBeNull();
  });

  test('an article goes with Save', async () => {
    own();
    render(<MyProfilePage />);
    expect(await screen.findByText('On sleep')).toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: 'Edit videos and articles' }));
    const dialog = await screen.findByRole('dialog');
    fireEvent.change(within(dialog).getByLabelText('Title'), { target: { value: 'On rest' } });
    fireEvent.click(within(dialog).getByRole('button', { name: 'Save' }));
    await waitFor(() => expect(mockApi.updateProfile).toHaveBeenCalledWith({ profile_media: 'article | On rest | 5 min | https://koott.in/post/sleep' }));
  });

  test('sees what waits, goes on from it, takes it back, and reads why one was refused', async () => {
    own([change(), change({ id: 'c0', field: 'description', status: 'refused', decided_at: '2027-01-02T09:00:00Z', note: 'Too short' })]);
    render(<MyProfilePage />);
    expect(await screen.findByText('Hello there')).toBeInTheDocument();
    expect(screen.getByText('Too short')).toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: 'Take back Short intro' }));
    await waitFor(() => expect(mockApi.updateProfile).toHaveBeenCalledWith({ card_intro: 'Hi' }));
    fireEvent.click(screen.getByRole('button', { name: 'Edit profile' }));
    expect(within(await screen.findByRole('dialog')).getByLabelText(/Short intro/)).toHaveValue('Hello there');
  });
});

describe('HR and Admin', () => {
  test('old beside new; one, or all that still fit, are approved', async () => {
    listed(change(), change({ id: 'c2', field: 'concerns', old_value: [], new_value: ['trauma'] }), change({ id: 'c3', field: 'cover_image_url', old_value: '/a.webp', new_value: '/b.webp', outdated: true }));
    render(<ProfileChangesPage />);
    expect(await screen.findByText('Hello there')).toBeInTheDocument();
    expect(await screen.findByText('Trauma')).toBeInTheDocument();
    expect(screen.getByAltText('New: Photo')).toHaveAttribute('src', '/b.webp');
    expect(screen.queryByRole('button', { name: 'Approve Photo of Tara K' })).toBeNull();
    fireEvent.click(screen.getByRole('button', { name: 'Approve Short intro of Tara K' }));
    await waitFor(() => expect(mockApi.decideProfileChanges).toHaveBeenLastCalledWith(['c1'], true, ''));
    await waitFor(() => expect(screen.getByRole('button', { name: 'Approve all of Tara K' })).toBeEnabled());
    fireEvent.click(screen.getByRole('button', { name: 'Approve all of Tara K' }));
    await waitFor(() => expect(mockApi.decideProfileChanges).toHaveBeenLastCalledWith(['c1', 'c2'], true, ''));
  });

  test('a refusal takes a reason; a failed one says so and reads the list again', async () => {
    listed(change());
    mockApi.decideProfileChanges.mockRejectedValue(new Error('Already decided.'));
    render(<ProfileChangesPage />);
    fireEvent.click(await screen.findByRole('button', { name: 'Refuse Short intro of Tara K' }));
    const dialog = await screen.findByRole('alertdialog');
    fireEvent.change(within(dialog).getByLabelText(/Reason/), { target: { value: 'Please name your degree' } });
    fireEvent.click(within(dialog).getByRole('button', { name: 'Refuse' }));
    await waitFor(() => expect(mockApi.decideProfileChanges).toHaveBeenCalledWith(['c1'], false, 'Please name your degree'));
    await waitFor(() => expect(mockToast.error).toHaveBeenCalledWith('Already decided.', expect.anything()));
    expect(mockApi.getProfileChanges).toHaveBeenCalledTimes(2);
  });
});
