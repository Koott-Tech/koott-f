// POST /api/revalidate (AD-8, story 1.2): the shared secret, a list of tags from
// lib/api/tags, and the no-body call koott-b's listing trigger sends today.
jest.mock('next/cache', () => ({ revalidateTag: jest.fn(), revalidatePath: jest.fn() }));

import { revalidatePath, revalidateTag } from 'next/cache';
import { POST } from '@/app/api/revalidate/route';
import { TAGS } from '@/lib/api/tags';

const ENV = { ...process.env };
const call = (body, secret = 's3cret') => POST(new Request('http://koott.test/api/revalidate', {
  method: 'POST',
  headers: secret === null ? {} : { 'x-revalidate-secret': secret },
  body,
}));

beforeEach(() => {
  process.env = { ...ENV, REVALIDATE_SECRET: 's3cret' };
  revalidateTag.mockClear();
  revalidatePath.mockClear();
});
afterAll(() => { process.env = ENV; });

describe('POST /api/revalidate', () => {
  it('knows the six tags', () => {
    expect(TAGS).toEqual(['therapists', 'blog', 'events', 'careers', 'plans', 'pages']);
  });

  it('answers 401 without the secret, with a wrong one, or when none is configured', async () => {
    expect((await call(undefined, null)).status).toBe(401);
    expect((await call(undefined, 'nope')).status).toBe(401);
    delete process.env.REVALIDATE_SECRET;
    expect((await call(undefined, 's3cret')).status).toBe(401);
    expect(revalidateTag).not.toHaveBeenCalled();
  });

  it('with no body still expires therapists and Home, as koott-b calls it today', async () => {
    const res = await call(undefined);
    expect(res.status).toBe(200);
    expect(await res.json()).toEqual({ ok: true, revalidated: 'therapists' });
    expect(revalidateTag).toHaveBeenCalledWith('therapists', { expire: 0 });
    expect(revalidatePath).toHaveBeenCalledWith('/');
  });

  it('expires each listed tag', async () => {
    const res = await call(JSON.stringify({ tags: ['blog', 'events', 'blog'] }));
    expect(await res.json()).toEqual({ ok: true, revalidated: ['blog', 'events'] });
    expect(revalidateTag.mock.calls).toEqual([['blog', { expire: 0 }], ['events', { expire: 0 }]]);
    expect(revalidatePath).not.toHaveBeenCalled();
  });

  it('refuses a tag not on the list, and expires nothing', async () => {
    const res = await call(JSON.stringify({ tags: ['blog', 'everything'] }));
    expect(res.status).toBe(400);
    expect(await res.json()).toMatchObject({ ok: false, refused: ['everything'] });
    expect(revalidateTag).not.toHaveBeenCalled();
  });

  it('refuses a malformed body or an empty list', async () => {
    expect((await call('{not json')).status).toBe(400);
    expect((await call(JSON.stringify({ tags: 'blog' }))).status).toBe(400);
    expect((await call(JSON.stringify({ tags: [] }))).status).toBe(400);
    expect(revalidateTag).not.toHaveBeenCalled();
  });
});
