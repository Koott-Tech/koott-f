/** @jest-environment jsdom */
import { act, fireEvent, render, screen, waitFor } from '@testing-library/react';
import '@testing-library/jest-dom';
import PhoneOtpFlow from '@/components/login2/PhoneOtpFlow';
import AboutYouForm, { aboutProblem, aboutValid, ageFromYear } from '@/components/login2/AboutYouForm';

const year = new Date().getFullYear();

/* fetch answers in order; each call is recorded as { path, body }. */
let calls;
let answers;
const ok = (data) => ({ ok: true, json: async () => ({ success: true, data }) });
const bad = (status, body) => ({ ok: false, status, json: async () => ({ success: false, ...body }) });
beforeEach(() => {
  calls = [];
  answers = [];
  global.fetch = jest.fn(async (url, init) => {
    calls.push({ path: String(url).split('/phone-verification/')[1], body: JSON.parse(init.body) });
    return answers.shift();
  });
  window.matchMedia = window.matchMedia || (() => ({ matches: false, addEventListener() {}, removeEventListener() {} }));
});

const typeNumber = (n) => fireEvent.change(screen.getByLabelText(/number \(\+91\)/i), { target: { value: n } });
const typeCode = (code) => fireEvent.change(screen.getByLabelText('Digit 1'), { target: { value: code } });

describe('AboutYouForm rules', () => {
  const full = { name: 'Ravi', year: String(year - 30), gender: '', email: 'ravi@example.com' };
  it('needs a year of birth, age 16–120', () => {
    expect(aboutValid(full)).toBe(true);
    expect(aboutProblem({ ...full, year: '' })).toMatch(/year of birth/);
    expect(aboutValid({ ...full, year: String(year - 15) })).toBe(false);
    expect(aboutValid({ ...full, year: String(year - 16) })).toBe(true);
    expect(aboutValid({ ...full, email: 'nope' })).toBe(false);
    expect(ageFromYear(String(year - 27))).toBe(27);
  });

  it('shows the age, and the contact number read-only below email', () => {
    render(<AboutYouForm value={{ ...full, year: String(year - 27) }} contact="+91 98765 43210" onChange={() => {}} />);
    expect(screen.getByText('You are 27 years old')).toBeInTheDocument();
    const labels = screen.getAllByText(/^(Your name|Year of birth|Gender|Email|Contact number)$/).map((n) => n.textContent);
    expect(labels).toEqual(['Your name', 'Year of birth', 'Gender', 'Email', 'Contact number']);
    expect(screen.getByLabelText('Contact number')).toHaveAttribute('readonly');
    expect(screen.getByLabelText('Year of birth')).toBeRequired();
  });
});

describe('PhoneOtpFlow', () => {
  it('starts on WhatsApp; Try another way switches to SMS', async () => {
    render(<PhoneOtpFlow open onClose={() => {}} onDone={() => {}} />);
    expect(screen.getByText('Whatsapp Number')).toBeInTheDocument();
    fireEvent.click(screen.getByText('Try another way'));
    expect(screen.queryByText('Whatsapp Number')).not.toBeInTheDocument();
    expect(screen.getByText(/send you a text/)).toBeInTheDocument();

    answers.push(ok({ phone: '+919876543210', resendAfter: 0, devCode: '123456', channel: 'sms' }));
    typeNumber('9876543210');
    await act(async () => { fireEvent.click(screen.getByText('Get code')); });
    expect(calls[0]).toMatchObject({ path: 'send', body: { phone: '+919876543210', channel: 'sms' } });
    expect(await screen.findByText(/by SMS/)).toBeInTheDocument();
  });

  it('a wrong WhatsApp code shows the error, and Resend goes by SMS', async () => {
    render(<PhoneOtpFlow open onClose={() => {}} onDone={() => {}} />);
    answers.push(ok({ phone: '+919876543210', resendAfter: 30, channel: 'whatsapp' }));
    typeNumber('9876543210');
    await act(async () => { fireEvent.click(screen.getByText('Get code')); });
    expect(calls[0].body.channel).toBe('whatsapp');

    answers.push(bad(400, { message: 'That code does not match. 4 tries left.' }));
    await act(async () => { typeCode('111111'); });
    expect(await screen.findByText('That code does not match. Retry again.')).toBeInTheDocument();
    expect(screen.getByLabelText('Digit 1')).toHaveAttribute('aria-invalid', 'true');

    answers.push(ok({ phone: '+919876543210', resendAfter: 0, devCode: '123456', channel: 'sms' }));
    await act(async () => { fireEvent.click(screen.getByRole('button', { name: 'Resend' })); });
    expect(calls[2]).toMatchObject({ path: 'send', body: { channel: 'sms' } });
  });

  it('an existing number signs straight in (no About form)', async () => {
    const onDone = jest.fn();
    render(<PhoneOtpFlow open onClose={() => {}} onDone={onDone} />);
    answers.push(ok({ phone: '+919876543210', resendAfter: 0, devCode: '123456' }));
    typeNumber('9876543210');
    await act(async () => { fireEvent.click(screen.getByText('Get code')); });
    answers.push(ok({ phone: '+919876543210', token: 't', found: true, name: 'Asha', auth: { token: 'jwt', user: { id: 'U1' } } }));
    await act(async () => { typeCode('123456'); });
    await waitFor(() => expect(onDone).toHaveBeenCalled());
    expect(onDone.mock.calls[0][0]).toMatchObject({ found: true, auth: { token: 'jwt' } });
    expect(screen.queryByText('A little about you')).not.toBeInTheDocument();
  });

  it('a new number fills the About form, year of birth required', async () => {
    const onDone = jest.fn();
    render(<PhoneOtpFlow open onClose={() => {}} onDone={onDone} />);
    answers.push(ok({ phone: '+919876543210', resendAfter: 0, devCode: '123456' }));
    typeNumber('9876543210');
    await act(async () => { fireEvent.click(screen.getByText('Get code')); });
    answers.push(ok({ phone: '+919876543210', token: 'phone-token', found: false }));
    await act(async () => { typeCode('123456'); });
    expect(await screen.findByText('A little about you')).toBeInTheDocument();
    expect(screen.getByLabelText('Contact number')).toHaveValue('+91 98765 43210');

    fireEvent.change(screen.getByLabelText('Your name'), { target: { value: 'Ravi' } });
    fireEvent.change(screen.getByLabelText('Email'), { target: { value: 'ravi@example.com' } });
    expect(screen.getByText('Continue')).toBeDisabled();
    fireEvent.change(screen.getByLabelText('Year of birth'), { target: { value: String(year - 30) } });
    expect(screen.getByText('Continue')).toBeEnabled();

    answers.push(ok({ auth: { token: 'jwt', user: { id: 'U2' } }, created: true }));
    await act(async () => { fireEvent.click(screen.getByText('Continue')); });
    expect(calls[2]).toMatchObject({
      path: 'create-account',
      body: { phoneToken: 'phone-token', name: 'Ravi', email: 'ravi@example.com', yearOfBirth: year - 30 },
    });
    await waitFor(() => expect(onDone).toHaveBeenCalledWith(expect.objectContaining({ created: true })));
  });
  // Story 10.3 (koott-b requirement 1): the testing-phase code on a number that has an
  // account is refused with 409 PHONE_NEEDS_REAL_CODE; the sheet shows koott-b's own
  // message, as it shows any refusal, and signs nobody in.
  const NEEDS_REAL_CODE = 'This number already has a Koott account. Please verify it with a real code to sign in, or log in with your email.';

  it('PHONE_NEEDS_REAL_CODE at verify: koott-b\'s message, nobody signed in', async () => {
    const onDone = jest.fn();
    render(<PhoneOtpFlow open onClose={() => {}} onDone={onDone} />);
    answers.push(ok({ phone: '+919876543210', resendAfter: 0, devCode: '123456' }));
    typeNumber('9876543210');
    await act(async () => { fireEvent.click(screen.getByText('Get code')); });
    answers.push(bad(409, { code: 'PHONE_NEEDS_REAL_CODE', message: NEEDS_REAL_CODE }));
    await act(async () => { typeCode('123456'); });
    expect(await screen.findByText(NEEDS_REAL_CODE)).toBeInTheDocument();
    expect(onDone).not.toHaveBeenCalled();
    expect(screen.queryByText('A little about you')).not.toBeInTheDocument();
  });

  it('PHONE_NEEDS_REAL_CODE at create-account: koott-b\'s message, nobody signed in', async () => {
    const onDone = jest.fn();
    render(<PhoneOtpFlow open onClose={() => {}} onDone={onDone} />);
    answers.push(ok({ phone: '+919876543210', resendAfter: 0, devCode: '123456' }));
    typeNumber('9876543210');
    await act(async () => { fireEvent.click(screen.getByText('Get code')); });
    answers.push(ok({ phone: '+919876543210', token: 'phone-token', found: false }));
    await act(async () => { typeCode('123456'); });
    await screen.findByText('A little about you');
    fireEvent.change(screen.getByLabelText('Your name'), { target: { value: 'Ravi' } });
    fireEvent.change(screen.getByLabelText('Email'), { target: { value: 'ravi@example.com' } });
    fireEvent.change(screen.getByLabelText('Year of birth'), { target: { value: String(year - 30) } });
    answers.push(bad(409, { code: 'PHONE_NEEDS_REAL_CODE', message: NEEDS_REAL_CODE }));
    await act(async () => { fireEvent.click(screen.getByText('Continue')); });
    expect(await screen.findByText(NEEDS_REAL_CODE)).toBeInTheDocument();
    expect(onDone).not.toHaveBeenCalled();
  });
});
