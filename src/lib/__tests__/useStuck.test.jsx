/** @jest-environment jsdom */
import '@testing-library/jest-dom';
import { render } from '@testing-library/react';
import { useRef } from 'react';
import { isStuckEntry, stickyLine, useStuck } from '../useStuck';

// D7a (MO2 gap 8): a sentinel before a sticky element; data-stuck once the
// sentinel has gone above the element's sticky line.

test('stuck only when the sentinel has left above the line', () => {
  expect(isStuckEntry({ isIntersecting: false, boundingClientRect: { top: 40 } }, 72)).toBe(true);
  expect(isStuckEntry({ isIntersecting: true, boundingClientRect: { top: 80 } }, 72)).toBe(false);
  // Below the screen: out of view, but not stuck.
  expect(isStuckEntry({ isIntersecting: false, boundingClientRect: { top: 900 } }, 72)).toBe(false);
});

test('the sticky line is the computed top, rounded; 0 when not a length', () => {
  const el = document.createElement('div');
  el.style.top = '72.4px';
  document.body.appendChild(el);
  expect(stickyLine(el)).toBe(72);
  el.style.top = 'auto';
  expect(stickyLine(el)).toBe(0);
  expect(stickyLine(null)).toBe(0);
});

function Page() {
  const mark = useRef(null);
  useStuck(mark);
  return (
    <div>
      <i ref={mark} />
      <nav data-testid="row" style={{ position: 'sticky', top: '72px' }} />
    </div>
  );
}

test('watches the sentinel with the line as the root margin; writes data-stuck on its next sibling', () => {
  const made = [];
  global.IntersectionObserver = class {
    constructor(cb, opts) { this.cb = cb; this.opts = opts; this.observe = jest.fn(); this.disconnect = jest.fn(); made.push(this); }
  };
  const { getByTestId, unmount } = render(<Page />);
  const row = getByTestId('row');
  expect(made).toHaveLength(1);
  expect(made[0].opts.rootMargin).toBe('-72px 0px 0px 0px');
  made[0].cb([{ isIntersecting: false, boundingClientRect: { top: 10 } }]);
  expect(row).toHaveAttribute('data-stuck');
  made[0].cb([{ isIntersecting: true, boundingClientRect: { top: 100 } }]);
  expect(row).not.toHaveAttribute('data-stuck');
  unmount();
  expect(made[0].disconnect).toHaveBeenCalled();
  delete global.IntersectionObserver;
});
