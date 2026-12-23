// Story 5.2: what the completion forms say after a failed save.
import { ApiError } from '@/lib/api/errors';
import { completionFailure, isAlreadyCompleted, saveTries } from '@/lib/completionFailure';

const failed = (status, message = 'Please try again', code = null) => new ApiError(message, { status, code });

test.each([
  ['no answer', failed(0, 'Unable to connect')], ['a time-out', new ApiError('Request timeout', { status: 0, code: 'timeout' })],
  ['502', failed(502)], ['503', failed(503)], ['504', failed(504)], ['500', failed(500)],
  ['an answer that could not be read', new ApiError('Invalid response', { status: 200, code: 'invalid_json' })], ['an error without a status', new Error('x')],
])('%s: it may have been saved', (_, error) => {
  expect(completionFailure(error)).toBe('We got no clear answer, so the session may have been saved. Everything you typed is still here. Check the list in another tab before you save again.');
});

test('koott-b’s own refusal: not completed, with its reason', () => {
  expect(completionFailure(failed(400, 'Message to Team (report) is required'))).toBe('The session was not completed: Message to Team (report) is required. Everything you typed is still here.');
  expect(completionFailure(failed(404, 'Session not found.'))).toBe('The session was not completed: Session not found. Everything you typed is still here.');
});

test('a session that is already completed', () => {
  const error = failed(400, 'Session is already completed');
  expect(isAlreadyCompleted(error)).toBe(true);
  expect(isAlreadyCompleted(failed(400))).toBe(false);
  // By its code, whatever the words; an answer that is no refusal never counts.
  expect(isAlreadyCompleted(failed(400, 'Other words', 'ALREADY_COMPLETED'))).toBe(true);
  expect(isAlreadyCompleted(failed(500, 'Other words', 'ALREADY_COMPLETED'))).toBe(false);
  expect(completionFailure(error)).toBe('This session is already completed, so nothing was saved this time. Everything you typed is still here.');
});

describe('the tries of one form', () => {
  const already = failed(400, 'Session is already completed');
  test('already completed after a try without a clear answer: most likely that one worked', () => {
    const tries = saveTries();
    expect(tries.read(failed(0)).saved).toBe(false);
    expect(tries.read(failed(400, 'Too long'))).toEqual({ saved: false, text: completionFailure(failed(400, 'Too long')) });
    expect(tries.read(already)).toEqual({ saved: true, text: 'This session is completed now, probably by your earlier save. Before you close this form, compare what is saved with what you typed: anything missing there was not saved.' });
  });
  test('without one before it, also after a refusal or in another form: a refusal, as it was', () => {
    saveTries().read(failed(0)); // another form's
    const tries = saveTries();
    tries.read(failed(400, 'Too long'));
    for (let i = 0; i < 2; i += 1) expect(tries.read(already)).toEqual({ saved: false, text: completionFailure(already) });
  });
});
