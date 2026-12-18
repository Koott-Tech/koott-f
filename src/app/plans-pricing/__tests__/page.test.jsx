/** @jest-environment jsdom */
// Story 8.1, requirements 4 and 7: /plans-pricing reads its plans from koott-b
// (GET /api/plans through lib/plans, tagged `plans`, revalidated, not dynamic)
// and its intro and fine print from site_pricing, rendered as the server
// renders it with fetch answered by the mock backend (koott-b 8.1-B's shapes,
// seeded from 0047 = the plans the page showed before). The rename → revalidate
// → new render path is in rename.test.js (node: the revalidate route needs Request).
//
// Story 8.2, requirements 1 and 2: the page is on PageHead and PlanGrid's PlanCard
// grid with today's words (EXPECTED_CARDS was taken from the old
// src/data/pricingPlans.js PRICING_PLANS); only the buttons follow koott-b's
// `buyable`: a buyable plan's "Buy Now" opens the checkout, the per-session card
// keeps "Buy Now" to the listing, and a plan that can't be bought online says
// "Ask about this plan" and opens WhatsApp (the four seeded wellbeing plans have
// no sessions yet, so they are not buyable: H38 / the story's held question 6).

import '@testing-library/jest-dom';
import { render, screen, within } from '@testing-library/react';
import PlansPricingPage, * as route from '@/app/plans-pricing/page';
import { PRICING_DEFAULTS } from '@/data/pricingPlans';
import { createMockApi } from '../../../../e2e/support/mock/api.mjs';

// Signed out, as every visitor is in the server's HTML (AuthModal reads useAuth).
jest.mock('next/navigation', () => ({ useRouter: () => ({ push: () => {}, replace: () => {}, refresh: () => {} }), usePathname: () => '/plans-pricing' }));
jest.mock('../../../contexts/AuthContext', () => ({ useOptionalAuth: () => ({ user: null, isLoading: false }), useAuth: () => ({ user: null, isLoading: false, login: () => {}, isRemembered: true }) }));

const ASK = 'Ask about this plan';
/** What each card says: name, price line, note, features, button (today's words; 8.2 changes only the buttons). */
const EXPECTED_CARDS = [
  ['Single Session', '₹749per session', '50 minute session', ['Counselling or Psychotherapy', 'One 50-minute session', 'Choose your own therapist'], 'Buy Now'],
  ['3 Session Pack', 'Contact us', 'Three sessions', ['Three counselling sessions', 'Use them at your own pace'], ASK],
  ['Well being', '₹4,999', 'Valid for 45 days', ['With a junior psychologist', 'Valid for 45 days', 'Koottukaari'], ASK],
  ['Well Being +', '₹7,499', 'Valid for 90 days', ['Valid for 90 days', 'Koottukaari'], ASK],
  ['Wellbeing', '₹6,999', 'Valid for 45 days', ['With a junior psychologist', 'Valid for 45 days', 'Koottukaari +'], ASK],
  ['Wellbeing +', '₹9,999', 'Valid for 90 days', ['With a senior psychologist', 'Valid for 90 days', 'Koottukaari +'], ASK],
];
/** Only the Wellbeing card was highlighted. */
const HIGHLIGHTED = ['Wellbeing'];

const realFetch = global.fetch;
const ENV = { ...process.env };
let api;
let calls;

function useMock({ fail = false, answer, switches } = {}) {
  api = api || createMockApi({ switches });
  calls = [];
  global.fetch = jest.fn(async (url, init = {}) => {
    const u = String(url);
    calls.push({ url: u, init });
    if (fail && u.includes('/api/plans')) throw new TypeError('fetch failed');
    if (answer && u.includes('/api/plans')) return { ok: true, status: 200, headers: new Headers(), json: async () => answer, text: async () => JSON.stringify(answer) };
    const out = api.handle({ method: init.method || 'GET', url: u, body: init.body ? JSON.parse(init.body) : null });
    return {
      ok: out.status >= 200 && out.status < 300, status: out.status, headers: new Headers(), json: async () => out.body, text: async () => JSON.stringify(out.body),
    };
  });
}

beforeEach(() => {
  api = null;
  process.env = { ...ENV };
  delete process.env.NEXT_PHASE;
});
afterEach(() => { global.fetch = realFetch; });
afterAll(() => { process.env = ENV; });

const cards = () => [...document.querySelectorAll('[data-plan-card]')];
const cardText = (card) => [
  within(card).getByRole('heading', { level: 2 }).textContent,
  card.querySelector('[data-plan-price]').textContent,
  card.querySelector('[data-plan-note]')?.textContent ?? null,
  [...card.querySelectorAll('[data-plan-include]')].map((li) => li.textContent),
  within(card).getByRole(/Buy Now/.test(card.textContent) && !card.querySelector('a') ? 'button' : 'link').textContent,
];

describe('/plans-pricing', () => {
  test('is revalidated (300 s), not dynamic; the metadata is unchanged', () => {
    expect(route.dynamic).toBeUndefined();
    expect(route.revalidate).toBe(300);
    expect(route.metadata.title).toEqual({ absolute: 'Plans & Pricing | Koott' });
    expect(route.metadata.alternates).toEqual({ canonical: 'https://www.koott.in/plans-pricing' });
  });

  test('shows the six seeded plans exactly as the page did before 8.1, in order', async () => {
    useMock();
    render(await PlansPricingPage());
    expect(screen.getAllByRole('heading', { level: 1 }).map((h) => h.textContent)).toEqual([PRICING_DEFAULTS.intro.title]);
    expect(screen.getByText(PRICING_DEFAULTS.intro.lead)).toBeInTheDocument();
    expect(cards().map(cardText)).toEqual(EXPECTED_CARDS);
    expect(cards().filter((c) => c.hasAttribute('data-highlight')).map((c) => within(c).getByRole('heading').textContent)).toEqual(HIGHLIGHTED);
    // The per-session card keeps Buy Now to the list (sessions are priced per therapist).
    expect(screen.getByRole('link', { name: 'Buy Now' })).toHaveAttribute('href', '/book-malayali-psychologists');
    // A plan that can't be bought online opens WhatsApp (lib/contact), in a new tab, never the list.
    for (const link of screen.getAllByRole('link', { name: ASK })) {
      expect(link.getAttribute('href')).toMatch(/^https:\/\/wa\.me\/918606040400\?text=/);
      expect(link).toHaveAttribute('target', '_blank');
    }
    expect(document.querySelector('[data-pricing] > p:last-of-type').textContent).toBe(PRICING_DEFAULTS.fine);
    expect(screen.getByRole('link', { name: 'refund policy' })).toHaveAttribute('href', '/refund-policy');
    // The 12 Dec skin, on the page's own root.
    expect(document.querySelector('[data-pricing]')).toHaveAttribute('data-k-skin', 'dec12');
  });

  test('a buyable plan (koott-b says so) gets a Buy Now button, not a link', async () => {
    useMock({ switches: { buyablePlans: true } });
    render(await PlansPricingPage());
    const care = cards().find((c) => c.textContent.includes('Care Pack (e2e)'));
    expect(within(care).getByRole('button', { name: 'Buy Now' })).toBeInTheDocument();
    expect(within(care).queryByRole('link')).toBeNull();
    expect(cardText(care)).toEqual(['Care Pack (e2e)', '₹4,500', 'Valid for 60 days', ['Three sessions with one therapist', 'Valid for 60 days'], 'Buy Now']);
    // The seeded six are the same, in front of it.
    expect(cards().slice(0, 6).map(cardText)).toEqual(EXPECTED_CARDS);
  });

  test('reads GET /api/plans with the plans tag and site_pricing with the pages tag, both for 300 s, no cookie', async () => {
    useMock();
    await PlansPricingPage();
    const plans = calls.find((c) => /\/api\/plans$/.test(c.url));
    expect(plans.init.next).toEqual({ revalidate: 300, tags: ['plans'] });
    const pricing = calls.find((c) => c.url.endsWith('/site-config/site_pricing'));
    expect(pricing.init.next).toEqual({ revalidate: 300, tags: ['pages'] });
    for (const c of calls) expect(new Headers(c.init.headers || {}).get('authorization')).toBeNull();
    expect(calls.some((c) => c.url.includes('/admin/'))).toBe(false);
  });

  test('a plans list stored in site_pricing by the old editor is ignored; its intro and fine print are used', async () => {
    useMock();
    const handle = api.handle;
    api.handle = (req) => (req.url.endsWith('/site-config/site_pricing')
      ? { status: 200, body: { success: true, data: { key: 'site_pricing', data: { intro: { title: 'Edited title', lead: '' }, plans: [{ id: 'x', name: 'Old stored plan', price: 1 }], fine: 'Edited fine print.' } } } }
      : handle(req));
    render(await PlansPricingPage());
    expect(screen.getByRole('heading', { level: 1 })).toHaveTextContent('Edited title');
    expect(screen.queryByText('Old stored plan')).toBeNull();
    expect(cards()).toHaveLength(6);
    expect(screen.getByText('Edited fine print.')).toBeInTheDocument();
  });

  test('draft and retired plans are not shown', async () => {
    useMock();
    render(await PlansPricingPage());
    expect(screen.queryByText('Family Pack (e2e)')).toBeNull();
    expect(screen.queryByText('Starter Pack (e2e)')).toBeNull();
  });

  test('before 0047 (ready: false) the page shows the intro and fine print with no cards', async () => {
    useMock({ answer: { success: true, message: 'Plans', data: { ready: false, plans: [] } } });
    render(await PlansPricingPage());
    expect(screen.getByRole('heading', { level: 1 })).toHaveTextContent(PRICING_DEFAULTS.intro.title);
    expect(cards()).toHaveLength(0);
  });

  test('koott-b down: the render throws (ISR keeps the last good page); during next build the intro and StateBlock\'s error, never an empty page', async () => {
    useMock({ fail: true });
    await expect(PlansPricingPage()).rejects.toThrow('Plans unavailable');
    process.env.NEXT_PHASE = 'phase-production-build';
    render(await PlansPricingPage());
    expect(cards()).toHaveLength(0);
    expect(screen.getByRole('heading', { level: 1 })).toHaveTextContent(PRICING_DEFAULTS.intro.title);
    expect(screen.getByText("We couldn't load this. Try again, or chat with us.")).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Try again' })).toBeInTheDocument();
  });
});
