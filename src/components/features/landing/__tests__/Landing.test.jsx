/** @jest-environment jsdom */
import '@testing-library/jest-dom';
import { render, screen, waitFor } from '@testing-library/react';
import Landing from '../Landing';
import { findConditionPage } from '@/data/conditions';
import { publicApi } from '@/lib/api/public';

// Story 3.10: /lp on the shared parts. Its navbar is the site's (PageShell).

jest.mock('../../../composites/TherapistCard', () => ({ TherapistCard: ({ therapist }) => <div data-therapist-card data-bookable={String(therapist.bookable)}>{therapist.name}</div> }));
jest.mock('../../../../lib/api/public', () => ({
  publicApi: {
    therapists: { all: jest.fn(() => Promise.resolve({ data: [] })) },
    blogs: { posts: jest.fn(() => Promise.resolve([])) },
  },
}));
jest.mock('../../../../lib/therapistOrder', () => ({ fetchTherapistOrder: jest.fn(() => Promise.resolve(null)), applyTherapistOrder: (x) => x }));
jest.mock('../../../../lib/therapistSlug', () => ({ ...jest.requireActual('../../../../lib/therapistSlug'), therapistSlug: () => 'x' }));

const anxiety = findConditionPage('anxiety-treatment');
const marital = findConditionPage('marital-counseling');

const draw = async (page = anxiety) => {
  const view = render(<Landing page={page} />);
  await waitFor(() => expect(screen.getByRole('heading', { level: 1 })).toBeInTheDocument());
  return view;
};

test('one h1, no injected stylesheet, and the plan is the shared PlanCard with the lowest starting price', async () => {
  const { container } = await draw();
  expect(screen.getAllByRole('heading', { level: 1 })).toHaveLength(1);
  expect(container.querySelector('style')).toBeNull();
  const plan = container.querySelector('[data-plan-card]');
  expect(plan).toHaveTextContent('Starting from₹599/ session');
  // The listing with this page's concern (story 4.1, requirement 10).
  expect(screen.getByRole('link', { name: 'Book a session' })).toHaveAttribute('href', '/book-malayali-psychologists?concern=anxiety');
  // The other plans are the "Also available" rows, as before.
  expect(screen.getByRole('link', { name: 'Psychiatry' })).toHaveAttribute('href', '/book-malayali-psychologists?concern=anxiety');
});

test('another condition draws its own plans', async () => {
  const { container } = await draw(marital);
  expect(container.querySelector('[data-plan-card]')).toHaveTextContent('₹1,299');
  expect(screen.getByRole('link', { name: 'Package Sessions' })).toBeInTheDocument();
});

test('it draws no navbar of its own: PageShell gives it the site\'s', async () => {
  await draw();
  expect(screen.queryByRole('banner')).not.toBeInTheDocument();
  expect(screen.queryByRole('button', { name: 'Menu' })).not.toBeInTheDocument();
});
