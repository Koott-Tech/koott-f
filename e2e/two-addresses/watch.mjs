// What every page of a test called and complained about, in every browser context the test opens
// (the journeys brought in open their own).
import { expect, test } from '@playwright/test';
import { isMockApi } from '../support/mock/hosts.mjs';
import { MAIN, PORTAL } from './sites.mjs';

/** Watch one context. */
export async function watch(context, seen) {
  await context.addInitScript(() => {
    document.addEventListener('securitypolicyviolation', (e) => {
      console.info(`[policy] ${JSON.stringify({ directive: e.effectiveDirective, blocked: e.blockedURI, page: location.href })}`);
    });
  });
  context.on('request', (r) => { if (isMockApi(r.url())) seen.apis.add(new URL(r.url()).origin); });
  context.on('requestfailed', (r) => {
    // A page left while it was still asking; live updates, which the mocks refuse.
    const why = r.failure()?.errorText;
    if (isMockApi(r.url()) && why !== 'net::ERR_ABORTED' && !r.url().includes('/socket.io')) seen.blocked.push(`${r.method()} ${r.url()}: ${why}`);
  });
  context.on('weberror', (e) => {
    const { message, stack = '' } = e.error();
    // The tests' own setup writes to storage in every frame, and a preview in a closed-off frame has
    // none. Only that: an error with the site's code in its trace counts.
    if (/^Failed to read the 'localStorage' property/.test(message) && !stack.includes('/_next/')) return;
    seen.errors.push(`${message} ${stack.split('\n').slice(1, 3).join(' ')}`);
  });
  context.on('console', (m) => {
    const text = m.text();
    if (text.startsWith('[policy] ')) seen.policy.push(text.slice(9));
    // A file that did not load is in `blocked` if it was koott-b's; the mocks refuse every other
    // server, and some journeys have koott-b answer an error on purpose.
    else if (m.type() === 'error' && !/^Failed to load resource/.test(text)) seen.errors.push(text.slice(0, 300));
  });
}

/** For a file whose tests all run on one address: after each, only its own API was called and nothing was refused. */
export function watchAll() {
  let seen;
  const fresh = () => { seen = { apis: new Set(), blocked: [], errors: [], policy: [] }; };
  test.beforeAll(async ({ browser }, testInfo) => {
    const here = testInfo.project.use.baseURL === PORTAL.site ? PORTAL : MAIN;
    process.env.E2E_COOKIE_DOMAIN = here.cookie;
    const open = browser.newContext.bind(browser);
    browser.newContext = async (...args) => {
      const context = await open(...args);
      await watch(context, seen);
      return context;
    };
    fresh();
  });
  // Playwright opens a test's own page after beforeAll and before its beforeEach.
  test.afterEach(async ({ browserName }, testInfo) => {
    const here = testInfo.project.use.baseURL === PORTAL.site ? PORTAL : MAIN;
    const { apis, blocked, errors, policy } = seen;
    fresh();
    console.log(`${browserName} ${testInfo.project.name} | ${testInfo.title.slice(0, 60)} | API called: ${[...apis].join(' ')}`);
    expect([...apis], 'the API addresses the pages called').toEqual([here.api]);
    expect({ blocked, errors, policy }).toEqual({ blocked: [], errors: [], policy: [] });
  });
}
