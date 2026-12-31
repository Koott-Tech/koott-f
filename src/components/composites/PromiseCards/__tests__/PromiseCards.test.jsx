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

test('three promises, with the therapist named; the next one after 5 s', () => {
  render(<PromiseCards firstName="Irene" />);
  expect(screen.getAllByRole('listitem')).toHaveLength(3);
  expect(screen.getByText('Only you and Irene')).toBeInTheDocument();
  expect(moves).not.toHaveBeenCalled();
  wait();
  expect(moves).toHaveBeenCalledTimes(1);
});

test('a touch stops them', () => {
  render(<PromiseCards firstName="Irene" />);
  fireEvent.pointerDown(screen.getByRole('list'));
  wait();
  expect(moves).not.toHaveBeenCalled();
});
