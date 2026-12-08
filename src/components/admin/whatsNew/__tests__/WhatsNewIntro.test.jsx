/** @jest-environment jsdom */
import { act, fireEvent, render, screen } from '@testing-library/react';
import '@testing-library/jest-dom';

let mockPath = '/admin';
jest.mock('next/navigation', () => ({ useRouter: () => ({ push: jest.fn() }), usePathname: () => mockPath }));

import TourProvider from '@/components/admin/tour/TourProvider';
import { hasSeenIntro } from '@/components/admin/tour/tours';
import WhatsNewIntro, { FLY_MS } from '@/components/admin/whatsNew/WhatsNewIntro';

beforeEach(() => {
  jest.useFakeTimers();
  window.localStorage.clear();
  mockPath = '/admin';
  window.matchMedia = jest.fn().mockReturnValue({ matches: false });
});
afterEach(() => jest.useRealTimers());

const renderIntro = () =>
  render(
    <TourProvider>
      <button type="button" data-tour="whats-new">What’s new</button>
      <WhatsNewIntro />
    </TourProvider>,
  );

test('first visit: the intro, then Got it flies to the button, then OK ends it for good', () => {
  const { unmount } = renderIntro();
  expect(screen.getByRole('dialog', { name: 'The admin has a new look' })).toBeInTheDocument();
  expect(screen.getByRole('button', { name: 'Got it' })).toHaveFocus();

  fireEvent.click(screen.getByRole('button', { name: 'Got it' }));
  act(() => { jest.advanceTimersByTime(FLY_MS); });
  // jsdom lays nothing out, so the button has no box: the note shows in the middle.
  expect(screen.getByRole('dialog', { name: 'Find everything that changed here' })).toBeInTheDocument();
  expect(screen.getByRole('button', { name: 'OK' })).toHaveFocus();
  fireEvent.click(screen.getByRole('button', { name: 'OK' }));
  expect(screen.queryByTestId('whats-new-intro')).toBeNull();
  expect(hasSeenIntro()).toBe(true);

  unmount();
  renderIntro();
  expect(screen.queryByTestId('whats-new-intro')).toBeNull();
});

test('Take the tour ends the intro and starts the Getting around tour', () => {
  renderIntro();
  fireEvent.click(screen.getByRole('button', { name: 'Take the 1-minute tour' }));
  expect(hasSeenIntro()).toBe(true);
  act(() => { jest.advanceTimersByTime(100); });
  expect(screen.getByRole('dialog', { name: 'Welcome to the new admin' })).toBeInTheDocument();
  expect(screen.queryByTestId('whats-new-intro')).toBeNull();
});

test('not shown on the guide itself, which counts as seen', () => {
  mockPath = '/admin/whats-new';
  renderIntro();
  expect(screen.queryByTestId('whats-new-intro')).toBeNull();
  expect(hasSeenIntro()).toBe(true);
});
