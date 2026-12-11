/** @jest-environment node */
// Story 10.2, requirement 8: the report-only CSP's reports land here and become one
// redacted log line, with /api/client-errors' size and rate limits.
import { captureStdout } from '@/lib/testing/captureStdout';
import { resetLoggerForTests } from '@/lib/observability/server';
import { MAX_REPORT_BYTES, REPORTS_PER_MINUTE, resetCspReportLimitForTests } from '@/lib/observability/clientReport';
import { POST } from '../route';

let out;
const post = (body, type = 'application/csp-report') =>
  POST(new Request('http://localhost/api/csp-report', {
    method: 'POST',
    headers: { 'content-type': type },
    body: typeof body === 'string' ? body : JSON.stringify(body),
  }));

const legacy = {
  'csp-report': {
    'document-uri': 'https://koott.test/profile/sessions?email=asha@example.com&code=123456',
    'effective-directive': 'script-src-elem',
    'violated-directive': 'script-src-elem',
    'blocked-uri': 'https://evil.example/x.js?token=abc.def.ghi',
    'source-file': 'https://koott.test/_next/static/chunks/app.js',
    'line-number': 12,
    disposition: 'report',
  },
};

beforeEach(() => {
  resetLoggerForTests();
  resetCspReportLimitForTests();
  out = captureStdout();
});
afterEach(() => out.restore());

test('a report-uri report: one redacted csp-violation line, 204', async () => {
  const res = await post(legacy);
  expect(res.status).toBe(204);
  const lines = out.lines();
  expect(lines).toHaveLength(1);
  expect(lines[0]).toMatchObject({
    level: 'warn',
    event: 'csp-violation',
    directive: 'script-src-elem',
    blocked: 'https://evil.example/x.js',
    document: 'https://koott.test/profile/sessions',
    source: 'https://koott.test/_next/static/chunks/app.js',
    line: 12,
    disposition: 'report',
  });
  expect(out.raw()).not.toMatch(/asha@example\.com|123456|abc\.def\.ghi/);
});

test('a Reporting API batch: one line for the request, with the count', async () => {
  const body = [
    { type: 'csp-violation', url: 'https://koott.test/', body: { documentURL: 'https://koott.test/', effectiveDirective: 'img-src', blockedURL: 'https://pics.example/a.png', disposition: 'report' } },
    { type: 'csp-violation', url: 'https://koott.test/', body: { documentURL: 'https://koott.test/', effectiveDirective: 'img-src', blockedURL: 'https://pics.example/b.png', disposition: 'report' } },
    { type: 'deprecation', body: {} },
  ];
  expect((await post(body, 'application/reports+json')).status).toBe(204);
  expect(out.lines()).toEqual([expect.objectContaining({ event: 'csp-violation', directive: 'img-src', blocked: 'https://pics.example/a.png', count: 2 })]);
});

test('inline and eval are logged as the keyword; data: as its scheme only', async () => {
  await post({ 'csp-report': { ...legacy['csp-report'], 'blocked-uri': 'inline' } });
  await post({ 'csp-report': { ...legacy['csp-report'], 'blocked-uri': 'data:text/html;base64,PHNjcmlwdD4=' } });
  expect(out.lines().map((l) => l.blocked)).toEqual(['inline', 'data:']);
});

test('not a CSP report → 400, nothing logged', async () => {
  for (const body of ['not json', '{}', '[]', JSON.stringify({ 'csp-report': {} }), JSON.stringify([{ type: 'csp-violation' }])]) {
    expect((await post(body)).status).toBe(400);
  }
  expect(out.lines()).toEqual([]);
});

test('over 8 KB → 413, nothing logged', async () => {
  const big = { 'csp-report': { ...legacy['csp-report'], 'source-file': 'x'.repeat(MAX_REPORT_BYTES) } };
  expect((await post(big)).status).toBe(413);
  expect(out.lines()).toEqual([]);
});

test(`past ${REPORTS_PER_MINUTE} a minute → 429, nothing more logged`, async () => {
  for (let i = 0; i < REPORTS_PER_MINUTE; i += 1) expect((await post(legacy)).status).toBe(204);
  expect((await post(legacy)).status).toBe(429);
  expect(out.lines()).toHaveLength(REPORTS_PER_MINUTE);
});
