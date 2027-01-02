/** @jest-environment jsdom */
// Edit profile: the photo, the media and the rest of the public profile, for HR and Admin.
import { fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import '@testing-library/jest-dom';

globalThis.ResizeObserver ??= class {
  observe() {}
  unobserve() {}
  disconnect() {}
};
globalThis.CSS ??= { escape: (s) => String(s) };

const mockApi = { getPsychologists: jest.fn(), getPsychologistPackages: jest.fn(), getTagOptions: jest.fn(), updatePsychologist: jest.fn(), uploadImage: jest.fn() };
jest.mock('../../../../lib/api/staff', () => ({ adminApi: new Proxy({}, { get: (_t, k) => (...a) => mockApi[k](...a) }) }));
const mockUser = { role: 'hr' };
jest.mock('../../../../contexts/AuthContext', () => ({ useOptionalAuth: () => ({ user: mockUser }) }));

import { TherapistProfileForm } from '../TherapistForms';
import { clearTherapistCaches } from '../therapistsData';
import { LINK_MESSAGE, TITLE_MESSAGE, detailBody, detailErrors, detailValues, isLink, readRows, writeRows } from '../profileDetails';

const ROW = { id: 'p1', name: 'Asha Menon', email: 'p1@koott.in', linked: true, summary: { name: 'Asha Menon', psychologist: { id: 'p1', email: 'p1@koott.in', firstName: 'Asha', lastName: 'Menon', designation: 'Psychologist' } } };
const RAW = {
  id: 'p1', voice_intro_url: null, concern_lines: null, cover_image_url: '/therapists/asha.webp',
  intro_video_url: 'https://youtu.be/old', intro_video_thumb: null,
  profile_videos: 'First session | /a.webp | https://youtu.be/1\nSecond | | https://youtu.be/2',
  profile_media: 'Sleep | 5 min read | https://koott.in/post/sleep', approaches: 'CBT | Habits\nEFT',
  registration_number: 'A1', languages: ['Malayalam', 'Kodava'], therapy_methods: ['cbt'], concerns: ['anxiety-disorders', 'trauma'],
  therapy_kinds: ['individual'], card_tags: ['Psychologist'], session_modes: ['online', 'audio'], qualifications: null, faq_question_1: null, faq_answer_1: null,
};
const TAGS = {
  language: [{ value: 'malayalam', label: 'Malayalam' }, { value: 'tamil', label: 'Tamil' }],
  method: [{ value: 'cbt', label: 'CBT' }, { value: 'act', label: 'ACT' }, { value: 'old', label: 'Old one', isActive: false }],
  expertise: [{ value: 'anxiety-disorders', label: 'Anxiety disorders' }, { value: 'trauma', label: 'Trauma' }, { value: 'ocd', label: 'OCD' }],
};

async function open() {
  render(<TherapistProfileForm isOpen onClose={() => {}} row={ROW} />);
  const dialog = await screen.findByRole('dialog', { name: 'Edit profile' });
  await within(dialog).findByText('Writing and media');
  return dialog;
}
const save = (dialog) => fireEvent.click(within(dialog).getByRole('button', { name: 'Update profile' }));
const sent = async () => {
  await waitFor(() => expect(mockApi.updatePsychologist).toHaveBeenCalledTimes(1));
  return mockApi.updatePsychologist.mock.calls[0][1];
};
const choose = (dialog, label, type = 'image/png') => fireEvent.change(within(dialog).getAllByLabelText(label, { selector: 'input[type="file"]' })[0], { target: { files: [new File(['x'], 'x.png', { type })] } });

beforeEach(() => {
  clearTherapistCaches();
  mockUser.role = 'hr';
  Object.values(mockApi).forEach((fn) => fn.mockReset());
  mockApi.getPsychologists.mockResolvedValue({ success: true, data: [RAW] });
  mockApi.getPsychologistPackages.mockResolvedValue({ success: true, data: { packages: [] } });
  mockApi.getTagOptions.mockResolvedValue({ success: true, data: { tags: TAGS } });
  mockApi.updatePsychologist.mockResolvedValue({ success: true, data: {} });
});

test.each(['hr', 'admin', 'superadmin'])('%s replaces the photo and the save sends only that', async (role) => {
  mockUser.role = role;
  mockApi.uploadImage.mockResolvedValue({ success: true, url: '/api/images/profile-pictures/new.png' });
  const dialog = await open();
  expect(within(dialog).getByAltText('Photo preview')).toHaveAttribute('src', '/therapists/asha.webp');
  choose(dialog, 'Photo');
  await waitFor(() => expect(within(dialog).getByAltText('Photo preview')).toHaveAttribute('src', '/api/images/profile-pictures/new.png'));
  save(dialog);
  expect(await sent()).toEqual({ cover_image_url: '/api/images/profile-pictures/new.png' });
});

test('a refused upload keeps the photo', async () => {
  mockApi.uploadImage.mockRejectedValue(new Error('Failed to upload to storage'));
  const dialog = await open();
  choose(dialog, 'Photo');
  expect(await within(dialog).findByText('Failed to upload to storage')).toBeInTheDocument();
  expect(within(dialog).getByAltText('Photo preview')).toHaveAttribute('src', '/therapists/asha.webp');
  choose(dialog, 'Photo', 'application/pdf');
  expect(await within(dialog).findByText(/Upload a JPEG/)).toBeInTheDocument();
  expect(mockApi.uploadImage).toHaveBeenCalledTimes(1);
});

test('takes a video off, adds an article, and a picture that arrives late lands on its own row', async () => {
  let answer;
  mockApi.uploadImage.mockReturnValue(new Promise((resolve) => { answer = resolve; }));
  const dialog = await open();
  const media = within(dialog).getByText('Writing and media').closest('section');
  fireEvent.click(within(media).getByRole('button', { name: 'Add item' }));
  fireEvent.change(within(media).getAllByLabelText('Picture', { selector: 'input[type="file"]' })[1], { target: { files: [new File(['x'], 'x.png', { type: 'image/png' })] } });
  fireEvent.change(within(media).getAllByLabelText('Title')[1], { target: { value: 'Grief | and rest' } });
  within(dialog).getAllByRole('button', { name: /Uploading…/ }).forEach((b) => expect(b).toBeDisabled()); // the field's and Save
  answer({ success: true, url: '/api/images/profile-pictures/g.png' });
  await within(media).findByAltText('Picture preview');
  fireEvent.click(within(dialog).getByRole('button', { name: 'Remove video 1' }));
  save(dialog);
  expect(await sent()).toEqual({
    profile_videos: 'Second |  | https://youtu.be/2',
    profile_media: 'article | Sleep | 5 min read | https://koott.in/post/sleep\narticle | Grief / and rest |  |  | /api/images/profile-pictures/g.png',
  });
});

test('lists: ticks, the order of the concerns, and a stored value that is on no list', async () => {
  const dialog = await open();
  expect(within(dialog).queryByRole('checkbox', { name: 'Old one' })).toBeNull();
  fireEvent.click(within(dialog).getByRole('checkbox', { name: 'Kodava' }));
  fireEvent.click(within(dialog).getByRole('checkbox', { name: 'Tamil' }));
  fireEvent.click(within(dialog).getByRole('checkbox', { name: 'In person' }));
  fireEvent.click(within(dialog).getByRole('checkbox', { name: 'PhD' }));
  fireEvent.click(within(dialog).getByRole('button', { name: 'Move Trauma up' }));
  save(dialog);
  expect(await sent()).toEqual({
    languages: ['Malayalam', 'Tamil'], session_modes: ['online', 'audio', 'offline'],
    concerns: ['trauma', 'anxiety-disorders'], qualifications: { roles: [], degrees: ['PhD'] },
  });
});

test('a wrong link is refused before saving', async () => {
  const dialog = await open();
  fireEvent.change(within(dialog).getByLabelText('Intro video link'), { target: { value: 'youtu.be/x' } });
  save(dialog);
  expect(await within(dialog).findByText(LINK_MESSAGE)).toBeInTheDocument();
  expect(mockApi.updatePsychologist).not.toHaveBeenCalled();
});

describe('the values', () => {
  test('an untouched form sends nothing, whatever the stored spelling', () => {
    const v = detailValues(RAW);
    expect(detailBody(v)).toEqual({});
    expect(Object.values(detailErrors(v)).filter(Boolean)).toEqual([]);
    expect(detailBody(detailValues(null))).toEqual({});
    expect(detailValues({ id: 'p1' }).details.names).toEqual([]);
  });
  test('rows: an empty one is dropped, one without a title is refused', () => {
    const v = detailValues(RAW);
    const row = { key: 'n9', title: '', thumb: '', url: '' };
    expect(detailBody({ ...v, profile_videos: [...v.profile_videos, row] })).toEqual({});
    expect(detailErrors({ ...v, profile_videos: [{ ...row, url: 'https://x.in' }] }).profile_videos).toBe(TITLE_MESSAGE);
    expect(detailErrors({ ...v, profile_videos: [{ ...row, title: 'A', url: 'javascript:1' }] }).profile_videos).toBe(LINK_MESSAGE);
    expect(detailBody({ ...v, approaches: [] })).toEqual({ approaches: '' });
    expect(writeRows('approaches', readRows('approaches', RAW.approaches))).toBe(RAW.approaches);
  });
  test('links', () => {
    ['', '/a.webp', '/api/images/x/y.png', 'https://x.in/a'].forEach((l) => expect(isLink(l)).toBe(true));
    ['//x.in', 'http://x.in', 'javascript:alert(1)', 'x.in', '/a b'].forEach((l) => expect(isLink(l)).toBe(false));
  });
});
