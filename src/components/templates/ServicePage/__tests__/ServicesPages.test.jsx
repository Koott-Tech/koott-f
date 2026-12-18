/** @jest-environment jsdom */
import '@testing-library/jest-dom';
import { render, screen, within } from '@testing-library/react';
import { findServicePage } from '@/data/services';
import { servicePageOf, servicesHubOf } from '@/lib/services';
import { findApproach } from '@/data/approaches';
import { approachPageOf } from '@/lib/approaches';
import { ServicePage } from '..';

beforeAll(() => {
  if (!window.matchMedia) window.matchMedia = () => ({ matches: false, addEventListener() {}, removeEventListener() {} });
  Element.prototype.scrollTo = function scrollTo() {};
});

const PSYCHIATRIST = { id: 'p1', name: 'Anu Varghese', designation: 'Psychiatrist', price: 999, qualifications: { roles: ['Psychiatrist'], degrees: ['MD'] } };

// D6.4b: the Services hub and a service page, drawn by the ServicePage template.
describe('Services pages', () => {
  test('the hub: one h1, "Home › Services", eight cards, prices only when known', () => {
    render(<ServicePage sections={servicesHubOf({ prices: { individual: 1299, couple: null } }).sections} />);
    expect(screen.getAllByRole('heading', { level: 1 }).map((h) => h.textContent)).toEqual(['Online Counselling and Mental Health Services']);
    const crumbs = screen.getByRole('navigation', { name: 'Breadcrumb' });
    expect(within(crumbs).getByText('Services')).toHaveAttribute('aria-current', 'page');
    const cards = screen.getByRole('heading', { level: 2, name: 'Our Services' }).closest('section');
    expect(within(cards).getAllByRole('heading', { level: 3 })).toHaveLength(8);
    expect(within(cards).getByRole('link', { name: 'Individual Therapy' })).toHaveAttribute('href', '/services/individual-therapy');
    expect(within(cards).getByRole('link', { name: 'Couple Therapy' })).toHaveAttribute('href', '/online-couples-therapy');
    expect(within(cards).getByRole('link', { name: 'See Assessments' })).toHaveAttribute('href', '/assessments');
    expect(within(cards).getAllByText('Starting from')).toHaveLength(1);
    expect(within(cards).getByText('₹1,299')).toBeInTheDocument();
    expect(within(cards).getAllByText('Conducted by:').length).toBe(8);
  });

  test('a service page: h1, the four tiles, the checklist, concern chips and the matched therapist', () => {
    const page = servicePageOf(findServicePage('psychiatry-care'), { listing: { list: [PSYCHIATRIST], order: null } });
    const { container } = render(<ServicePage sections={page.sections} />);
    expect(screen.getAllByRole('heading', { level: 1 }).map((h) => h.textContent)).toEqual(['Online Psychiatry Care']);
    expect(screen.getByRole('heading', { level: 2, name: 'What is Psychiatry Care?' })).toBeInTheDocument();
    expect(container.querySelectorAll('[data-section="serviceTiles"] li')).toHaveLength(4);
    expect(container.querySelectorAll('[data-section="checkCard"] li')).toHaveLength(5);
    expect(screen.getByRole('link', { name: 'Depression' })).toHaveAttribute('href', '/depression-treatment');
    expect(screen.getByText('Anu Varghese')).toBeInTheDocument();
    expect(screen.getByRole('link', { name: 'Talk to a Therapist' }).getAttribute('href')).toMatch(/wa\.me|whatsapp/);
    expect(screen.getByRole('link', { name: 'View All FAQs' })).toHaveAttribute('href', '/faq');
  });

  test('an approach page (D6.4b): the same template, "Home › approach", one h1', () => {
    render(<ServicePage sections={approachPageOf(findApproach('creative-and-expressive'), { listing: { list: [PSYCHIATRIST], order: null } }).sections} />);
    expect(screen.getAllByRole('heading', { level: 1 }).map((h) => h.textContent)).toEqual(['Creative & Expressive Therapies']);
    const crumbs = screen.getByRole('navigation', { name: 'Breadcrumb' });
    expect(within(crumbs).getByText('Creative & Expressive Therapies')).toHaveAttribute('aria-current', 'page');
    expect(screen.getByText('Anu Varghese')).toBeInTheDocument();
  });
});
