/** @jest-environment jsdom */
import '@testing-library/jest-dom';
import { render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import Landing from '../Landing';
import { findConditionPage } from '@/data/conditions';
import { publicApi } from '@/lib/api/public';

// Story 3.10, requirement 4: /lp keeps the behaviour story 2.1 gave it after the
// move onto shared parts. The bar's burger opens SiteMenu; Log In opens the
// login popup in place, or takes a signed-in visitor to their own page.

const push = jest.fn();
jest.mock('next/navigation', () => ({ useRouter: () => ({ push }) }));

let session = { kind: 'signed-out' };
jest.mock('../../../site/useFrameSession', () => ({ useFrameSession: () => session }));
jest.mock('../../../site/SiteMenu', () => ({
  SiteMenu: ({ isOpen }) => (isOpen ? <div role="dialog" aria-label="Site menu" /> : null),
}));
jest.mock('../../login/AuthModal', () => ({ __esModule: true, default: ({ open }) => (open ? <div role="dialog" aria-label="Log in" /> : null) }));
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

beforeEach(() => {
  push.mockClear();
  session = { kind: 'signed-out' };
});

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

test('the burger opens SiteMenu', async () => {
  await draw();
  expect(screen.queryByRole('dialog', { name: 'Site menu' })).not.toBeInTheDocument();
  await userEvent.click(screen.getByRole('button', { name: 'Menu' }));
  expect(screen.getByRole('dialog', { name: 'Site menu' })).toBeInTheDocument();
});

test('Log In opens the login popup in place when signed out', async () => {
  await draw();
  await userEvent.click(screen.getByRole('button', { name: 'Log In' }));
  expect(screen.getByRole('dialog', { name: 'Log in' })).toBeInTheDocument();
  expect(push).not.toHaveBeenCalled();
});

test('Log In takes a signed-in client to /profile and staff to their portal', async () => {
  session = { kind: 'client' };
  const { unmount } = await draw();
  await userEvent.click(screen.getByRole('button', { name: 'Log In' }));
  expect(push).toHaveBeenLastCalledWith('/profile');
  unmount();
  session = { kind: 'staff', dashboard: '/psychologist/dashboard' };
  await draw();
  await userEvent.click(screen.getByRole('button', { name: 'Log In' }));
  expect(push).toHaveBeenLastCalledWith('/psychologist/dashboard');
  expect(screen.queryByRole('dialog', { name: 'Log in' })).not.toBeInTheDocument();
});

test('the WhatsApp link keeps its number and message', async () => {
  await draw();
  const wa = screen.getByRole('link', { name: 'WhatsApp us' });
  expect(wa.getAttribute('href')).toMatch(/^https:\/\/wa\.me\/\d+\?text=Hi%20Koott%2C%20I%20would%20like%20to%20know%20about%20/);
  expect(wa).toHaveAttribute('target', '_blank');
});

test('FAQ: all closed at first; a question opens its answer on .km-collapse and closes it again (D8)', async () => {
  await draw();
  const faqs = (anxiety.content.faqs || []).slice(0, 6);
  expect(faqs.length).toBeGreaterThan(1);
  const box = (f) => screen.getByText(f.a).closest('.km-collapse');
  const row = (f) => screen.getByRole('button', { name: f.q });
  for (const f of faqs) {
    expect(row(f)).toHaveAttribute('aria-expanded', 'false');
    expect(box(f)).toHaveAttribute('data-open', 'false');
    expect(box(f)).toHaveAttribute('aria-hidden', 'true');
  }
  await userEvent.click(row(faqs[0]));
  expect(row(faqs[0])).toHaveAttribute('aria-expanded', 'true');
  expect(row(faqs[0])).toHaveAttribute('aria-controls', box(faqs[0]).id);
  expect(box(faqs[0])).toHaveAttribute('data-open', 'true');
  expect(box(faqs[0])).not.toHaveAttribute('inert');
  await userEvent.click(row(faqs[1]));
  expect(box(faqs[0])).toHaveAttribute('data-open', 'false');
  expect(box(faqs[1])).toHaveAttribute('data-open', 'true');
  await userEvent.click(row(faqs[1]));
  expect(box(faqs[1])).toHaveAttribute('data-open', 'false');
});

test('a therapist who takes no new bookings is handed to the card as such (story 2.4)', async () => {
  publicApi.therapists.all.mockResolvedValueOnce({ data: { psychologists: [
    { id: 't1', first_name: 'Meera', last_name: 'Nair' }, { id: 't2', first_name: 'Arjun', last_name: 'Varma', bookable: false },
  ] } });
  await draw();
  expect((await screen.findByText('Arjun Varma')).dataset.bookable).toBe('false');
  expect(screen.getByText('Meera Nair').dataset.bookable).toBe('true');
});
