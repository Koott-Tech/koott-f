/** @jest-environment jsdom */
import { act, fireEvent, render, screen } from '@testing-library/react';
import '@testing-library/jest-dom';

const mockPush = jest.fn();
let mockPath = '/admin';
jest.mock('next/navigation', () => ({
  useRouter: () => ({ push: mockPush }),
  usePathname: () => mockPath,
}));

import TourProvider, { placeCard, useTour } from '@/components/admin/tour/TourProvider';
import { TOURS, hasSeenWhatsNew, isTourDone } from '@/components/admin/tour/tours';
import WhatsNewPage, { SECTIONS } from '@/components/admin/whatsNew/WhatsNewPage';

beforeEach(() => {
  jest.useFakeTimers();
  window.localStorage.clear();
  mockPush.mockReset();
  mockPath = '/admin';
});
afterEach(() => jest.useRealTimers());

const view = { width: 1280, height: 800 };
const card = { width: 340, height: 200 };

test('placeCard: under the target, else above, else centred', () => {
  expect(placeCard({ top: 100, bottom: 140, left: 100, right: 200, width: 100, height: 40 }, card, view)).toEqual({ top: 152, left: 8 });
  expect(placeCard({ top: 700, bottom: 760, left: 600, right: 700, width: 100, height: 60 }, card, view).top).toBe(700 - 12 - 200);
  expect(placeCard(null, card, view)).toEqual({ top: 300, left: 470 });
});

test('every "Show me" in the guide points at a real tour step', () => {
  for (const section of SECTIONS) {
    for (const item of section.items) {
      if (!item.tour) continue;
      expect(TOURS[item.tour]).toBeDefined();
      expect(TOURS[item.tour].steps[item.step ?? 0]).toBeDefined();
    }
  }
});

function Starter({ id, step }) {
  const { start } = useTour();
  return <button type="button" onClick={() => start(id, step)}>start</button>;
}

test('a tour steps through with Next / Back / arrow keys, then marks itself done', () => {
  render(
    <TourProvider>
      <aside data-tour="sidebar">menu</aside>
      <Starter id="getting-around" />
    </TourProvider>,
  );
  fireEvent.click(screen.getByText('start'));
  act(() => { jest.advanceTimersByTime(100); });
  const dialog = screen.getByRole('dialog', { name: 'Welcome to the new admin' });
  expect(dialog).toHaveTextContent('Step 1 of 8');
  expect(screen.getByRole('button', { name: 'Next' })).toHaveFocus();

  fireEvent.click(screen.getByRole('button', { name: 'Next' }));
  act(() => { jest.advanceTimersByTime(100); });
  // jsdom lays nothing out, so the target isn't "visible": the step waits, then shows centred.
  act(() => { jest.advanceTimersByTime(4500); });
  expect(screen.getByRole('dialog', { name: 'The side menu, grouped by job' })).toBeInTheDocument();

  fireEvent.keyDown(document, { key: 'ArrowLeft' });
  act(() => { jest.advanceTimersByTime(100); });
  expect(screen.getByRole('dialog', { name: 'Welcome to the new admin' })).toBeInTheDocument();

  fireEvent.keyDown(document, { key: 'Escape' });
  expect(screen.queryByRole('dialog')).toBeNull();
  expect(isTourDone('getting-around')).toBe(false);
  expect(hasSeenWhatsNew()).toBe(true);
});

test('a step on another page goes there first', () => {
  render(
    <TourProvider>
      <Starter id="bookings" />
    </TourProvider>,
  );
  fireEvent.click(screen.getByText('start'));
  expect(mockPush).toHaveBeenCalledWith('/admin/bookings');
  expect(screen.queryByRole('dialog')).toBeNull();
});

test('the last step says Done and marks the tour done', () => {
  mockPath = '/admin/bookings';
  const last = TOURS.bookings.steps.length - 1;
  render(
    <TourProvider>
      <Starter id="bookings" step={last} />
    </TourProvider>,
  );
  fireEvent.click(screen.getByText('start'));
  act(() => { jest.advanceTimersByTime(100); });
  fireEvent.click(screen.getByRole('button', { name: 'Done' }));
  expect(screen.queryByRole('dialog')).toBeNull();
  expect(isTourDone('bookings')).toBe(true);
});

test('the guide marks What’s new as seen and "Show me" starts the tour at its step', () => {
  mockPath = '/admin/bookings';
  render(
    <TourProvider>
      <WhatsNewPage />
    </TourProvider>,
  );
  expect(hasSeenWhatsNew()).toBe(true);
  expect(screen.getAllByRole('button', { name: 'Start the tour' })).toHaveLength(Object.keys(TOURS).length);
  const item = screen.getByRole('heading', { name: 'No “Are you sure?” before No-show and On hold' }).closest('li');
  fireEvent.click(item.querySelector('button'));
  act(() => { jest.advanceTimersByTime(100); });
  expect(screen.getByRole('dialog', { name: 'Undo instead of “Are you sure?”' })).toBeInTheDocument();
});
