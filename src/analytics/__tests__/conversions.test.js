/** @jest-environment jsdom */
// Story 6.1, requirement 1: one verified payment, one conversion on each platform; none
// for anything else. koott-b's answers are its real shapes (paymentStatusController).
import { BOTH, DEFAULT, ON, storeConsent, setSwitches } from '../__fixtures__/switches';

const mockState = jest.fn();
jest.mock('../../lib/api/client', () => ({
  analyticsApi: { consent: jest.fn(), events: jest.fn(() => Promise.resolve()) },
  checkoutApi: { paymentState: (...a) => mockState(...a) },
}));

const ORDER = 'order_Test0001';
const PAYMENT = '7c0de000-1111-4222-8333-444444444444';
const answer = (status, payment = {}, rest = {}) => ({
  success: true, data: { orderId: ORDER, status, payment: { id: PAYMENT, status: 'success', amount: 1500, ...payment }, ...rest },
});
const MINUTE = 60_000;
const flush = async (ms = 0) => { await jest.advanceTimersByTimeAsync(ms); };
const sent = () => (window.dataLayer || []).map((a) => Array.from(a)).filter(([k, name]) => k === 'event' && name !== 'page_view');
const finishAll = () => sent().forEach(([, , e]) => e.event_callback());
const saved = () => JSON.parse(localStorage.getItem('koott_conversions') || '{}')[ORDER];

/** A page load: fresh modules, the same browser storage. */
function pageLoad() {
  jest.resetModules();
  delete window.dataLayer;
  return require('../index');
}

beforeEach(() => {
  jest.useFakeTimers({ now: Date.parse('2026-12-08T10:00:00+05:30') });
  localStorage.clear();
  setSwitches(ON);
  storeConsent(BOTH);
  global.fetch = jest.fn().mockResolvedValue({ ok: true, json: async () => ({ country: null }) });
  mockState.mockReset();
  window.history.replaceState(null, '', '/book/meera-nair');
});
afterEach(() => { jest.useRealTimers(); jest.restoreAllMocks(); delete navigator.locks; });
afterAll(() => setSwitches({}));

describe('what counts', () => {
  test('a session, COMPLETED and paid: one on each platform, with koott-b\'s amount and the payment\'s own id', async () => {
    mockState.mockResolvedValue(answer('COMPLETED', { amount: '1300.50' }));
    pageLoad().reportPayment(ORDER);
    await flush();
    expect(sent().map(([, name, e]) => [name, e.send_to, e.value, e.currency, e.transaction_id])).toEqual([
      ['conversion', 'AW-000000000/TestLabel', 1300.5, 'INR', PAYMENT],
      ['purchase', 'G-TEST000000', 1300.5, 'INR', PAYMENT],
    ]);
    expect(mockState).toHaveBeenCalledTimes(1);
    expect(JSON.stringify(sent())).not.toContain(ORDER);
  });

  test('a plan or an assessment, PAYMENT_SUCCESS for good: counted on the second read, 3 seconds later', async () => {
    mockState.mockResolvedValue(answer('PAYMENT_SUCCESS', { currency: 'INR' }));
    pageLoad().reportPayment(ORDER);
    await flush(2999);
    expect(sent()).toHaveLength(0);
    await flush(1);
    expect(sent()).toHaveLength(2);
    expect(mockState).toHaveBeenCalledTimes(2);
  });

  test.each([['23 hours ago', '2026-12-07T11:00:00+05:30'], ['no time in the answer', null]])('paid %s: counted', async (_, paidAt) => {
    mockState.mockResolvedValue(answer('COMPLETED', { paidAt }));
    pageLoad().reportPayment(ORDER);
    await flush();
    expect(sent()).toHaveLength(2);
  });

  test('slow to be confirmed: pending, an error, then COMPLETED', async () => {
    mockState.mockResolvedValueOnce(answer('PAYMENT_PENDING', { status: 'pending' }))
      .mockRejectedValueOnce(new Error('offline')).mockResolvedValue(answer('COMPLETED'));
    pageLoad().reportPayment(ORDER);
    await flush(8000);
    expect(sent()).toHaveLength(2);
  });

  test('the answer\'s own currency, when koott-b sends one', async () => {
    mockState.mockResolvedValue(answer('COMPLETED', { currency: 'aed' }));
    pageLoad().reportPayment(ORDER);
    await flush();
    expect(sent()[0][2].currency).toBe('AED');
  });
});

describe('what never counts', () => {
  test.each([
    ['waiting for payment', answer('PAYMENT_PENDING', { status: 'pending' })],
    ['slot held', answer('SLOT_HELD', { status: 'pending' })],
    ['failed', answer('FAILED', { status: 'failed' })],
    ['expired', answer('EXPIRED', { status: 'pending' })],
    ['expired though paid', answer('EXPIRED')],
    ['slot taken, refunded', answer('SLOT_TAKEN', { status: 'refunded' })],
    ['slot taken, the refund failed (the payment still says success)', answer('SLOT_TAKEN')],
    ['refunded later (the booking still says COMPLETED)', answer('COMPLETED', { status: 'refunded' })],
    ['COMPLETED with no successful payment', answer('COMPLETED', { status: 'pending' })],
    ['no payment in the answer', { success: true, data: { status: 'COMPLETED', payment: null } }],
    ['order not found', { success: false, message: 'Payment not found', status: 'NOT_FOUND' }],
    ['too many requests', { success: false, message: 'Too many requests' }],
    ['not JSON', null],
    ['paid more than a day ago: an old link', answer('COMPLETED', { paidAt: '2026-12-07T09:59:00+05:30' })],
    ['amount 0', answer('COMPLETED', { amount: 0 })],
    ['no amount', answer('COMPLETED', { amount: null })],
    ['amount not a number', answer('COMPLETED', { amount: 'abc' })],
    ['no payment id', answer('COMPLETED', { id: null })],
    ['an id Google would refuse', answer('COMPLETED', { id: 'x'.repeat(65) })],
    ['a currency that is not one', answer('COMPLETED', { currency: 'rupees' })],
  ])('%s', async (_, value) => {
    mockState.mockResolvedValue(value);
    pageLoad().reportPayment(ORDER);
    await flush(5 * MINUTE);
    expect(sent()).toHaveLength(0);
    expect(saved()).toBeUndefined();
    expect(mockState.mock.calls.length).toBeLessThanOrEqual(6);
  });

  test('PAYMENT_SUCCESS once, then the taken slot\'s refund', async () => {
    mockState.mockResolvedValueOnce(answer('PAYMENT_SUCCESS')).mockResolvedValue(answer('SLOT_TAKEN', { status: 'refunded' }));
    pageLoad().reportPayment(ORDER);
    await flush(5 * MINUTE);
    expect(sent()).toHaveLength(0);
    expect(mockState).toHaveBeenCalledTimes(2);
  });
});

describe('once per payment', () => {
  const paidAndDone = async () => {
    mockState.mockResolvedValue(answer('COMPLETED'));
    pageLoad().reportPayment(ORDER);
    await flush();
    finishAll();
    await flush();
  };

  test('reloaded, or opened again days later: nothing is asked and nothing is sent', async () => {
    await paidAndDone();
    expect(saved()).toMatchObject({ ads: 'sent', analytics: 'sent' });
    mockState.mockClear();
    pageLoad().reportPayment(ORDER);
    await flush(MINUTE);
    jest.setSystemTime(Date.now() + 30 * 24 * 60 * MINUTE);
    pageLoad().reportPayment(ORDER);
    await flush(MINUTE);
    expect(sent()).toHaveLength(0);
    expect(mockState).not.toHaveBeenCalled();
  });

  test('asked twice on one page (two effects, or the booking and the result page)', async () => {
    mockState.mockResolvedValue(answer('COMPLETED'));
    const { reportPayment } = pageLoad();
    reportPayment(ORDER); reportPayment(ORDER);
    await flush();
    reportPayment(ORDER);
    await flush(MINUTE);
    expect(sent()).toHaveLength(2);
  });

  test('two tabs at once take turns on one lock; the second finds it done', async () => {
    let last = Promise.resolve();
    const names = [];
    Object.defineProperty(navigator, 'locks', { configurable: true, value: { request: (name, run) => { names.push(name); last = last.then(run); return last; } } });
    mockState.mockResolvedValue(answer('COMPLETED'));
    const first = pageLoad();
    jest.resetModules();
    const second = require('../index'); // another tab: its own modules, the same storage
    first.reportPayment(ORDER); second.reportPayment(ORDER);
    await flush();
    finishAll();
    await flush(MINUTE);
    expect(sent()).toHaveLength(2);
    expect(new Set(names)).toEqual(new Set([`koott_conversions:${ORDER}`]));
    expect(names).toHaveLength(2);
  });

  test('Google\'s tag never finished (blocked): not saved, and the next visit sends the same id again', async () => {
    mockState.mockResolvedValue(answer('COMPLETED'));
    pageLoad().reportPayment(ORDER);
    await flush(MINUTE);
    expect(saved()).toBeUndefined();
    pageLoad().reportPayment(ORDER);
    await flush();
    expect(sent().map(([, , e]) => e.transaction_id)).toEqual([PAYMENT, PAYMENT]);
  });

  test('one platform finished and the other did not: only the other is sent again', async () => {
    mockState.mockResolvedValue(answer('COMPLETED'));
    pageLoad().reportPayment(ORDER);
    await flush();
    sent()[0][2].event_callback();
    await flush(MINUTE);
    pageLoad().reportPayment(ORDER);
    await flush();
    expect(sent().map(([, name]) => name)).toEqual(['purchase']);
  });

  test('records are dropped after 90 days', async () => {
    localStorage.setItem('koott_conversions', JSON.stringify({ order_old: { at: Date.now() - 91 * 24 * 60 * MINUTE, ads: 'sent' } }));
    await paidAndDone();
    expect(Object.keys(JSON.parse(localStorage.getItem('koott_conversions')))).toEqual([ORDER]);
  });
});

describe('consent', () => {
  test.each([['declined', { analytics: false, advertising: false }], ['the default choice', DEFAULT], ['no choice yet', null]])('%s: koott-b is not even asked, and accepting later does not send the old payment', async (_, choice) => {
    storeConsent(choice);
    mockState.mockResolvedValue(answer('COMPLETED'));
    pageLoad().reportPayment(ORDER);
    await flush(MINUTE);
    expect(mockState).not.toHaveBeenCalled();
    expect(window.dataLayer).toBeUndefined();
    storeConsent(BOTH);
    pageLoad().reportPayment(ORDER);
    await flush(MINUTE);
    expect(sent()).toHaveLength(0);
    // The next payment is sent.
    pageLoad().reportPayment('order_Test0002');
    await flush();
    expect(sent()).toHaveLength(2);
  });

  test('withdrawn while koott-b is asked: nothing is sent', async () => {
    mockState.mockImplementation(async () => { storeConsent(DEFAULT); return answer('COMPLETED'); });
    pageLoad().reportPayment(ORDER);
    await flush(MINUTE);
    expect(sent()).toHaveLength(0);
    expect(saved()).toMatchObject({ ads: 'declined', analytics: 'declined' });
  });

  test('advertising without analytics: Ads only', async () => {
    storeConsent({ analytics: false, advertising: true });
    mockState.mockResolvedValue(answer('COMPLETED'));
    pageLoad().reportPayment(ORDER);
    await flush();
    expect(sent().map(([, name]) => name)).toEqual(['conversion']);
    expect(saved()).toMatchObject({ analytics: 'declined' });
  });
});

describe('it never disturbs the booking', () => {
  test('no platform on: no request at all', async () => {
    setSwitches({});
    pageLoad().reportPayment(ORDER);
    await flush(MINUTE);
    expect(mockState).not.toHaveBeenCalled();
    expect(localStorage.getItem('koott_conversions')).toBeNull();
  });

  test('a staff account signed in: nothing', async () => {
    const analytics = pageLoad();
    analytics.setTrackingEnabled(false);
    analytics.reportPayment(ORDER);
    await flush(MINUTE);
    expect(mockState).not.toHaveBeenCalled();
  });

  test('it returns at once and swallows every error', async () => {
    const unhandled = jest.fn();
    process.on('unhandledRejection', unhandled);
    mockState.mockImplementation(() => { throw new Error('broken'); });
    const { reportPayment } = pageLoad();
    expect(reportPayment(ORDER)).toBeUndefined();
    expect(reportPayment(undefined)).toBeUndefined();
    await flush(MINUTE);
    jest.spyOn(Storage.prototype, 'setItem').mockImplementation(() => { throw new Error('full'); });
    mockState.mockReset().mockResolvedValue(answer('COMPLETED'));
    reportPayment('order_Test0002');
    await flush();
    expect(() => finishAll()).not.toThrow();
    expect(sent()).toHaveLength(2);
    process.off('unhandledRejection', unhandled);
    expect(unhandled).not.toHaveBeenCalled();
  });
});
