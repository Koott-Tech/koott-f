/** @jest-environment jsdom */
import '@testing-library/jest-dom';
import { render, screen } from '@testing-library/react';
import { Bill, PriceRow } from '../Bill';

// Story 3.3, requirement 2: the bill Booking's Review draws (Figma 7858:85934),
// shared with the payment result and receipts.

describe('PriceRow', () => {
  test('label, detail and value', () => {
    render(<PriceRow label="Plan Total" detail="(3 session x ₹1,199)" value="₹3,597" strong />);
    expect(screen.getByText('Plan Total')).toBeInTheDocument();
    expect(screen.getByText('(3 session x ₹1,199)')).toBeInTheDocument();
    expect(screen.getByText('₹3,597')).toBeInTheDocument();
  });

  test('a discount reads in the brand colour, a tax muted', () => {
    const { container } = render(
      <>
        <PriceRow label="Pack discount" value="− ₹298" tone="discount" tag />
        <PriceRow label="Govt. Taxes" value="₹18" tone="muted" tag />
      </>,
    );
    expect(screen.getByText('− ₹298').className).toMatch(/discount/);
    expect(screen.getByText('₹18').className).toMatch(/muted/);
    expect(container.querySelectorAll('[data-price-row]')).toHaveLength(2);
  });

  test('a rule under the row only when asked', () => {
    const { container, rerender } = render(<PriceRow label="A" value="1" />);
    expect(container.querySelector('[aria-hidden="true"]')).toBeNull();
    rerender(<PriceRow label="A" value="1" rule="dashed" />);
    expect(container.querySelector('[aria-hidden="true"]').className).toMatch(/dashed/);
  });
});

describe('Bill', () => {
  test('its rows, then the total', () => {
    render(
      <Bill total="₹3,399">
        <PriceRow label="Plan Total" value="₹3,597" />
      </Bill>,
    );
    expect(screen.getByText('Total')).toBeInTheDocument();
    expect(screen.getByText('₹3,399')).toBeInTheDocument();
  });

  test('"You saved" only when there is a saving', () => {
    const { rerender } = render(<Bill total="₹1,500" />);
    expect(screen.queryByText(/You saved/)).toBeNull();
    rerender(<Bill total="₹3,399" saved="You saved ₹498 on this booking" />);
    expect(screen.getByText('You saved ₹498 on this booking')).toBeInTheDocument();
  });

  test('another total label', () => {
    render(<Bill total="₹0" totalLabel="Paid" />);
    expect(screen.getByText('Paid')).toBeInTheDocument();
  });
});
