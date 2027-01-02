/** @jest-environment jsdom */
import '@testing-library/jest-dom';
import { act, fireEvent, render, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { NAV_GROUPS } from '@/components/site/links';
import { TopBar } from '..';

// The homepage's navbar, the one every page draws (2 January 2027).
describe('TopBar', () => {
  test('menu · logo · the four drop-downs · Log In · Book a session', async () => {
    const onMenu = jest.fn();
    const onLogIn = jest.fn();
    render(<TopBar onMenu={onMenu} onLogIn={onLogIn} />);
    await userEvent.click(screen.getByRole('button', { name: 'Menu' }));
    await userEvent.click(screen.getByRole('button', { name: 'Log in' }));
    expect(onMenu).toHaveBeenCalledTimes(1);
    expect(onLogIn).toHaveBeenCalledTimes(1);
    expect(screen.getByRole('link', { name: 'Koott home' })).toHaveAttribute('href', '/');
    const nav = screen.getByRole('navigation', { name: 'Main' });
    expect(within(nav).getAllByRole('button').map((b) => b.textContent)).toEqual(['Experts', 'Services', 'Conditions', 'About us']);
    // Every link is in the page's HTML while closed (search engines follow them).
    expect([...nav.querySelectorAll('a')].map((a) => [a.textContent, a.getAttribute('href')]))
      .toEqual(NAV_GROUPS.flatMap((g) => g.children.map((c) => [c.label, c.href])));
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

  test('the current page (and what is under it) is marked', () => {
    render(<TopBar pathname="/services/elderly-care" />);
    expect(screen.getByRole('link', { name: 'Elderly Care' })).toHaveAttribute('aria-current', 'page');
    expect(screen.getByRole('link', { name: 'Sexual Care' })).not.toHaveAttribute('aria-current');
  });
});

describe('the drop-downs', () => {
  const button = (name) => screen.getByRole('button', { name });
  const openOnes = () => screen.getAllByRole('button').filter((b) => b.getAttribute('aria-expanded') === 'true').map((b) => b.textContent);
  // jsdom has no PointerEvent, so the pointer's kind is set on a plain event.
  const pointer = (el, type, pointerType) => {
    const e = new MouseEvent(type, { bubbles: true });
    Object.defineProperty(e, 'pointerType', { value: pointerType });
    act(() => { el.dispatchEvent(e); });
  };

  test('a click opens one, another click closes it, and only one is open', () => {
    render(<TopBar />);
    fireEvent.click(button('Experts'));
    expect(openOnes()).toEqual(['Experts']);
    fireEvent.click(button('Conditions'));
    expect(openOnes()).toEqual(['Conditions']);
    fireEvent.click(button('Conditions'));
    expect(openOnes()).toEqual([]);
  });

  test('pointing opens it, a click then keeps it open, and leaving closes it', () => {
    jest.useFakeTimers();
    try {
      render(<TopBar />);
      pointer(button('Services'), 'pointerover', 'mouse');
      expect(openOnes()).toEqual(['Services']);
      fireEvent.click(button('Services'));
      expect(openOnes()).toEqual(['Services']);
      pointer(button('Services'), 'pointerout', 'mouse');
      act(() => { jest.advanceTimersByTime(300); });
      expect(openOnes()).toEqual([]);
      pointer(button('Services'), 'pointerover', 'touch'); // a finger opens it by its tap only
      expect(openOnes()).toEqual([]);
    } finally { jest.useRealTimers(); }
  });

  test('the panel itself never opens it: a resting mouse as it fades out', () => {
    render(<TopBar />);
    pointer(screen.getByRole('link', { name: 'Elderly Care' }), 'pointerover', 'mouse');
    expect(openOnes()).toEqual([]);
  });

  test('Esc closes it and goes back to its button; a press outside, a scroll or a link closes it', () => {
    render(<><TopBar /><p>Outside</p></>);
    fireEvent.click(button('About us'));
    const link = screen.getByRole('link', { name: 'Careers' });
    act(() => link.focus());
    fireEvent.keyDown(link, { key: 'Escape' });
    expect(openOnes()).toEqual([]);
    expect(button('About us')).toHaveFocus();
    const shutBy = (how) => { fireEvent.click(button('About us')); expect(openOnes()).toEqual(['About us']); how(); expect(openOnes()).toEqual([]); };
    shutBy(() => fireEvent.pointerDown(screen.getByText('Outside')));
    shutBy(() => fireEvent.scroll(window));
    link.addEventListener('click', (e) => e.preventDefault());
    shutBy(() => fireEvent.click(link));
  });

  test('the keyboard leaving it closes it', () => {
    render(<TopBar />);
    fireEvent.click(button('About us'));
    act(() => screen.getByRole('link', { name: 'FAQ’s' }).focus());
    expect(openOnes()).toEqual(['About us']);
    act(() => button('Log in').focus());
    expect(openOnes()).toEqual([]);
  });
});
