/** @jest-environment jsdom */
import '@testing-library/jest-dom';
import { act, fireEvent, render, screen } from '@testing-library/react';
import { PROMISE_MS, PromiseCards } from '../PromiseCards';

let moves;
beforeEach(() => {
  jest.useFakeTimers();
  moves = jest.fn();
  Element.prototype.scrollTo = moves;
});
afterEach(() => { jest.useRealTimers(); delete Element.prototype.scrollTo; });
const wait = () => act(() => { jest.advanceTimersByTime(PROMISE_MS); });

test('two promises; the next one after 5 s', () => {
  render(<PromiseCards />);
  expect(screen.getAllByRole('listitem')).toHaveLength(2);
  expect(screen.getByText('What you share stays with your therapist.')).toBeInTheDocument();
  expect(moves).not.toHaveBeenCalled();
  wait();
  expect(moves).toHaveBeenCalledTimes(1);
});

test('a touch stops them', () => {
  render(<PromiseCards />);
  fireEvent.pointerDown(screen.getByRole('list'));
  wait();
  expect(moves).not.toHaveBeenCalled();
});
