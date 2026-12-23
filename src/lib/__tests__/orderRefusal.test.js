import { ApiError } from '@/lib/api/errors';
import { ORDER_REFUSAL_ACTION, chatToBookText, orderRefusal } from '@/lib/orderRefusal';

test('each create-order refusal code maps to what the screen does', () => {
  expect(ORDER_REFUSAL_ACTION).toEqual({
    PRICE_NOT_SET: 'chat',
    ASSESSMENT_NOT_RESERVED: 'pickTime',
    ASSESSMENT_NOT_FOUND: 'pickTime',
    PRICE_MISMATCH: 'refresh',
    THERAPIST_NOT_BOOKABLE: 'notBookable',
  });
});

test('reads the code and the server message from the ApiError create-order threw', () => {
  const e = new ApiError('No price here.', { status: 400, code: 'PRICE_NOT_SET' });
  expect(orderRefusal(e)).toEqual({ code: 'PRICE_NOT_SET', action: 'chat', message: 'No price here.' });
  const m = new ApiError('Refresh, please.', { status: 400, code: 'PRICE_MISMATCH', body: { expectedPrice: 1500 } });
  expect(orderRefusal(m)).toEqual({ code: 'PRICE_MISMATCH', action: 'refresh', message: 'Refresh, please.' });
});

test('reads a { success: false, code, message } answer too, and the code inside an error body', () => {
  expect(orderRefusal({ success: false, code: 'ASSESSMENT_NOT_RESERVED', message: 'Gone.' }))
    .toEqual({ code: 'ASSESSMENT_NOT_RESERVED', action: 'pickTime', message: 'Gone.' });
  const e = new ApiError('Not found.', { status: 404, body: { code: 'ASSESSMENT_NOT_FOUND' } });
  expect(orderRefusal(e)).toMatchObject({ code: 'ASSESSMENT_NOT_FOUND', action: 'pickTime' });
});

test('no message: koott-b\'s own words', () => {
  expect(orderRefusal({ code: 'PRICE_NOT_SET' }).message).toBe("This session can't be booked online right now. Chat with us to book.");
  expect(orderRefusal({ code: 'ASSESSMENT_NOT_RESERVED', message: ' ' }).message).toBe('This assessment time is no longer held. Please pick a time again.');
});

test('anything else is not a refusal: the screen keeps its own handling', () => {
  expect(orderRefusal(new ApiError('Slot taken', { status: 409, code: 'slot_taken' }))).toBeNull();
  expect(orderRefusal(new Error('boom'))).toBeNull();
  expect(orderRefusal(null)).toBeNull();
  expect(orderRefusal({ code: 'toString' })).toBeNull();
});

test('the chat text is LeaveDialog\'s', () => {
  expect(chatToBookText('Meera Nair')).toBe('Hi Koott, I need help booking a session with Meera Nair.');
  expect(chatToBookText('')).toBe('Hi Koott, I need help booking a session.');
});
