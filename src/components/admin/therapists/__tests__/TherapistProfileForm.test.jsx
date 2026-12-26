/** @jest-environment jsdom */
// The edit form's koott-b 3.13 / 3.14 fields (stories 3.13 and 3.14, requirement 7):
// the voice intro (upload, player, Remove), the concern lines and each package's
// "Validity (days)". Saves send only what changed; koott-b's refusals show on their field.
import { fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import '@testing-library/jest-dom';
import { ApiError, apiErrorFrom } from '../../../../lib/api/errors';

globalThis.ResizeObserver ??= class {
  observe() {}
  unobserve() {}
  disconnect() {}
};
globalThis.CSS ??= { escape: (s) => String(s) };

const mockApi = {
  getPsychologists: jest.fn(),
  getPsychologistPackages: jest.fn(),
  updatePsychologist: jest.fn(),
  uploadAudio: jest.fn(),
};
jest.mock('../../../../lib/api/staff', () => ({
  adminApi: new Proxy({}, { get: (_t, k) => (...a) => mockApi[k](...a) }),
}));

import { TherapistProfileForm } from '../TherapistForms';
import { clearTherapistCaches } from '../therapistsData';
import { profileBody, profileFormValues, validateProfile, validityPackages } from '../profileForm';

const SAVED_URL = 'https://abc.supabase.co/storage/v1/object/public/therapist-voice/0c3a.m4a';
const NEW_URL = 'https://abc.supabase.co/storage/v1/object/public/therapist-voice/9f1e.mp3';

const ROW = {
  id: 'p1',
  name: 'Asha Menon',
  email: 'p1@koott.in',
  linked: true,
  summary: { name: 'Asha Menon', psychologist: { id: 'p1', email: 'p1@koott.in', firstName: 'Asha', lastName: 'Menon', designation: 'Psychologist' } },
};
const RAW = { id: 'p1', first_name: 'Asha', voice_intro_url: SAVED_URL, concern_lines: 'anxiety | Calmer days' };
const PACKAGES = [
  { id: 'k1', package_type: 'individual', session_count: 1, price: 1500, name: 'Single session', is_active: true, validity_days: null },
  { id: 'k6', package_type: 'package_6', session_count: 6, price: 8100, name: '6 sessions', is_active: true, validity_days: null },
  { id: 'k3', package_type: 'package_3', session_count: 3, price: 4200, name: '3 sessions', is_active: true, validity_days: 90 },
  { id: 'kc', package_type: 'couple_package_3', session_count: 3, price: 7000, name: 'Couple 3', is_active: true, validity_days: null },
  { id: 'kx', package_type: 'package_9', session_count: 9, price: 12000, name: '9 sessions', is_active: false, validity_days: null },
];

/** A package's validity field: "Validity (days)" plus the package's name (visually hidden). */
const validity = (n) => new RegExp(`^Validity \\(days\\)\\s*, ${n} sessions$`);
const fileInput = (dialog) => dialog.querySelector('input[type="file"]');
const audioFile = (type = 'audio/mpeg', size = 1000, name = 'intro.mp3') => {
  const f = new File(['x'], name, { type });
  Object.defineProperty(f, 'size', { value: size });
  return f;
};

async function open(onSaved = jest.fn()) {
  render(<TherapistProfileForm isOpen onClose={() => {}} row={ROW} onSaved={onSaved} />);
  const dialog = await screen.findByRole('dialog', { name: 'Edit profile' });
  await within(dialog).findByText('Concern lines');
  return dialog;
}
const save = (dialog) => fireEvent.click(within(dialog).getByRole('button', { name: 'Update profile' }));

beforeEach(() => {
  clearTherapistCaches();
  Object.values(mockApi).forEach((fn) => fn.mockReset());
  mockApi.getPsychologists.mockResolvedValue({ success: true, data: [RAW, { id: 'p2' }] });
  mockApi.getPsychologistPackages.mockResolvedValue({ success: true, data: { packages: PACKAGES } });
  mockApi.updatePsychologist.mockResolvedValue({ success: true, data: {} });
});

test('shows the saved intro with a player and Remove, the concern lines, and validity on every active pack', async () => {
  const dialog = await open();
  expect(mockApi.getPsychologistPackages).toHaveBeenCalledWith('p1');
  const audio = dialog.querySelector('audio');
  expect(audio).toHaveAttribute('src', SAVED_URL);
  expect(within(dialog).getByRole('button', { name: 'Remove' })).toBeInTheDocument();
  expect(within(dialog).getByRole('button', { name: 'Replace audio' })).toBeInTheDocument();
  expect(within(dialog).getByRole('textbox', { name: /Concern lines/ })).toHaveValue('anxiety | Calmer days');
  expect(within(dialog).getByText(/One a line: condition \| short line/)).toBeInTheDocument();
  // 3 sessions, the couple 3 and 6 sessions (in size order); not the single or the inactive 9
  // (koott-b keeps a couple pack's type on update, a089225, H68).
  const fields = within(dialog).getAllByRole('textbox', { name: /^Validity \(days\)/ });
  expect(fields).toHaveLength(3);
  expect(within(dialog).getByRole('textbox', { name: validity('3') })).toHaveValue('90');
  expect(within(dialog).getByRole('textbox', { name: /^Validity \(days\)\s*, Couple 3$/ })).toHaveValue('');
  expect(within(dialog).getByRole('textbox', { name: validity('6') })).toHaveValue('');
  expect(fields[0]).toBe(within(dialog).getByRole('textbox', { name: validity('3') }));
  expect(fields[1]).toBe(within(dialog).getByRole('textbox', { name: /, Couple 3$/ }));
  expect(within(dialog).queryByText(/can’t take a validity/)).not.toBeInTheDocument();
});

test('an unchanged save sends none of the new keys', async () => {
  const onSaved = jest.fn();
  const dialog = await open(onSaved);
  save(dialog);
  await waitFor(() => expect(mockApi.updatePsychologist).toHaveBeenCalledTimes(1));
  const body = mockApi.updatePsychologist.mock.calls[0][1];
  expect(body).not.toHaveProperty('voice_intro_url');
  expect(body).not.toHaveProperty('concern_lines');
  expect(body).not.toHaveProperty('packages');
  await waitFor(() => expect(onSaved).toHaveBeenCalled());
});

test('upload a new intro, change the lines and a validity: the PUT carries them', async () => {
  mockApi.uploadAudio.mockResolvedValue({ success: true, url: NEW_URL, bucket: 'therapist-voice', path: '9f1e.mp3' });
  const dialog = await open();
  fireEvent.change(fileInput(dialog), { target: { files: [audioFile()] } });
  await waitFor(() => expect(dialog.querySelector('audio')).toHaveAttribute('src', NEW_URL));
  expect(mockApi.uploadAudio).toHaveBeenCalledTimes(1);
  fireEvent.change(within(dialog).getByRole('textbox', { name: /Concern lines/ }), { target: { value: 'grief | Room for what you carry' } });
  fireEvent.change(within(dialog).getByRole('textbox', { name: validity('6') }), { target: { value: ' 180 ' } });
  save(dialog);
  await waitFor(() => expect(mockApi.updatePsychologist).toHaveBeenCalledTimes(1));
  const [id, body] = mockApi.updatePsychologist.mock.calls[0];
  expect(id).toBe('p1');
  expect(body.voice_intro_url).toBe(NEW_URL);
  expect(body.concern_lines).toBe('grief | Room for what you carry');
  expect(body.packages).toEqual([{ id: 'k6', name: '6 sessions', price: 8100, sessions: 6, validity_days: 180 }]);
});

test('Remove, empty lines and an emptied validity: empty values go (koott-b stores null)', async () => {
  const dialog = await open();
  fireEvent.click(within(dialog).getByRole('button', { name: 'Remove' }));
  expect(dialog.querySelector('audio')).toBeNull();
  expect(within(dialog).getByRole('button', { name: 'Choose audio' })).toBeInTheDocument();
  fireEvent.change(within(dialog).getByRole('textbox', { name: /Concern lines/ }), { target: { value: '' } });
  fireEvent.change(within(dialog).getByRole('textbox', { name: validity('3') }), { target: { value: '' } });
  save(dialog);
  await waitFor(() => expect(mockApi.updatePsychologist).toHaveBeenCalledTimes(1));
  const body = mockApi.updatePsychologist.mock.calls[0][1];
  expect(body.voice_intro_url).toBe('');
  expect(body.concern_lines).toBe('');
  expect(body.packages).toEqual([{ id: 'k3', name: '3 sessions', price: 4200, sessions: 3, validity_days: null }]);
});

// Story 5.8: the refusals of koott-b's PUT /admin/psychologists/:id (utils/therapistPlans.js, controllers/adminController.js).
test.each([
  [400, 'PRICE_NOT_A_NUMBER', 'The price must be in whole rupees, such as 1500. Nothing was saved.'],
  [400, 'PLAN_KIND_UNCLEAR', 'Is this plan for a couple or for one person? Please choose its type. Nothing was saved.'],
  [400, 'PLAN_KIND_CHANGED', 'A plan for a couple can’t become a plan for one person, or the other way round. Nothing was saved. Please add a new plan instead.'],
  [403, 'HIGHER_ROLE', 'This person has a login with a higher role than you may change. Please ask Admin or the superadmin. Saved before that: the plans.'],
  [409, 'PRICE_CHANGED', 'Someone else changed this price just now. Nothing was saved. Please reload the page.'],
  [409, 'PLAN_GONE', 'One of these plans is no longer there. Nothing was saved. Please reload the page.'],
  [500, 'PLANS_NOT_SAVED', 'The price and the plans could not be saved. Nothing was saved. Please try again.'],
  [500, 'PLANS_NOT_CERTAIN', 'It is not certain that the price and the plans were saved. Nothing else was saved. Please reload the page and look.'],
  [500, 'PLANS_NOT_READ', 'The plans could not be read, so nothing was saved. Please try again.'],
  [500, 'PASSWORD_NOT_SET', 'The details were saved, but the new password was not. The old password still works. Please try again.'],
  [503, 'DATABASE_UPDATE_NEEDED', 'The price and the plans can’t be saved yet, because an update of the database is missing. Nothing was saved. Please tell the technical team.'],
])('koott-b refuses with %i %s: its sentence shows and the form keeps what was typed', async (status, code, message) => {
  mockApi.updatePsychologist.mockRejectedValue(apiErrorFrom(status, { success: false, message, code }, null, 'x'));
  const onSaved = jest.fn();
  const dialog = await open(onSaved);
  const lines = within(dialog).getByRole('textbox', { name: /Concern lines/ });
  fireEvent.change(lines, { target: { value: 'grief | Room' } });
  fireEvent.change(within(dialog).getByRole('textbox', { name: validity('6') }), { target: { value: '180' } });
  save(dialog);
  expect(await within(dialog).findByText(message)).toBeInTheDocument();
  expect(lines).toHaveValue('grief | Room');
  expect(within(dialog).getByRole('textbox', { name: validity('6') })).toHaveValue('180');
  expect(within(dialog).getByRole('button', { name: 'Update profile' })).toBeEnabled();
  expect(onSaved).not.toHaveBeenCalled();
});

test('changed back after a refused save: it is sent again, since koott-b may have saved it', async () => {
  mockApi.updatePsychologist.mockRejectedValueOnce(new Error('The details were saved, but the new password was not.'));
  const dialog = await open();
  const email = within(dialog).getByRole('textbox', { name: /^Email/ });
  const lines = within(dialog).getByRole('textbox', { name: /Concern lines/ });
  const six = within(dialog).getByRole('textbox', { name: validity('6') });
  fireEvent.change(email, { target: { value: 'new@koott.in' } });
  fireEvent.change(lines, { target: { value: 'grief | Room' } });
  fireEvent.change(six, { target: { value: '180' } });
  save(dialog);
  await within(dialog).findByText(/^The details were saved/);
  fireEvent.change(email, { target: { value: 'p1@koott.in' } });
  fireEvent.change(lines, { target: { value: 'anxiety | Calmer days' } });
  fireEvent.change(six, { target: { value: '' } });
  save(dialog);
  await waitFor(() => expect(mockApi.updatePsychologist).toHaveBeenCalledTimes(2));
  expect(mockApi.updatePsychologist.mock.calls.map(([, body]) => body)).toEqual([
    { email: 'new@koott.in', concern_lines: 'grief | Room', packages: [{ id: 'k6', name: '6 sessions', price: 8100, sessions: 6, validity_days: 180 }] },
    { email: 'p1@koott.in', concern_lines: 'anxiety | Calmer days', packages: [{ id: 'k6', name: '6 sessions', price: 8100, sessions: 6, validity_days: null }] },
  ]);
});

test('the upload refuses other types and files over 10 MB in koott-b’s words, before any call', async () => {
  const dialog = await open();
  fireEvent.change(fileInput(dialog), { target: { files: [audioFile('audio/wav', 1000, 'intro.wav')] } });
  expect(await within(dialog).findByText('Upload an MP3, M4A, AAC, OGG or WebM audio file.')).toBeInTheDocument();
  fireEvent.change(fileInput(dialog), { target: { files: [audioFile('audio/mp4', 10 * 1024 * 1024 + 1, 'long.m4a')] } });
  expect(await within(dialog).findByText('Audio files can be up to 10 MB.')).toBeInTheDocument();
  expect(mockApi.uploadAudio).not.toHaveBeenCalled();
  expect(fileInput(dialog).getAttribute('accept')).toContain('audio/x-m4a');
});

test('koott-b’s refusal shows under the field and the saved intro stays', async () => {
  mockApi.uploadAudio.mockRejectedValue(new ApiError('Upload an MP3, M4A, AAC, OGG or WebM audio file.', { status: 400, code: 'UNSUPPORTED_FILE_TYPE' }));
  const dialog = await open();
  fireEvent.change(fileInput(dialog), { target: { files: [audioFile('audio/ogg', 2000, 'not-really.ogg')] } });
  expect(await within(dialog).findByText('Upload an MP3, M4A, AAC, OGG or WebM audio file.')).toBeInTheDocument();
  expect(dialog.querySelector('audio')).toHaveAttribute('src', SAVED_URL);
  save(dialog);
  await waitFor(() => expect(mockApi.updatePsychologist).toHaveBeenCalledTimes(1));
  expect(mockApi.updatePsychologist.mock.calls[0][1]).not.toHaveProperty('voice_intro_url');
});

test('a validity outside 1–730 or not a whole number is refused before saving', async () => {
  const dialog = await open();
  const six = within(dialog).getByRole('textbox', { name: validity('6') });
  for (const bad of ['abc', '0', '731', '1.5']) {
    fireEvent.change(six, { target: { value: bad } });
    save(dialog);
    expect(await within(dialog).findByText('Validity must be a whole number of days from 1 to 730, or empty.')).toBeInTheDocument();
  }
  expect(mockApi.updatePsychologist).not.toHaveBeenCalled();
});

test('koott-b’s 400 INVALID_THERAPIST_FIELD shows on its field and the form stays open', async () => {
  const onSaved = jest.fn();
  mockApi.updatePsychologist.mockRejectedValueOnce(new ApiError('Concern lines must be text.', {
    status: 400, code: 'INVALID_THERAPIST_FIELD', body: { success: false, code: 'INVALID_THERAPIST_FIELD', field: 'concern_lines', message: 'Concern lines must be text.' },
  }));
  mockApi.updatePsychologist.mockRejectedValueOnce(new ApiError('Validity must be a whole number of days from 1 to 730, or empty.', {
    status: 400, code: 'INVALID_THERAPIST_FIELD', body: { field: 'validity_days' },
  }));
  const dialog = await open(onSaved);
  fireEvent.change(within(dialog).getByRole('textbox', { name: /Concern lines/ }), { target: { value: 'anxiety | Less worry' } });
  save(dialog);
  expect(await within(dialog).findByText('Concern lines must be text.')).toBeInTheDocument();
  fireEvent.change(within(dialog).getByRole('textbox', { name: validity('6') }), { target: { value: '30' } });
  save(dialog);
  const six = within(dialog).getByRole('textbox', { name: validity('6') });
  await waitFor(() => expect(six).toHaveAttribute('aria-invalid', 'true'));
  expect(onSaved).not.toHaveBeenCalled();
  expect(screen.getByRole('dialog', { name: 'Edit profile' })).toBeInTheDocument();
});

test('when the stored row or the packages don’t load, those parts are neither shown nor sent', async () => {
  mockApi.getPsychologists.mockRejectedValue(new Error('down'));
  mockApi.getPsychologistPackages.mockRejectedValue(new Error('down'));
  render(<TherapistProfileForm isOpen onClose={() => {}} row={ROW} onSaved={() => {}} />);
  const dialog = await screen.findByRole('dialog', { name: 'Edit profile' });
  expect(await within(dialog).findByText(/Couldn’t load the voice intro and concern lines/)).toBeInTheDocument();
  expect(within(dialog).getByText(/Couldn’t load the packages/)).toBeInTheDocument();
  save(dialog);
  await waitFor(() => expect(mockApi.updatePsychologist).toHaveBeenCalledTimes(1));
  const body = mockApi.updatePsychologist.mock.calls[0][1];
  expect(Object.keys(body)).not.toEqual(expect.arrayContaining(['voice_intro_url']));
  expect(body).not.toHaveProperty('concern_lines');
  expect(body).not.toHaveProperty('packages');
});

describe('profileForm helpers', () => {
  test('a database without 0048 (no voice_intro_url column): no voice or lines part', () => {
    const v = profileFormValues(ROW.summary, { raw: { id: 'p1' }, packages: [] });
    expect(v.extras).toEqual({ profile: false, packages: true });
    expect(profileBody({ ...v, voice_intro: { url: NEW_URL } }, { linked: true })).not.toHaveProperty('voice_intro_url');
  });

  test('no extras for Link profile: the body is as before', () => {
    const v = profileFormValues(ROW.summary);
    expect(Object.keys(profileBody(v, { linked: false })).sort()).toEqual(
      ['area_of_expertise', 'card_intro', 'description', 'designation', 'email', 'experience_years', 'first_name', 'last_name', 'phone'],
    );
  });

  test('validityPackages keeps every active pack of more than one session with a name and price', () => {
    const rows = validityPackages([
      ...PACKAGES,
      { id: 'odd', package_type: 'package', session_count: 3, price: 100, name: 'Odd', is_active: true },
      { id: 'p30', package_type: 'psychiatry_15_package_3', session_count: 3, price: 100, name: 'Psy', is_active: true },
      { id: 'noname', package_type: 'package_4', session_count: 4, price: 100, name: '', is_active: true },
      { id: 'free', package_type: 'package_4', session_count: 4, price: 0, name: 'Free 4', is_active: true },
    ]);
    // Size order, stored order within a size; not the single, the inactive 9, or a pack koott-b would skip.
    expect(rows.map((p) => p.id)).toEqual(['k3', 'kc', 'odd', 'p30', 'k6']);
  });

  test('a couple pack’s validity goes in the PUT with its stored name, price and size', async () => {
    const dialog = await open();
    fireEvent.change(within(dialog).getByRole('textbox', { name: /, Couple 3$/ }), { target: { value: '60' } });
    save(dialog);
    await waitFor(() => expect(mockApi.updatePsychologist).toHaveBeenCalledTimes(1));
    const body = mockApi.updatePsychologist.mock.calls[0][1];
    expect(body.packages).toEqual([{ id: 'kc', name: 'Couple 3', price: 7000, sessions: 3, validity_days: 60 }]);
  });

  test('concern lines over 5000 characters are refused in koott-b’s words', () => {
    const v = profileFormValues(ROW.summary, { raw: RAW, packages: [] });
    expect(validateProfile({ ...v, concern_lines: 'x'.repeat(5001) }).concern_lines).toBe('Concern lines can be up to 5000 characters.');
    expect(validateProfile({ ...v, concern_lines: 'x'.repeat(5000) }).concern_lines).toBeUndefined();
  });
});
