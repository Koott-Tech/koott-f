/** @jest-environment jsdom */
// One movement from the card to the profile (lib/profileOpening): the page changes
// only when the slide is over, the sheet goes only when the page is there, and Back
// works at every point in between.
import { act, fireEvent, render, screen } from '@testing-library/react';
import '@testing-library/jest-dom';
import { endOpening, getOpening, startOpening } from '@/lib/profileOpening';
import ProfileOpening from '../ProfileOpening';

let mockPath = '/book-malayali-psychologists';
const mockRouter = { push: jest.fn(), replace: jest.fn(), back: jest.fn(), prefetch: jest.fn() };
jest.mock('next/navigation', () => ({ usePathname: () => mockPath, useRouter: () => mockRouter }));

const HREF = '/service-page/meera-nair';
const sheet = () => document.querySelector('[data-profile-sheet]');
let view;

beforeEach(() => {
  jest.useFakeTimers();
  jest.clearAllMocks();
  mockPath = '/book-malayali-psychologists';
  window.history.replaceState(null, '', mockPath);
  view = render(<ProfileOpening />);
  act(() => startOpening({ href: HREF, preview: { id: 't1' }, content: <button type="button" data-opening-back="">Go back</button> }));
});
afterEach(() => { act(() => endOpening()); jest.useRealTimers(); });

const painted = () => act(() => { jest.advanceTimersByTime(200); });
const slideOver = () => { if (!sheet().hasAttribute('data-painted')) painted(); act(() => { fireEvent.animationEnd(sheet()); }); };
const arrive = (path) => act(() => { mockPath = path; view.rerender(<ProfileOpening />); });

it('fetches the page on the tap, and changes to it once, when the slide is over', () => {
  expect(mockRouter.prefetch).toHaveBeenCalledWith(HREF);
  expect(mockRouter.push).not.toHaveBeenCalled();
  slideOver();
  act(() => { jest.advanceTimersByTime(1000); }); // the clock behind animationend
  expect(mockRouter.push).toHaveBeenCalledTimes(1);
  expect(mockRouter.push).toHaveBeenCalledWith(HREF);
  expect(sheet()).toHaveAttribute('data-profile-sheet', 'in');
});

it('starts to slide only once it has been painted', () => {
  expect(sheet()).not.toHaveAttribute('data-painted');
  painted();
  expect(sheet()).toHaveAttribute('data-painted');
});

it('changes the page even when animationend never comes', () => {
  painted();
  act(() => { jest.advanceTimersByTime(1000); });
  expect(mockRouter.push).toHaveBeenCalledTimes(1);
});

it('lets the profile through once it is there, then goes', () => {
  slideOver();
  arrive(HREF);
  act(() => { jest.advanceTimersByTime(50); });
  expect(sheet()).toHaveAttribute('data-profile-sheet', 'out');
  slideOver();
  expect(sheet()).toBeNull();
});

it('Back during the slide returns to the list without opening the page', () => {
  painted();
  fireEvent.click(screen.getByText('Go back'));
  expect(sheet()).toHaveAttribute('data-profile-sheet', 'close');
  act(() => { jest.advanceTimersByTime(1000); });
  expect(sheet()).toBeNull();
  expect(mockRouter.push).not.toHaveBeenCalled();
});

it('Back while the page is loading calls the move off', () => {
  slideOver();
  fireEvent.click(screen.getByText('Go back'));
  expect(mockRouter.replace).toHaveBeenCalledWith('/book-malayali-psychologists', { scroll: false });
  expect(sheet()).toHaveAttribute('data-profile-sheet', 'close');
});

it('never outstays its limit', () => {
  slideOver();
  act(() => { jest.advanceTimersByTime(20000); });
  expect(getOpening()).toBeNull();
});
