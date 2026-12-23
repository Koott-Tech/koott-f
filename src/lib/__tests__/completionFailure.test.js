// Story 5.2: what the completion forms say after a failed save.
import { ApiError } from '@/lib/api/errors';
import { completionFailure, isAlreadyCompleted } from '@/lib/completionFailure';

const failed = (status, message = 'Please try again') => new ApiError(message, { status });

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
  expect(completionFailure(error)).toBe('This session is already completed, so nothing was saved this time. Everything you typed is still here.');
});
