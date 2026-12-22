/** @jest-environment node */
// Story 1.3: on the image's read-only disk a refreshed page is kept in memory, not written.
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { nodeFs } from 'next/dist/server/lib/node-fs-methods';
import PagesInMemory from '../pagesInMemory';

const page = (html) => ({ kind: 'APP_PAGE', html, rscData: Buffer.from('r'), headers: {}, status: 200, postponed: undefined, segmentData: undefined });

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
    expect((await cache.get('/a', { kind: 'APP_PAGE' })).value.html).toBe('refreshed');
    expect((await cache.get('/new', { kind: 'APP_PAGE' })).value.html).toBe('new');
    expect(fs.readFileSync(path.join(dir, 'app/a.html'), 'utf8')).toBe('built');
    expect(fs.readdirSync(dir, { recursive: true }).sort()).toEqual(before);
  } finally {
    fs.rmSync(dir, { recursive: true });
  }
});
