import { planAction, planCard } from '../Pricing';

test.each([0, null, ''])('a plan priced %p says "Contact us", and is not bought', (price) => {
  const plan = { name: 'Care Pack', kind: 'per_session', price, unit: '/session', buyable: false };
  expect(planAction(plan)).toBe('ask');
  expect(planCard(plan)).toMatchObject({ price: 'Contact us', unit: '' });
});

test('a priced one is as before', () => {
  expect(planCard({ name: 'One', kind: 'per_session', price: 749, unit: '/session' })).toMatchObject({ price: 749, unit: '/session', cta: { label: 'Buy Now' } });
});
