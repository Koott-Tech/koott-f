/** @jest-environment jsdom */
import '@testing-library/jest-dom';
import { render, screen, within } from '@testing-library/react';
import { locationsHubOf } from '@/lib/locations';
import { ServicePage } from '..';

beforeAll(() => {
  if (!window.matchMedia) window.matchMedia = () => ({ matches: false, addEventListener() {}, removeEventListener() {} });
  Element.prototype.scrollTo = function scrollTo() {};
});

// D6.4a: /locations, drawn by the ServicePage template.
test('the Locations hub: one h1, Home › Locations, countries with their city links, tiles linked only when live', () => {
  render(<ServicePage sections={locationsHubOf().sections} />);
  expect(screen.getAllByRole('heading', { level: 1 }).map((h) => h.textContent)).toEqual(['Mental Health Support Across India and Worldwide']);
  const crumbs = screen.getByRole('navigation', { name: 'Breadcrumb' });
  expect(within(crumbs).getByText('Locations')).toHaveAttribute('aria-current', 'page');
  const countries = screen.getByRole('heading', { level: 2, name: 'Our Locations' }).closest('section');
  expect(within(countries).getByRole('heading', { level: 3, name: /India/ })).toBeInTheDocument();
  expect(within(countries).getByRole('link', { name: /Calicut \(Kozhikode\)/ })).toHaveAttribute('href', '/best-online-psychologist-in-kozhikode');
  expect(within(countries).getByRole('link', { name: 'UK: United Kingdom' })).toHaveAttribute('href', '/malayali-psychologist-in-uk');
  expect(within(countries).queryByText('Australia')).not.toBeInTheDocument();
  const tiles = screen.getByRole('heading', { level: 2, name: 'Our Mental Health Services' }).closest('section');
  expect(within(tiles).getByRole('link', { name: 'Couple Therapy' })).toHaveAttribute('href', '/online-couples-therapy');
  expect(within(tiles).queryByRole('link', { name: 'Elderly Care' })).not.toBeInTheDocument();
  expect(screen.getByRole('link', { name: 'Explore Countries' })).toHaveAttribute('href', '#countries');
});
