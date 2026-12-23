/** @jest-environment jsdom */
// Story 5.1: the flow itself, on DASS-21 (its options start at 0). What is sent, when the
// request_key stays and when it changes, a second tap, and where an error takes the person.
import '@testing-library/jest-dom';
import { act, fireEvent, render, screen, within } from '@testing-library/react';
import { AssessmentFlow } from '../AssessmentFlow';
import { publicApi } from '@/lib/api/public';

const answer = (status, body) => ({ status, json: async () => { if (body === undefined) throw new SyntaxError('not JSON'); return body; } });
const RECEIVED = { success: true, message: 'Your responses have been received.', data: { received: true } };
const refusal = (message, more) => ({ success: false, message, ...more });
const button = (name) => screen.getByRole('button', { name });
const press = (name) => fireEvent.click(button(name));
const type = (label, value) => fireEvent.change(screen.getByLabelText(label), { target: { value } });
const settle = () => act(async () => {});

let submit;
beforeEach(() => {
  window.scrollTo = jest.fn();
  submit = jest.spyOn(publicApi.assessmentReports, 'submit');
});
afterEach(() => jest.restoreAllMocks());

function fillIntro() {
  fireEvent.click(screen.getByRole('checkbox'));
  type(/Email ID/, 'test.person@example.com');
  press('Continue');
}
async function toReview() {
  render(<AssessmentFlow slug="dass-21" />);
  fillIntro();
  type(/Name/, 'Test Person');
  type(/Mobile number/, '9000000001');
  type(/Date of birth/, '1990-05-03');
  fireEvent.click(screen.getByRole('button', { name: /Sex/ }));
  fireEvent.click(await screen.findByRole('option', { name: 'Female' }));
  press('Start assessment');
  for (let i = 0; i < 21; i += 1) {
    fireEvent.click(screen.getAllByRole('radio')[i % 4]);
    press(i < 20 ? 'Next' : 'Review my answers');
  }
  expect(screen.getByRole('heading', { name: 'Review your answers' })).toHaveFocus();
}
const send = async () => { press('Submit'); await settle(); };
const keys = () => submit.mock.calls.map(([, body]) => body.request_key);

test('the intro holds the person until the box is ticked and the email is good, on the first wrong field', () => {
  render(<AssessmentFlow slug="dass-21" />);
  press('Continue');
  expect(screen.getByRole('checkbox')).toHaveFocus();
  expect(screen.getByRole('checkbox')).toHaveAccessibleDescription(/Please tick the box/);
  expect(screen.getByLabelText(/Email ID/)).toHaveAccessibleDescription(/valid email address/);
  fillIntro();
  expect(screen.getByRole('heading', { name: 'Your details' })).toHaveFocus();
});

test('the whole form is sent once, even on two taps; koott-b’s message and production’s closing words are shown', async () => {
  await toReview();
  let finish;
  submit.mockReturnValue(new Promise((resolve) => { finish = resolve; }));
  const tap = button('Submit').closest('form');
  fireEvent.submit(tap);
  fireEvent.submit(tap);
  await settle();
  expect(submit).toHaveBeenCalledTimes(1);
  const [slug, body] = submit.mock.calls[0];
  expect(slug).toBe('dass-21');
  expect(body.answers).toEqual(Object.fromEntries(Array.from({ length: 21 }, (_, i) => [String(i + 1), i % 4])));
  await act(async () => finish(answer(200, RECEIVED)));
  expect(screen.getByRole('heading', { name: 'Thank you' })).toHaveFocus();
  expect(screen.getByText(RECEIVED.message)).toBeInTheDocument();
  expect(screen.getByText(/The DASS-21 is a screening measure/)).toBeInTheDocument();
});

test('the key stays through 429, 500, 503, no answer and a non-JSON one; it is new after 409 and after a change', async () => {
  await toReview();
  submit
    .mockResolvedValueOnce(answer(429, refusal('Too many requests, please try again later.')))
    .mockResolvedValueOnce(answer(500, refusal('Something went wrong')))
    .mockResolvedValueOnce(answer(503, refusal('We could not save your responses just now.', { code: 'NOT_SAVED' })))
    .mockRejectedValueOnce(new Error('lost'))
    .mockResolvedValueOnce(answer(502, undefined))
    .mockResolvedValueOnce(answer(409, refusal('Your earlier responses were already received.')))
    .mockResolvedValue(answer(500, refusal('Something went wrong')));
  const said = [/^Too many requests/, /^Something went wrong/, /^We could not save/, /could not tell whether/, /could not tell whether/, /already received/];
  for (const words of said) {
    await send();
    expect(screen.getByRole('alert')).toHaveTextContent(words);
    expect(screen.getAllByRole('listitem')).toHaveLength(21);
  }
  expect(new Set(keys()).size).toBe(1);
  await send();
  expect(new Set(keys()).size).toBe(2); // after the 409
  await send();
  expect(new Set(keys()).size).toBe(2);
  // Another answer to question 1: another form.
  fireEvent.click(within(screen.getAllByRole('listitem')[0]).getByRole('button'));
  fireEvent.click(screen.getAllByRole('radio')[3]);
  press('Review my answers');
  await send();
  expect(new Set(keys()).size).toBe(3);
  // Another detail.
  press('Change my details');
  type(/Name/, 'Test Person Two');
  press('Review my answers');
  await send();
  expect(new Set(keys()).size).toBe(4);
  expect(submit.mock.calls.at(-1)[1]).toMatchObject({ name: 'Test Person Two', email: 'test.person@example.com' });
});

test('koott-b’s field errors go to their fields, on the first step that has one', async () => {
  await toReview();
  submit.mockResolvedValue(answer(400, refusal('Please check your details and answers.', { errors: { 'answers.7': 'Please answer this question.', phone: 'Please enter a valid mobile number.' } })));
  await send();
  const phone = screen.getByLabelText(/Mobile number/);
  expect(phone).toHaveFocus();
  expect(phone).toHaveValue('9000000001');
  expect(phone).toHaveAccessibleDescription(/Please enter a valid mobile number\./);
  expect(screen.getByRole('alert')).toHaveTextContent('Please check your details and answers.');
  type(/Mobile number/, '9000000002');
  press('Review my answers');
  submit.mockResolvedValue(answer(400, refusal('Please check your details and answers.', { errors: { 'answers.7': 'Please answer this question.' } })));
  await send();
  expect(screen.getByRole('heading', { name: /Question 7 of 21/ })).toBeInTheDocument();
  expect(screen.getByRole('radiogroup')).toHaveAccessibleDescription(/Please answer this question\./);
  expect(screen.getAllByRole('radio')[0]).toHaveFocus();
});

test('a tap moves on by itself; an arrow key does not; Next says what is missing; going back keeps the answer', () => {
  jest.useFakeTimers();
  render(<AssessmentFlow slug="big-five" />);
  fillIntro();
  type(/Name/, 'Test Person');
  type(/Mobile number/, '9000000001');
  type(/Date of birth/, '1990-05-03');
  fireEvent.click(screen.getByRole('button', { name: /Sex/ }));
  fireEvent.click(screen.getByRole('option', { name: 'Female' }));
  press('Start assessment');
  press('Next');
  expect(screen.getByRole('radiogroup')).toHaveAccessibleDescription(/Please answer this question\./);
  const pick = (n) => fireEvent.click(screen.getAllByRole('radio')[n]);
  fireEvent.keyDown(screen.getAllByRole('radio')[0], { key: 'ArrowDown' });
  pick(1);
  act(() => { jest.advanceTimersByTime(500); });
  expect(screen.getByRole('heading', { name: /Question 1 of 44/ })).toBeInTheDocument();
  fireEvent.pointerDown(screen.getAllByRole('radio')[2]);
  pick(2);
  act(() => { jest.advanceTimersByTime(500); });
  expect(screen.getByRole('heading', { name: /Question 2 of 44/ })).toHaveFocus();
  press('Previous');
  expect(screen.getAllByRole('radio')[2]).toBeChecked();
  jest.useRealTimers();
});

test('a slow double tap does not answer the next question unseen; the keyboard is not held up', async () => {
  jest.useFakeTimers();
  render(<AssessmentFlow slug="dass-21" />);
  fillIntro();
  type(/Name/, 'Test Person');
  type(/Mobile number/, '9000000001');
  type(/Date of birth/, '1990-05-03');
  fireEvent.click(screen.getByRole('button', { name: /Sex/ }));
  fireEvent.click(screen.getByRole('option', { name: 'Female' }));
  press('Start assessment');
  const down = (n) => fireEvent.pointerDown(screen.getAllByRole('radio')[n]);
  const pick = (n) => fireEvent.click(screen.getAllByRole('radio')[n]);
  const pass = (ms) => act(() => { jest.advanceTimersByTime(ms); });
  const at = (n) => expect(screen.getByRole('heading', { name: new RegExp(`Question ${n} of 21`) })).toBeInTheDocument();
  down(2); pick(2);
  pass(180); // 40 ms after question 2 came
  at(2);
  down(2); pick(2);
  pass(300);
  // Pressed 340 ms after it came: too soon, however late the finger is lifted.
  down(2);
  pass(200);
  pick(2);
  pass(1000);
  at(2);
  for (const radio of screen.getAllByRole('radio')) expect(radio).not.toBeChecked();
  expect(screen.getByText('1 of 21 answered')).toBeInTheDocument();
  // The same option again, now that the question has been there for a while.
  down(2); pick(2);
  pass(150);
  at(3);
  // Straight after the page moved, a key counts at once.
  fireEvent.keyDown(screen.getAllByRole('radio')[0], { key: ' ' });
  pick(1);
  expect(screen.getAllByRole('radio')[1]).toBeChecked();
  jest.useRealTimers();
});

describe('leaving the page', () => {
  /** Does the browser get told to ask? */
  const asks = () => !window.dispatchEvent(new Event('beforeunload', { cancelable: true }));
  /** Does a tap on this link reach the site's router? (The page itself is never left here.) */
  const reachesRouter = (attributes, init = {}) => {
    const link = Object.assign(document.body.appendChild(document.createElement('a')), attributes);
    const router = jest.fn((e) => e.preventDefault());
    link.addEventListener('click', router);
    const stay = (e) => e.preventDefault();
    window.addEventListener('click', stay, { capture: true, once: true }); // added last, so it runs after the page's own
    fireEvent.click(link, init);
    window.removeEventListener('click', stay, { capture: true });
    link.remove();
    return router.mock.calls.length > 0;
  };

  test('nothing is asked before something is filled in; then until it is sent', async () => {
    await toReview();
    expect(asks()).toBe(true);
    submit.mockResolvedValue(answer(503));
    await send();
    expect(asks()).toBe(true); // not received: still only here
    submit.mockResolvedValue(answer(200, RECEIVED));
    await send();
    expect(screen.getByRole('heading', { name: 'Thank you' })).toBeInTheDocument();
    expect(asks()).toBe(false);
    expect(reachesRouter({ href: '/blog' })).toBe(true);
  });

  test('a ticked box alone is not worth a question; an email address is', () => {
    const { unmount } = render(<AssessmentFlow slug="dass-21" />);
    fireEvent.click(screen.getByRole('checkbox'));
    expect(asks()).toBe(false);
    type(/Email ID/, 't');
    expect(asks()).toBe(true);
    unmount();
    expect(asks()).toBe(false);
  });

  test('a link to another page of the site is a full load, so that the browser asks; other links are left alone', () => {
    render(<AssessmentFlow slug="dass-21" />);
    type(/Email ID/, 't');
    expect(reachesRouter({ href: '/blog' })).toBe(false);
    expect(reachesRouter({ href: '/blog', target: '_blank' })).toBe(true);
    expect(reachesRouter({ href: '#top' })).toBe(true);
    expect(reachesRouter({ href: 'https://wa.me/910000000000' })).toBe(true);
    expect(reachesRouter({ href: '/blog' }, { metaKey: true })).toBe(true);
  });
});

test('Kalyana Raman: a partner must be chosen, and there is no couple code', () => {
  render(<AssessmentFlow slug="kalyana-raman" />);
  expect(screen.queryByText(/couple code/i)).toBeNull();
  fillIntro();
  expect(screen.getByRole('radiogroup', { name: /I am completing this as/ })).toHaveAccessibleDescription(/Please choose Partner A or Partner B\./);
  expect(screen.getByRole('radio', { name: 'Partner A' })).toHaveFocus();
});
