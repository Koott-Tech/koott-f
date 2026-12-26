/** @jest-environment node */
// The pages under /dev: closed in a production build, all open for the journeys, and only the Google
// sign-in test page open on the beta (story 10.2). Every page has to ask the gate itself.
import fs from 'node:fs';
import path from 'node:path';

const mockNotFound = jest.fn(() => { throw new Error('404'); });
jest.mock('next/navigation', () => ({ ...jest.requireActual('next/navigation'), notFound: () => mockNotFound() }));
jest.mock('../../../components/templates/ServicePage', () => ({ ServicePage: () => null }));
jest.mock('../../../lib/servicePage/adapters', () => ({ servicePageOf: () => ({ sections: [] }) }));
jest.mock('../google-sign-in/GoogleSignInPreview', () => ({ __esModule: true, default: () => null }));

const root = path.join(__dirname, '..');
const FILES = fs.readdirSync(root, { recursive: true });
const PAGES = FILES.filter((f) => /(^|\/)page\.[jt]sx?$/.test(f)).map((f) => path.dirname(f)).sort();
const before = { ...process.env };
afterEach(() => { process.env = { ...before }; });

const openWith = (value, NODE_ENV = 'production') => {
  process.env = { ...before, NODE_ENV };
  if (value === undefined) delete process.env.NEXT_PUBLIC_ENABLE_DEV_PAGES;
  else process.env.NEXT_PUBLIC_ENABLE_DEV_PAGES = value;
  return PAGES.filter((p) => {
    const Page = require(`../${p}/page`).default;
    try { Page(); return true; } catch (e) { if (e.message === '404') return false; throw e; }
  });
};

test('both pages are found, and nothing answers beside them', () => {
  expect(PAGES).toEqual(['condition-template', 'google-sign-in']);
  expect(FILES.filter((f) => /(^|\/)route\.[jt]sx?$/.test(f))).toEqual([]); // a route.js would not ask the gate
});

test.each([
  ['nothing', undefined, []],
  ['an empty value', '', []],
  ['false', 'false', []],
  ['another word', 'condition-template', []],
  ['google-sign-in', 'google-sign-in', ['google-sign-in']],
  ['true', 'true', ['condition-template', 'google-sign-in']],
])('a production build with %s', (_, value, open) => expect(openWith(value)).toEqual(open));

test('on a developer’s machine all are open', () => expect(openWith(undefined, 'development')).toEqual(PAGES));
