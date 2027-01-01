/** @jest-environment jsdom */
import '@testing-library/jest-dom';
import { act, fireEvent, render, screen } from '@testing-library/react';
import { CANCEL_WINDOW_HOURS } from '@/lib/policy';
import PromiseCarousel from '../PromiseCarousel';
import GlassIcon, { GLASS_ICONS } from '../GlassIcon';
import { PROMISE_TURN_MS, SERVICES } from '../homeContent';
import fs from 'node:fs';
import path from 'node:path';

let moves;
const size = (name, px) => Object.defineProperty(HTMLElement.prototype, name, { configurable: true, get: () => px });
beforeEach(() => {
  jest.useFakeTimers();
  moves = jest.fn();
  Element.prototype.scrollTo = moves;
  size('scrollWidth', 718);
  size('clientWidth', 402);
});
afterEach(() => {
  jest.useRealTimers();
  delete Element.prototype.scrollTo;
  delete HTMLElement.prototype.scrollWidth;
  delete HTMLElement.prototype.clientWidth;
  delete window.matchMedia;
});
const wait = () => act(() => { jest.advanceTimersByTime(PROMISE_TURN_MS); });

test('privacy, then the refund with the policy’s hours; the next one after 5 s', () => {
  render(<PromiseCarousel />);
  const cards = screen.getAllByRole('listitem');
  expect(cards).toHaveLength(2);
  expect(cards[0]).toHaveTextContent('Private, always');
  expect(cards[1]).toHaveTextContent(`Cancel up to ${CANCEL_WINDOW_HOURS} hours before.`);
  expect(moves).not.toHaveBeenCalled();
  wait();
  expect(moves).toHaveBeenCalledTimes(1);
});

test('a touch stops them for good', () => {
  render(<PromiseCarousel />);
  fireEvent.pointerDown(screen.getByRole('list'));
  wait();
  wait();
  expect(moves).not.toHaveBeenCalled();
});

test('with reduced motion they wait for the hand', () => {
  window.matchMedia = () => ({ matches: true, addEventListener() {}, removeEventListener() {} });
  render(<PromiseCarousel />);
  wait();
  expect(moves).not.toHaveBeenCalled();
});

test('every service has its glass icon, and every glass icon its file', () => {
  SERVICES.forEach((svc) => expect(GLASS_ICONS).toContain(svc.icon));
  GLASS_ICONS.forEach((name) => {
    const { container, unmount } = render(<GlassIcon name={name} />);
    const src = container.querySelector('img').getAttribute('src');
    expect(fs.existsSync(path.join(process.cwd(), 'public', src))).toBe(true);
    unmount();
  });
});
