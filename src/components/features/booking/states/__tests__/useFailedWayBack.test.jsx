/** @jest-environment jsdom */
/**
 * Story 4.3, requirement 3 (EX-5, EX-13; 3.11's focus rules): Esc closes the Failed
 * state (only while it shows and no sheet is open); focus moves to the Failed
 * heading when it opens and to Review's heading when it closes.
 */
import { useRef } from 'react';
import { act, fireEvent, render } from '@testing-library/react';
import { sheetManager } from '@/components/primitives/Sheet/sheetManager';
import { useFailedWayBack } from '../useFailedWayBack';

function Flow({ failed, onClose }) {
  const failedHeading = useRef(null);
  const reviewHeading = useRef(null);
  useFailedWayBack({ failed, onClose, failedHeadingRef: failedHeading, reviewHeadingRef: reviewHeading });
  return failed
    ? <h1 ref={failedHeading} tabIndex={-1}>Payment didn’t go through</h1>
    : <><button type="button">Elsewhere</button><h1 ref={reviewHeading} tabIndex={-1}>Review and pay</h1></>;
}

afterEach(() => { sheetManager.closeAll(); });

test('opening moves focus to the Failed heading; closing to Review\'s', () => {
  const onClose = jest.fn();
  const { rerender, getByRole } = render(<Flow failed={false} onClose={onClose} />);
  getByRole('button', { name: 'Elsewhere' }).focus();
  rerender(<Flow failed onClose={onClose} />);
  expect(document.activeElement).toBe(getByRole('heading', { name: 'Payment didn’t go through' }));
  rerender(<Flow failed={false} onClose={onClose} />);
  expect(document.activeElement).toBe(getByRole('heading', { name: 'Review and pay' }));
});

test('Review shown first (no failure yet): focus is left alone', () => {
  const { getByRole } = render(<Flow failed={false} onClose={() => {}} />);
  getByRole('button', { name: 'Elsewhere' }).focus();
  expect(document.activeElement).toBe(getByRole('button', { name: 'Elsewhere' }));
});

test('Esc closes the Failed state', () => {
  const onClose = jest.fn();
  render(<Flow failed onClose={onClose} />);
  fireEvent.keyDown(document, { key: 'Escape' });
  expect(onClose).toHaveBeenCalledTimes(1);
});

test('Esc does nothing when the Failed state is not up', () => {
  const onClose = jest.fn();
  render(<Flow failed={false} onClose={onClose} />);
  fireEvent.keyDown(document, { key: 'Escape' });
  expect(onClose).not.toHaveBeenCalled();
});

test('Esc with a sheet open is the sheet\'s (EX-5), not the Failed state\'s', () => {
  const onClose = jest.fn();
  render(<Flow failed onClose={onClose} />);
  act(() => { sheetManager.open('some-sheet', () => {}); });
  fireEvent.keyDown(document, { key: 'Escape' });
  expect(onClose).not.toHaveBeenCalled();
});

test('an Esc something else already handled is left alone; other keys too', () => {
  const onClose = jest.fn();
  render(<Flow failed onClose={onClose} />);
  const e = new KeyboardEvent('keydown', { key: 'Escape', bubbles: true, cancelable: true });
  e.preventDefault();
  document.dispatchEvent(e);
  fireEvent.keyDown(document, { key: 'Enter' });
  expect(onClose).not.toHaveBeenCalled();
});
