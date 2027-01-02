/** @jest-environment jsdom */
// HR and Admin keep the concerns and the sub-concerns under each.
import { fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import '@testing-library/jest-dom';

globalThis.ResizeObserver ??= class { observe() {} unobserve() {} disconnect() {} };
globalThis.IntersectionObserver ??= class { observe() {} unobserve() {} disconnect() {} };
globalThis.CSS ??= { escape: (s) => String(s) };
const mockToast = Object.assign(jest.fn(), { success: jest.fn(), error: jest.fn(), info: jest.fn() });
jest.mock('../../../board/base/toast/toast.tsx', () => ({ get toast() { return mockToast; }, Toaster: () => null }));
const mockApi = { getTagOptions: jest.fn(), saveTagOption: jest.fn() };
jest.mock('../../../../lib/api/staff', () => ({ adminApi: new Proxy({}, { get: (_t, k) => (...a) => mockApi[k](...a) }) }));
jest.mock('next/navigation', () => ({ useSearchParams: () => new URLSearchParams(window.location.search), usePathname: () => '/hr/concerns' }));

import ConcernsPage from '../ConcernsPage';
import { bodyOf, clearConcernsCache, errorsOf, wordsOf } from '../concernsData';

const LIST = [
  { value: 'anxiety-disorders', label: 'Anxiety disorders', sortOrder: 10, isActive: true, conditions: ['anxiety'], keywords: ['Social anxiety'] },
  { value: 'ocd', label: 'OCD', sortOrder: 150, isActive: false, conditions: ['ocd'], keywords: [] },
];
beforeEach(() => {
  clearConcernsCache();
  mockApi.getTagOptions.mockReset().mockResolvedValue({ data: { tags: { expertise: LIST } } });
  mockApi.saveTagOption.mockReset().mockResolvedValue({ success: true });
});

test('a sub-concern is added to a concern, which keeps its place and its value', async () => {
  render(<ConcernsPage />);
  fireEvent.click((await screen.findAllByRole('button', { name: /^Edit/ }))[0]);
  const dialog = await screen.findByRole('dialog');
  const words = within(dialog).getByLabelText(/Sub-concerns/);
  expect(words).toHaveValue('Social anxiety');
  fireEvent.change(words, { target: { value: 'Social anxiety\n Family  anxiety \nsocial anxiety' } });
  fireEvent.click(within(dialog).getByRole('button', { name: 'Save changes' }));
  await waitFor(() => expect(mockApi.saveTagOption).toHaveBeenCalledWith({
    kind: 'expertise', value: 'anxiety-disorders', label: 'Anxiety disorders', isActive: true, keywords: ['Social anxiety', 'Family anxiety'], sortOrder: 10,
  }));
  await waitFor(() => expect(mockApi.getTagOptions).toHaveBeenCalledTimes(2));
});

test('a new one comes last, and never over another one', () => {
  expect(bodyOf({ label: ' Exam fear ', keywords: '', isActive: true }, null, LIST)).toEqual({ kind: 'expertise', value: 'exam-fear', label: 'Exam fear', isActive: true, keywords: [], sortOrder: 160 });
  expect(bodyOf({ label: 'O.C.D', keywords: '', isActive: true }, null, [...LIST, { value: 'o-c-d', label: 'x' }]).value).toBe('o-c-d-2');
  expect(errorsOf({ label: 'ocd', keywords: '' }, null, LIST).label).toMatch(/already/);
  expect(errorsOf({ label: 'ocd', keywords: '' }, LIST[1], LIST).label).toBeNull();
  expect(errorsOf({ label: ' ', keywords: 'x'.repeat(61) }, null, LIST)).toEqual({ label: 'Enter a name.', keywords: expect.stringMatching(/60 characters/) });
  expect(wordsOf('a, b\n\nA')).toEqual(['a', 'b']);
});
