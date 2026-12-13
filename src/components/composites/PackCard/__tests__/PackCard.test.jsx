/** @jest-environment jsdom */
import '@testing-library/jest-dom';
import { fireEvent, render, screen } from '@testing-library/react';
import { PackCard, packValidity } from '../PackCard';

// Story 3.7, requirement 4: the shared pack card (Figma 10098:9572) Session details
// draws and Account (3.5) adopts: Session Pack, Validity when the data has one, the
// pips and the "n/N left" pill (Q14), and Book Follow-up.

describe('PackCard', () => {
  test('with validity: both cells, the pips, the pill and Book Follow-up', () => {
    const onBook = jest.fn();
    const { container } = render(<PackCard total={3} left={2} validity="3 Months" onBook={onBook} />);
    expect(screen.getByText('Session Pack')).toBeInTheDocument();
    expect(screen.getByText('3 Sessions')).toBeInTheDocument();
    expect(screen.getByText('Validity')).toBeInTheDocument();
    expect(screen.getByText('3 Months')).toBeInTheDocument();
    expect(screen.getByText('2/3 left')).toBeInTheDocument();
    // One used (a check), two still to use (a plus).
    expect(container.querySelectorAll('[data-pack-card] svg.used')).toHaveLength(1);
    expect(container.querySelectorAll('[data-pack-card] svg.free')).toHaveLength(2);
    fireEvent.click(screen.getByRole('button', { name: 'Book Follow-up' }));
    expect(onBook).toHaveBeenCalledTimes(1);
  });

  test('without validity: "Left to use" is the pill only, and no empty Validity cell', () => {
    render(<PackCard total={6} left={3} onBook={() => {}} />);
    expect(screen.queryByText('Validity')).not.toBeInTheDocument();
    expect(screen.getByText('3/6 left')).toBeInTheDocument();
    expect(screen.getByText('6 Sessions')).toBeInTheDocument();
  });

  test('nothing to book: no button; a big pack draws at most six pips', () => {
    const { container } = render(<PackCard total={10} left={0} />);
    expect(screen.queryByRole('button')).not.toBeInTheDocument();
    expect(screen.getByText('0/10 left')).toBeInTheDocument();
    expect(container.querySelectorAll('[data-pack-card] svg.used, [data-pack-card] svg.free')).toHaveLength(6);
  });

  test('a link when given bookHref', () => {
    render(<PackCard total={3} left={1} bookHref="/profile/packages" />);
    expect(screen.getByRole('link', { name: 'Book Follow-up' })).toHaveAttribute('href', '/profile/packages');
  });
});

describe('packValidity (3.14 shape)', () => {
  test('days in months, weeks, a year or days', () => {
    expect(packValidity({ validity_days: 90 })).toBe('3 Months');
    expect(packValidity({ validity_days: 30 })).toBe('1 Month');
    expect(packValidity({ validity_days: 14 })).toBe('2 Weeks');
    expect(packValidity({ validity_days: 365 })).toBe('1 Year');
    expect(packValidity({ validity_days: 45 })).toBe('45 days');
  });
  test('only an expiry date: India\'s day', () => {
    expect(packValidity({ validity_days: null, valid_until: '2027-03-13T20:00:00.000Z' })).toBe('Until 14 Mar 2027');
  });
  test('neither: empty', () => {
    expect(packValidity({ validity_days: null, valid_until: null })).toBe('');
    expect(packValidity(null)).toBe('');
  });
});
