/**
 * @jest-environment jsdom
 *
 * D1.4 (MO1): app/template.js marks a change of page on <html> for the
 * page-transition CSS, and only then.
 */
import { act, render, screen } from '@testing-library/react';
import { endOpening, startOpening } from '../../lib/profileOpening';
import Template from '../template';

let mockPath = '/';
jest.mock('next/navigation', () => ({ usePathname: () => mockPath }));
jest.mock('../../components/site/SmoothScroll', () => () => null);

const ATTR = 'data-k-page-nav';
let reduce = false;

beforeEach(() => {
  jest.useFakeTimers();
  reduce = false;
  window.matchMedia = (q) => ({ matches: reduce && q.includes('reduce'), media: q, addEventListener() {}, removeEventListener() {} });
  document.body.classList.add('loaded');
  document.documentElement.removeAttribute(ATTR);
});

afterEach(() => {
  jest.useRealTimers();
  document.body.classList.remove('loaded');
});

function visit(paths) {
  mockPath = paths[0];
  const view = render(<Template><p>page</p></Template>);
  for (const p of paths.slice(1)) {
    mockPath = p;
    view.rerender(<Template><p>page</p></Template>);
  }
  return view;
}

const mark = () => document.documentElement.getAttribute(ATTR);

// Runs first: the template keeps the last page shown at module level.
it('renders the page and marks nothing on the first load', () => {
  visit(['/']);
  expect(screen.getByText('page')).toBeTruthy();
  expect(mark()).toBeNull();
});

it('marks the direction between listing, profile and booking', () => {
  visit(['/', '/service-page/anu']);
  expect(mark()).toBe('forward');
  mockPath = '/';
  visit(['/book/anu', '/service-page/anu']);
  expect(mark()).toBe('back');
});

it('marks a plain fade elsewhere, then clears it', () => {
  visit(['/', '/blog']);
  expect(mark()).toBe('fade');
  act(() => { jest.advanceTimersByTime(1500); });
  expect(mark()).toBeNull();
});

it('marks nothing on staff pages, under reduced motion, or under a curtain', () => {
  visit(['/admin', '/admin/blogs']);
  expect(mark()).toBeNull();

  reduce = true;
  visit(['/', '/blog']);
  expect(mark()).toBeNull();
  reduce = false;

  document.body.classList.remove('loaded'); // the splash is still up
  visit(['/blog', '/']);
  expect(mark()).toBeNull();
});

it('leaves a profile opened from a card to its own sheet', () => {
  mockPath = '/book-malayali-psychologists';
  window.history.replaceState(null, '', mockPath);
  visit([mockPath]);
  act(() => startOpening({ href: '/service-page/anu', preview: null, content: null }));
  const { container } = visit(['/service-page/anu']);
  expect(mark()).toBeNull();
  expect(container.querySelector('.km-under-sheet')).toBeTruthy(); // leaving it still fades (motion.css)
  act(() => endOpening());
});
