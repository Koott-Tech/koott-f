/** @jest-environment jsdom */
import '@testing-library/jest-dom';
import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { BAR_LINKS, TopBar } from '..';

// The homepage's navbar, the one every page draws (2 January 2027).
describe('TopBar', () => {
  test('menu · logo · the five links · Log In · Book a session', async () => {
    const onMenu = jest.fn();
    const onLogIn = jest.fn();
    render(<TopBar onMenu={onMenu} onLogIn={onLogIn} />);
    await userEvent.click(screen.getByRole('button', { name: 'Menu' }));
    await userEvent.click(screen.getByRole('button', { name: 'Log in' }));
    expect(onMenu).toHaveBeenCalledTimes(1);
    expect(onLogIn).toHaveBeenCalledTimes(1);
    expect(screen.getByRole('link', { name: 'Koott home' })).toHaveAttribute('href', '/');
    const nav = screen.getByRole('navigation', { name: 'Main' });
    expect([...nav.querySelectorAll('a')].map((a) => a.textContent)).toEqual(['Therapists', 'Services', 'Conditions', 'Resources', 'About us']);
    expect([...nav.querySelectorAll('a')].map((a) => a.getAttribute('href'))).toEqual(BAR_LINKS.map((l) => l.href));
    expect(screen.getByRole('link', { name: 'Book a session' })).toHaveAttribute('href', '/book-malayali-psychologists');
  });

  test('signed in: My sessions for a client, Dashboard for staff; real links', () => {
    const { rerender } = render(<TopBar session={{ kind: 'client', name: 'Asha' }} />);
    expect(screen.getByRole('link', { name: 'My sessions' })).toHaveAttribute('href', '/profile/sessions');
    expect(screen.queryByRole('button', { name: 'Log in' })).toBeNull();
    rerender(<TopBar session={{ kind: 'staff', name: 'Asha', dashboard: '/admin' }} />);
    expect(screen.getByRole('link', { name: 'Dashboard' })).toHaveAttribute('href', '/admin');
  });

  test('on Home, Book a session scrolls to its own list', async () => {
    const onBook = jest.fn();
    render(<TopBar onBook={onBook} />);
    await userEvent.click(screen.getByRole('button', { name: 'Book a session' }));
    expect(onBook).toHaveBeenCalledTimes(1);
  });

  test('the current page (and what is under it) is marked for screen readers', () => {
    render(<TopBar pathname="/services/couple-therapy" />);
    expect(screen.getByRole('link', { name: 'Services' })).toHaveAttribute('aria-current', 'page');
    expect(screen.getByRole('link', { name: 'Therapists' })).not.toHaveAttribute('aria-current');
  });
});
