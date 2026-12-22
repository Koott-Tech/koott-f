/** Story 5.7: which package a psychiatrist's 15 or 30 minute consultation is sold as. */
import { consultationChoice, consultationPackage, consultationTypeOf } from '@/lib/consultations';

const pack = (type, over = {}) => ({ id: `pkg-${type}`, package_type: type, session_count: 1, price: 900, is_active: true, name: 'Staff name', ...over });
const RECORD = { price: 2000, psychiatrist_15min_price: 850, psychiatrist_30min_price: 1500 };

describe('consultationTypeOf', () => {
  test.each([
    [{ consultation: 'psychiatry_15' }, 'psychiatry_15'],
    [{ id: 'a-uuid', package_type: 'psychiatry_30', price: 1 }, 'psychiatry_30'],
    [{ id: 'individual-15', package_type: 'individual_15', price: 1 }, 'psychiatry_15'],
    [{ id: 'individual-30' }, 'psychiatry_30'],
    [{ package_type: 'individual_30' }, 'psychiatry_30'],
  ])('%j is %s', (choice, type) => expect(consultationTypeOf(choice)).toBe(type));

  test.each([
    [null], [undefined], [{}], [{ id: 'individual', package_type: 'individual' }], [{ package_type: 'psychiatry_15_package_3' }],
    [{ id: 'individual-45' }], [{ package_type: 'cs_init_parent' }], [{ package_type: 'package_3' }],
  ])('%j is not a consultation', (choice) => expect(consultationTypeOf(choice)).toBeNull());
});

describe('consultationPackage', () => {
  test("the therapist's row of that type, whatever the order", () => {
    const rows = [pack('psychiatry_15_package_3', { session_count: 3 }), pack('psychiatry_30'), pack('psychiatry_15'), pack('individual')];
    expect(consultationPackage(rows, 'psychiatry_15')).toBe(rows[2]);
    expect(consultationPackage(rows, 'psychiatry_30')).toBe(rows[1]);
  });

  test('a switched-off row is passed over for an active one, and never sold alone', () => {
    const [off, on] = [pack('psychiatry_15', { id: 'old', is_active: false }), pack('psychiatry_15', { id: 'new' })];
    expect(consultationPackage([off, on], 'psychiatry_15')).toBe(on);
    expect(consultationPackage([off], 'psychiatry_15')).toBeNull();
  });

  test.each([
    ['no rows', []], ['nothing read', null], ['only the other length', [pack('psychiatry_30')]], ['only a bundle', [pack('psychiatry_15_package_3')]],
    ['no price', [pack('psychiatry_15', { price: null })]], ['a zero price', [pack('psychiatry_15', { price: 0 })]], ['no id', [pack('psychiatry_15', { id: null })]],
  ])('%s: nothing to sell', (_, rows) => expect(consultationPackage(rows, 'psychiatry_15')).toBeNull());
});

describe('consultationChoice', () => {
  test("the package's id, price and type under the page's own name", () => {
    expect(consultationChoice(RECORD, [pack('psychiatry_30', { price: 1600 })], 'psychiatry_30')).toMatchObject({
      id: 'pkg-psychiatry_30', price: 1600, package_type: 'psychiatry_30', session_count: 1, name: 'Individual Session (30 min)',
    });
  });

  test("nothing to sell: the record's price as before, no id, and the hourly calendar's type", () => {
    const off = [pack('psychiatry_15', { price: 700, is_active: false })];
    expect(consultationChoice(RECORD, off, 'psychiatry_15')).toMatchObject({ id: null, price: 850, package_type: 'individual_15', name: 'Individual Session (15 min)' });
    expect(consultationChoice({ price: 2000 }, [], 'psychiatry_30')).toMatchObject({ id: null, price: 2000, package_type: 'individual_30' });
  });
});
