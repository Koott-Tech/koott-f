/** @jest-environment jsdom */
// Story 5.8: the refund window. Real money: a refund without a clear answer never reads as
// sent, and nothing can be pressed a second time before the request was read again. koott-b
// is made up here: `rows` is what it holds, and each test says what a press does to them.
import { act, fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import '@testing-library/jest-dom';
import { ApiError } from '../../../lib/api/errors';

const api = { count: jest.fn(), list: jest.fn(), refund: jest.fn(), reject: jest.fn(), cancelOnly: jest.fn(), manual: jest.fn(), check: jest.fn() };
jest.mock('../../../lib/api/staff', () => ({ refundsApi: new Proxy({}, { get: (_, k) => (...a) => api[k](...a) }) }));

import RefundRequestsButton from '../RefundRequestsButton';

const HOUR = 3_600_000;
const AT = '2026-12-20T05:00:00.000Z';
/** A row as today's koott-b sends it: none of story 5.8's fields. */
const ROW = {
  id: 'r1', kind: 'refund', source: 'staff', requested_by_type: 'user', status: 'pending', clientName: 'Asha Example', clientRef: 'K-1A2B3C',
  clientEmail: 'asha@example.test', clientPhone: null, session: { date: '2026-12-19', time: '10:00', type: 'individual' }, sessionLive: false,
  therapistName: 'Ravi Example', requestedBy: 'Hari Example', created_at: AT, reason: null, amount_paid: 1500, amount_suggested: 1500, amount_refunded: null,
  razorpay_payment_id: 'pay_example', razorpay_refund_id: null, failure_reason: null, decidedBy: null, canRefund: true, payment: null,
};
const NEW = { ...ROW, unclear: false, fixedAmount: null, notSentFrom: null };
const inHours = (n) => new Date(Date.now() + n * HOUR).toISOString();
const unclearRow = (more) => ({ ...NEW, status: 'processing', unclear: true, canRefund: false, notSentFrom: inHours(20), ...more });
const RAZORPAYS = {
  ...NEW, id: 'x1', source: 'system', requested_by_type: 'razorpay', status: 'processing', razorpay_refund_id: 'rfnd_other', canRefund: false, session: null, sessionLive: false,
  clientName: null, clientRef: null, therapistName: null, requestedBy: 'Found automatically', reason: 'For the session of 19 December, 10:00.', amount_suggested: null, amount_refunded: 700,
};

beforeAll(() => { global.ResizeObserver = class { observe() {} unobserve() {} disconnect() {} }; });

let rows;
const change = (id, more) => { rows = rows.map((r) => (r.id === id ? { ...r, ...more } : r)); };
const refuse = (status, code, message, after) => async () => { after?.(); throw new ApiError(message, { status, code, body: { success: false, message, code } }); };
const offline = (after) => async () => { after?.(); throw new ApiError("Can't reach Koott right now. Check your connection and try again.", { status: 0, code: 'network' }); };

beforeEach(() => {
  rows = [ROW];
  Object.values(api).forEach((f) => f.mockReset().mockResolvedValue({}));
  api.count.mockImplementation(async () => ({ open: rows.length }));
  api.list.mockImplementation(async (view) => ({
    requests: rows.filter((r) => (view === 'all' ? true : ['refunded', 'rejected'].includes(r.status) === (view === 'done'))),
  }));
});

const button = (name) => screen.queryByRole('button', { name });
const press = async (name) => { await act(async () => { fireEvent.click(screen.getByRole('button', { name })); }); };
async function openRow(name = /Asha Example/) {
  render(<RefundRequestsButton />);
  await press(/^Refund requests/);
  await act(async () => { fireEvent.click(await screen.findByRole('button', { name })); });
}
const type = (label, value) => fireEvent.change(screen.getByLabelText(label), { target: { value } });
const sendRefund = async (amount = '₹1,500') => { await press(`Refund ${amount}`); await press(`Yes, refund ${amount}`); };
/** Nothing on screen sends money, or says that it went back by hand. */
const nothingToSend = () => {
  for (const name of [/^Refund( |$)/, /^Yes, refund/, "Don't refund", 'Refunded by hand', 'Save as refunded by hand']) expect(button(name)).toBeNull();
};
const notSaidSent = () => {
  expect(screen.queryByText('Refund sent')).toBeNull();
  expect(screen.queryByText(/Razorpay has the refund/)).toBeNull();
};
const saysUnclear = () => {
  expect(screen.getByText('No clear answer')).toBeInTheDocument();
  expect(screen.getByText(/may or may not have been sent/)).toHaveTextContent('Do not send it again and do not enter it by hand. Koott looks for it at Razorpay by itself every 3 minutes.');
  nothingToSend();
  notSaidSent();
};

describe('koott-b of today: none of the new fields', () => {
  test('a refund: the amount typed, the second step, then the list', async () => {
    await openRow();
    type(/Amount/, '1000');
    type('Note (optional)', 'Half kept');
    await sendRefund('₹1,000');
    expect(api.refund.mock.calls).toEqual([['r1', { amount: 1000, note: 'Half kept' }]]);
    expect(await screen.findByRole('button', { name: /Asha Example/ })).toBeInTheDocument();
    expect(api.check).not.toHaveBeenCalled();
  });

  test('a refund on its way reads as sent, with nothing to press', async () => {
    rows = [{ ...ROW, status: 'processing', razorpay_refund_id: 'rfnd_example', canRefund: false, amount_refunded: 1500 }];
    await openRow();
    expect(screen.getByText('Refund sent')).toBeInTheDocument();
    expect(screen.getByText(/Razorpay has the refund/)).toBeInTheDocument();
    nothingToSend();
    expect(button('Look again now')).toBeNull();
  });

  test.each([['today', ROW], ['with the new fields', NEW]])('koott-b %s: a refund without Razorpay’s id is still being sent, not sent, with nothing to press', async (_label, row) => {
    rows = [{ ...row, status: 'processing', canRefund: false }];
    render(<RefundRequestsButton />);
    await press(/^Refund requests/);
    const line = await screen.findByRole('button', { name: /Asha Example/ });
    expect(within(line).getByText('Sending…')).toBeInTheDocument();
    await act(async () => { fireEvent.click(line); });
    expect(screen.getByText('Sending…')).toBeInTheDocument();
    notSaidSent();
    nothingToSend();
    expect(button('Look again now')).toBeNull();
  });

  test.each([['failed', 'Failed — try again'], ['processing', 'Sending…']])('an amount left from the try before (%s) never reads as refunded', async (status, badge) => {
    rows = [{ ...ROW, status, canRefund: status === 'failed', amount_refunded: 1500 }];
    await openRow();
    expect(screen.getByText(badge)).toBeInTheDocument();
    expect(screen.queryByText('Refunded')).toBeNull();
  });

  test('a refund Razorpay refused: why, once, and it can be tried again with what was typed', async () => {
    await openRow();
    type('Note (optional)', 'Half kept');
    api.refund.mockImplementation(refuse(502, 'X', 'Razorpay did not refund: low balance', () => change('r1', { status: 'failed', failure_reason: 'low balance' })));
    await sendRefund();
    expect(screen.getByRole('alert')).toHaveTextContent('Razorpay did not refund: low balance');
    expect(screen.queryByText(/Last try failed/)).toBeNull();
    expect(screen.getByText('Failed — try again')).toBeInTheDocument();
    expect(screen.getByLabelText('Note (optional)')).toHaveValue('Half kept');
    expect(button('Refund ₹1,500')).toBeEnabled();
  });
});

describe('a refund that Razorpay gave no clear answer about', () => {
  test('reads so in the list and in the details, and nothing can be sent', async () => {
    rows = [unclearRow({ amount_refunded: 1500 })];
    render(<RefundRequestsButton />);
    await press(/^Refund requests/);
    const line = await screen.findByRole('button', { name: /Asha Example/ });
    expect(within(line).getByText('No clear answer')).toBeInTheDocument();
    notSaidSent();
    await act(async () => { fireEvent.click(line); });
    saysUnclear();
    expect(screen.queryByText('Refunded')).toBeNull();
  });

  test.each([
    ['502 at the first press', 502, 'Razorpay gave no clear answer. Koott looks for it.'],
    ['409 at a later one', 409, 'Razorpay gave no clear answer yet.'],
  ])('%s: koott-b’s words, and the request as it stands now', async (_label, status, message) => {
    rows = [NEW];
    await openRow();
    api.refund.mockImplementation(refuse(status, 'REFUND_UNKNOWN', message, () => { rows = [unclearRow()]; }));
    await sendRefund();
    expect(screen.getByRole('alert')).toHaveTextContent(message);
    saysUnclear();
    expect(api.refund).toHaveBeenCalledTimes(1);
  });

  test('no answer at all: read again, and shown as it stands', async () => {
    rows = [NEW];
    await openRow();
    api.refund.mockImplementation(offline(() => { rows = [unclearRow()]; }));
    await sendRefund();
    expect(screen.getByRole('alert')).toHaveTextContent('No answer came. The request was read again and stands as shown here.');
    saysUnclear();
  });

  test('no answer, and Razorpay had it: refunded, found among the done ones', async () => {
    await openRow();
    api.refund.mockImplementation(offline(() => change('r1', { status: 'refunded', canRefund: false, amount_refunded: 1500 })));
    await sendRefund();
    expect(screen.getAllByText('Refunded').length).toBeGreaterThan(0);
    nothingToSend();
  });

  test('no answer, and it cannot be read either: nothing to press but reading it again', async () => {
    await openRow();
    type('Note (optional)', 'Half kept');
    api.refund.mockImplementation(offline());
    const list = api.list.getMockImplementation();
    api.list.mockImplementation(offline());
    await sendRefund();
    expect(screen.getByRole('alert')).toHaveTextContent('No answer came.');
    expect(screen.getByText(/It is not known how this request stands now/)).toBeInTheDocument();
    nothingToSend();
    await press('Read it again');
    nothingToSend();
    api.list.mockImplementation(list);
    await press('Read it again');
    expect(button('Refund ₹1,500')).toBeEnabled();
    expect(screen.getByLabelText('Note (optional)')).toHaveValue('Half kept');
    expect(api.refund).toHaveBeenCalledTimes(1);
  });

  test.each(['REFUND_UNKNOWN', 'REFUND_ALREADY_SENT'])('%s, but the list still says open: not believed at once', async (code) => {
    await openRow();
    api.refund.mockImplementation(refuse(409, code, 'Wait.'));
    await sendRefund();
    nothingToSend();
    // Nor the next time: only a list that says something else is.
    for (let i = 0; i < 2; i += 1) {
      await press('Read it again');
      nothingToSend();
    }
    rows = [unclearRow()];
    await press('Read it again');
    saysUnclear();
    expect(button('Read it again')).toBeNull();
    expect(api.refund).toHaveBeenCalledTimes(1);
  });

  test.each(['pending', 'failed', 'refunded', 'rejected'])('unclear, and listed as %s: unclear all the same', async (status) => {
    rows = [unclearRow({ status, canRefund: true, failure_reason: 'low balance' })];
    render(<RefundRequestsButton />);
    await press(/^Refund requests/);
    await press('All');
    await act(async () => { fireEvent.click(await screen.findByRole('button', { name: /Asha Example/ })); });
    saysUnclear();
    expect(screen.queryByText(/Last try failed/)).toBeNull();
    expect(button('Look again now')).toBeEnabled();
  });

  test('unclear, but read back as open after a press: unclear, not unread', async () => {
    rows = [NEW];
    await openRow();
    api.refund.mockImplementation(refuse(502, 'REFUND_UNKNOWN', 'Koott looks for it.', () => { rows = [unclearRow({ status: 'pending', canRefund: true })]; }));
    await sendRefund();
    saysUnclear();
    expect(button('Read it again')).toBeNull();
  });

  test('while an answer is on its way nothing can be pressed or typed over', async () => {
    await openRow();
    api.refund.mockImplementation(() => new Promise(() => {}));
    await sendRefund();
    expect(screen.getByLabelText(/Amount/)).toHaveAttribute('readonly');
    await press('Refunded by hand');
    expect(button('Working…')).toBeDisabled();
    expect(api.refund).toHaveBeenCalledTimes(1);
  });

  test('left while the answer is on its way: the list is read again before it can be opened', async () => {
    await openRow();
    api.refund.mockImplementation(() => new Promise(() => {}));
    await sendRefund();
    const before = api.list.mock.calls.length;
    let come;
    api.list.mockImplementation(() => new Promise((resolve) => { come = resolve; }));
    await press('← All requests');
    expect(api.list.mock.calls.length).toBe(before + 1);
    expect(button(/Asha Example/)).toBeNull();
    await act(async () => { come({ requests: [unclearRow()] }); });
    expect(within(button(/Asha Example/)).getByText('No clear answer')).toBeInTheDocument();
  });

  test('the window closed while the answer is on its way, and opened again: read again before a line can be opened', async () => {
    await openRow();
    api.refund.mockImplementation(() => new Promise(() => {}));
    await sendRefund();
    let come;
    api.list.mockImplementation(() => new Promise((resolve) => { come = resolve; }));
    await press('Close');
    expect(screen.queryByRole('dialog')).toBeNull();
    await press(/^Refund requests/);
    expect(screen.getByRole('dialog')).toBeInTheDocument();
    expect(button(/Asha Example/)).toBeNull();
    nothingToSend();
    await act(async () => { come({ requests: [unclearRow()] }); });
    await act(async () => { fireEvent.click(button(/Asha Example/)); });
    saysUnclear();
  });
});

describe('Look again now', () => {
  test('nothing found: said, and still unclear', async () => {
    rows = [unclearRow()];
    await openRow();
    api.check.mockImplementation(async () => ({ request: rows[0], found: false }));
    await press('Look again now');
    expect(api.check.mock.calls).toEqual([['r1', {}]]);
    expect(screen.getByText('Razorpay does not show this refund yet. Nothing was changed.')).toBeInTheDocument();
    saysUnclear();
  });

  test('found: the request as it stands now', async () => {
    rows = [unclearRow()];
    await openRow();
    api.check.mockImplementation(async () => { change('r1', { status: 'refunded', unclear: false, notSentFrom: null, amount_refunded: 1500 }); return { request: rows[0], found: true }; });
    await press('Look again now');
    expect(screen.getByText('Razorpay has a refund for this. See above how the request stands now.')).toBeInTheDocument();
    expect(screen.queryByText('No clear answer')).toBeNull();
    nothingToSend();
  });

  test('found, but one that does not fit: `request` is another row, and is not shown in place of this one', async () => {
    rows = [unclearRow()];
    await openRow();
    api.check.mockImplementation(async () => {
      change('r1', { status: 'pending', unclear: false, notSentFrom: null, canRefund: true });
      rows = [RAZORPAYS, ...rows];
      return { request: RAZORPAYS, found: true };
    });
    await press('Look again now');
    expect(screen.getByText('Asha Example')).toBeInTheDocument();
    expect(screen.getByText(/has a line of its own in the list: look at it before you do anything here/)).toBeInTheDocument();
    await press('← All requests');
    expect(await screen.findByRole('button', { name: /Client · ₹700/ })).toBeInTheDocument();
  });

  test.each([
    ['Razorpay cannot be reached', refuse(502, 'RAZORPAY_NOT_REACHED', 'Razorpay could not be reached. Nothing changed.'), 'Razorpay could not be reached. Nothing changed.'],
    ['no answer', offline(), 'No answer came. The request was read again and stands as shown here.'],
    ['an answer that says nothing', async () => ({}), 'No clear answer came. This refund may or may not have been sent.'],
  ])('%s: never reads as not found', async (_label, answer, words) => {
    rows = [unclearRow()];
    await openRow();
    api.check.mockImplementation(answer);
    await press('Look again now');
    expect(screen.getByRole('alert')).toHaveTextContent(words);
    expect(screen.queryByText(/does not show this refund yet/)).toBeNull();
    expect(screen.getByText('No clear answer')).toBeInTheDocument();
    nothingToSend();
  });
});

describe("Razorpay's dashboard does not show it", () => {
  const STEP = "Razorpay's dashboard does not show it";

  test('before koott-b takes it: from when, on India’s clock, and no step', async () => {
    const from = '2099-01-05T20:00:00.000Z';
    rows = [unclearRow({ notSentFrom: from })];
    await openRow();
    expect(screen.getByText(/you can say so here from/)).toHaveTextContent(/6 Jan 2099, 1:30 am India time/i);
    expect(button(STEP)).toBeNull();
  });

  test('a koott-b that does not say from when: no step', async () => {
    rows = [unclearRow({ notSentFrom: undefined })];
    await openRow();
    expect(button(STEP)).toBeNull();
    expect(button('Look again now')).toBeEnabled();
  });

  test('a note, a second step, then the request can be sent again for the same amount', async () => {
    rows = [unclearRow({ notSentFrom: inHours(-1) })];
    await openRow();
    await press(STEP);
    expect(button(STEP)).toBeDisabled(); // no note yet
    type(/Where did you look/, '  Looked at pay_example: no refund.  ');
    await press(STEP);
    expect(api.check).not.toHaveBeenCalled();
    api.check.mockImplementation(async () => { change('r1', { status: 'failed', unclear: false, notSentFrom: null, canRefund: true, fixedAmount: 1000 }); return { request: rows[0], found: false }; });
    await press('Yes, it is not there');
    expect(api.check.mock.calls).toEqual([['r1', { notSent: true, note: 'Looked at pay_example: no refund.' }]]);
    expect(screen.getByRole('status')).toHaveTextContent('Saved.');
    // Locked to the first try's amount, for Refund only.
    expect(screen.getByLabelText(/₹1,000, the same as the first try/)).toHaveValue(1000);
    expect(screen.getByLabelText(/Amount/)).toHaveAttribute('readonly');
    api.check.mockClear();
    await press('Refunded by hand');
    expect(screen.getByLabelText(/Amount/)).not.toHaveAttribute('readonly');
    await press('Refund');
    await sendRefund('₹1,000');
    expect(api.refund.mock.calls).toEqual([['r1', { amount: 1000, note: undefined }]]);
  });

  test.each([
    ['found, and refunded', { status: 'refunded', amount_refunded: 1500 }, true, 'Razorpay has a refund for this. See above how the request stands now.'],
    ['found, and on its way', { status: 'processing', razorpay_refund_id: 'rfnd_example' }, true, 'Razorpay has a refund for this. See above how the request stands now.'],
    ['found, but one that does not fit', { status: 'pending', canRefund: true }, true, /^Razorpay has a refund that does not fit this request\./],
    ['not said, but refunded by now', { status: 'refunded', amount_refunded: 1500 }, undefined, 'See above how the request stands now.'],
    ['not found, but on its way by now', { status: 'processing', razorpay_refund_id: 'rfnd_example' }, false, 'See above how the request stands now.'],
  ])('said, but %s: what the list says now, not "Saved."', async (_label, more, found, words) => {
    rows = [unclearRow({ notSentFrom: inHours(-1) })];
    await openRow();
    await press(STEP);
    type(/Where did you look/, 'Not there.');
    await press(STEP);
    api.check.mockImplementation(async () => { change('r1', { unclear: false, notSentFrom: null, ...more }); return { request: rows[0], found }; });
    await press('Yes, it is not there');
    expect(screen.getByRole('status')).toHaveTextContent(words);
    expect(screen.queryByText(/Saved\./)).toBeNull();
    if (more.status !== 'pending') nothingToSend();
  });

  test('too early after all: koott-b’s words, and the note stays', async () => {
    rows = [unclearRow({ notSentFrom: inHours(-1) })];
    await openRow();
    await press(STEP);
    type(/Where did you look/, 'Not there.');
    await press(STEP);
    api.check.mockImplementation(refuse(409, 'TOO_EARLY', 'You can say this from 3 pm.', () => change('r1', { notSentFrom: inHours(2) })));
    await press('Yes, it is not there');
    expect(screen.getByRole('alert')).toHaveTextContent('You can say this from 3 pm.');
    expect(screen.getByLabelText(/Where did you look/)).toHaveValue('Not there.');
    expect(button(STEP)).toBeDisabled();
    saysUnclear();
  });
});

describe('a request that is older on screen than at koott-b', () => {
  test('by hand, but Razorpay already sent it: koott-b’s words, and read again', async () => {
    rows = [NEW];
    await openRow();
    await press('Refunded by hand');
    type(/How was it refunded/, 'Bank transfer');
    api.manual.mockImplementation(refuse(409, 'REFUND_ALREADY_SENT', 'Razorpay already sent this refund.', () => change('r1', { status: 'refunded', amount_refunded: 1500 })));
    await press('Save as refunded by hand');
    expect(screen.getByRole('alert')).toHaveTextContent('Razorpay already sent this refund.');
    expect(screen.queryByText('Waiting')).toBeNull();
    nothingToSend();
  });

  test('another amount than the first try: refused in koott-b’s words, then locked', async () => {
    rows = [NEW];
    await openRow();
    type(/Amount/, '900');
    api.refund.mockImplementation(refuse(400, 'SAME_AMOUNT', 'The first try was ₹1,000.', () => change('r1', { fixedAmount: 1000 })));
    await sendRefund('₹900');
    expect(screen.getByRole('alert')).toHaveTextContent('The first try was ₹1,000.');
    expect(screen.getByLabelText(/Amount/)).toHaveValue(1000);
  });

  test('a cancel request decided by somebody else: the choices follow what it is now', async () => {
    rows = [{ ...ROW, kind: 'cancel_request', source: 'client_request', sessionLive: true }];
    await openRow();
    await press('Cancel, no refund');
    type(/Why no refund/, 'Too late');
    api.cancelOnly.mockImplementation(refuse(409, 'CONFLICT', 'This request was already handled.', () => change('r1', { sessionLive: false })));
    await press('Cancel the session, no refund');
    expect(screen.getByRole('alert')).toHaveTextContent('This request was already handled.');
    expect(button('Cancel, no refund')).toBeNull();
    expect(button('Refund ₹1,500')).toBeEnabled();
  });
});

describe('a refund of Razorpay’s own that fits no request', () => {
  test.each(['processing', 'refunded', 'pending', 'failed'])('%s: read only, with what is empty left out', async (status) => {
    rows = [{ ...RAZORPAYS, status }];
    render(<RefundRequestsButton />);
    await press(/^Refund requests/);
    await press('All');
    const line = await screen.findByRole('button', { name: /Client · ₹700/ });
    expect(line).toHaveTextContent('Found at Razorpay');
    await act(async () => { fireEvent.click(line); });
    expect(screen.getByText('For the session of 19 December, 10:00.')).toBeInTheDocument();
    expect(screen.getByText(/There is nothing to do here/)).toBeInTheDocument();
    expect(screen.queryByText('Cancelled by')).toBeNull();
    expect(document.body).not.toHaveTextContent(/null|undefined|NaN/);
    nothingToSend();
    expect(button('Look again now')).toBeNull();
  });

  test('a request of the system’s other kind keeps its choices', async () => {
    rows = [{ ...ROW, source: 'system', requested_by_type: 'system', requestedBy: 'Found automatically' }];
    await openRow();
    expect(button('Refund ₹1,500')).toBeEnabled();
    expect(screen.getByText('Cancelled by')).toBeInTheDocument();
  });
});

describe('whether the client was told', () => {
  const WHY = 'We have no email address of this client. Please tell the client yourself.';
  const LIVE = { ...NEW, kind: 'cancel_request', source: 'client_request', sessionLive: true };
  const WAYS = [
    ['reject', NEW, "Don't refund", 'Why no refund? (the client is emailed this)'],
    ['cancelOnly', LIVE, 'Cancel, no refund', 'Why no refund (the client is emailed)', 'Cancel the session, no refund'],
    ['reject', LIVE, 'Keep the session', 'Why the session stays (the client is emailed)'],
    ['manual', NEW, 'Refunded by hand', 'How was it refunded? (e.g. bank transfer, ref no.)', 'Save as refunded by hand'],
  ];
  const decide = async (way, row, mode, label, send = mode) => {
    rows = [{ ...row, clientPhone: '+91 90000 00000' }];
    await openRow();
    await act(async () => { fireEvent.click(screen.getAllByRole('button', { name: mode })[0]); });
    type(label, 'By our rules');
    await act(async () => { fireEvent.click(screen.getAllByRole('button', { name: send }).at(-1)); });
    expect(api[way]).toHaveBeenCalledTimes(1);
  };

  test.each(WAYS)('%s, not told: staff read why and whom, until they close it', async (...way) => {
    api[way[0]].mockImplementation(async () => { change('r1', { status: 'rejected' }); return { request: {}, client: { told: false, message: WHY } }; });
    await decide(...way);
    const notice = await screen.findByRole('alert');
    expect(notice).toHaveTextContent(`Asha Example · +91 90000 00000: saved. ${WHY}`);
    // It outlives the window, and goes when it is closed itself.
    await act(async () => { fireEvent.keyDown(screen.getByRole('dialog'), { key: 'Escape' }); });
    await waitFor(() => expect(screen.queryByRole('dialog')).toBeNull());
    await press(/^Refund requests/);
    expect(screen.getByRole('alert')).toHaveTextContent(WHY);
    await press('Close this notice');
    expect(screen.queryByRole('alert')).toBeNull();
  });

  test.each([['told', { request: {}, client: { told: true } }], ['a koott-b that does not say', {}]])('%s: no notice', async (_label, answer) => {
    api.reject.mockImplementation(async () => { change('r1', { status: 'rejected' }); return answer; });
    await decide(...WAYS[0]);
    expect(await screen.findByText(/No refunds waiting/)).toBeInTheDocument();
    expect(screen.queryByRole('alert')).toBeNull();
  });
});

test('a list asked for before the view was changed comes late: dropped', async () => {
  render(<RefundRequestsButton />);
  let come;
  api.list.mockImplementationOnce(() => new Promise((resolve) => { come = resolve; }));
  await press(/^Refund requests/);
  await press('Done');
  await act(async () => { come({ requests: [ROW] }); });
  await waitFor(() => expect(screen.getByText('Nothing here yet.')).toBeInTheDocument());
});
