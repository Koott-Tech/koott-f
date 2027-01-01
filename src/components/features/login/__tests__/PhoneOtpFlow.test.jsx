/** @jest-environment jsdom */
import { act, fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import '@testing-library/jest-dom';
import PhoneOtpFlow, { SHEET_NAME } from '@/components/features/login/PhoneOtpFlow';
import AboutYouForm, { aboutProblem, aboutValid, ageFromYear } from '@/components/features/login/AboutYouForm';

// Story 3.4: the flow moved from login2 to features/login, on the shared Sheet,
// OtpField, Input, Select, Chip and Button; the same three calls in the same shapes.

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
    calls.push({ path: String(url).split('/phone-verification/')[1], body: JSON.parse(init.body), credentials: init.credentials });
    return answers.shift();
  });
  window.matchMedia = () => ({ matches: false, addEventListener() {}, removeEventListener() {} });
});
afterEach(() => { jest.useRealTimers(); });

const sheet = () => screen.findByRole('dialog', { name: SHEET_NAME });
const typeNumber = (n) => fireEvent.change(screen.getByLabelText(/number \(\+91\)/i), { target: { value: n } });
const typeCode = (code) => fireEvent.change(screen.getByLabelText(/^Digit 1 of \d$/), { target: { value: code } });
const pressContinue = () => act(async () => { fireEvent.click(screen.getByRole('button', { name: 'Continue' })); });

/** Choose `label` in the react-aria Select named `name` (a sheet list on a phone). */
async function choose(name, label) {
  await userEvent.click(screen.getByRole('button', { name: new RegExp(name) }));
  const list = await screen.findByRole('dialog', { name });
  await userEvent.click(within(list).getByRole('option', { name: label }));
  await waitFor(() => expect(screen.queryByRole('dialog', { name })).toBeNull());
}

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
  });
});

describe('PhoneOtpFlow', () => {
  it('a sheet named "Sign in to Koott"; WhatsApp first, Try another way switches to SMS', async () => {
    render(<PhoneOtpFlow open onClose={() => {}} onDone={() => {}} />);
    const dialog = await sheet();
    expect(dialog.closest('[data-k-skin="dec12"]')).not.toBeNull();
    expect(screen.getByRole('heading', { name: 'Enter your WhatsApp number' })).toBeInTheDocument();
    expect(screen.getByText('We’ll send a code on WhatsApp.')).toBeInTheDocument();
    expect(screen.queryByText('Whatsapp Number')).not.toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: 'Try another way' }));
    expect(screen.getByText(/send you a text/)).toBeInTheDocument();

    answers.push(ok({ phone: '+919876543210', resendAfter: 0, devCode: '123456', channel: 'sms' }));
    typeNumber('9876543210');
    await pressContinue();
    expect(calls[0]).toMatchObject({ path: 'send', body: { phone: '+919876543210', channel: 'sms' }, credentials: 'include' });
    expect(await screen.findByText(/via SMS\./)).toBeInTheDocument();
  });

  it('the code step: the number in bold, the countdown, then the resend chooser', async () => {
    jest.useFakeTimers();
    render(<PhoneOtpFlow open onClose={() => {}} onDone={() => {}} />);
    await act(async () => { jest.advanceTimersByTime(0); });
    answers.push(ok({ phone: '+919876543210', resendAfter: 2, channel: 'whatsapp' }));
    typeNumber('9876543210');
    await pressContinue();
    const to = screen.getByText('+91 98765 43210');
    expect(to.tagName).toBe('B');
    expect(to.parentElement).toHaveTextContent('We’ve sent a 6-digit code to +91 98765 43210 via WhatsApp.');
    expect(screen.getByText(/Resend code in/)).toHaveTextContent('Resend code in 00:02');
    expect(screen.queryByText('Resend the code on')).toBeNull();

    await act(async () => { jest.advanceTimersByTime(1000); });
    await act(async () => { jest.advanceTimersByTime(1000); });
    expect(screen.getByText('Resend the code on')).toBeInTheDocument();
    expect(screen.queryByText(/Resend code in/)).toBeNull();
    expect(screen.getByRole('button', { name: 'Login' })).toBeDisabled();

    answers.push(ok({ phone: '+919876543210', resendAfter: 30, channel: 'sms' }));
    await act(async () => { fireEvent.click(screen.getByRole('button', { name: 'SMS' })); });
    expect(calls[1]).toMatchObject({ path: 'send', body: { phone: '+919876543210', channel: 'sms' } });
    expect(screen.queryByText('Resend the code on')).toBeNull();
    expect(screen.getByText(/Resend code in/)).toHaveTextContent('00:30');
    expect(screen.getByText(/via SMS\./)).toBeInTheDocument();
  });

  it('SMS answers 503 SMS_UNAVAILABLE: koott-b\'s message, and the WhatsApp chip still sends', async () => {
    jest.useFakeTimers();
    render(<PhoneOtpFlow open onClose={() => {}} onDone={() => {}} />);
    await act(async () => { jest.advanceTimersByTime(0); });
    answers.push(ok({ phone: '+919876543210', resendAfter: 1, channel: 'whatsapp' }));
    typeNumber('9876543210');
    await pressContinue();
    await act(async () => { jest.advanceTimersByTime(1000); });
    const NO_SMS = 'SMS is not available right now. Please use WhatsApp.';
    answers.push(bad(503, { code: 'SMS_UNAVAILABLE', message: NO_SMS }));
    await act(async () => { fireEvent.click(screen.getByRole('button', { name: 'SMS' })); });
    expect(screen.getByRole('alert')).toHaveTextContent(NO_SMS);
    expect(screen.getByRole('button', { name: 'WhatsApp' })).toBeEnabled();
    answers.push(ok({ phone: '+919876543210', resendAfter: 30, channel: 'whatsapp' }));
    await act(async () => { fireEvent.click(screen.getByRole('button', { name: 'WhatsApp' })); });
    expect(calls[2]).toMatchObject({ path: 'send', body: { channel: 'whatsapp' } });
    expect(screen.getByText(/Resend code in/)).toHaveTextContent('00:30');
  });

  it('a wrong code: red boxes and the message; Resend clears the boxes and opens the chooser', async () => {
    render(<PhoneOtpFlow open onClose={() => {}} onDone={() => {}} />);
    await sheet();
    answers.push(ok({ phone: '+919876543210', resendAfter: 30, channel: 'whatsapp' }));
    typeNumber('9876543210');
    await pressContinue();
    expect(calls[0].body.channel).toBe('whatsapp');

    answers.push(bad(400, { message: 'That code does not match. 4 tries left.' }));
    await act(async () => { typeCode('111111'); });
    expect(await screen.findByText('That code does not match. Retry again.')).toBeInTheDocument();
    expect(screen.getByLabelText('Digit 1 of 6')).toHaveAttribute('aria-invalid', 'true');
    expect(screen.getByLabelText('Digit 6 of 6')).toHaveValue('1');

    fireEvent.click(screen.getByRole('button', { name: 'Resend' }));
    expect(screen.getByText('Resend the code on')).toBeInTheDocument();
    expect(screen.getByLabelText('Digit 1 of 6')).toHaveValue('');
    expect(screen.getByLabelText('Digit 1 of 6')).not.toHaveAttribute('aria-invalid', 'true');
    expect(screen.getByRole('button', { name: 'Login' })).toBeDisabled();
    expect(calls).toHaveLength(2); // nothing is sent until a channel is chosen
  });

  it('after a wrong code, the next digit starts a fresh code from the first box', async () => {
    const onDone = jest.fn();
    render(<PhoneOtpFlow open onClose={() => {}} onDone={onDone} />);
    await sheet();
    answers.push(ok({ phone: '+919876543210', resendAfter: 30, devCode: '123456' }));
    typeNumber('9876543210');
    await pressContinue();
    answers.push(bad(400, { message: 'That code does not match.' }));
    await act(async () => { typeCode('111111'); });
    await screen.findByText('That code does not match. Retry again.');
    fireEvent.change(screen.getByLabelText('Digit 3 of 6'), { target: { value: '7' } });
    expect(screen.getByLabelText('Digit 1 of 6')).toHaveValue('7');
    expect(screen.getByLabelText('Digit 2 of 6')).toHaveValue('');
    expect(screen.queryByText('That code does not match. Retry again.')).toBeNull();
  });

  it('Change number goes back to the phone step with the number kept', async () => {
    render(<PhoneOtpFlow open onClose={() => {}} onDone={() => {}} />);
    await sheet();
    answers.push(ok({ phone: '+919876543210', resendAfter: 30 }));
    typeNumber('9876543210');
    await pressContinue();
    fireEvent.click(screen.getByRole('button', { name: 'Change number' }));
    expect(screen.getByRole('heading', { name: 'Enter your WhatsApp number' })).toBeInTheDocument();
    expect(screen.getByLabelText(/number \(\+91\)/i)).toHaveValue('98765 43210');
  });

  it('D7a: each step\'s body and buttons are new elements that fade in (.km-swap)', async () => {
    render(<PhoneOtpFlow open onClose={() => {}} onDone={() => {}} />);
    await sheet();
    const phoneBody = screen.getByRole('heading', { name: 'Enter your WhatsApp number' }).closest('.km-swap');
    expect(phoneBody).not.toBeNull();
    expect(screen.getByRole('button', { name: 'Continue' }).closest('.km-swap')).not.toBeNull();
    answers.push(ok({ phone: '+919876543210', resendAfter: 30 }));
    typeNumber('9876543210');
    await pressContinue();
    const codeBody = screen.getByRole('heading', { name: 'Enter verification code' }).closest('.km-swap');
    expect(codeBody).not.toBeNull();
    expect(codeBody).not.toBe(phoneBody);
    expect(screen.getByRole('button', { name: 'Login' }).closest('.km-swap')).not.toBeNull();
  });

  it('an existing number signs straight in (no About form)', async () => {
    const onDone = jest.fn();
    render(<PhoneOtpFlow open onClose={() => {}} onDone={onDone} />);
    await sheet();
    answers.push(ok({ phone: '+919876543210', resendAfter: 0, devCode: '123456' }));
    typeNumber('9876543210');
    await pressContinue();
    answers.push(ok({ phone: '+919876543210', token: 't', found: true, name: 'Asha', auth: { user: { id: 'U1' } } }));
    await act(async () => { typeCode('123456'); });
    await waitFor(() => expect(onDone).toHaveBeenCalled());
    expect(calls[1]).toMatchObject({ path: 'verify', body: { phone: '+919876543210', code: '123456' } });
    expect(onDone.mock.calls[0][0]).toMatchObject({ found: true, auth: { user: { id: 'U1' } } });
    expect(screen.queryByText('A little about you')).not.toBeInTheDocument();
  });

  it('a new number fills the About form, year of birth required', async () => {
    const onDone = jest.fn();
    render(<PhoneOtpFlow open onClose={() => {}} onDone={onDone} />);
    await sheet();
    answers.push(ok({ phone: '+919876543210', resendAfter: 0, devCode: '123456' }));
    typeNumber('9876543210');
    await pressContinue();
    answers.push(ok({ phone: '+919876543210', token: 'phone-token', found: false }));
    await act(async () => { typeCode('123456'); });
    expect(await screen.findByText('A little about you')).toBeInTheDocument();
    expect(screen.getByLabelText('Contact number')).toHaveValue('+91 98765 43210');
    // D4.1 (B2): Continue pinned under the scrolling fields, which fill what is visible
    // while the keyboard is up (the login journey checks both states in a browser).
    expect(document.querySelector('[data-k-kb-fill]').contains(screen.getByLabelText('Your name'))).toBe(true);
    const flow = document.querySelector('[data-login-flow]');
    expect(flow.contains(screen.getByRole('button', { name: 'Continue' }))).toBe(false);

    fireEvent.change(screen.getByLabelText('Your name'), { target: { value: 'Ravi' } });
    fireEvent.change(screen.getByLabelText('Email'), { target: { value: 'ravi@example.com' } });
    // D4.2 (B3): looks disabled but stays pressable; a press shows the missing year and
    // moves focus to it, and creates no account.
    const cont = screen.getByRole('button', { name: 'Continue' });
    expect(cont).toHaveAttribute('aria-disabled', 'true');
    expect(cont).toBeEnabled();
    await pressContinue();
    expect(await screen.findByText('Please choose your year of birth.')).toBeInTheDocument();
    await waitFor(() => expect(screen.getByRole('button', { name: /Year of birth/ })).toHaveFocus());
    expect(calls).toHaveLength(2);
    await choose('Year of birth', String(year - 30));
    expect(screen.getByText('You are 30 years old')).toBeInTheDocument();
    expect(screen.queryByText('Please choose your year of birth.')).toBeNull();
    expect(screen.getByRole('button', { name: 'Continue' })).not.toHaveAttribute('aria-disabled');

    answers.push(ok({ auth: { user: { id: 'U2' } }, created: true }));
    await pressContinue();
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
    await sheet();
    answers.push(ok({ phone: '+919876543210', resendAfter: 0, devCode: '123456' }));
    typeNumber('9876543210');
    await pressContinue();
    answers.push(bad(409, { code: 'PHONE_NEEDS_REAL_CODE', message: NEEDS_REAL_CODE }));
    await act(async () => { typeCode('123456'); });
    expect(await screen.findByText(NEEDS_REAL_CODE)).toBeInTheDocument();
    expect(onDone).not.toHaveBeenCalled();
    expect(screen.queryByText('A little about you')).not.toBeInTheDocument();
  });

  it('PHONE_NEEDS_REAL_CODE at create-account: koott-b\'s message, nobody signed in', async () => {
    const onDone = jest.fn();
    render(<PhoneOtpFlow open onClose={() => {}} onDone={onDone} />);
    await sheet();
    answers.push(ok({ phone: '+919876543210', resendAfter: 0, devCode: '123456' }));
    typeNumber('9876543210');
    await pressContinue();
    answers.push(ok({ phone: '+919876543210', token: 'phone-token', found: false }));
    await act(async () => { typeCode('123456'); });
    await screen.findByText('A little about you');
    fireEvent.change(screen.getByLabelText('Your name'), { target: { value: 'Ravi' } });
    fireEvent.change(screen.getByLabelText('Email'), { target: { value: 'ravi@example.com' } });
    await choose('Year of birth', String(year - 30));
    answers.push(bad(409, { code: 'PHONE_NEEDS_REAL_CODE', message: NEEDS_REAL_CODE }));
    await pressContinue();
    expect(await screen.findByText(NEEDS_REAL_CODE)).toBeInTheDocument();
    expect(onDone).not.toHaveBeenCalled();
  });

  it('variant="page": the round Back, the logo on the phone step, no dialog', async () => {
    const onBack = jest.fn();
    render(<PhoneOtpFlow variant="page" onBack={onBack} onDone={() => {}} />);
    expect(screen.queryByRole('dialog')).toBeNull();
    expect(screen.getByRole('img', { name: 'Koott' })).toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: 'Back' }));
    expect(onBack).toHaveBeenCalled();
  });

  it('variant="page": the code step takes the number step\'s place, it does not join it', async () => {
    global.fetch = jest.fn().mockResolvedValue(ok({ resendAfter: 30 }));
    render(<PhoneOtpFlow variant="page" onBack={() => {}} onDone={() => {}} />);
    typeNumber('9876543210');
    await pressContinue();
    expect(screen.getByRole('heading', { name: 'Enter verification code' })).toBeInTheDocument();
    expect(screen.queryByRole('heading', { name: 'Enter your WhatsApp number' })).toBeNull();
    expect(screen.queryByRole('button', { name: 'Continue' })).toBeNull();
  });
});
