/** @jest-environment jsdom */
// The core request and ApiError (AD-10, story 1.2): every failure is one ApiError
// with status, code, message and requestId; the kept `statusCode` and validation
// list are read; each profile words its errors as the wrapper it replaced did.
import { request, appRequest, staffRequest } from '@/lib/api/request';
import { ApiError, apiErrorFrom, isApiError } from '@/lib/api/errors';
import { storeAuthData } from '@/lib/api/session';

const BASE = process.env.NEXT_PUBLIC_API_URL;

/** A fetch answer: { ok, status, statusText, headers.get, json, text }. */
function answer(status, body, { requestId = 'req-1', statusText = '' } = {}) {
  const text = body === undefined ? '' : typeof body === 'string' ? body : JSON.stringify(body);
  return {
    ok: status >= 200 && status < 300,
    status,
    statusText,
    headers: { get: (n) => (n.toLowerCase() === 'x-request-id' ? requestId : null) },
    json: async () => JSON.parse(text),
    text: async () => text,
  };
}

const realFetch = global.fetch;
beforeEach(() => {
  localStorage.clear();
  sessionStorage.clear();
  jest.spyOn(console, 'error').mockImplementation(() => {});
  jest.spyOn(console, 'log').mockImplementation(() => {});
});
afterEach(() => {
  global.fetch = realFetch;
  jest.restoreAllMocks();
});

describe('ApiError from the AD-10 envelope', () => {
  it('carries status, code, message and requestId', () => {
    const e = apiErrorFrom(409, { success: false, message: 'That time was just taken.', code: 'slot_taken' }, 'abc', 'x');
    expect(e).toBeInstanceOf(ApiError);
    expect(e).toBeInstanceOf(Error);
    expect(isApiError(e)).toBe(true);
    expect(e).toMatchObject({ status: 409, code: 'slot_taken', message: 'That time was just taken.', requestId: 'abc' });
  });

  it('reads the kept statusCode when the response said 2xx', () => {
    expect(apiErrorFrom(200, { success: false, message: 'No', statusCode: 422 }, null, 'x').status).toBe(422);
  });

  it('keeps the 400 validation list and field errors', () => {
    const e = apiErrorFrom(400, { success: false, message: 'Please check your input', details: [{ field: 'email' }], errors: { email: 'Required' } }, null, 'x');
    expect(e.details).toEqual([{ field: 'email' }]);
    expect(e.errors).toEqual({ email: 'Required' });
    expect(apiErrorFrom(422, { details: [1] }, null, 'x').details).toBeUndefined();
  });

  it('falls back to the older `error` string, then the given wording', () => {
    expect(apiErrorFrom(500, { error: 'Old shape' }, null, 'x').message).toBe('Old shape');
    expect(apiErrorFrom(500, {}, null, 'Fallback').message).toBe('Fallback');
  });
});

describe('request (plain, public reads)', () => {
  it('calls the configured base with the session cookie (credentials include), no headers, and resolves to the body', async () => {
    storeAuthData({ user: { id: 1 }, remember: true });
    global.fetch = jest.fn().mockResolvedValue(answer(200, { success: true, data: { a: 1 } }));
    await expect(request('/public/x', { query: { q: 'a b', empty: '', none: null } })).resolves.toEqual({ success: true, data: { a: 1 } });
    const [url, init] = global.fetch.mock.calls[0];
    expect(url).toBe(`${BASE}/public/x?q=a+b`);
    expect(init.headers).toBeUndefined();
    expect(init.credentials).toBe('include');
  });

  it('throws ApiError on a non-2xx answer, with the envelope and X-Request-Id', async () => {
    global.fetch = jest.fn().mockResolvedValue(answer(404, { success: false, message: 'Not found', code: 'NOT_FOUND' }, { requestId: 'r-404' }));
    await expect(request('/x')).rejects.toMatchObject({ name: 'ApiError', status: 404, code: 'NOT_FOUND', message: 'Not found', requestId: 'r-404' });
  });

  it('throws ApiError(status 0, code network) when there is no answer', async () => {
    global.fetch = jest.fn().mockRejectedValue(new TypeError('Failed to fetch'));
    await expect(request('/x')).rejects.toMatchObject({ status: 0, code: 'network' });
  });

  it("'body' gives the body whatever the status; 'response' the Response", async () => {
    global.fetch = jest.fn().mockResolvedValue(answer(400, { success: false, message: 'Bad' }));
    await expect(request('/x', { profile: 'body' })).resolves.toEqual({ success: false, message: 'Bad' });
    const res = await request('/x', { profile: 'response' });
    expect(res.status).toBe(400);
  });

  it('passes Next cache options through on the server side of a call', async () => {
    global.fetch = jest.fn().mockResolvedValue(answer(200, {}));
    await request('/blogs', { next: { revalidate: 300, tags: ['blog'] } });
    expect(global.fetch.mock.calls[0][1].next).toEqual({ revalidate: 300, tags: ['blog'] });
  });
});

describe("request profile 'staff' (was lib/staffApi)", () => {
  it('sends the session cookie and JSON (no Authorization header), resolves to data', async () => {
    storeAuthData({ user: { id: 1 }, remember: true });
    global.fetch = jest.fn().mockResolvedValue(answer(200, { success: true, data: [1, 2] }));
    await expect(staffRequest('/tasks', { query: { status: 'open' } })).resolves.toEqual([1, 2]);
    const [url, init] = global.fetch.mock.calls[0];
    expect(url).toBe(`${BASE}/tasks?status=open`);
    expect(init).toMatchObject({ method: 'GET', credentials: 'include', headers: { 'Content-Type': 'application/json' } });
    expect(init.headers.Authorization).toBeUndefined();
  });

  it('treats success:false as a failure and words the fallbacks as before', async () => {
    global.fetch = jest.fn()
      .mockResolvedValueOnce(answer(200, { success: false, message: 'Not allowed', statusCode: 403 }))
      .mockResolvedValueOnce(answer(429, {}))
      .mockResolvedValueOnce(answer(503, {}))
      .mockRejectedValueOnce(new TypeError('Failed to fetch'));
    await expect(staffRequest('/x')).rejects.toMatchObject({ message: 'Not allowed', status: 403 });
    await expect(staffRequest('/x')).rejects.toMatchObject({ message: 'Too many requests just now. Wait a minute and try again.', status: 429 });
    await expect(staffRequest('/x')).rejects.toMatchObject({ message: 'Something went wrong on our side. Please try again in a moment.', status: 503 });
    await expect(staffRequest('/x')).rejects.toMatchObject({ message: "Can't reach Koott right now. Check your connection — this page will try again.", status: 0 });
  });
});

describe("request profile 'app' (was lib/backendApi)", () => {
  it('resolves to the whole body (or null when empty) and sends the session cookie, no Authorization', async () => {
    storeAuthData({ user: { id: 1 }, remember: true });
    global.fetch = jest.fn()
      .mockResolvedValueOnce(answer(200, { success: true, data: { client: {} } }))
      .mockResolvedValueOnce(answer(204, undefined));
    await expect(appRequest('/clients/profile')).resolves.toEqual({ success: true, data: { client: {} } });
    await expect(appRequest('/clients/x', { method: 'DELETE' })).resolves.toBeNull();
    expect(global.fetch.mock.calls[0][1].headers).toEqual({ 'Content-Type': 'application/json' });
    expect(global.fetch.mock.calls[0][1].credentials).toBe('include');
  });

  it("keeps the backend's message, code and validation list", async () => {
    global.fetch = jest.fn()
      .mockResolvedValueOnce(answer(409, { success: false, message: 'Less than 24 hours to go', code: 'WITHIN_24H' }, { requestId: 'r9' }))
      .mockResolvedValueOnce(answer(400, { success: false, message: 'Please check your input', details: [{ path: 'date' }] }));
    await expect(appRequest('/clients/sessions/1/cancel', { method: 'PUT' })).rejects.toMatchObject({
      status: 409, code: 'WITHIN_24H', message: 'Less than 24 hours to go', requestId: 'r9',
    });
    await expect(appRequest('/x', { method: 'POST' })).rejects.toMatchObject({ status: 400, details: [{ path: 'date' }] });
  });

  it('words an answer without a message as before', async () => {
    global.fetch = jest.fn()
      .mockResolvedValueOnce(answer(500, { success: false }))
      .mockResolvedValueOnce(answer(404, {}))
      .mockResolvedValueOnce(answer(400, { success: false }));
    await expect(appRequest('/x', { method: 'POST' })).rejects.toMatchObject({ message: 'Internal server error. Please try again later.', status: 500 });
    await expect(appRequest('/x', { method: 'POST' })).rejects.toMatchObject({ message: 'Resource not found', status: 404 });
    await expect(appRequest('/x', { method: 'POST' })).rejects.toMatchObject({ message: 'Please check your input and try again.' });
  });

  it('signs out on a 401 that is not a login, and lets login words through', async () => {
    jest.spyOn(console, 'error').mockImplementation(() => {});
    storeAuthData({ user: { id: 1 }, remember: true });
    global.fetch = jest.fn()
      .mockResolvedValueOnce(answer(401, { success: false, message: 'Token is expired' }))
      .mockResolvedValueOnce(answer(401, { success: false, message: 'Wrong password' }));
    await expect(appRequest('/clients/profile', { silent: true })).rejects.toMatchObject({ message: 'Session expired', status: 401 });
    expect(localStorage.getItem('userData')).toBeNull();
    expect(localStorage.getItem('auth_error')).toBe('Your session has expired. Please log in again to continue.');
    await expect(appRequest('/auth/login', { method: 'POST', silent: true })).rejects.toMatchObject({ message: 'Wrong password', status: 401 });
  });

  it('refusal403: a 403 with a message is an answer to show, and nobody is signed out', async () => {
    storeAuthData({ user: { id: 1 }, remember: true });
    global.fetch = jest.fn().mockResolvedValue(answer(403, { success: false, message: 'Cannot delete superadmin user' }));
    await expect(appRequest('/admin/users/u1', { method: 'DELETE', silent: true, refusal403: true })).rejects.toMatchObject({ status: 403, message: 'Cannot delete superadmin user' });
    expect(localStorage.getItem('userData')).not.toBeNull();
  });

  it('a 403 refusal koott-b names (a plan not for this therapist, not yours) keeps the client signed in with its message', async () => {
    storeAuthData({ user: { id: 1 }, remember: true });
    global.fetch = jest.fn()
      .mockResolvedValueOnce(answer(403, { success: false, code: 'PLAN_NOT_FOR_THERAPIST', message: "This plan can't be used with this therapist." }))
      .mockResolvedValueOnce(answer(403, { success: false, code: 'NOT_YOUR_PLAN', message: "This plan isn't on your account." }))
      .mockResolvedValueOnce(answer(403, { success: false, code: 'FORBIDDEN', message: 'Forbidden' }));
    await expect(appRequest('/clients/book-remaining-session', { method: 'POST', silent: true })).rejects.toMatchObject({
      status: 403, code: 'PLAN_NOT_FOR_THERAPIST', message: "This plan can't be used with this therapist.",
    });
    await expect(appRequest('/clients/book-remaining-session', { method: 'POST', silent: true })).rejects.toMatchObject({ status: 403, code: 'NOT_YOUR_PLAN' });
    expect(localStorage.getItem('userData')).not.toBeNull();
    expect(localStorage.getItem('auth_error')).toBeNull();
    // Any other 403 still ends the session, as before.
    await expect(appRequest('/clients/profile', { silent: true })).rejects.toMatchObject({ status: 403, message: 'Authentication failed' });
    expect(localStorage.getItem('userData')).toBeNull();
  });

  it.each(['HIGHER_ROLE', 'SUPERADMIN_ONLY', 'NOT_YOUR_PLAN'])('a 401 ends the session, whatever its code (%s)', async (code) => {
    storeAuthData({ user: { id: 1 }, remember: true });
    global.fetch = jest.fn().mockResolvedValue(answer(401, { success: false, code, error: code, message: 'Session ended' }));
    await expect(appRequest('/admin/users/u1', { method: 'PUT', silent: true })).rejects.toMatchObject({ status: 401, message: 'Authentication failed' });
    expect(localStorage.getItem('userData')).toBeNull();
  });

  it('a 401 is not retried with another token (there is none): one call, then the session ends', async () => {
    jest.spyOn(console, 'error').mockImplementation(() => {});
    storeAuthData({ user: { id: 1 }, remember: true });
    global.fetch = jest.fn().mockResolvedValue(answer(401, { success: false, code: 'UNAUTHORIZED', message: 'Session ended' }));
    await expect(appRequest('/clients/profile', { silent: true })).rejects.toMatchObject({ status: 401 });
    expect(global.fetch).toHaveBeenCalledTimes(1);
    expect(localStorage.getItem('auth_error')).toBe('Authentication failed. Please log in again.');
  });

  it('no call through lib/api ever sends an Authorization header, whatever is in storage', async () => {
    localStorage.setItem('authToken', 'old-token');
    localStorage.setItem('token', 'old-token');
    sessionStorage.setItem('accessToken', 'old-token');
    global.fetch = jest.fn().mockResolvedValue(answer(200, { success: true, data: {} }));
    await appRequest('/clients/profile');
    await staffRequest('/tasks');
    await request('/x', { profile: 'response', method: 'POST', body: new FormData() });
    await request('/x', { profile: 'body' });
    for (const [, init] of global.fetch.mock.calls) {
      expect(init.credentials).toBe('include');
      expect(JSON.stringify(init.headers || {})).not.toMatch(/authorization|old-token/i);
    }
  });

  it('shares one call between identical requests in flight', async () => {
    global.fetch = jest.fn().mockResolvedValue(answer(200, { success: true, data: 1 }));
    const [a, b] = await Promise.all([appRequest('/public/psychologists'), appRequest('/public/psychologists')]);
    expect(a).toEqual(b);
    expect(global.fetch).toHaveBeenCalledTimes(1);
  });

  it('retries a read after a 5xx, never a write', async () => {
    jest.useFakeTimers({ doNotFake: ['nextTick', 'queueMicrotask'] });
    try {
      global.fetch = jest.fn()
        .mockResolvedValueOnce(answer(503, {}))
        .mockResolvedValueOnce(answer(200, { success: true, data: 'ok' }));
      const read = appRequest('/clients/sessions', { silent: true });
      await jest.advanceTimersByTimeAsync(1000);
      await expect(read).resolves.toEqual({ success: true, data: 'ok' });
      expect(global.fetch).toHaveBeenCalledTimes(2);

      global.fetch = jest.fn().mockResolvedValue(answer(503, {}));
      await expect(appRequest('/clients/book-session', { method: 'POST', body: '{}', silent: true }))
        .rejects.toMatchObject({ message: 'Service temporarily unavailable. Please try again later.' });
      expect(global.fetch).toHaveBeenCalledTimes(1);
    } finally {
      jest.useRealTimers();
    }
  });

  it('times out with the old words', async () => {
    jest.useFakeTimers({ doNotFake: ['nextTick', 'queueMicrotask'] });
    try {
      global.fetch = jest.fn((url, init) => new Promise((_, reject) => {
        init.signal.addEventListener('abort', () => reject(Object.assign(new Error('aborted'), { name: 'AbortError' })));
      }));
      const call = appRequest('/clients/book-session', { method: 'POST', silent: true });
      const caught = call.catch((e) => e);
      await jest.advanceTimersByTimeAsync(15000);
      const e = await caught;
      expect(e).toBeInstanceOf(ApiError);
      expect(e).toMatchObject({ status: 0, code: 'timeout' });
      expect(e.message).toMatch(/^Request timeout after 15000ms/);
    } finally {
      jest.useRealTimers();
    }
  });
});
