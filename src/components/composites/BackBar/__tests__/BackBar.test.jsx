/** @jest-environment jsdom */
import '@testing-library/jest-dom';
import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { BackBar, HelpAction, backTarget } from '../BackBar';

// Story 2.1, requirement 5: 56 tall, Back (named "Back") to the target it is
// given and never off Koott, the title, an optional right action.

const mockPush = jest.fn();
jest.mock('next/navigation', () => ({ useRouter: () => ({ push: mockPush }) }));

beforeEach(() => mockPush.mockClear());

describe('BackBar', () => {
  test('Back, the title and the action', () => {
    render(<BackBar title="Session details" backHref="/profile/sessions" action={<HelpAction />} />);
    expect(screen.getByRole('button', { name: 'Back' })).toBeInTheDocument();
    expect(screen.getByText('Session details')).toBeInTheDocument();
    const help = screen.getByRole('link', { name: 'Help' });
    expect(help).toHaveAttribute('href', 'https://wa.me/918606040400');
    expect(help).toHaveAttribute('target', '_blank');
  });

  test('Back goes to the target it is given', async () => {
    render(<BackBar title="Receipts" backHref="/profile" />);
    await userEvent.click(screen.getByRole('button', { name: 'Back' }));
    expect(mockPush).toHaveBeenCalledWith('/profile');
  });

  test('Back never leaves Koott', async () => {
    render(<BackBar title="Receipts" backHref="https://evil.example/phish" />);
    await userEvent.click(screen.getByRole('button', { name: 'Back' }));
    expect(mockPush).toHaveBeenCalledWith('/');
    expect(backTarget('//evil.example', 'https://www.koott.in')).toBe('/');
    expect(backTarget('/\\evil.example', 'https://www.koott.in')).toBe('/');
    expect(backTarget(undefined, 'https://www.koott.in')).toBe('/');
    expect(backTarget('/profile/sessions?tab=past', 'https://www.koott.in')).toBe('/profile/sessions?tab=past');
  });

  test('no action: only Back and the title', () => {
    render(<BackBar title="Personal details" backHref="/profile" />);
    expect(screen.getAllByRole('button')).toHaveLength(1);
    expect(screen.queryByRole('link')).not.toBeInTheDocument();
  });
});
