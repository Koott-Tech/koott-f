/** @jest-environment jsdom */
import '@testing-library/jest-dom';
import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { HOME_BAR_LINKS, TopBar } from '..';

// Story 4.1: Home's bar as a shared part (Home and the listing).
describe('TopBar', () => {
  test('menu · logo · links · Log In, with Home’s links by default', async () => {
    const onMenu = jest.fn();
    const onLogIn = jest.fn();
    render(<TopBar onMenu={onMenu} onLogIn={onLogIn} />);
    await userEvent.click(screen.getByRole('button', { name: 'Menu' }));
    await userEvent.click(screen.getByRole('button', { name: 'Log in' }));
    expect(onMenu).toHaveBeenCalledTimes(1);
    expect(onLogIn).toHaveBeenCalledTimes(1);
    expect(screen.getByRole('link', { name: 'Koott home' })).toHaveAttribute('href', '/');
    const nav = screen.getByRole('navigation', { name: 'Main' });
    expect([...nav.querySelectorAll('a')].map((a) => a.getAttribute('href'))).toEqual(HOME_BAR_LINKS.map((l) => l.href));
  });

  test('a signed-in client sees My sessions; a page can pass its own links', () => {
    render(<TopBar signedInClient links={[{ href: '/#how', label: 'How it works' }]} />);
    expect(screen.getByRole('button', { name: 'My sessions' })).toBeInTheDocument();
    expect(screen.getByRole('link', { name: 'How it works' })).toHaveAttribute('href', '/#how');
  });

  test('an action (Home’s Book a session, D10.3) sits after Log In; none by default', async () => {
    const onClick = jest.fn();
    const { rerender } = render(<TopBar action={{ label: 'Book a session', onClick }} />);
    await userEvent.click(screen.getByRole('button', { name: 'Book a session' }));
    expect(onClick).toHaveBeenCalledTimes(1);
    rerender(<TopBar />);
    expect(screen.queryByRole('button', { name: 'Book a session' })).toBeNull();
    expect(HOME_BAR_LINKS.map((l) => l.label)).toEqual(['Therapists', 'Services', 'Conditions', 'Resources', 'About us']);
  });
});
