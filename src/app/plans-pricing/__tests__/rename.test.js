// Story 8.1, requirement 4: a change reaches Pricing without a deploy. With
// koott-b mocked (e2e/support/mock, 8.1-B's shapes): a plan renamed through the
// staff API → koott-b's revalidate call carries `plans` (its revalidateAfter,
// recorded by the mock after the 2xx write) → koott-f's POST /api/revalidate
// expires that tag → the next server render of /plans-pricing shows the new name.
jest.mock('next/cache', () => ({ revalidateTag: jest.fn(), revalidatePath: jest.fn() }));
jest.mock('next/navigation', () => ({ useRouter: () => ({ push: () => {}, replace: () => {}, refresh: () => {} }), usePathname: () => '/plans-pricing' }));
jest.mock('../../../contexts/AuthContext', () => ({ useOptionalAuth: () => ({ user: null }), useAuth: () => ({ user: null, login: () => {}, isRemembered: true }) }));

import { renderToStaticMarkup } from 'react-dom/server';
import { revalidateTag } from 'next/cache';
import PlansPricingPage from '@/app/plans-pricing/page';
import { POST as revalidate } from '@/app/api/revalidate/route';
import { createMockApi } from '../../../../e2e/support/mock/api.mjs';

const realFetch = global.fetch;
const ENV = { ...process.env };
let api;

beforeEach(() => {
  process.env = { ...ENV, REVALIDATE_SECRET: 's3cret' };
  api = createMockApi({});
  global.fetch = jest.fn(async (url, init = {}) => {
    const out = api.handle({ method: init.method || 'GET', url: String(url) });
    return new Response(JSON.stringify(out.body), { status: out.status, headers: { 'Content-Type': 'application/json' } });
  });
});
afterEach(() => { global.fetch = realFetch; });
afterAll(() => { process.env = ENV; });

const names = (html) => [...html.matchAll(/<h2 class="name">([^<]*)<\/h2>/g)].map((m) => m[1]);

test('rename through the staff API → revalidate carries plans → the next render shows the new name', async () => {
  expect(names(renderToStaticMarkup(await PlansPricingPage()))).toEqual(['Single Session', '3 Session Pack', 'Well being', 'Well Being +', 'Wellbeing', 'Wellbeing +']);

  const id = api.handle({ method: 'GET', url: '/api/admin/plans' }).body.data.plans.find((p) => p.slug === 'wellbeing').id;
  const saved = api.handle({ method: 'PUT', url: `/api/admin/plans/${id}`, body: { name: 'Wellbeing Max' } });
  expect(saved.status).toBe(200);
  expect(api.state.revalidations).toEqual([{ tags: ['plans'] }]);

  const res = await revalidate(new Request('http://koott.test/api/revalidate', {
    method: 'POST', headers: { 'x-revalidate-secret': 's3cret' }, body: JSON.stringify(api.state.revalidations[0]),
  }));
  expect(await res.json()).toEqual({ ok: true, revalidated: ['plans'] });
  expect(revalidateTag).toHaveBeenCalledWith('plans', { expire: 0 });

  expect(names(renderToStaticMarkup(await PlansPricingPage()))).toEqual(['Single Session', '3 Session Pack', 'Well being', 'Well Being +', 'Wellbeing Max', 'Wellbeing +']);
});

test('a refused write (400) sends no revalidate call', () => {
  const id = api.handle({ method: 'GET', url: '/api/admin/plans' }).body.data.plans[0].id;
  const out = api.handle({ method: 'PUT', url: `/api/admin/plans/${id}`, body: { price: -1 } });
  expect(out.status).toBe(400);
  expect(out.body).toEqual({ success: false, message: 'Price must be 0 or more.', code: 'INVALID_PLAN', field: 'price' });
  expect(api.state.revalidations).toBeUndefined();
});
