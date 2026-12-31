/** @jest-environment jsdom */
// The 31 Dec profile's rules (Figma 10905:9821) that depend on the record — the ring
// states, Training, the concern lines, the Areas of work switch, the client's own
// pack, fully booked, and the
// story viewer.
import { act, fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import '@testing-library/jest-dom';
import TherapistProfile from '@/components/features/profile';
import { STORAGE_KEY } from '../storiesSeen';

const mockPush = jest.fn();
let mockAuth = null;
jest.mock('next/navigation', () => ({ useRouter: () => ({ push: mockPush, back: jest.fn(), prefetch: jest.fn() }) }));
jest.mock('../../../../contexts/AuthContext', () => ({ ...jest.requireActual('../../../../contexts/AuthContext'), useOptionalAuth: () => mockAuth }));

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
function fakeFetch({ extra = {}, index = 1, order = [], slotsFail = false, clientPackages = [] } = {}) {
  return jest.fn((url) => {
    const u = String(url);
    let data = {};
    if (slotsFail && u.includes('/slots')) return Promise.resolve({ ok: false, status: 500, json: () => Promise.resolve({ success: false }) });
    if (u.includes('/clients/')) data = { clientPackages };
    else if (u.includes('/details')) data = { psychologist: { ...RECORD, registration_number: 'RCI A41117', ...extra } };
    else if (u.includes('/packages')) data = { packages: [{ id: 'p1', package_type: 'individual', session_count: 1, price: 1500, is_active: true }] };
    else if (u.includes('/order')) data = { order };
    else if (u.includes('/slots')) data = { days: [] };
    else if (u.includes('/psychologists')) {
      const others = [{ id: 'x0', display_order: 0, name: 'A' }, { id: 'x2', display_order: 2, name: 'C' }];
      data = { psychologists: index === 0 ? [{ id: ID, display_order: 0 }, ...others.slice(1)] : [others[0], { id: ID, display_order: 1 }, others[1]] };
    }
    return Promise.resolve({ ok: true, status: 200, headers: { get: () => 'application/json' }, json: () => Promise.resolve({ success: true, data }), text: () => Promise.resolve(JSON.stringify({ success: true, data })) });
  });
}

beforeAll(() => {
  window.scrollTo = jest.fn();
  window.HTMLMediaElement.prototype.play = jest.fn(() => Promise.resolve());
  window.HTMLMediaElement.prototype.pause = jest.fn();
  if (!window.matchMedia) window.matchMedia = () => ({ matches: false, addEventListener() {}, removeEventListener() {} });
});
beforeEach(() => { window.localStorage.clear(); mockPush.mockClear(); mockAuth = null; });

const ring = (container) => container.querySelector('[data-ring]').getAttribute('data-ring');

describe('the ring', () => {
  it('is grey and still with no stories, and the photo opens nothing', async () => {
    global.fetch = fakeFetch({ index: 1 }); // index 1: the demo gives nothing
    const { container } = render(<TherapistProfile therapist={RECORD} bookHref="/book/meera-nair" />);
    await waitFor(() => expect(screen.getByText('Reg. no RCI A41117, verified')).toBeInTheDocument());
    expect(ring(container)).toBe('still');
    expect(screen.queryByRole('button', { name: "Watch Meera's story" })).toBeNull();
  });

  it('turns while a story is unseen; grey and still once all are watched', async () => {
    global.fetch = fakeFetch({ index: 0 }); // index 0: four demo stories
    const { container } = render(<TherapistProfile therapist={RECORD} bookHref="/book/meera-nair" />);
    const open = await screen.findByRole('button', { name: "Watch Meera's story" });
    expect(open).toHaveAttribute('data-stories', 'new');
    expect(ring(container)).toBe('turning');
    expect(container.querySelector('[data-ring] .km-loop-ring')).not.toBeNull();

    fireEvent.click(open);
    const viewer = await screen.findByRole('dialog', { name: 'Meera Nair — story' });
    expect(within(viewer).getByRole('button', { name: 'Book a session' })).toBeInTheDocument();
    for (let i = 0; i < 3; i += 1) fireEvent.keyDown(window, { key: 'ArrowRight' });
    await waitFor(() => expect(JSON.parse(window.localStorage.getItem(STORAGE_KEY))['meera-nair']).toHaveLength(4));
    await waitFor(() => expect(ring(container)).toBe('still'));
  });
});

it('no registration line without a number', async () => {
  global.fetch = fakeFetch({ extra: { registration_number: null } });
  const { container } = render(<TherapistProfile therapist={RECORD} bookHref="/book/meera-nair" />);
  await waitFor(() => expect(global.fetch).toHaveBeenCalled());
  await act(async () => { await new Promise((r) => { setTimeout(r, 20); }); });
  expect(container.querySelector('[data-qualifications]')).toBeNull();
  expect(screen.queryByText(/Reg\. no/)).toBeNull();
});

describe('Overview', () => {
  it('stats, Speaks, and five concern lines with a button for the rest', async () => {
    global.fetch = fakeFetch({ extra: { concern_lines: LINES } });
    render(<TherapistProfile therapist={RECORD} bookHref="/book/meera-nair" />);
    await screen.findByText('A line about anxiety.');
    expect(screen.getByText('9+ yrs')).toBeInTheDocument();
    expect(screen.getByText('₹1,500')).toBeInTheDocument();
    expect(screen.getByText('Speaks')).toBeInTheDocument();
    expect(screen.getByRole('heading', { level: 2, name: 'What I can help with' })).toBeInTheDocument();
    expect(screen.queryByText('A line about self-esteem.')).toBeNull();
    fireEvent.click(screen.getByRole('button', { name: 'Show all concerns' }));
    expect(screen.getByText('A line about sleep.')).toBeInTheDocument();
  });

  it('has no concern block without lines', async () => {
    global.fetch = fakeFetch();
    const { container } = render(<TherapistProfile therapist={RECORD} bookHref="/book/meera-nair" />);
    await screen.findByText('Reg. no RCI A41117, verified');
    expect(container.querySelector('[data-concern-lines]')).toBeNull();
    expect(screen.queryByRole('heading', { name: 'What I can help with' })).toBeNull();
  });

  it('Areas of work: a switch only for segments with something in them; a chip opens the concern sheet', async () => {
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
    await screen.findByText('Reg. no RCI A41117, verified');
    expect(screen.queryByRole('group', { name: 'Kind of session' })).toBeNull();
  });
});

describe('D11.3 record fields', () => {
  it('Areas of work: the switch holds only the therapy_kinds offered, in Figma order, over the concerns', async () => {
    const rec = { ...RECORD, area_of_expertise: [], concerns: ['anxiety-disorders', 'relationship-skills', 'sexual-dysfunctions'], therapy_kinds: ['sexual', 'individual', 'couple'] };
    global.fetch = fakeFetch({ extra: { area_of_expertise: [], concerns: rec.concerns, therapy_kinds: rec.therapy_kinds } });
    render(<TherapistProfile therapist={rec} bookHref="/book/meera-nair" />);
    const group = await screen.findByRole('group', { name: 'Kind of session' });
    expect(within(group).getAllByRole('button').map((b) => b.textContent)).toEqual(['Individual', 'Couple', 'Sexual']);
    expect(screen.getByRole('button', { name: /^Anxiety disorders/ })).toBeInTheDocument();
    fireEvent.click(within(group).getByRole('button', { name: 'Couple' }));
    expect(screen.queryByRole('button', { name: /^Anxiety disorders/ })).toBeNull();
    expect(screen.getByRole('button', { name: /^Relationship skills/ })).toBeInTheDocument();
  });

  it('Training: a row per college field (degree over college), empty ones hidden, then the registration', async () => {
    global.fetch = fakeFetch({ extra: { registration_number: 'A41893', mphil_college: 'M.Phil in Clinical Psychology – NIMHANS, Bengaluru', ug_college: '', phd_college: null } });
    const { container } = render(<TherapistProfile therapist={RECORD} bookHref="/book/meera-nair" />);
    await screen.findByText('M.Phil in Clinical Psychology');
    const block = container.querySelector('[data-qualifications]');
    expect(within(block).getByText('NIMHANS, Bengaluru')).toBeInTheDocument();
    expect(within(block).getAllByRole('listitem')).toHaveLength(2);
    expect(within(block).getByText('Rehabilitation Council of India')).toBeInTheDocument();
    expect(within(block).getByText('Reg. no A41893, verified')).toBeInTheDocument();
    expect(screen.getByRole('heading', { level: 2, name: 'Training' })).toBeInTheDocument();
  });

  it('play turns into pause and back', async () => {
    global.fetch = fakeFetch();
    render(<TherapistProfile therapist={RECORD} bookHref="/book/meera-nair" />);
    const play = screen.getByRole('button', { name: "Play Meera's voice intro" });
    expect(play).toHaveAttribute('aria-pressed', 'false');
    await act(async () => { fireEvent.click(play); });
    expect(await screen.findByRole('button', { name: "Pause Meera's voice intro" })).toHaveAttribute('aria-pressed', 'true');
  });
});

it('one h1, the tabs, and the book bar', async () => {
  global.fetch = fakeFetch({ index: 0 });
  render(<TherapistProfile therapist={RECORD} bookHref="/book/meera-nair" />);
  await screen.findByRole('button', { name: 'Media' });
  expect(screen.getAllByRole('heading', { level: 1 })).toHaveLength(1);
  const nav = screen.getByRole('navigation', { name: 'Profile sections' });
  expect(within(nav).getAllByRole('button').map((b) => b.textContent)).toEqual(['Overview', 'About', 'Media']);
  expect(screen.getByText('Next free')).toBeInTheDocument();
  expect(screen.getByText('Pick a time')).toBeInTheDocument();
  expect(screen.getByRole('button', { name: 'Book now' })).toBeInTheDocument();
  expect(screen.getByRole('heading', { level: 2, name: 'From Meera' })).toBeInTheDocument();
  expect(within(screen.getByRole('group', { name: 'Media' })).getAllByRole('button').map((b) => b.textContent)).toEqual(['Articles', 'Videos', 'Podcasts']);
  expect(screen.getByRole('button', { name: "Play Meera's voice intro" })).toBeInTheDocument();
  expect(screen.getByText('Hear Meera')).toBeInTheDocument();
});

describe('fully booked (Figma 10905:9208)', () => {
  const NONE = [{ id: ID, nextAvailableAt: null }];

  it('says so, with one button to the care team on WhatsApp and no way to a time', async () => {
    global.fetch = fakeFetch({ order: NONE });
    const { container } = render(<TherapistProfile therapist={RECORD} bookHref="/book/meera-nair" />);
    expect(await screen.findByText('Fully booked right now')).toBeInTheDocument();
    const tell = screen.getByRole('link', { name: 'Tell me when Meera is free' });
    expect(tell.getAttribute('href')).toMatch(/^https:\/\/wa\.me\/\d+\?text=.*Meera/);
    expect(screen.queryByRole('button', { name: 'Book now' })).toBeNull();
    expect(container.querySelector('[data-next-free]')).toBeNull();
  });

  it('is never said when the times could not be read', async () => {
    global.fetch = fakeFetch({ order: NONE, slotsFail: true });
    render(<TherapistProfile therapist={RECORD} bookHref="/book/meera-nair" />);
    await screen.findByText('Reg. no RCI A41117, verified');
    await act(async () => { await new Promise((r) => { setTimeout(r, 30); }); });
    expect(screen.queryByText('Fully booked right now')).toBeNull();
    expect(screen.getByRole('button', { name: 'Book now' })).toBeInTheDocument();
  });
});

describe('a returning client (Figma 10905:8919)', () => {
  const PACK = { id: 77, psychologist_id: ID, total_sessions: 3, remaining_sessions: 2, remaining_sessions_for_booking: 2, status: 'active', valid_until: '2099-03-30T12:00:00Z' };

  it('shows what is left and books the next session from the pack', async () => {
    mockAuth = { user: { role: 'client' }, isLoading: false, isAuthenticated: () => true };
    global.fetch = fakeFetch({ clientPackages: [PACK] });
    const { container } = render(<TherapistProfile therapist={RECORD} bookHref="/book/meera-nair" />);
    expect(await screen.findByText('2 sessions left with Meera')).toBeInTheDocument();
    expect(screen.getByText('Use by 30 Mar 2099')).toBeInTheDocument();
    expect(container.querySelectorAll('[data-own-pack] i')).toHaveLength(3);
    expect(container.querySelectorAll('[data-own-pack] i[data-used]')).toHaveLength(1);
    fireEvent.click(screen.getByRole('button', { name: 'Book session 2' }));
    expect(mockPush).toHaveBeenCalledWith('/book/meera-nair?package=77');
  });

  it('asks for nothing when nobody is signed in', async () => {
    global.fetch = fakeFetch({ clientPackages: [PACK] });
    render(<TherapistProfile therapist={RECORD} bookHref="/book/meera-nair" />);
    await screen.findByText('Reg. no RCI A41117, verified');
    expect(global.fetch.mock.calls.some(([u]) => String(u).includes('/clients/'))).toBe(false);
    expect(screen.getByRole('button', { name: 'Book now' })).toBeInTheDocument();
  });
});
