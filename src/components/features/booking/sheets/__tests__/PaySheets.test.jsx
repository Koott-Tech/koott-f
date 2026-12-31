/** @jest-environment jsdom */
/** Review's sheets (31 Dec design): the coupon with "For you", how to meet, and the hold that ran out. */
import '@testing-library/jest-dom';
import { act, fireEvent, render, screen } from '@testing-library/react';

jest.mock('../../../../../lib/api/client', () => ({ checkoutApi: { offers: jest.fn() } }));
const { checkoutApi } = require('../../../../../lib/api/client');
const { CouponSheet } = require('../CouponSheet');
const { MeetOnSheet } = require('../MeetOnSheet');
const { HoldSheet } = require('../HoldSheet');

const offers = (coupons) => ({ ok: true, json: async () => ({ success: true, data: { coupons } }) });
beforeEach(() => {
  checkoutApi.offers.mockReset();
  window.matchMedia = () => ({ matches: false, addEventListener() {}, removeEventListener() {} });
});

const coupon = async (over = {}) => {
  const props = { open: true, onClose: jest.fn(), text: '', onText: jest.fn(), checking: false, error: '', price: 3500, onApply: jest.fn(async () => true), ...over };
  await act(async () => { render(<CouponSheet {...props} />); });
  return props;
};

test('For you: the offers that hold for this price; Use checks that code and closes', async () => {
  checkoutApi.offers.mockResolvedValue(offers([
    { code: 'WELCOME', description: '₹200 off', min_order_amount: 0 },
    { code: 'BIGPACK', description: '₹900 off', min_order_amount: 9000 },
  ]));
  const props = await coupon();
  expect(screen.getByRole('heading', { name: 'For you' })).toBeInTheDocument();
  expect(screen.queryByText('BIGPACK')).toBeNull();
  await act(async () => { fireEvent.click(screen.getByRole('button', { name: 'Use WELCOME' })); });
  expect(props.onApply).toHaveBeenCalledWith('WELCOME');
  expect(props.onClose).toHaveBeenCalled();
});

test('no offers, or not read: no "For you"', async () => {
  checkoutApi.offers.mockRejectedValue(new Error('down'));
  await coupon();
  expect(screen.queryByText('For you')).toBeNull();
  expect(screen.getByRole('button', { name: 'Apply' })).toBeDisabled();
});

test('a typed code that does not work: koott-b\'s words, and the sheet stays', async () => {
  checkoutApi.offers.mockResolvedValue(offers([]));
  const props = await coupon({ text: 'NOPE', error: 'This code has ended.', onApply: jest.fn(async () => false) });
  expect(screen.getByRole('alert')).toHaveTextContent('This code has ended.');
  await act(async () => { fireEvent.click(screen.getByRole('button', { name: 'Apply' })); });
  expect(props.onApply).toHaveBeenCalledWith(undefined);
  expect(props.onClose).not.toHaveBeenCalled();
});

test('how to meet: a tap is the answer', () => {
  const onPick = jest.fn();
  render(<MeetOnSheet open onClose={() => {}} mode="video" onPick={onPick} />);
  expect(screen.getByRole('button', { name: /^Video call/ })).toHaveAttribute('aria-pressed', 'true');
  fireEvent.click(screen.getByRole('button', { name: /^Chat/ }));
  expect(onPick).toHaveBeenCalledWith('chat');
});

test('the hold that ran out says how long it was, and keeps or lets go', () => {
  const onKeep = jest.fn();
  const onOther = jest.fn();
  render(<HoldSheet open timeText="7:00 PM" minutes={15} onKeep={onKeep} onOther={onOther} onClose={() => {}} />);
  expect(screen.getByRole('dialog', { name: 'Still want 7:00 PM?' })).toHaveTextContent('We held it for 15 minutes. It’s still free.');
  fireEvent.click(screen.getByRole('button', { name: 'Keep 7:00 PM' }));
  fireEvent.click(screen.getByRole('button', { name: 'Pick another time' }));
  expect([onKeep, onOther].map((f) => f.mock.calls.length)).toEqual([1, 1]);
});
