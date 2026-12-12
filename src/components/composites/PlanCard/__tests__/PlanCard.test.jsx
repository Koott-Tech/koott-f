/** @jest-environment jsdom */
import '@testing-library/jest-dom';
import { render, screen } from '@testing-library/react';
import { PlanCard } from '..';

// Story 3.10: the ad landing page's plan card as a shared part.
const INCLUDES = ['Licensed Malayali therapist', 'Video, audio or chat', 'Private and confidential'];

test('draws the label, the price in rupees, the unit, each included line and its link', () => {
  render(<PlanCard price={1299} includes={INCLUDES} cta={{ label: 'Book a session', href: '/book-malayali-psychologists' }} />);
  expect(screen.getByText('Starting from')).toBeInTheDocument();
  expect(screen.getByText('₹1,299')).toBeInTheDocument();
  expect(screen.getByText('/ session')).toBeInTheDocument();
  for (const line of INCLUDES) expect(screen.getByText(line)).toBeInTheDocument();
  expect(screen.getByRole('link', { name: 'Book a session' })).toHaveAttribute('href', '/book-malayali-psychologists');
});

test('takes its own words and a price already written out, and leaves the link out without a cta', () => {
  render(<PlanCard label="Package" price="₹2,499" unit="/ 4 sessions" includes={[]} />);
  expect(screen.getByText('Package')).toBeInTheDocument();
  expect(screen.getByText('₹2,499')).toBeInTheDocument();
  expect(screen.getByText('/ 4 sessions')).toBeInTheDocument();
  expect(screen.queryByRole('link')).not.toBeInTheDocument();
});

test('its check marks are hidden from assistive tech, and it carries data-plan-card and a className', () => {
  const { container } = render(<PlanCard price={749} includes={INCLUDES} className="extra" />);
  const card = container.querySelector('[data-plan-card]');
  expect(card).toHaveClass('extra');
  expect(card.querySelectorAll('svg[aria-hidden="true"]')).toHaveLength(3);
});
