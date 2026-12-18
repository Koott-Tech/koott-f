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

// Story 8.2: Pricing's cards (a name, a note, a highlight, no label) and two more cta kinds.
test('Pricing: a name heading, a note, a highlight, no label, and a button cta', () => {
  const onPress = jest.fn();
  const { container } = render(
    <PlanCard name="Care Pack" label="" price={4500} unit="" note="Valid for 60 days" includes={['Three sessions']} highlight cta={{ label: 'Buy Now', onPress }} />,
  );
  expect(screen.getByRole('heading', { level: 2, name: 'Care Pack' })).toBeInTheDocument();
  expect(screen.getByText('Valid for 60 days')).toBeInTheDocument();
  expect(screen.queryByText('Starting from')).not.toBeInTheDocument();
  expect(container.querySelector('[data-plan-card]')).toHaveAttribute('data-highlight');
  const button = screen.getByRole('button', { name: 'Buy Now' });
  expect(button).toHaveAttribute('type', 'button');
  button.click();
  expect(onPress).toHaveBeenCalledTimes(1);
  expect(screen.queryByRole('link')).not.toBeInTheDocument();
});

test('an external cta opens in a new tab with noopener', () => {
  render(<PlanCard name="Wellbeing" price={6999} unit="" includes={[]} cta={{ label: 'Ask about this plan', href: 'https://wa.me/918606040400?text=Hi', external: true, quiet: true }} />);
  const link = screen.getByRole('link', { name: 'Ask about this plan' });
  expect(link).toHaveAttribute('target', '_blank');
  expect(link).toHaveAttribute('rel', 'noopener noreferrer');
});

test('look="dec12" (Pricing) takes the 12 Dec Figma card; without it the card is /lp\'s', () => {
  const { container, rerender } = render(<PlanCard price={749} includes={[]} look="dec12" />);
  expect(container.querySelector('[data-plan-card]')).toHaveClass('dec12');
  rerender(<PlanCard price={749} includes={[]} />);
  expect(container.querySelector('[data-plan-card]')).not.toHaveClass('dec12');
});
