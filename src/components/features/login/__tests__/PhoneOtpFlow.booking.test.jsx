/** @jest-environment jsdom */
/**
 * The phone check with look="booking" (1 Jan 2027 design, Figma 10902:7410 to 8273): the same
 * three calls; the last digit submits, a wrong code shakes once and clears, too many tries is
 * its own step, and a new person gives a name and an email only.
 */
import '@testing-library/jest-dom';
import { act, fireEvent, render, screen } from '@testing-library/react';
import PhoneOtpFlow from '../PhoneOtpFlow';
import { SHAKE_MS, WELCOME_MS } from '../PhoneBookingSteps';
import { DIAL_COUNTRIES } from '../dialCountries';
import { lockedFor, parseTypedNumber } from '../phoneNumber';

let calls;
let answers;
const ok = (data) => ({ ok: true, json: async () => ({ success: true, data }) });
const bad = (status, body) => ({ ok: false, status, json: async () => ({ success: false, ...body }) });
const pass = async (ms) => { await act(async () => { jest.advanceTimersByTime(ms); }); };
const seconds = async (n) => { for (let i = 0; i < n; i += 1) await pass(1000); };
const press = async (name) => { await act(async () => { fireEvent.click(screen.getByRole('button', { name })); }); await pass(0); };
const number = () => screen.getByLabelText('WhatsApp number (+91)');
const box = () => screen.getByLabelText(/^Digit 1 of \d$/);
const typeCode = async (code) => { await act(async () => { fireEvent.change(box(), { target: { value: code } }); }); await pass(0); };

beforeEach(() => {
  jest.useFakeTimers();
  calls = [];
  answers = [];
  global.fetch = jest.fn(async (url, init) => {
    calls.push({ path: String(url).split('/phone-verification/')[1], body: JSON.parse(init.body) });
    return answers.shift();
  });
  window.matchMedia = () => ({ matches: false, addEventListener() {}, removeEventListener() {} });
});
afterEach(() => { jest.useRealTimers(); delete window.OTPCredential; });

const onDone = jest.fn();
async function toCode() {
  onDone.mockReset();
  render(<PhoneOtpFlow open look="booking" onClose={() => {}} onDone={onDone} createExtras={{ psychologistId: 't-1' }} />);
  await pass(0);
  answers.push(ok({ resendAfter: 30 }));
  fireEvent.change(number(), { target: { value: '9876543210' } });
  await press('Send code');
  expect(calls[0]).toEqual({ path: 'send', body: { phone: '+919876543210', channel: 'whatsapp' } });
}

test('the number: the phone\'s autofill, and "Send code" only for a whole number', async () => {
  render(<PhoneOtpFlow open look="booking" onClose={() => {}} onDone={() => {}} />);
  await pass(0);
  expect(screen.getByRole('dialog', { name: 'Let’s save your spot' })).toBeInTheDocument();
  expect(number()).toHaveAttribute('autocomplete', 'tel');
  expect(number()).toHaveAttribute('inputmode', 'tel');
  expect(screen.getByRole('button', { name: 'Send code' })).toBeDisabled();
  fireEvent.change(number(), { target: { value: '+919876543210' } });
  expect(number()).toHaveValue('98765 43210');
  expect(screen.getByRole('button', { name: 'Send code' })).toBeEnabled();
});

test('the last digit submits: there is no button for it', async () => {
  await toCode();
  expect(box()).toHaveAttribute('autocomplete', 'one-time-code');
  expect(screen.queryByRole('button', { name: /verify|login|continue/i })).toBeNull();
  answers.push(ok({ found: true, auth: { user: { id: 'u' } } }));
  await typeCode('123456');
  expect(calls[1]).toEqual({ path: 'verify', body: { phone: '+919876543210', code: '123456' } });
  // "You're in" stays for 700 ms, then the flow goes on by itself.
  expect(screen.getByText('You’re in. Welcome to Koott')).toBeInTheDocument();
  await pass(WELCOME_MS - 50);
  expect(onDone).not.toHaveBeenCalled();
  await pass(50);
  expect(onDone).toHaveBeenCalledTimes(1);
});

test('a wrong code: said once, one shake, then empty boxes to type in again', async () => {
  await toCode();
  answers.push(bad(400, { message: 'That code does not match.' }));
  await typeCode('111111');
  expect(screen.getByRole('alert')).toHaveTextContent('Not quite. Have another look');
  expect(box()).toHaveValue('1');
  await pass(SHAKE_MS);
  await pass(1);
  expect(box()).toHaveValue('');
  expect(box()).toHaveFocus();
  answers.push(ok({ found: true, auth: { user: { id: 'u' } } }));
  await typeCode('123456');
  await pass(WELCOME_MS);
  expect(onDone).toHaveBeenCalledTimes(1);
});

test('30 seconds, then WhatsApp or SMS sends it again', async () => {
  await toCode();
  await pass(1000);
  expect(screen.getByText('New code in 0:29')).toBeInTheDocument();
  expect(screen.queryByRole('button', { name: 'SMS' })).toBeNull();
  await seconds(30);
  expect(screen.getByRole('button', { name: 'WhatsApp' })).toBeInTheDocument();
  answers.push(ok({ resendAfter: 30 }));
  await press('SMS');
  expect(calls[1]).toEqual({ path: 'send', body: { phone: '+919876543210', channel: 'sms' } });
  expect(screen.getByRole('dialog', { name: 'Check your messages' })).toHaveTextContent('We sent a code to +91 98765 43210');
});

test('too many tries: the team, or another number', async () => {
  await toCode();
  answers.push(bad(429, { message: 'Too many wrong attempts. Please request a new code.' }));
  await typeCode('111111');
  expect(screen.getByRole('dialog', { name: 'Let’s pause for a bit' })).toHaveTextContent('You can get a new code in 10 minutes. We’ve saved your plan and time.');
  expect(screen.getByRole('link', { name: /^Chat with us/ })).toBeInTheDocument();
  await press('Use another number');
  expect(number()).toHaveValue('98765 43210');
});

test('the pencil goes back to the number', async () => {
  await toCode();
  await press('Change number');
  expect(number()).toHaveValue('98765 43210');
});

test('a new person: name and email, and no age, year or gender in what is sent', async () => {
  await toCode();
  answers.push(ok({ found: false, token: 'tok' }));
  await typeCode('123456');
  await pass(WELCOME_MS);
  expect(screen.getByRole('dialog', { name: 'What should we call you?' })).toBeInTheDocument();
  expect(screen.getAllByRole('textbox')).toHaveLength(2);
  const name = screen.getByLabelText('Name');
  const email = screen.getByLabelText('Email');
  expect([name, email].map((el) => el.getAttribute('autocomplete'))).toEqual(['name', 'email']);
  await press('Continue');
  expect(calls).toHaveLength(2); // nothing filled in: the fields say so
  fireEvent.change(name, { target: { value: ' Ravi Menon ' } });
  fireEvent.change(email, { target: { value: 'ravi@example.com' } });
  answers.push(ok({ created: true, auth: { user: { id: 'u' } } }));
  await press('Continue');
  expect(calls[2]).toEqual({ path: 'create-account', body: { phoneToken: 'tok', name: 'Ravi Menon', email: 'ravi@example.com', psychologistId: 't-1' } });
  expect(onDone).toHaveBeenCalledTimes(1);
});

test('a code sent by SMS fills itself in where the browser reads it (WebOTP)', async () => {
  window.OTPCredential = function OTPCredential() {};
  const get = jest.fn(() => Promise.resolve({ code: '123456' }));
  Object.defineProperty(navigator, 'credentials', { configurable: true, value: { get } });
  await toCode();
  expect(get).not.toHaveBeenCalled(); // WhatsApp's code cannot be read
  await seconds(31);
  answers.push(ok({ resendAfter: 30 }));
  answers.push(ok({ found: true, auth: { user: { id: 'u' } } }));
  await press('SMS');
  await pass(0);
  expect(get).toHaveBeenCalledWith(expect.objectContaining({ otp: { transport: ['sms'] } }));
  expect(calls.at(-1)).toEqual({ path: 'verify', body: { phone: '+919876543210', code: '123456' } });
  delete navigator.credentials;
});

test.each([
  ['98765 43210', 'IN', '9876543210'],
  ['+91 98765 43210', 'IN', '9876543210'],
  ['919876543210', 'IN', '9876543210'],
  ['098765 43210', 'IN', '9876543210'],
  ['+971 50 123 4567', 'AE', '501234567'],
])('the number box reads %s', (text, country, phone) => {
  expect(parseTypedNumber(text, 'IN', DIAL_COUNTRIES)).toEqual({ country, phone });
});

test('how long to wait, from koott-b\'s words', () => {
  expect(lockedFor({ message: 'Too many codes were requested. Please try again in an hour.' })).toBe('an hour');
  expect(lockedFor({ message: 'Too many wrong attempts.' })).toBe('10 minutes');
  expect(lockedFor({ message: 'That code does not match.' })).toBeNull();
});
