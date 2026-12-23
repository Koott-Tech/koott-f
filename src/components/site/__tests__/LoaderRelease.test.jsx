/** @jest-environment jsdom */
// Story 2.4: a 404 or error drawn by the browser alone must not stay under the white loader.
import { render } from '@testing-library/react';
import LoaderRelease from '../LoaderRelease';

const root = document.documentElement;
beforeEach(() => { root.className = 'fonts'; document.body.className = ''; });

test.each([
  ['the <head> script never ran', '/book/nobody', '', true],
  ['it ran: left to it', '/book/meera-nair', 'no-loader', false],
  ['Home has its preloader', '/', '', false],
])('%s', (_, path, mark, released) => {
  window.history.replaceState(null, '', path);
  if (mark) root.classList.add(mark);
  render(<LoaderRelease />);
  expect(document.body.classList.contains('loaded')).toBe(released);
  expect(root.classList.contains('splash-done')).toBe(released);
});
