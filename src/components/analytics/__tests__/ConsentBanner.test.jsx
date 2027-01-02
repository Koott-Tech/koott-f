/** @jest-environment jsdom */
// Story 6.2: the banner opens on arrival and stays until a choice, no is as easy as yes,
// the footer link opens it with the present choices, and it steps aside for a sheet.
import '@testing-library/jest-dom';
import { act, render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { getConsent, isPlaceKnown, openConsentSettings, setConsent } from '@/analytics';
import { SiteFooterView } from '@/components/site/SiteFooter';
import { holdOverlay, resetOverlays } from '@/lib/openOverlays';
import ConsentBanner from '../ConsentBanner';

let mockPath = '/';
jest.mock('next/navigation', () => ({ ...jest.requireActual('next/navigation'), usePathname: () => mockPath }));
const mockRecord = jest.fn(() => Promise.resolve());
jest.mock('../../../lib/api/client', () => ({
  analyticsApi: { consent: (...a) => mockRecord(...a), events: () => Promise.resolve(), beacon: () => true },
}));

const banner = () => screen.queryByRole('dialog', { name: 'Cookie choices' });
const button = (name) => screen.getByRole('button', { name });
const box = (name) => screen.getByRole('checkbox', { name });
const store = (choice) => localStorage.setItem('koott_consent', JSON.stringify({ at: 1, version: 'v2', ...choice }));
const saved = () => { const { analytics, advertising } = getConsent(); return { analytics, advertising }; };

beforeAll(() => {
  global.ResizeObserver = class { observe() {} disconnect() {} };
  global.fetch = jest.fn(() => Promise.resolve({ ok: false }));
});

// First in the file: the country is asked for once per page load.
test('it waits for the country of the visit, and asks when nobody can tell it', async () => {
  let answer;
  global.fetch.mockReturnValueOnce(new Promise((r) => { answer = r; }));
  render(<ConsentBanner />);
  expect(banner()).toBeNull();
  await act(async () => answer({ ok: false }));
  expect(isPlaceKnown()).toBe(true);
  expect(banner()).toBeVisible();
});

beforeEach(() => { mockPath = '/'; localStorage.clear(); mockRecord.mockClear(); act(() => resetOverlays()); });

test('on arrival: open, nothing saved; Escape, scrolling and another page are no choice', async () => {
  const { rerender } = render(<ConsentBanner />);
  expect(banner()).toBeVisible();
  await userEvent.keyboard('{Escape}');
  act(() => { window.dispatchEvent(new Event('scroll')); });
  mockPath = '/faq';
  rerender(<ConsentBanner />);
  expect(banner()).toBeVisible();
  expect(localStorage).toHaveLength(0);
  expect(mockRecord).not.toHaveBeenCalled();
});

test('the words are the ones it always had', () => {
  render(<ConsentBanner />);
  expect(banner()).toHaveTextContent('Your privacyKoott uses cookies to keep the site working and, with your permission, to understand which pages help people find a therapist. We never share what you read or write about your wellbeing with advertisers. Privacy policyAccept allOnly necessaryChoose');
  expect(screen.getByRole('link', { name: 'Privacy policy' })).toHaveAttribute('href', '/privacy-policy');
});

test.each(['/admin', '/marketing/ads', '/psychologist', '/hr', '/operations/clients', '/staff', '/staff-login', '/tasks/open'])('never in a staff area: %s', (path) => {
  mockPath = path;
  render(<ConsentBanner />);
  expect(banner()).toBeNull();
});

test('a stored v2 choice is not asked again; a stored v1 is', () => {
  store({ analytics: false, advertising: false });
  const { unmount } = render(<ConsentBanner />);
  expect(banner()).toBeNull();
  unmount();
  store({ analytics: true, advertising: false, version: 'v1' });
  render(<ConsentBanner />);
  expect(banner()).toBeVisible();
});

test.each([
  ['Only necessary', { analytics: false, advertising: false }],
  ['Accept all', { analytics: true, advertising: true }],
])('"%s": one tap, saved and recorded, and it is gone', async (name, choice) => {
  render(<ConsentBanner />);
  expect(button('Only necessary').className).toBe(button('Accept all').className); // one kind, one size
  await userEvent.click(button(name));
  expect(banner()).toBeNull();
  expect(saved()).toEqual(choice);
  expect(mockRecord).toHaveBeenCalledTimes(1);
  expect(mockRecord.mock.calls[0][0]).toMatchObject({ ...choice, version: 'v2', source: 'banner' });
});

test('"Choose": both start unticked, and what is ticked is saved, from the banner', async () => {
  render(<ConsentBanner />);
  await userEvent.click(button('Choose'));
  expect(banner()).toHaveFocus();
  expect(box(/^Necessary — sign-in, booking and payment\. Always on\.$/)).toBeChecked();
  expect(box(/^Necessary/)).toBeDisabled();
  expect(box(/^Analytics — how the site is used, measured by Koott\.$/)).not.toBeChecked();
  expect(box(/^Advertising — lets ad platforms know an ad led to a booking\.$/)).not.toBeChecked();
  await userEvent.click(box(/^Analytics/));
  await userEvent.click(button('Save choices'));
  expect(saved()).toEqual({ analytics: true, advertising: false });
  expect(mockRecord.mock.calls[0][0]).toMatchObject({ source: 'banner' });
});

test('"Cookie settings" in the footer: the present choices, saved from settings, and focus back on the link', async () => {
  store({ analytics: true, advertising: true });
  render(<><ConsentBanner /><SiteFooterView /></>);
  await userEvent.click(button('Cookie settings'));
  expect(box(/^Analytics/)).toBeChecked();
  expect(box(/^Advertising/)).toBeChecked();
  await userEvent.click(box(/^Advertising/));
  await userEvent.click(button('Save choices'));
  expect(saved()).toEqual({ analytics: true, advertising: false });
  expect(mockRecord.mock.calls[0][0]).toMatchObject({ source: 'settings' });
  expect(banner()).toBeNull();
  expect(button('Cookie settings')).toHaveFocus();
});

test('a sheet, menu or dialog opens: it steps aside and comes back as it was, with nothing chosen', async () => {
  render(<ConsentBanner />);
  await userEvent.click(button('Choose'));
  await userEvent.click(box(/^Analytics/));
  let release;
  act(() => { release = holdOverlay('sheet'); });
  expect(banner()).toHaveAttribute('data-aside');
  act(() => release());
  expect(banner()).not.toHaveAttribute('data-aside');
  expect(box(/^Analytics/)).toBeChecked();
  expect(getConsent()).toBeNull();
});

test('chosen in another tab: it closes here too', async () => {
  render(<ConsentBanner />);
  store({ analytics: false, advertising: false });
  act(() => { window.dispatchEvent(new StorageEvent('storage', { key: 'koott_consent' })); });
  await waitFor(() => expect(banner()).toBeNull());
});

test('the link before any choice opens "Choose" with nothing ticked', () => {
  render(<ConsentBanner />);
  act(() => openConsentSettings());
  expect(box(/^Analytics/)).not.toBeChecked();
  act(() => { setConsent({ analytics: false, advertising: false }); });
  expect(banner()).toBeVisible(); // opened by hand: it stays until it is saved
});
