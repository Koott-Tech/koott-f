/** @jest-environment node */
// Story 2.4: how koott-b knows a call of the site's own server and the visitor behind it, so that
// one person's junk names do not close koott-b to everybody. And what a kept read does when
// koott-b limits or fails: the last good answer, never a page without its data.
const ENV = { ...process.env };
const SECRET = 'a-made-up-relay-secret-of-40-characters!';
const XFF = '198.51.100.66, 203.0.113.9';
const INTERNAL = 'http://127.0.0.1:5001/api';

let api;
const load = () => {
  jest.resetModules();
  api = {
    ...require('../request'), ...require('../public'), ...require('../ownTherapist'), ...require('../staffSession'), ...require('../images'),
    ...require('../../servicePage/cmsRoute'), ...require('../../ownTherapistRoute'),
  };
};
const answer = (status, body = {}) => new Response(JSON.stringify(body), { status });
const sent = (i = 0) => global.fetch.mock.calls[i][1];
const relayOf = (init) => Object.fromEntries(Object.entries(init.headers || {}).filter(([n]) => /^x-(koott-relay|forwarded)/i.test(n)));
const logged = () => JSON.stringify([...console.warn.mock.calls, ...console.error.mock.calls]);

beforeEach(() => {
  process.env = { ...ENV, NEXT_PUBLIC_API_URL: 'http://backend.test/api', CONTACT_RELAY_SECRET: SECRET };
  delete process.env.API_INTERNAL_URL;
  global.fetch = jest.fn(async () => answer(200, { data: {} }));
  jest.spyOn(console, 'error').mockImplementation(() => {});
  jest.spyOn(console, 'warn').mockImplementation(() => {});
  load();
});
afterEach(() => {
  process.env = { ...ENV };
  delete global.fetch;
  delete global.window;
  jest.restoreAllMocks();
});

const KEPT = { next: { revalidate: 60, tags: ['therapists'] } };

describe('every server call carries the secret', () => {
  it('a kept read: for nobody in particular, so no X-Forwarded-For; direct on the internal address', async () => {
    await api.request('/tags', KEPT);
    expect(relayOf(sent())).toEqual({ 'x-koott-relay': SECRET });
    process.env.API_INTERNAL_URL = INTERNAL;
    await api.request('/tags', KEPT);
    expect(relayOf(sent(1))).toEqual({ 'x-koott-relay': SECRET, 'x-koott-relay-direct': '1' });
  });

  const VISITOR = { 'x-koott-relay': SECRET, 'X-Forwarded-For': XFF };
  it.each([
    ['the staff check', () => api.sessionRole('s', { forwardedFor: XFF }), VISITOR],
    ['an own therapist', () => api.ownTherapist('s', 'devika-raman', { forwardedFor: XFF }), VISITOR],
    ['their details', () => api.ownTherapistDetails('s', 't7', { forwardedFor: XFF }), VISITOR],
    ['an assessment page', () => api.fetchCmsPage('assessments', 'junk', { forwardedFor: XFF }), VISITOR],
    ['a better-parenting page', () => api.fetchCmsPage('better-parenting', 'junk', { forwardedFor: XFF }), VISITOR],
    ['a form', () => api.relay.inboundLead({}, { forwardedFor: XFF }), VISITOR],
    ['a picture', () => api.imageAnswer(new Request('http://koott.test/api/images/a/b.png', { headers: { 'x-forwarded-for': XFF, 'x-koott-relay': 'guess', 'x-koott-relay-direct': '1' } })),
      { 'x-koott-relay': SECRET, 'x-forwarded-for': XFF }],
  ])('%s names the visitor, exactly as it arrived', async (_name, call, want) => {
    await call();
    expect(relayOf(sent())).toEqual(want);
  });

  it('no X-Forwarded-For arrived: none is sent, not an empty one', async () => {
    for (const forwardedFor of [null, undefined, '']) await api.sessionRole('s', { forwardedFor });
    for (const i of [0, 1, 2]) expect(relayOf(sent(i))).toEqual({ 'x-koott-relay': SECRET });
  });

  it('the public list behind a signed-in visitor\'s request is asked for nobody', async () => {
    await api.therapistPage('/book/devika-raman', 's', { forwardedFor: XFF });
    const by = Object.fromEntries(global.fetch.mock.calls.map(([url, init]) => [url.replace('http://backend.test/api', ''), relayOf(init)]));
    expect(by).toEqual({
      '/public/psychologists': { 'x-koott-relay': SECRET },
      '/clients/therapists/devika-raman': { 'x-koott-relay': SECRET, 'X-Forwarded-For': XFF },
    });
  });
});

describe('nothing else gets in, nothing gets out', () => {
  it('a caller\'s own relay headers never go on, in any spelling, with or without the secret', async () => {
    const headers = { 'X-Koott-Relay': 'guess', 'x-koott-relay-direct': '1', Accept: 'application/json' };
    await api.request('/tags', { headers, cache: 'no-store' });
    expect(sent().headers).toEqual({ Accept: 'application/json', 'x-koott-relay': SECRET });
    delete process.env.CONTACT_RELAY_SECRET;
    await api.request('/tags', { headers, cache: 'no-store' });
    expect(sent(1).headers).toEqual({ Accept: 'application/json' });
  });

  it.each([
    ['next', KEPT], ['next: 0', { next: { revalidate: 0 } }], ['force-cache', { cache: 'force-cache' }], ['nothing said', {}],
    ['next and no-store', { ...KEPT, cache: 'no-store' }],
  ])('a visitor\'s address never reaches a read Next may keep (%s)', async (_name, o) => {
    await api.request('/tags', { ...o, forwardedFor: XFF });
    await api.request('/tags', { ...o, headers: { 'x-forwarded-for': XFF } });
    expect([relayOf(sent(0)), relayOf(sent(1))]).toEqual([{ 'x-koott-relay': SECRET }, { 'x-koott-relay': SECRET }]);
  });

  it('a redirect is refused, unless the caller chose what to do with it', async () => {
    await api.request('/tags', KEPT);
    await api.request('/tags', { redirect: 'manual' });
    expect([sent(0).redirect, sent(1).redirect]).toEqual(['error', 'manual']);
  });

  it('without the secret a call is what it was', async () => {
    delete process.env.CONTACT_RELAY_SECRET;
    process.env.API_INTERNAL_URL = INTERNAL;
    await api.request('/tags', KEPT);
    await api.sessionRole('s', { forwardedFor: XFF });
    expect(sent(0)).toEqual(KEPT);
    expect(sent(1)).toEqual({ headers: { Cookie: 'koott_session=s' }, cache: 'no-store', signal: expect.any(AbortSignal) });
  });

  it('never from a browser', async () => {
    global.window = { location: {} };
    await api.request('/tags', { cache: 'no-store', forwardedFor: XFF });
    expect(relayOf(sent())).toEqual({});
  });
});

describe('the secret itself', () => {
  it.each(['two words', 'line\nbreak', 'schlüssel'])('one that cannot be a header (%j) is not used; the log says so once, without it', async (bad) => {
    process.env.CONTACT_RELAY_SECRET = bad;
    process.env.NODE_ENV = 'production';
    load();
    await api.request('/tags', KEPT);
    await api.request('/tags', KEPT);
    expect(relayOf(sent())).toEqual({});
    expect(console.error).toHaveBeenCalledTimes(1);
    expect(logged()).toMatch(/CONTACT_RELAY_SECRET has a space/);
    expect(console.error.mock.calls[0][0]).not.toContain(bad);
  });

  it('a short one is used, and said once in production, without the value', async () => {
    process.env.CONTACT_RELAY_SECRET = 'relay-s3cret';
    process.env.NODE_ENV = 'production';
    load();
    await api.request('/tags', KEPT);
    await api.request('/tags', KEPT);
    expect(relayOf(sent())).toEqual({ 'x-koott-relay': 'relay-s3cret' });
    expect(console.error).toHaveBeenCalledTimes(1);
    expect(logged()).toMatch(/shorter than 32/);
    expect(logged()).not.toContain('relay-s3cret');
  });

  it('is in no error and no log when koott-b fails or cannot be reached', async () => {
    global.fetch = jest.fn(async () => { throw new TypeError('fetch failed'); });
    const errors = [];
    for (const profile of ['plain', 'body', 'staff', 'app']) {
      await api.request('/tags', { profile, retries: 0 }).catch((e) => errors.push(`${e.message} ${e.stack} ${JSON.stringify(e)}`));
    }
    expect(errors).toHaveLength(4);
    expect(errors.join() + logged()).not.toContain(SECRET);
  });
});

describe('koott-b limits or fails', () => {
  /** Next's fetch: a kept answer comes back whatever the signal; else the call goes out, unless its signal has ended. */
  const nextFetch = (kept, now) => {
    global.fetch = jest.fn(async (_url, init) => {
      if (init.next?.revalidate === false && kept) return answer(200, kept);
      if (init.signal?.aborted) throw init.signal.reason;
      if (now instanceof Error) throw now;
      return answer(now, { success: false });
    });
  };
  const reached = () => global.fetch.mock.calls.filter(([, i]) => !i.signal?.aborted).length;

  it.each([[429], [500], [503], [new TypeError('fetch failed')]])('%s: a kept read gives the last good answer, koott-b asked once', async (now) => {
    nextFetch({ data: 'old' }, now);
    for (const profile of ['plain', 'body']) expect(await api.request('/tags', { ...KEPT, profile })).toEqual({ data: 'old' });
    expect((await api.request('/tags', { ...KEPT, profile: 'response' })).status).toBe(200);
    expect(reached()).toBe(3);
    // The same call in every other respect: Next's key is made of these.
    const { signal: _s, next: _n, ...again } = sent(1);
    const { next: _m, ...first } = sent(0);
    expect(again).toEqual(first);
  });

  it('nothing kept: the failure, as before, and koott-b is not asked twice', async () => {
    nextFetch(null, 429);
    await expect(api.request('/tags', KEPT)).rejects.toMatchObject({ status: 429 });
    expect(reached()).toBe(1);
  });

  it('a 404 is an answer; and a read that is not kept is never replaced', async () => {
    nextFetch({ data: 'old' }, 404);
    await expect(api.request('/tags', KEPT)).rejects.toMatchObject({ status: 404 });
    nextFetch({ data: 'old' }, 429);
    await expect(api.request('/tags', { cache: 'no-store' })).rejects.toMatchObject({ status: 429 });
    expect(global.fetch).toHaveBeenCalledTimes(1);
  });
});
