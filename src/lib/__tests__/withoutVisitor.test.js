/** @jest-environment node */
// A page Next keeps for everybody holds nothing of the visitor who made Next draw it.
import { htmlEscapeJsonString } from 'next/dist/shared/lib/htmlescape';
import CleanPages from '../cleanPages';
import { withoutVisitor } from '../withoutVisitor';

/** The rows React writes for a page at `address`, as Next 16.5 does; long texts stand in rows of their own. */
function rowsOf(address) {
  const cut = address.indexOf('?');
  const own = [];
  const text = (value) => {
    if (value.length < 1024) return value.startsWith('$') ? `$${value}` : value;
    own.push(value);
    return `$${(0xa0 + own.length).toString(16)}`;
  };
  const row0 = `0:${JSON.stringify({ P: null, c: address.split('/').map(text), q: text(cut < 0 ? '' : address.slice(cut)), i: false, t: { c: ['x'], q: '?not=this' } })}\n`;
  const texts = own.map((value, i) => `${(0xa1 + i).toString(16)}:T${Buffer.byteLength(value).toString(16)},${value}`).join('');
  const likeRow0 = '0:{"c":[]}\n\u0d15';
  return `:HL["/a.css","style"]\n1:"$Sreact.fragment"\n5:T${Buffer.byteLength(likeRow0).toString(16)},${likeRow0}${texts}${row0}7:I[1,[],"x"]\n`;
}
const script = (text) => `<script>self.__next_f.push(${htmlEscapeJsonString(JSON.stringify([1, text]))})</script>`;
const htmlOf = (rows, cuts = []) => `<html><p>?a=1</p><script>(self.__next_f=self.__next_f||[]).push([0])</script>${[0, ...cuts].map((from, i) => script(rows.slice(from, cuts[i]))).join('<b></b>')}</html>`;
const told = (html) => [...html.matchAll(/push\((\[1,.*?\])\)<\/script>/g)].map((m) => JSON.parse(m[1])[1]).join('');
const pageOf = (address, cuts) => ({ kind: 'APP_PAGE', html: htmlOf(rowsOf(address), cuts), rscData: Buffer.from(rowsOf(address)), headers: {}, status: 200 });
/** An emptied row of a long text says "/": it is all that differs from the build's own page. */
const withoutEmptied = (rows) => String(rows).replace(/a[1-9]:T1,\//g, '');

const LONG = 'secret'.repeat(300);
const QUERIES = ['?code=secret', '?next=/profile/a/b&x=1', '?q="</script><i>&amp;', '?q=\u0d2e\u0d32\u0d2f\u0d3e\u0d33\u0d02/\u2028', '?x=/$a1/$$y/$', `?x=${LONG}`, `?a=/${LONG}/${LONG}`];

it.each(QUERIES)('leaves the page as the build makes it: %.40s', (query) => {
  const page = pageOf(`/faq/one${query}`);
  expect(withoutVisitor(page)).toBe(false);
  expect(withoutEmptied(page.rscData)).toBe(rowsOf('/faq/one'));
  expect(withoutEmptied(told(page.html))).toBe(rowsOf('/faq/one'));
  expect(page.html + page.rscData).not.toContain('secret');
});

it('wherever React cuts the rows into scripts', () => {
  const address = '/faq?next=/a"b/secret';
  const rows = rowsOf(address);
  for (let first = 1; first < rows.length; first += 1) {
    const page = pageOf(address, [first, Math.min(first + 7, rows.length)]);
    withoutVisitor(page);
    expect(told(page.html)).toBe(rowsOf('/faq'));
  }
});

it('does not touch a page nobody’s query is in', () => {
  const page = pageOf('/faq');
  const { html, rscData } = page;
  expect(withoutVisitor(page)).toBe(false);
  expect(page.html).toBe(html);
  expect(page.rscData).toBe(rscData);
});

it('says so when the query stands somewhere else too', () => {
  const page = pageOf('/faq?code=secret');
  page.html += '<a href="?code=secret">';
  expect(withoutVisitor(page)).toBe(true);
  const decoded = pageOf('/faq?code=a%2Fsecret-one-time-code');
  decoded.html += '{"code":"a/secret-one-time-code"}';
  expect(withoutVisitor(decoded)).toBe(true);
});

it('fails, and changes nothing, when Next writes the address in another way', () => {
  for (const change of [(rows) => rows.replace('"c":["', '"d":["'), (rows) => rows.replace('"q":"', '"p":"'), (rows) => rows.replace('0:{"P"', '9:{"P"'), (rows) => rows.slice(0, -1)]) {
    const rscData = Buffer.from(change(rowsOf('/faq?code=secret')));
    const page = { ...pageOf('/faq?code=secret'), rscData };
    expect(() => withoutVisitor(page)).toThrow();
    expect(page.rscData).toBe(rscData);
  }
});

it('looks for a few of a query’s values only, however many there are', () => {
  const page = pageOf(`/faq?${Array.from({ length: 1000 }, (_, i) => `a=invented-value-${i}`).join('&')}`);
  const looked = jest.spyOn(Buffer.prototype, 'includes');
  expect(withoutVisitor(page)).toBe(false);
  expect(looked.mock.calls.length).toBeLessThan(50);
  looked.mockRestore();
  expect(page.html + page.rscData).not.toContain('invented-value');
});

it('a public page starts on the server: Next writes the query into a client page a second time', () => {
  const { execFileSync } = require('node:child_process');
  const fs = require('node:fs');
  const perRequestOrNeverAgain = /^src\/app\/(admin|superadmin|finance|hr|marketing|operations|psychologist|staff|tasks|auth|profile|payment|staff-login|online-child-psychologist\/\[slug\])\//;
  const pages = execFileSync('find', ['src/app', '-name', 'page.js*'], { encoding: 'utf8' }).trim().split('\n');
  expect(pages.length).toBeGreaterThan(150);
  expect(pages.filter((f) => !perRequestOrNeverAgain.test(f) && /^\s*(\/\*[\s\S]*?\*\/\s*|\/\/.*\s*)*['"]use client/.test(fs.readFileSync(f, 'utf8')))).toEqual([]);
});

describe('the cache', () => {
  const KEY = '/route-cache/APP_PAGE/abc/$';
  const kept = { cacheControl: { revalidate: 60 } };
  let written;
  let cache;
  let said;
  beforeEach(() => {
    written = [];
    const missing = async () => { throw new Error('no such file'); };
    const disk = { existsSync: () => false, readFile: missing, stat: missing, readFileSync: () => { throw new Error('no such file'); }, mkdir: async () => {}, writeFile: async (file, data) => { written.push(String(data)); } };
    cache = new CleanPages({ fs: disk, flushToDisk: true, serverDistDir: '/none', revalidatedTags: [], maxMemoryCacheSize: 1e6 });
    said = [];
    jest.spyOn(process.stdout, 'write').mockImplementation((line) => said.push(line));
  });
  afterEach(() => jest.restoreAllMocks());

  it('cleans the object Next answers from, the copy in memory and the files', async () => {
    const page = pageOf('/one?code=secret');
    await cache.set(`${KEY}/one`, page, kept);
    const copy = (await cache.get(`${KEY}/one`, { kind: 'APP_PAGE' })).value;
    expect(written.join('')).toContain('__next_f');
    expect(page.html + page.rscData + copy.html + copy.rscData + written.join('')).not.toContain('secret');
    expect(said).toEqual([]);
  });

  it('keeps no path on the 404 page all unknown addresses share', async () => {
    const page = pageOf('/secret/address?code=secret');
    await cache.set(`${KEY}/_not-found`, page, kept);
    expect(String(page.rscData)).toBe(rowsOf('/_not-found'));
  });

  it.each(['0:["another shape","secret"]\n', '0:{"c":["",[secret]],"q":""}\n'])('keeps the page up when it cannot clean it, and logs one line without the query: %s', async (rows) => {
    const page = { ...pageOf('/two?code=secret'), rscData: Buffer.from(rows) };
    const { html, rscData } = page;
    await cache.set(`${KEY}/two`, page, kept);
    expect([page.status, page.html, page.rscData]).toEqual([200, html, rscData]);
    expect((await cache.get(`${KEY}/two`, { kind: 'APP_PAGE' })).value.html).toBe(html);
    expect(said.map((line) => [JSON.parse(line).level, JSON.parse(line).event])).toEqual([['error', 'kept_page_not_cleaned']]);
    expect(said.join('')).not.toContain('secret');
  });
});
