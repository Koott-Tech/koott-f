/** @jest-environment jsdom */
/** The 404 page's footer: today's at once, then what staff published; today's stays on any trouble. */
import '@testing-library/jest-dom';
import { act, render, screen } from '@testing-library/react';
import NotFound from '@/app/not-found';

jest.mock('../../../components/site/SiteHeader', () => ({ SiteHeader: () => null }));
jest.mock('../../../components/site/WhatsAppButton', () => ({ WhatsAppButton: () => null }));

const answer = (status, body) => Promise.resolve({ ok: status < 400, status, headers: new Headers({ 'content-type': 'application/json' }), json: async () => body, text: async () => JSON.stringify(body) });
const stored = (data) => answer(200, { success: true, message: 'OK', data: { key: 'site_footer', data } });
const show = async () => { await act(async () => { render(<NotFound />); }); return document.querySelector('footer').textContent; };
let realFetch;
beforeEach(() => { realFetch = global.fetch; });
afterEach(() => { global.fetch = realFetch; });

test('what staff published is shown, on the 404 page too', async () => {
  global.fetch = jest.fn(() => stored({ brand: { company: 'Koott Example Ltd', address: 'Kochi' } }));
  expect(await show()).toContain('Koott Example Ltd');
  expect(screen.getByRole('heading', { name: 'Page not found' })).toBeInTheDocument();
  expect(String(global.fetch.mock.calls[0][0])).toMatch(/\/site-config\/site_footer$/);
});

test.each([['nothing stored', () => stored(null)], ['an error', () => answer(500, {})], ['no answer', () => Promise.reject(new TypeError('down'))], ['a wrong shape', () => stored([1])]])('today’s footer stays: %s', async (_, reply) => {
  global.fetch = jest.fn(() => stored(null));
  const today = await show();
  document.body.innerHTML = '';
  global.fetch = jest.fn(reply);
  expect(await show()).toBe(today);
});
