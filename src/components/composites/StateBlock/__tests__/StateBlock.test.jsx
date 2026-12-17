/** @jest-environment jsdom */
import '@testing-library/jest-dom';
import { useState } from 'react';
import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { whatsappUrl } from '@/lib/contact';
import { ERROR_TEXT, StateBlock, stateOf } from '..';

// Story 1.3, requirement 5: the four states.

const EMPTY = { icon: 'calendar', text: 'No sessions yet.', action: { label: 'Book a session', href: '/book-malayali-psychologists' } };

describe('StateBlock', () => {
  test('loading shows the skeleton it is given and says it is busy', () => {
    const { container } = render(<StateBlock state="loading" skeleton={<div data-testid="shape" />} empty={EMPTY} />);
    expect(screen.getByTestId('shape')).toBeInTheDocument();
    expect(container.firstChild).toHaveAttribute('aria-busy', 'true');
    expect(screen.queryByText(/Loading…/)).toBeNull();
  });

  test('empty shows one line and one action', () => {
    render(<StateBlock state="empty" empty={EMPTY} />);
    expect(screen.getByText('No sessions yet.')).toBeInTheDocument();
    expect(screen.getAllByRole('link')).toHaveLength(1);
    expect(screen.getByRole('link', { name: 'Book a session' })).toHaveAttribute('href', '/book-malayali-psychologists');
  });

  test('error shows the line, Try again and Chat with us (lib/contact)', async () => {
    const onRetry = jest.fn();
    render(<StateBlock state="error" onRetry={onRetry} empty={EMPTY} />);
    expect(screen.getByRole('alert')).toHaveTextContent(ERROR_TEXT);
    expect(ERROR_TEXT).toBe("We couldn't load this. Try again, or chat with us.");
    expect(screen.getByRole('link', { name: 'Chat with us' })).toHaveAttribute('href', whatsappUrl());
    await userEvent.click(screen.getByRole('button', { name: 'Try again' }));
    expect(onRetry).toHaveBeenCalledTimes(1);
  });

  test('ready shows the children only', () => {
    render(<StateBlock state="ready" empty={EMPTY}><ul><li>Session one</li></ul></StateBlock>);
    expect(screen.getByText('Session one')).toBeInTheDocument();
    expect(screen.queryByRole('alert')).toBeNull();
  });

  test('Try again re-runs the loader in place, without a reload', async () => {
    let calls = 0;
    let fail = true;
    function Demo() {
      const [state, setState] = useState('error');
      const load = () => {
        calls += 1;
        setState(fail ? 'error' : 'ready');
      };
      return <StateBlock state={state} onRetry={load} empty={EMPTY}><p>Loaded</p></StateBlock>;
    }
    render(<Demo />);
    await userEvent.click(screen.getByRole('button', { name: 'Try again' }));
    expect(calls).toBe(1);
    expect(screen.getByRole('alert')).toBeInTheDocument();
    fail = false;
    await userEvent.click(screen.getByRole('button', { name: 'Try again' }));
    expect(calls).toBe(2);
    expect(screen.getByText('Loaded')).toBeInTheDocument();
  });

  test('stateOf reads a useApi answer', () => {
    expect(stateOf({ isLoading: true })).toBe('loading');
    expect(stateOf({ error: new Error('x') })).toBe('error');
    expect(stateOf({ data: [] })).toBe('empty');
    expect(stateOf({ data: [1] })).toBe('ready');
    expect(stateOf({ data: [1], error: new Error('stale') })).toBe('ready');
    expect(stateOf({ data: { n: 0 } }, (d) => d.n === 0)).toBe('empty');
  });

  test('the empty state takes an optional title, note and error tone (story 4.2)', () => {
    const { container } = render(
      <StateBlock state="empty" empty={{ icon: 'x-close', tone: 'error', title: 'Authentication Failed', text: 'It failed.', note: 'Redirecting to home page...' }} />,
    );
    expect(screen.getByText('Authentication Failed')).toBeInTheDocument();
    expect(screen.getByRole('alert')).toHaveTextContent('It failed.');
    expect(screen.getByText('Redirecting to home page...')).toBeInTheDocument();
    expect(container.firstChild).toHaveAttribute('data-tone', 'error');
  });

  test('without them the empty state is as before', () => {
    const { container } = render(<StateBlock state="empty" empty={{ text: 'Nothing here.' }} />);
    expect(screen.getByRole('status')).toHaveTextContent('Nothing here.');
    expect(container.firstChild).not.toHaveAttribute('data-tone');
    expect(container.querySelectorAll('p')).toHaveLength(1);
  });
});
