// A stand-in for PostHog itself (posthog-to-localhost.mjs leads the Next server here). It
// hands out the installed posthog-js's own scripts and a remote configuration with everything
// on that PostHog's settings page could switch on, and keeps every request it receives.
import fs from 'node:fs';
import http from 'node:http';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { gunzipSync } from 'node:zlib';
import { STUB_PORT } from './posthog-to-localhost.mjs';

const LOG = `http://127.0.0.1:${STUB_PORT}/__log`;
const SCRIPTS = path.resolve('node_modules/posthog-js/dist');
const EVERYTHING_ON = {
  supportedCompression: ['gzip', 'gzip-js'], hasFeatureFlags: true, autocapture_opt_out: false, heatmaps: true, captureDeadClicks: true,
  autocaptureExceptions: true, capturePerformance: { web_vitals: true, network_timing: true }, logs: { captureConsoleLogs: true }, surveys: false, sessionRecording: false, siteApps: [],
};
const plain = (s) => { try { return decodeURIComponent(s.replace(/\+/g, ' ')); } catch { return s; } };

function read(body) {
  let text = body.toString('utf8');
  if (body[0] === 0x1f && body[1] === 0x8b) text = gunzipSync(body).toString('utf8');
  if (text.startsWith('data=')) {
    text = plain(text.slice(5));
    if (!/^[[{]/.test(text)) text = Buffer.from(text, 'base64').toString('utf8');
  }
  return text;
}

// Tests of several files run at the same moment and share the one log. So `clear` deletes
// nothing: it only makes this test's reading start here.
let from = 0;
const all = async () => (await fetch(LOG)).json();

/** What PostHog received since `clear()`, from every test then running: every request as { method, path, headers, body, text }, and every event in them. */
export const posthogLog = {
  clear: async () => { from = (await all()).length; },
  requests: async () => (await all()).slice(from),
  events: async () => (await posthogLog.requests()).filter((r) => r.method === 'POST').flatMap((r) => {
    try { const json = JSON.parse(r.body); return Array.isArray(json) ? json : json.batch || (json.event ? [json] : []); } catch { return []; }
  }),
};

// `node e2e/conversions/posthog-stub.mjs`: the server (playwright.conversions.config.mjs starts it).
if (process.argv[1] === fileURLToPath(import.meta.url)) {
  const log = [];
  http.createServer(async (req, res) => {
    const json = (value) => res.writeHead(200, { 'content-type': 'application/json' }).end(JSON.stringify(value));
    if (req.url === '/__log') return json(log);
    const chunks = [];
    for await (const chunk of req) chunks.push(chunk);
    const { pathname } = new URL(req.url, 'http://x');
    const body = read(Buffer.concat(chunks));
    log.push({ method: req.method, path: pathname, headers: req.headers, body, text: [plain(req.url), JSON.stringify(req.headers), body].join('\n') });
    const script = pathname.startsWith('/static/') && path.join(SCRIPTS, path.basename(pathname));
    if (script && fs.existsSync(script)) return res.writeHead(200, { 'content-type': 'application/javascript' }).end(fs.readFileSync(script));
    return json(pathname.endsWith('/config') ? EVERYTHING_ON : { status: 1, flags: {} });
  }).listen(STUB_PORT, '127.0.0.1');
}
