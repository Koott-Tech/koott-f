/** @jest-environment jsdom */
import '@testing-library/jest-dom';
import { render, screen, within } from '@testing-library/react';
import { findExpertRole } from '@/data/experts';
import { expertPageOf, expertsHubOf } from '@/lib/experts';
import { ServicePage } from '..';

beforeAll(() => {
  if (!window.matchMedia) window.matchMedia = () => ({ matches: false, addEventListener() {}, removeEventListener() {} });
  Element.prototype.scrollTo = function scrollTo() {};
});

const PSYCHIATRIST = { id: 'p1', name: 'Anu Varghese', designation: 'Psychiatrist', price: 999, qualifications: { roles: ['Psychiatrist'], degrees: ['MD'] } };

// D6.4a: the Experts hub and a role page, drawn by the ServicePage template.
describe('Experts pages', () => {
  test('the hub: one h1, "Home › Experts", eight cards to their pages, prices only when known, the white WhatsApp pill', () => {
    const page = expertsHubOf({ prices: { couple: 1699 } });
    const { container } = render(<ServicePage sections={page.sections} />);
    expect(screen.getAllByRole('heading', { level: 1 }).map((h) => h.textContent)).toEqual(['Mental Health Experts at Koott']);
    const crumbs = screen.getByRole('navigation', { name: 'Breadcrumb' });
    expect(within(crumbs).getByRole('link', { name: 'Home' })).toHaveAttribute('href', '/');
    expect(within(crumbs).getByText('Experts')).toHaveAttribute('aria-current', 'page');
    expect(within(crumbs).getAllByText('›')).toHaveLength(1);
    const cards = screen.getByRole('heading', { level: 2, name: 'Our Experts & What They Do' }).closest('section');
    expect(within(cards).getAllByRole('heading', { level: 3 })).toHaveLength(8);
    expect(within(cards).getByRole('link', { name: 'Learn More: Couple Therapist' })).toHaveAttribute('href', '/experts/couple-therapist');
    expect(within(cards).getAllByText('Starting from')).toHaveLength(1);
    expect(within(cards).getByText('₹1,699')).toBeInTheDocument();
    expect(screen.getByRole('link', { name: 'Get Guidance' }).className).toMatch(/white/);
    expect(screen.getByRole('link', { name: 'View All FAQs' })).toHaveAttribute('href', '/faq');
    expect(container.querySelectorAll('[data-section="steps"] li')).toHaveLength(4);
  });

  test('a role page with therapists: its cards and "See all" to the filtered listing', () => {
    const page = expertPageOf(findExpertRole('psychiatrists'), { listing: { list: [PSYCHIATRIST], order: null } });
    render(<ServicePage sections={page.sections} />);
    expect(screen.getAllByRole('heading', { level: 1 }).map((h) => h.textContent)).toEqual(['Online Psychiatrists in Malayalam']);
    expect(screen.getByText('Anu Varghese')).toBeInTheDocument();
    expect(screen.getByRole('link', { name: /See all Psychiatrists/ })).toHaveAttribute('href', '/book-malayali-psychologists?qualification=role-psychiatrist');
    expect(screen.getByRole('link', { name: 'Depression' })).toHaveAttribute('href', '/depression-treatment');
  });

  test('a role page nobody matches: no cards, a line and the whole listing', () => {
    const page = expertPageOf(findExpertRole('geriatric-specialist'), { listing: { list: [PSYCHIATRIST], order: null } });
    render(<ServicePage sections={page.sections} />);
    expect(screen.queryByText('Anu Varghese')).not.toBeInTheDocument();
    expect(screen.getByRole('link', { name: 'See all therapists' })).toHaveAttribute('href', '/book-malayali-psychologists');
  });
});
