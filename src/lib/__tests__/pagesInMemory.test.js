/** @jest-environment node */
// Story 1.3: on the image's read-only disk a refreshed page is kept in memory, not written.
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { nodeFs } from 'next/dist/server/lib/node-fs-methods';
import PagesInMemory from '../pagesInMemory';

const withData = { 'x-next-cache-tags': '_N_T_/layout,_N_T_/a/page,therapists' };
/** A page as Next draws it: its rows name its address (lib/withoutVisitor reads them). */
const drawn = (text) => `${text}<script>self.__next_f.push([1,"0:{\\"c\\":[\\"\\",\\"a\\"],\\"q\\":\\"\\"}\\n"])</script>`;
const page = (text) => ({ kind: 'APP_PAGE', html: drawn(text), rscData: Buffer.from('0:{"c":["","a"],"q":""}\n'), headers: {}, status: 200, postponed: undefined, segmentData: undefined });

it('answers the refreshed page and leaves the built one on disk alone', async () => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'koott-pages-'));
  try {
    fs.mkdirSync(path.join(dir, 'app'));
    fs.writeFileSync(path.join(dir, 'app/a.html'), 'built');
    fs.writeFileSync(path.join(dir, 'app/a.rsc'), 'r');
    fs.writeFileSync(path.join(dir, 'app/a.meta'), '{}');
    const before = fs.readdirSync(dir, { recursive: true }).sort();
    // As Next makes it: flushToDisk is on.
    const cache = new PagesInMemory({ fs: nodeFs, flushToDisk: true, serverDistDir: dir, revalidatedTags: [], maxMemoryCacheSize: 1e6 });
    expect((await cache.get('/a', { kind: 'APP_PAGE' })).value.html).toBe('built');
    await cache.set('/a', page('refreshed'), { cacheControl: { revalidate: 60 } });
    await cache.set('/new', page('new'), { cacheControl: { revalidate: 60 } });
    expect((await cache.get('/a', { kind: 'APP_PAGE' })).value.html).toBe(drawn('refreshed'));
    expect((await cache.get('/new', { kind: 'APP_PAGE' })).value.html).toBe(drawn('new'));
    expect(fs.readFileSync(path.join(dir, 'app/a.html'), 'utf8')).toBe('built');
    expect(fs.readdirSync(dir, { recursive: true }).sort()).toEqual(before);
  } finally {
    fs.rmSync(dir, { recursive: true });
  }
});

it('never answers a built page that shows data: not at the start, not once its newer copy is dropped', async () => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'koott-pages-'));
  try {
    const built = (name, headers) => {
      fs.writeFileSync(path.join(dir, `app/${name}.html`), 'built');
      fs.writeFileSync(path.join(dir, `app/${name}.rsc`), 'r');
      fs.writeFileSync(path.join(dir, `app/${name}.meta`), JSON.stringify({ headers }));
      fs.utimesSync(path.join(dir, `app/${name}.html`), 1e9, 1e9); // the image is older than the process
    };
    fs.mkdirSync(path.join(dir, 'app'));
    built('listing', withData);
    built('about', { 'x-next-cache-tags': '_N_T_/layout,_N_T_/about/page' });
    const cache = new PagesInMemory({ fs: nodeFs, flushToDisk: true, serverDistDir: dir, revalidatedTags: [], maxMemoryCacheSize: 1e6 });
    const html = async (key) => (await cache.get(key, { kind: 'APP_PAGE' }))?.value.html;
    expect(await html('/listing')).toBeUndefined();
    expect(await html('/about')).toBe('built');
    await cache.set('/listing', { ...page('drawn'), headers: withData }, { cacheControl: { revalidate: 60 } });
    expect(await html('/listing')).toBe(drawn('drawn'));
    for (let i = 0; i < 20; i += 1) await cache.set(`/unknown-${i}`, page('x'.repeat(1e5)), { cacheControl: { revalidate: 60 } });
    expect(await html('/listing')).toBeUndefined();
  } finally {
    fs.rmSync(dir, { recursive: true });
  }
});
