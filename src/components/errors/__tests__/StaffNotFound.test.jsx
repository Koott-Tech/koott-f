/**
 * @jest-environment jsdom
 *
 * Story 16.1, requirement 6: the staff not-found block. BoardUI parts, the public
 * 404's words without "Oops!", and "Back to dashboard" to the person's own
 * dashboard (homeFor), or home while no role is known.
 */
import { render, screen } from '@testing-library/react';
import '@testing-library/jest-dom';
import StaffNotFound, { STAFF_NOT_FOUND_BUTTON, STAFF_NOT_FOUND_TEXT, STAFF_NOT_FOUND_TITLE } from '../StaffNotFound';

let mockUser = null;
jest.mock('../../../contexts/AuthContext', () => ({ useAuth: () => ({ user: mockUser }) }));

const HOMES = {
  admin: '/admin',
  superadmin: '/admin',
  marketing: '/marketing',
  finance: '/finance',
  hr: '/hr',
  operations: '/operations',
  staff: '/staff',
  psychologist: '/psychologist',
};

afterEach(() => { mockUser = null; });

test('the words: the public 404\'s, without "Oops!"', () => {
  expect(STAFF_NOT_FOUND_TITLE).toBe('Page not found');
  expect(STAFF_NOT_FOUND_TEXT).toBe("We couldn't find the page you were looking for. It might have been moved or deleted.");
  expect(STAFF_NOT_FOUND_BUTTON).toBe('Back to dashboard');
});

test.each(Object.entries(HOMES))('%s: Back to dashboard goes to %s', (role, home) => {
  mockUser = { role };
  render(<StaffNotFound />);
  expect(screen.getByRole('heading', { level: 2, name: 'Page not found' })).toBeInTheDocument();
  expect(screen.getByText(STAFF_NOT_FOUND_TEXT)).toBeInTheDocument();
  expect(screen.getByRole('link', { name: 'Back to dashboard' })).toHaveAttribute('href', home);
});

test('no role yet (or not staff): the button goes home', () => {
  render(<StaffNotFound />);
  expect(screen.getByRole('link', { name: 'Back to dashboard' })).toHaveAttribute('href', '/');
});

test('on its own (/tasks) it is the page: an h1, in a BoardRoot, no public frame', () => {
  mockUser = { role: 'staff' };
  const { container } = render(<StaffNotFound standalone />);
  expect(screen.getByRole('heading', { level: 1, name: 'Page not found' })).toBeInTheDocument();
  const root = container.querySelector('[data-staff-not-found]');
  expect(root).toHaveClass('board-root');
  expect(container.innerHTML).not.toMatch(/025545/i);
  expect(container.querySelector('header, footer')).toBeNull();
});

test('StaffNotFound switches the preloader off, as the root layout does for every page but Home', () => {
  document.documentElement.classList.remove('no-loader');
  document.body.classList.remove('loaded');
  render(<StaffNotFound />);
  expect(document.documentElement).toHaveClass('no-loader');
  expect(document.body).toHaveClass('loaded');
});
