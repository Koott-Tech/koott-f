/** @jest-environment jsdom */
// Story 8.1, requirements 4 and 7: /plans-pricing reads its plans from koott-b
// (GET /api/plans through lib/plans, tagged `plans`, revalidated, not dynamic)
// and its intro and fine print from site_pricing, rendered as the server
// renders it with fetch answered by the mock backend (koott-b 8.1-B's shapes,
// seeded from 0047 = the plans the page showed before). The text must be what
// the page showed before 8.1, card for card (EXPECTED_CARDS was taken from the
// old src/data/pricingPlans.js PRICING_PLANS). The rename → revalidate → new
// render path is in rename.test.js (node: the revalidate route needs Request).

import '@testing-library/jest-dom';
import { render, screen, within } from '@testing-library/react';
import PlansPricingPage, * as route from '@/app/plans-pricing/page';
import { PRICING_DEFAULTS } from '@/data/pricingPlans';
import { createMockApi } from '../../../../e2e/support/mock/api.mjs';

/** What each card said before 8.1: name, price line, note, features, button. */
const EXPECTED_CARDS = [
  ['Single Session', '₹749 per session', '50 minute session', ['Counselling or Psychotherapy', 'One 50-minute session', 'Choose your own therapist'], 'Buy Now'],
  ['3 Session Pack', 'Contact us', 'Three sessions', ['Three counselling sessions', 'Use them at your own pace'], 'Ask about this plan'],
  ['Well being', '₹4,999', 'Valid for 45 days', ['With a junior psychologist', 'Valid for 45 days', 'Koottukaari'], 'Buy Now'],
  ['Well Being +', '₹7,499', 'Valid for 90 days', ['Valid for 90 days', 'Koottukaari'], 'Buy Now'],
  ['Wellbeing', '₹6,999', 'Valid for 45 days', ['With a junior psychologist', 'Valid for 45 days', 'Koottukaari +'], 'Buy Now'],
  ['Wellbeing +', '₹9,999', 'Valid for 90 days', ['With a senior psychologist', 'Valid for 90 days', 'Koottukaari +'], 'Buy Now'],
];
/** Only the Wellbeing card was highlighted. */
const HIGHLIGHTED = ['Wellbeing'];

const realFetch = global.fetch;
const ENV = { ...process.env };
let api;
let calls;

function useMock({ fail = false, answer } = {}) {
  api = api || createMockApi({});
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

const cards = () => screen.getAllByRole('article');
const cardText = (card) => [
  within(card).getByRole('heading', { level: 2 }).textContent,
  card.querySelector('.kpp-price').textContent,
  card.querySelector('.kpp-note')?.textContent ?? null,
  within(card).getAllByRole('listitem').map((li) => li.textContent),
  within(card).getByRole('link').textContent,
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
    expect(cards().filter((c) => c.classList.contains('is-on')).map((c) => within(c).getByRole('heading').textContent)).toEqual(HIGHLIGHTED);
    for (const link of screen.getAllByRole('link', { name: /Buy Now|Ask about this plan/ })) {
      expect(link).toHaveAttribute('href', '/book-malayali-psychologists');
    }
    expect(document.querySelector('.kpp-fine').textContent).toBe(PRICING_DEFAULTS.fine);
    expect(screen.getByRole('link', { name: 'refund policy' })).toHaveAttribute('href', '/refund-policy');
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
    expect(screen.queryAllByRole('article')).toHaveLength(0);
  });

  test('koott-b down: the render throws (ISR keeps the last good page); during next build it renders with no cards', async () => {
    useMock({ fail: true });
    await expect(PlansPricingPage()).rejects.toThrow('Plans unavailable');
    process.env.NEXT_PHASE = 'phase-production-build';
    render(await PlansPricingPage());
    expect(screen.queryAllByRole('article')).toHaveLength(0);
  });
});
