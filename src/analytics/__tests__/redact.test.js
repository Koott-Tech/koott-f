/** @jest-environment node */
// Story 6.1, requirement 3: no address that leaves Koott names a condition, a
// therapist, an assessment, an event, a job or a session, and no search term goes along.
import fs from 'node:fs';
import path from 'node:path';
import { CONDITION_SLUGS } from '@/data/conditions';
import { redactPath, redactUrl } from '../redact';

/** Every address src/app serves, its dynamic parts filled with a word that must not come out. */
const APP = path.resolve(__dirname, '../../app');
function routes(dir = APP, parts = []) {
  return fs.readdirSync(dir, { withFileTypes: true }).flatMap((e) => {
    if (e.isDirectory()) return routes(path.join(dir, e.name), /^\(.*\)$/.test(e.name) ? parts : [...parts, e.name]);
    return /^page\.(jsx?|tsx?)$/.test(e.name) ? [`/${parts.map((p) => (p.startsWith('[') ? 'secret-depression' : p)).join('/')}`] : [];
  });
}

/** All that may ever come out: one plain first part, or a payment page by name. */
const ALLOWED = new Set([
  '/', '/topic', '/blog', '/payment', '/payment/success', '/payment/failure', '/payment/complete',
  '/about', '/about-us', '/agreement', '/ads', '/assessments', '/auth', '/better-parenting', '/book', '/book-malayali-psychologists',
  '/career', '/contact-us', '/event-details', '/event-list', '/events', '/faq', '/get-in-touch', '/guide', '/jobs', '/messages',
  '/online-child-psychologist', '/plans-pricing', '/privacy-policy', '/profile', '/refund-policy', '/refundpolicy',
  '/terms-and-conditions', '/therapist-profile', '/therapy-agreement',
]);

test('every page of src/app comes out as a plain address, nothing of its dynamic parts', () => {
  const all = routes();
  expect(all.length).toBeGreaterThan(60);
  for (const route of all) {
    const out = redactPath(route);
    expect([route, out, ALLOWED.has(out)]).toEqual([route, out, true]);
    expect(out).not.toMatch(/secret/);
  }
});

test('every condition page is /topic', () => {
  for (const slug of CONDITION_SLUGS) expect([slug, redactPath(`/${slug}`)]).toEqual([slug, '/topic']);
});

test.each([
  ['/online-child-psychologist/meera-nair', '/online-child-psychologist'],
  ['/assessments/adhd', '/assessments'],
  ['/event-details/marital-conflict-workshop-april', '/event-details'],
  ['/jobs/psychologist', '/jobs'],
  ['/profile/sessions/s-9', '/profile'],
  ['/book/meera-nair', '/book'],
  ['/counselling/ocd-treatment', '/topic'],
  ['/service-page/meera-nair', '/topic'],
  ['/post/abuse', '/blog'],
  ['/payment/success', '/payment/success'],
  ['/payment/success/order_1', '/payment/success'],
  ['/payment/order_1', '/payment'],
  ['/about-us/', '/about-us'],
  ['/', '/'],
])('%s → %s', (from, to) => { expect(redactPath(from)).toBe(to); });

test('the query keeps the click ids and the campaign\'s source, medium and name only', () => {
  expect(redactUrl('https://www.koott.in/anxiety-treatment?utm_source=google&utm_medium=cpc&utm_campaign=kerala&utm_term=panic+attacks&utm_content=anxiety&gclid=G1&gbraid=B1&wbraid=W1&fbclid=F1&concern=ocd#panic'))
    .toBe('https://www.koott.in/topic?utm_source=google&utm_medium=cpc&utm_campaign=kerala&gclid=G1&gbraid=B1&wbraid=W1');
  expect(redactUrl('https://www.koott.in/payment/success?razorpay_order_id=order_1&razorpay_payment_id=pay_1&razorpay_signature=s'))
    .toBe('https://www.koott.in/payment/success');
});
