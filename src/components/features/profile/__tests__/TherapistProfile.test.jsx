/** @jest-environment jsdom */
// Story 3.2: the 12 Dec profile's rules that depend on the record — the ring
// states, the REG. NO band, the concern lines, the Can help switch, and the
// story viewer.
import { act, fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import '@testing-library/jest-dom';
import TherapistProfile from '@/components/features/profile';
import { STORAGE_KEY } from '../storiesSeen';

jest.mock('next/navigation', () => ({ useRouter: () => ({ push: jest.fn(), back: jest.fn(), prefetch: jest.fn() }) }));

const ID = 't1';
const RECORD = {
  id: ID, slug: 'meera-nair', name: 'Meera Nair', first_name: 'Meera', last_name: 'Nair',
  designation: 'Clinical Psychologist', price: 1500, experience_years: 9,
  session_modes: ['online'], languages: ['Malayalam', 'English'],
  area_of_expertise: ['anxiety', 'depression', 'relationships', 'stress-burnout', 'overthinking', 'self-esteem', 'sleep'],
  description: 'Calm, practical sessions.',
};
const LINES = RECORD.area_of_expertise.map((c) => ({ condition: c, line: `A line about ${c}.` }));

/** The mock answers: details (with `extra`), the order, packages, slots; the list puts Meera at `index`. */
function fakeFetch({ extra = {}, index = 1 } = {}) {
  return jest.fn((url) => {
    const u = String(url);
    let data = {};
    if (u.includes('/details')) data = { psychologist: { ...RECORD, registration_number: 'RCI A41117', ...extra } };
    else if (u.includes('/packages')) data = { packages: [{ id: 'p1', package_type: 'individual', session_count: 1, price: 1500, is_active: true }] };
    else if (u.includes('/order')) data = { order: [] };
    else if (u.includes('/slots')) data = { days: [] };
    else if (u.includes('/psychologists')) {
      const others = [{ id: 'x0', display_order: 0, name: 'A' }, { id: 'x2', display_order: 2, name: 'C' }];
      data = { psychologists: index === 0 ? [{ id: ID, display_order: 0 }, ...others.slice(1)] : [others[0], { id: ID, display_order: 1 }, others[1]] };
    }
    return Promise.resolve({ ok: true, status: 200, json: () => Promise.resolve({ success: true, data }) });
  });
}

beforeAll(() => {
  window.scrollTo = jest.fn();
  window.HTMLMediaElement.prototype.play = jest.fn(() => Promise.resolve());
  window.HTMLMediaElement.prototype.pause = jest.fn();
  if (!window.matchMedia) window.matchMedia = () => ({ matches: false, addEventListener() {}, removeEventListener() {} });
});
beforeEach(() => { window.localStorage.clear(); });

const ring = (container) => container.querySelector('[data-ring]').getAttribute('data-ring');

describe('the ring', () => {
  it('with no stories: still, and the photo opens nothing', async () => {
    global.fetch = fakeFetch({ index: 1 }); // index 1: the demo gives nothing
    const { container } = render(<TherapistProfile therapist={RECORD} bookHref="/book/meera-nair" />);
    await waitFor(() => expect(screen.getByText('Reg. No: RCI A41117')).toBeInTheDocument());
    expect(ring(container)).toBe('still');
    expect(screen.queryByRole('button', { name: "Watch Meera's story" })).toBeNull();
  });

  it('with stories: turns; once every story is watched it is still, and stays so on the next visit', async () => {
    global.fetch = fakeFetch({ index: 0 }); // index 0: four demo stories
    const { container, unmount } = render(<TherapistProfile therapist={RECORD} bookHref="/book/meera-nair" />);
    const open = await screen.findByRole('button', { name: "Watch Meera's story" });
    expect(ring(container)).toBe('turning');

    fireEvent.click(open);
    const viewer = await screen.findByRole('dialog', { name: 'Meera Nair — story' });
    expect(within(viewer).getByRole('button', { name: 'Book a session' })).toBeInTheDocument();
    for (let i = 0; i < 3; i += 1) fireEvent.keyDown(window, { key: 'ArrowRight' });
    await waitFor(() => expect(ring(container)).toBe('still'));
    expect(JSON.parse(window.localStorage.getItem(STORAGE_KEY))['meera-nair']).toHaveLength(4);
    unmount();

    const again = render(<TherapistProfile therapist={RECORD} bookHref="/book/meera-nair" />);
    await screen.findByRole('button', { name: "Watch Meera's story" });
    expect(ring(again.container)).toBe('still');
  });
});

describe('the REG. NO band', () => {
  it('is drawn with a number and not without one', async () => {
    global.fetch = fakeFetch({ extra: { registration_number: null } });
    const { container } = render(<TherapistProfile therapist={RECORD} bookHref="/book/meera-nair" />);
    await waitFor(() => expect(global.fetch).toHaveBeenCalled());
    await act(async () => { await new Promise((r) => { setTimeout(r, 20); }); });
    expect(container.querySelector('[data-reg-band]')).toBeNull();
    expect(screen.queryByText(/Reg\. No/)).toBeNull();
  });
});

describe('Overview', () => {
  it('stats, Speaks, and six concern lines with a button for the rest', async () => {
    global.fetch = fakeFetch({ extra: { concern_lines: LINES } });
    render(<TherapistProfile therapist={RECORD} bookHref="/book/meera-nair" />);
    await screen.findByText('A line about anxiety.');
    expect(screen.getByText('9+ yrs')).toBeInTheDocument();
    expect(screen.getByText('₹1,500')).toBeInTheDocument();
    expect(screen.getByText('Speaks')).toBeInTheDocument();
    expect(screen.queryByText('A line about sleep.')).toBeNull();
    fireEvent.click(screen.getByRole('button', { name: 'Show all concerns' }));
    expect(screen.getByText('A line about sleep.')).toBeInTheDocument();
  });

  it('has no concern block without lines', async () => {
    global.fetch = fakeFetch();
    const { container } = render(<TherapistProfile therapist={RECORD} bookHref="/book/meera-nair" />);
    await screen.findByText('Reg. No: RCI A41117');
    expect(container.querySelector('[data-concern-lines]')).toBeNull();
    expect(screen.queryByRole('heading', { name: 'Concerns I can help you with' })).toBeNull();
  });

  it('Can help: a switch only for segments with something in them; a chip opens the concern sheet', async () => {
    global.fetch = fakeFetch();
    render(<TherapistProfile therapist={RECORD} bookHref="/book/meera-nair" />);
    const group = await screen.findByRole('group', { name: 'Kind of session' });
    expect(within(group).getAllByRole('button').map((b) => b.textContent)).toEqual(['Individual', 'Couple']);
    expect(screen.getByRole('button', { name: /^Anxiety/ })).toBeInTheDocument();
    fireEvent.click(within(group).getByRole('button', { name: 'Couple' }));
    expect(screen.queryByRole('button', { name: /^Anxiety/ })).toBeNull();
    fireEvent.click(screen.getByRole('button', { name: /^Relationships/ }));
    expect(await screen.findByRole('dialog', { name: 'Relationships' })).toBeInTheDocument();
  });

  it('draws no switch when one segment is left', async () => {
    global.fetch = fakeFetch({ extra: { area_of_expertise: ['anxiety', 'sleep'] } });
    render(<TherapistProfile therapist={{ ...RECORD, area_of_expertise: ['anxiety', 'sleep'] }} bookHref="/book/meera-nair" />);
    await screen.findByText('Reg. No: RCI A41117');
    expect(screen.queryByRole('group', { name: 'Kind of session' })).toBeNull();
  });
});

it('one h1, the tabs, and the book bar', async () => {
  global.fetch = fakeFetch({ index: 0 });
  render(<TherapistProfile therapist={RECORD} bookHref="/book/meera-nair" />);
  await screen.findByRole('button', { name: 'Media' });
  expect(screen.getAllByRole('heading', { level: 1 })).toHaveLength(1);
  const nav = screen.getByRole('navigation', { name: 'Profile sections' });
  expect(within(nav).getAllByRole('button').map((b) => b.textContent)).toEqual(['Overview', 'About', 'Media']);
  expect(screen.getByText('Next available')).toBeInTheDocument();
  expect(screen.getByText('Pick a time')).toBeInTheDocument();
  expect(screen.getByRole('button', { name: 'Book a session' })).toBeInTheDocument();
  expect(screen.getByRole('button', { name: "Play Meera's voice intro" })).toBeInTheDocument();
  expect(screen.getByText('Hear Meera')).toBeInTheDocument();
});
