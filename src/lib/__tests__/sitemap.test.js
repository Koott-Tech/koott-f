// Story 15.1, req 5: the generated sitemap lists today's URLs: therapists at
// /service-page/<slug>, /plans-pricing, and no hard-coded dated event.
import sitemap from '@/app/sitemap';

const SITE = 'https://www.koott.in';

function answer(body) {
  return Promise.resolve({ ok: true, json: () => Promise.resolve(body) });
}

describe('sitemap', () => {
  const env = { ...process.env };
  afterEach(() => {
    process.env = { ...env };
    delete global.fetch;
  });

  function withIndexing() {
    process.env.NEXT_PUBLIC_ALLOW_INDEXING = 'true';
    process.env.NEXT_PUBLIC_SITE_URL = SITE;
    process.env.NEXT_PUBLIC_API_URL = 'http://api.test/api';
    global.fetch = jest.fn((url) => {
      if (String(url).includes('/api/public/psychologists')) {
        return answer({
          data: {
            psychologists: [
              { first_name: 'Irene', last_name: 'Mariam' },
              { first_name: 'Dr. Aswathy', last_name: 'Balan' },
              { first_name: 'Irene', last_name: 'Mariam' },
              { first_name: '', last_name: '' },
            ],
          },
        });
      }
      return answer({ data: [] });
    });
  }

  it('lists nothing while indexing is off (dev and demo)', async () => {
    delete process.env.NEXT_PUBLIC_ALLOW_INDEXING;
    expect(await sitemap()).toEqual([]);
  });

  it('lists therapists at /service-page/<slug>, once each', async () => {
    withIndexing();
    const urls = (await sitemap()).map((e) => e.url);
    expect(urls).toContain(`${SITE}/service-page/irene-mariam`);
    expect(urls).toContain(`${SITE}/service-page/dr-aswathy-balan`);
    expect(urls.filter((u) => u.endsWith('/service-page/irene-mariam'))).toHaveLength(1);
    expect(urls.some((u) => u.includes('/online-child-psychologist/'))).toBe(false);
    expect(urls).not.toContain(`${SITE}/service-page/`);
  });

  it('includes /plans-pricing and /event-list, and no dated event', async () => {
    withIndexing();
    const urls = (await sitemap()).map((e) => e.url);
    expect(urls).toContain(`${SITE}/plans-pricing`);
    expect(urls).toContain(`${SITE}/event-list`);
    expect(urls.some((u) => /\/events\/.+\d{4}/.test(u))).toBe(false);
    expect(urls.some((u) => /MyKoott-summer-workshops/i.test(u))).toBe(false);
  });

  it('lists each URL once', async () => {
    withIndexing();
    const urls = (await sitemap()).map((e) => e.url);
    expect(new Set(urls).size).toBe(urls.length);
  });
});
