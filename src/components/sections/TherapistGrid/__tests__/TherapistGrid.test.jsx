/** @jest-environment jsdom */
import '@testing-library/jest-dom';
import { render, screen, within } from '@testing-library/react';
import { TherapistGrid } from '..';

const item = (id, name) => ({
  therapist: { id, name, role: 'Psychologist', photo: null, voice: null, years: 5, price: 1200, languages: ['Malayalam'], tags: ['Anxiety'] },
  profileHref: `/service-page/${id}`,
  bookHref: `/book/${id}`,
});

beforeAll(() => {
  if (!window.matchMedia) window.matchMedia = () => ({ matches: false, addEventListener() {}, removeEventListener() {} });
  window.HTMLMediaElement.prototype.pause = () => {};
  window.HTMLMediaElement.prototype.load = () => {};
  window.HTMLMediaElement.prototype.play = () => Promise.resolve();
});

// Story 4.1, requirement 1: the listing's grid, a props-only section on the shared card.
describe('TherapistGrid', () => {
  test('one focusable list item per card, in order, with its links', () => {
    render(<TherapistGrid items={[item('a', 'Meera Nair'), item('b', 'Arjun Varma')]} hintFirst />);
    const list = screen.getByRole('list', { name: 'Therapists' });
    const cells = list.querySelectorAll('[data-grid-item]');
    expect(cells).toHaveLength(2);
    expect(cells[0]).toHaveAttribute('tabindex', '-1');
    expect(within(cells[0]).getByText('Meera Nair')).toBeInTheDocument();
    expect(within(cells[1]).getByText('Arjun Varma')).toBeInTheDocument();
    expect(within(cells[0]).getByRole('link', { name: 'Book now' })).toHaveAttribute('href', '/book/a');
    expect(within(cells[1]).getByRole('link', { name: 'View Profile' })).toHaveAttribute('href', '/service-page/b');
  });

  test('a lead card goes first, outside the numbering', () => {
    render(<TherapistGrid items={[item('a', 'Meera Nair')]} lead={<p>Resume</p>} aria-label="Cards" />);
    const items = within(screen.getByRole('list', { name: 'Cards' })).getAllByRole('listitem');
    expect(items[0]).toHaveTextContent('Resume');
    expect(items[0]).not.toHaveAttribute('data-grid-item');
    expect(items[1]).toHaveAttribute('data-grid-item', '0');
  });
});
