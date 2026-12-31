/** @jest-environment jsdom */
import { act, fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import '@testing-library/jest-dom';
import { SWRConfig } from 'swr';

// Story 5.1: the four account sub-pages on the account chassis. Each list has four
// states (loading as skeletons, empty with today's sentence, error with Try again that
// re-runs only that read, and the rows), and a failed read is never shown as empty.
// Dates are India's, so it reads the same under TZ=UTC and TZ=America/Los_Angeles.

const api = {
  getClientPackages: jest.fn(),
  getReceipts: jest.fn(),
  getSessions: jest.fn(),
  downloadReceipt: jest.fn(),
  submitSessionFeedback: jest.fn(),
  updateProfile: jest.fn(),
};
const mockAuthApi = { getProfile: jest.fn() };
jest.mock('../../../../lib/api/client', () => {
  const { read } = jest.requireActual('../../../../lib/api/read');
  return {
    clientApi: new Proxy({}, { get: (_, k) => (...a) => api[k](...a) }),
    authApi: { getProfile: (...a) => mockAuthApi.getProfile(...a) },
    clientReads: {
      packages: read('client', '/clients/packages', () => api.getClientPackages()),
      receipts: read('client', '/clients/receipts', () => api.getReceipts()),
      sessions: read('client', '/clients/sessions', (p) => api.getSessions(p)),
    },
  };
});
const mockAuth = { user: null, login: jest.fn(), hasRole: () => true, isLoading: false, isRemembered: true };
jest.mock('next/navigation', () => ({ useRouter: () => ({ push: jest.fn(), replace: jest.fn(), back: jest.fn() }) }));
jest.mock('../../../../contexts/AuthContext', () => ({ useAuth: () => mockAuth }));

import Packages from '@/components/features/account/Packages';
import Receipts from '@/components/features/account/Receipts';
import Reports from '@/components/features/account/Reports';
import PersonalDetails from '@/components/features/account/PersonalDetails';
import { toastQueue } from '@/components/primitives/Toast';

const fail = () => Object.assign(new Error('Something went wrong on our side. Please try again in a moment.'), { status: 500 });
const never = () => new Promise(() => {});

async function show(ui) {
  await act(async () => {
    render(<SWRConfig value={{ provider: () => new Map(), dedupingInterval: 0 }}>{ui}</SWRConfig>);
  });
}

beforeEach(() => {
  Object.values(api).forEach((f) => f.mockReset());
  mockAuthApi.getProfile.mockReset();
  mockAuth.login.mockReset();
  toastQueue.visibleToasts.forEach((t) => toastQueue.close(t.key));
  window.scrollTo = jest.fn();
});

/* ── the shared rule ─────────────────────────────────────────────────────── */

describe.each([
  ['Packages', Packages, 'getClientPackages', 'My Packages', 'No packages purchased yet'],
  ['Receipts', Receipts, 'getReceipts', 'Payment Receipts', 'No receipts found'],
  ['Reports', Reports, 'getSessions', 'Reports and prescription', 'No reports available'],
])('%s', (_, Screen, call, heading, emptyTitle) => {
  const empty = { getClientPackages: { data: { clientPackages: [] } }, getReceipts: { data: [] }, getSessions: { data: { sessions: [], pagination: { total: 0 } } } }[call];

  test('one h1 with today\'s heading; loading is skeletons, no "Loading…" text and no spinner', async () => {
    api[call].mockImplementation(never);
    await show(<Screen />);
    expect(screen.getAllByRole('heading', { level: 1 })).toHaveLength(1);
    expect(screen.getByRole('heading', { level: 1, name: heading })).toBeInTheDocument();
    const busy = document.querySelector('[data-state="loading"]');
    expect(busy).toHaveAttribute('aria-busy', 'true');
    expect(document.body.textContent).not.toMatch(/Loading\.\.\.|Loading…/);
  });

  test('empty shows today\'s sentence in StateBlock', async () => {
    api[call].mockResolvedValue(empty);
    await show(<Screen />);
    expect(document.querySelector('[data-state="empty"]')).toBeInTheDocument();
    expect(screen.getByText(emptyTitle)).toBeInTheDocument();
  });

  test('a 500 shows the error block with Try again and Chat with us, never the empty one; Try again re-runs only this read', async () => {
    api[call].mockRejectedValueOnce(fail()).mockResolvedValueOnce(empty);
    await show(<Screen />);
    await waitFor(() => expect(document.querySelector('[data-state="error"]')).toBeInTheDocument());
    expect(screen.queryByText(emptyTitle)).not.toBeInTheDocument();
    expect(screen.getByText("We couldn't load this. Try again, or chat with us.")).toBeInTheDocument();
    expect(screen.getByRole('link', { name: 'Chat with us' })).toHaveAttribute('href', expect.stringContaining('wa.me'));
    const calls = Object.fromEntries(Object.entries(api).map(([k, f]) => [k, f.mock.calls.length]));
    await act(async () => { fireEvent.click(screen.getByRole('button', { name: 'Try again' })); });
    await waitFor(() => expect(screen.getByText(emptyTitle)).toBeInTheDocument());
    expect(api[call]).toHaveBeenCalledTimes(2);
    for (const [k, n] of Object.entries(calls)) if (k !== call) expect(api[k]).toHaveBeenCalledTimes(n);
  });

  test('no network: the error block, never the empty one', async () => {
    api[call].mockRejectedValue(Object.assign(new Error('Network error'), { status: 0, code: 'network' }));
    await show(<Screen />);
    await waitFor(() => expect(document.querySelector('[data-state="error"]')).toBeInTheDocument());
    expect(document.querySelector('[data-state="empty"]')).not.toBeInTheDocument();
  });
});

/* ── Packages ────────────────────────────────────────────────────────────── */

const MEERA = { id: 'p1', first_name: 'Meera', last_name: 'Nair', cover_image_url: null };
const pack = (over) => ({
  id: 'k1', psychologist: MEERA, total_sessions: 6, remaining_sessions: 3, purchased_at: '2026-11-20T11:04:00.000Z',
  total_amount: 8100, currency: 'INR', package: { name: '6 sessions', session_count: 6 }, ...over,
});

describe('Packages rows', () => {
  test('today\'s facts: therapist, package, counts, India\'s purchase day, amount, what is left', async () => {
    api.getClientPackages.mockResolvedValue({ data: { clientPackages: [pack(), pack({ id: 'k2', remaining_sessions: 0 })] } });
    await show(<Packages />);
    const [a, b] = screen.getAllByRole('article');
    expect(within(a).getByText('Meera Nair')).toBeInTheDocument();
    expect(within(a).getByText('6 sessions')).toBeInTheDocument();
    expect(within(a).getByText('Total Sessions:')).toBeInTheDocument();
    expect(within(a).getByText('20 Nov 2026')).toBeInTheDocument();
    expect(within(a).getByText('INR 8100')).toBeInTheDocument();
    expect(within(a).getByText('3 sessions remaining')).toBeInTheDocument();
    expect(within(b).getByText('No sessions remaining')).toBeInTheDocument();
    expect(api.getSessions).not.toHaveBeenCalled(); // the unused upcoming read is gone
  });

  // Story 8.2, requirement 6: a plan bought on Pricing (koott-b f961a98's row).
  const plan = (over) => pack({
    id: 'cp1', plan_id: 'plan-1', plan_name: 'Care Pack', plan_slug: 'care-pack', psychologist: null, psychologist_id: null, package: null,
    total_sessions: 3, remaining_sessions: 3, remaining_sessions_for_booking: 3, total_amount: 4500,
    expires_at: '2099-02-06T04:30:00.000Z', plan_therapist_types: [], ...over,
  });

  test('a plan: its name, "Valid until" (India\'s day), "<n> of <total> sessions left" and Book a session to the list', async () => {
    api.getClientPackages.mockResolvedValue({ data: { clientPackages: [plan({ remaining_sessions_for_booking: 2 }), pack({ id: 'k2' })] } });
    await show(<Packages />);
    const [a, b] = screen.getAllByRole('article');
    expect(within(a).getByText('Care Pack')).toBeInTheDocument();
    expect(within(a).getByText('Valid until 06 Feb 2099')).toBeInTheDocument();
    expect(within(a).getByText('2 of 3 sessions left')).toBeInTheDocument();
    expect(within(a).getByRole('link', { name: 'Book a session' })).toHaveAttribute('href', '/book-malayali-psychologists');
    expect(within(a).queryByText('Total Sessions:')).not.toBeInTheDocument();
    // A therapist package next to it reads exactly as before.
    expect(within(b).getByText('3 sessions remaining')).toBeInTheDocument();
    expect(within(b).queryByRole('link', { name: 'Book a session' })).not.toBeInTheDocument();
  });

  test('a plan bound to its therapist books on that therapist\'s page with the plan chosen', async () => {
    api.getClientPackages.mockResolvedValue({ data: { clientPackages: [plan({ psychologist_id: 'p1', psychologist: MEERA })] } });
    await show(<Packages />);
    expect(screen.getByText('Meera Nair')).toBeInTheDocument();
    expect(screen.getByRole('link', { name: 'Book a session' })).toHaveAttribute('href', '/book/meera-nair?package=cp1');
  });

  test('a therapist package with a session left to book: Book a session, with that package chosen (story 2.4)', async () => {
    api.getClientPackages.mockResolvedValue({ data: { clientPackages: [pack({ remaining_sessions_for_booking: 2 }), pack({ id: 'k2', remaining_sessions_for_booking: 0 })] } });
    await show(<Packages />);
    const [a, b] = screen.getAllByRole('article');
    expect(within(a).getByRole('link', { name: 'Book a session' })).toHaveAttribute('href', `/book/meera-nair?package=${pack().id}`);
    expect(within(b).queryByRole('link', { name: 'Book a session' })).not.toBeInTheDocument();
  });

  test('an ended plan says Expired, a used-up plan "All sessions used"; neither offers Book', async () => {
    api.getClientPackages.mockResolvedValue({ data: { clientPackages: [
      plan({ id: 'cp1', expires_at: '2020-01-01T00:00:00.000Z' }),
      plan({ id: 'cp2', remaining_sessions_for_booking: 0, remaining_sessions: 0 }),
    ] } });
    await show(<Packages />);
    const [a, b] = screen.getAllByRole('article');
    expect(within(a).getByText('Expired')).toBeInTheDocument();
    expect(within(a).queryByText(/Valid until/)).not.toBeInTheDocument();
    expect(within(b).getByText('All sessions used')).toBeInTheDocument();
    expect(screen.queryByRole('link', { name: 'Book a session' })).not.toBeInTheDocument();
  });

  test('five to a page', async () => {
    api.getClientPackages.mockResolvedValue({ data: { clientPackages: Array.from({ length: 7 }, (_, i) => pack({ id: `k${i}`, remaining_sessions: i })) } });
    await show(<Packages />);
    expect(screen.getAllByRole('article')).toHaveLength(5);
    await act(async () => { fireEvent.click(screen.getByRole('button', { name: 'Page 2' })); });
    expect(screen.getAllByRole('article')).toHaveLength(2);
    expect(screen.getByRole('button', { name: 'Page 2' })).toHaveAttribute('aria-current', 'page');
  });

  test('empty offers Browse Therapists to the listing', async () => {
    api.getClientPackages.mockResolvedValue({ data: { clientPackages: [] } });
    await show(<Packages />);
    expect(screen.getByText('You can browse therapists and purchase packages from the therapist list.')).toBeInTheDocument();
    expect(screen.getByRole('link', { name: 'Browse Therapists' })).toHaveAttribute('href', '/book-malayali-psychologists');
  });
});

/* ── Receipts ────────────────────────────────────────────────────────────── */

const receipt = (over) => ({
  id: 'r1', receipt_number: 'KT-2026-01842', session_date: '2026-11-26', session_time: '18:00:00',
  psychologist_name: 'Meera Nair', amount: 8100, session_type: 'package', package_session_count: 6, file_url: null, ...over,
});

describe('Receipts rows and download', () => {
  beforeEach(() => {
    window.URL.createObjectURL = jest.fn(() => 'blob:receipt');
    window.URL.revokeObjectURL = jest.fn();
  });

  test('today\'s facts: number, session day and time in India, amount through PriceRow', async () => {
    api.getReceipts.mockResolvedValue({ data: [receipt()] });
    await show(<Receipts />);
    const card = screen.getByRole('article');
    expect(within(card).getByText('Session with Meera Nair')).toBeInTheDocument();
    expect(within(card).getByText('Package of 6')).toBeInTheDocument();
    expect(within(card).getByText('KT-2026-01842')).toBeInTheDocument();
    expect(within(card).getByText('26 November 2026')).toBeInTheDocument();
    expect(within(card).getByText(/^06:00 (pm|PM)$/)).toBeInTheDocument();
    expect(within(card).getByText('₹8,100').closest('[data-price-row]')).toBeInTheDocument();
    expect(document.body.textContent).not.toMatch(/No authentication token found/);
  });

  test('a PDF downloads as Receipt-<number>.pdf, then "Downloaded"', async () => {
    api.getReceipts.mockResolvedValue({ data: [receipt()] });
    api.downloadReceipt.mockResolvedValue({ success: true, blob: new Blob(['%PDF']), contentType: 'application/pdf' });
    const click = jest.spyOn(HTMLAnchorElement.prototype, 'click').mockImplementation(function grab() { this.dataset.clicked = this.download; });
    await show(<Receipts />);
    await act(async () => { fireEvent.click(screen.getByRole('button', { name: 'Download Receipt' })); });
    expect(api.downloadReceipt).toHaveBeenCalledWith('r1');
    expect(click).toHaveBeenCalled();
    expect(click.mock.contexts[0].download).toBe('Receipt-KT-2026-01842.pdf');
    expect(await screen.findByText('Downloaded')).toBeInTheDocument();
    click.mockRestore();
  });

  test('a failed download shows koott-b\'s message on that row only', async () => {
    api.getReceipts.mockResolvedValue({ data: [receipt(), receipt({ id: 'r2', receipt_number: 'KT-2', psychologist_name: 'Arjun Varma' })] });
    api.downloadReceipt.mockRejectedValue(new Error('Receipt not found'));
    await show(<Receipts />);
    const [first, second] = screen.getAllByRole('article');
    await act(async () => { fireEvent.click(within(first).getByRole('button', { name: 'Download Receipt' })); });
    const alert = screen.getByRole('alert');
    expect(alert).toHaveTextContent('Receipt not found');
    expect(first.parentElement).toContainElement(alert);
    expect(second.parentElement).not.toContainElement(alert);
    expect(screen.getAllByRole('article')).toHaveLength(2);
    expect(screen.queryByText('Downloaded')).not.toBeInTheDocument();
  });

  test('a legacy receipt\'s file and koott-b\'s download link open only through httpsLink', async () => {
    const open = jest.spyOn(window, 'open').mockImplementation(() => ({}));
    api.getReceipts.mockResolvedValue({ data: [receipt({ id: 'old', file_url: 'https://files.example/r.pdf' }), receipt({ id: 'link' }), receipt({ id: 'bad', file_url: 'javascript:alert(1)' })] });
    api.downloadReceipt.mockResolvedValue({ success: true, data: { downloadUrl: 'https://files.example/l.pdf' } });
    await show(<Receipts />);
    const cards = screen.getAllByRole('article');
    await act(async () => { fireEvent.click(within(cards[0]).getByRole('button', { name: 'Download Receipt' })); });
    expect(open).toHaveBeenLastCalledWith('https://files.example/r.pdf', '_blank');
    expect(api.downloadReceipt).not.toHaveBeenCalled();
    await act(async () => { fireEvent.click(within(cards[1]).getByRole('button', { name: 'Download Receipt' })); });
    expect(open).toHaveBeenLastCalledWith('https://files.example/l.pdf', '_blank');
    await act(async () => { fireEvent.click(within(cards[2]).getByRole('button', { name: 'Download Receipt' })); });
    expect(open).toHaveBeenCalledTimes(2); // javascript: never opens
    expect(within(cards[2].parentElement).getByRole('alert')).toHaveTextContent('Failed to download receipt');
    open.mockRestore();
  });
});

/* ── Reports ─────────────────────────────────────────────────────────────── */

const ARJUN = { id: 'p2', first_name: 'Arjun', last_name: 'Varma' };
const done = (over) => ({
  id: 's1', status: 'completed', session_type: 'individual', scheduled_date: '2026-10-14', scheduled_time: '19:30:00',
  psychologist: ARJUN, summary: 'We talked about sleep.', report: 'Keep the sleep diary.', feedback: null, rating: null, ...over,
});

const reportRows = () => screen.getAllByRole('button').filter((b) => b.hasAttribute('data-report-card'));
const openReport = (row) => act(async () => { fireEvent.click(row); });

describe('Reports rows and sheets', () => {
  test('completed sessions, five a page, free assessments left out; the day and time in India', async () => {
    api.getSessions.mockResolvedValue({ data: { sessions: [done(), done({ id: 's2', session_type: 'free_assessment' }), done({ id: 's3', rating: 5, summary: null })], pagination: { total: 3 } } });
    await show(<Reports />);
    expect(api.getSessions).toHaveBeenCalledWith({ status: 'completed', page: 1, limit: 5 });
    expect(reportRows().map((r) => r.textContent)).toEqual(['Session summaryWed, 14 Oct, from Arjun', 'Session with ArjunWed, 14 Oct']);
  });

  test('the next page asks koott-b for page 2', async () => {
    api.getSessions.mockImplementation(async ({ page }) => ({ data: { sessions: [done({ id: `p${page}` })], pagination: { total: 7 } } }));
    await show(<Reports />);
    await act(async () => { fireEvent.click(screen.getByRole('button', { name: 'Next page' })); });
    await waitFor(() => expect(api.getSessions).toHaveBeenLastCalledWith({ status: 'completed', page: 2, limit: 5 }));
  });

  test('the full report opens in a sheet: the summary and the feedback, nothing written for therapists or the team', async () => {
    const PRIVATE = 'PRIVATE therapist note about the client';
    api.getSessions.mockResolvedValue({ data: { sessions: [done({
      feedback: 'It helped a lot.',
      report: null,
      session_notes: `${PRIVATE}\n\n--- Report ---\nPRIVATE to therapists.`,
    }), done({ id: 's9', summary_notes: `${PRIVATE} (summary_notes)`, report: 'PRIVATE to therapists too.' })], pagination: { total: 2 } } });
    await show(<Reports />);
    const [first, second] = reportRows();
    await openReport(first);
    const sheet = await screen.findByRole('dialog', { name: 'Complete Session Report' });
    expect(within(sheet).getByText('October 14, 2026')).toBeInTheDocument();
    expect(within(sheet).getByText('7:30 PM')).toBeInTheDocument();
    expect(within(sheet).getByText('Arjun Varma')).toBeInTheDocument();
    expect(within(sheet).getByText('We talked about sleep.')).toBeInTheDocument();
    expect(within(sheet).queryByText('Session Report')).toBeNull();
    expect(within(sheet).getByText('It helped a lot.')).toBeInTheDocument();
    expect(document.body.textContent).not.toContain('PRIVATE');
    await act(async () => { fireEvent.keyDown(sheet, { key: 'Escape' }); });
    await waitFor(() => expect(screen.queryByRole('dialog')).not.toBeInTheDocument());
    await openReport(second);
    const again = await screen.findByRole('dialog', { name: 'Complete Session Report' });
    expect(within(again).getByText('We talked about sleep.')).toBeInTheDocument();
    expect(document.body.textContent).not.toContain('PRIVATE');
  });

  test('feedback: the rating and the words are both needed; then the same call, and the report says "Feedback Submitted"', async () => {
    let given = false;
    api.getSessions.mockImplementation(async () => ({ data: { sessions: [done(given ? { rating: 4, feedback: 'Good' } : {})], pagination: { total: 1 } } }));
    api.submitSessionFeedback.mockImplementation(async () => { given = true; return { success: true }; });
    await show(<Reports />);
    await openReport(reportRows()[0]);
    await act(async () => { fireEvent.click(await screen.findByRole('button', { name: 'Give Feedback' })); });
    const sheet = await screen.findByRole('dialog', { name: 'Session Feedback' });
    const submit = within(sheet).getByRole('button', { name: 'Submit Feedback' });
    expect(submit).toBeEnabled();
    await act(async () => { fireEvent.click(submit); });
    expect(within(sheet).getByText('Please provide a rating')).toBeInTheDocument();
    expect(within(sheet).getByText('Feedback is required')).toBeInTheDocument();
    expect(api.submitSessionFeedback).not.toHaveBeenCalled();
    await act(async () => { fireEvent.click(within(sheet).getByRole('radio', { name: '4 stars' })); });
    expect(within(sheet).getByText('4 out of 5 stars')).toBeInTheDocument();
    fireEvent.change(within(sheet).getByRole('textbox', { name: 'Session Feedback' }), { target: { value: '  Good  ' } });
    await act(async () => { fireEvent.click(within(sheet).getByRole('button', { name: 'Submit Feedback' })); });
    expect(api.submitSessionFeedback).toHaveBeenCalledWith('s1', { feedback: 'Good', rating: 4 });
    await waitFor(() => expect(screen.queryByRole('dialog')).not.toBeInTheDocument());
    await openReport(reportRows()[0]);
    expect(await screen.findByText('Feedback Submitted')).toBeInTheDocument();
  });

  test('a refused feedback shows koott-b\'s message in the sheet and keeps it open', async () => {
    api.getSessions.mockResolvedValue({ data: { sessions: [done()], pagination: { total: 1 } } });
    api.submitSessionFeedback.mockRejectedValue(new Error('Feedback already submitted for this session'));
    await show(<Reports />);
    await openReport(reportRows()[0]);
    await act(async () => { fireEvent.click(await screen.findByRole('button', { name: 'Give Feedback' })); });
    const sheet = await screen.findByRole('dialog', { name: 'Session Feedback' });
    await act(async () => { fireEvent.click(within(sheet).getByRole('radio', { name: '5 stars' })); });
    fireEvent.change(within(sheet).getByRole('textbox', { name: 'Session Feedback' }), { target: { value: 'Thanks' } });
    await act(async () => { fireEvent.click(within(sheet).getByRole('button', { name: 'Submit Feedback' })); });
    expect(within(sheet).getByRole('alert')).toHaveTextContent('Feedback already submitted for this session');
    expect(screen.getByRole('dialog', { name: 'Session Feedback' })).toBeInTheDocument();
  });
});

/* ── Personal details ────────────────────────────────────────────────────── */

const ASHA = { id: 'u1', role: 'client', email: 'asha@example.test', profile: { first_name: 'Asha', last_name: 'Menon', phone_number: '+919876543210', phone_verified_at: '2026-12-01T00:00:00Z', child_name: 'Anu', child_age: 9 } };
const box = (name) => screen.getByRole('textbox', { name });
const saveIt = () => act(async () => { fireEvent.click(screen.getByRole('button', { name: 'Save' })); });

describe('Personal details (Figma 10947:10854)', () => {
  beforeEach(() => { mockAuth.user = ASHA; mockAuth.isLoading = false; });

  test('name, email and the verified number from the signed-in profile; only the name can be edited', async () => {
    await show(<PersonalDetails />);
    expect(screen.getByRole('heading', { level: 1, name: 'Personal details' })).toBeInTheDocument();
    expect(box('Name')).toHaveValue('Asha Menon');
    expect(box('Email id')).toHaveValue('asha@example.test');
    expect(box('Email id')).toHaveAttribute('readonly');
    expect(box('WhatsApp number')).toHaveValue('+91 9876543210');
    expect(box('WhatsApp number')).toHaveAttribute('readonly');
    expect(screen.getByText('Verified')).toBeInTheDocument();
    expect(screen.getAllByRole('textbox')).toHaveLength(3);
    expect(mockAuthApi.getProfile).not.toHaveBeenCalled();
  });

  test('with no name kept, it reads the profile once (GET /auth/profile)', async () => {
    mockAuth.user = { id: 'u1', role: 'client', profile: {} };
    mockAuthApi.getProfile.mockResolvedValue({ data: { user: { profile: { first_name: 'Read', phone_number: '+919000000000' } } } });
    await show(<PersonalDetails />);
    expect(await screen.findByDisplayValue('Read')).toBeInTheDocument();
    expect(mockAuthApi.getProfile).toHaveBeenCalledTimes(1);
  });

  test('Save sends the name alone, reads the profile again, keeps it signed in and says so in a toast', async () => {
    api.updateProfile.mockResolvedValue({ success: true });
    const fresh = { ...ASHA, profile: { ...ASHA.profile, last_name: 'M' } };
    mockAuthApi.getProfile.mockResolvedValue({ data: { user: fresh } });
    await show(<PersonalDetails />);
    fireEvent.change(box('Name'), { target: { value: 'Asha M ' } });
    await saveIt();
    expect(api.updateProfile).toHaveBeenCalledWith({ first_name: 'Asha', last_name: 'M' });
    expect(mockAuth.login).toHaveBeenCalledWith(fresh, { remember: true });
    expect(await screen.findByText('Profile saved successfully.')).toBeInTheDocument();
  });

  test('a number not verified yet is not called so, can be edited, and goes along', async () => {
    mockAuth.user = { ...ASHA, profile: { ...ASHA.profile, phone_verified_at: null } };
    api.updateProfile.mockResolvedValue({ success: true });
    mockAuthApi.getProfile.mockResolvedValue({ data: { user: mockAuth.user } });
    await show(<PersonalDetails />);
    expect(screen.queryByText('Verified')).not.toBeInTheDocument();
    fireEvent.change(box('WhatsApp number'), { target: { value: '9876500000' } });
    await saveIt();
    expect(api.updateProfile).toHaveBeenCalledWith({ first_name: 'Asha', last_name: 'Menon', phone_number: '+919876500000' });
  });

  test('the name left empty: the button stays enabled, a sentence under it, focus on it, nothing sent', async () => {
    await show(<PersonalDetails />);
    fireEvent.change(box('Name'), { target: { value: '' } });
    expect(screen.getByRole('button', { name: 'Save' })).toBeEnabled();
    await saveIt();
    expect(screen.getByText('Enter your name.')).toBeInTheDocument();
    expect(box('Name')).toHaveAttribute('aria-invalid', 'true');
    await waitFor(() => expect(box('Name')).toHaveFocus());
    expect(api.updateProfile).not.toHaveBeenCalled();
  });

  test('a failed save shows koott-b\'s message and keeps what was typed', async () => {
    api.updateProfile.mockRejectedValue(new Error('We could not save that.'));
    await show(<PersonalDetails />);
    fireEvent.change(box('Name'), { target: { value: 'Ashaa' } });
    await saveIt();
    expect(screen.getByRole('alert')).toHaveTextContent('We could not save that.');
    expect(box('Name')).toHaveValue('Ashaa');
    expect(screen.queryByText('Profile saved successfully.')).not.toBeInTheDocument();
  });
});
