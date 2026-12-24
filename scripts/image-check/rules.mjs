// What may be in a koott-f image, as pure functions (check.mjs runs them over every layer).
// Unit tests: src/__tests__/imageCheckRules.test.js.
import fs from 'node:fs';

const KNOWN = JSON.parse(fs.readFileSync(new URL('./addresses.json', import.meta.url), 'utf8')).groups.flatMap((g) => g.hosts);

/** Everything the image adds to its base: the standalone server, its page cache and what it serves. */
const APP_FILE = /^app\/(server\.js$|package\.json$|src\/lib\/(pagesInMemory|cleanPages|withoutVisitor)\.js$|\.next\/|node_modules\/|public\/)/;
const NEVER = /(^|\/)(\.env[^/]*|\.git|\.npmrc|\.aws|\.ssh|\.DS_Store|id_(rsa|ed25519))(\/|$)|\.(p12|pfx|key|pem)$/i;
/** npm's own empty file and the base image's public certificates. */
const BASE = /^(usr\/local\/lib\/node_modules\/npm\/\.npmrc|etc\/ssl\/|usr\/(share|lib)\/)/;
const TESTS = /(^|\/)(__tests__|__fixtures__|e2e|coverage)\/|\.(test|spec)\.[a-z]+$/;

/** @param {string} file  a path in a layer, with no leading slash */
export function badFile(file) {
  if (NEVER.test(file) && !BASE.test(file)) return true;
  if (/^app\/node_modules\/@vercel\//.test(file)) return true;
  if (!file.startsWith('app/')) return false;
  return !APP_FILE.test(file) || (!file.startsWith('app/node_modules/') && TESTS.test(file));
}

const SECRETS = {
  'private key': /-----BEGIN (?:[A-Z]+ )*PRIVATE KEY-----\s*[A-Za-z0-9+/]{40}/g,
  'AWS key': /\b(?:AKIA|ASIA)[0-9A-Z]{16}\b/g,
  'Razorpay key': /\brzp_(?:live|test)_[A-Za-z0-9]{10,}/g,
  'signed token': /\beyJ[A-Za-z0-9_-]{15,}\.eyJ[A-Za-z0-9_-]{15,}\.[A-Za-z0-9_-]{15,}/g,
  'Google key': /\bAIza[0-9A-Za-z_-]{35}\b|\bGOCSPX-[A-Za-z0-9_-]{20,}/g,
  'other token': /\b(?:ghp_|github_pat_|xox[bap]-|sk_live_|sb_secret_|sbp_|re_[A-Za-z0-9]{8}_)[A-Za-z0-9_-]{16,}/g,
};

/** The kinds of secret found in a text; a value given at build (a public key) is not one. */
export function secretsIn(text, given = []) {
  return Object.entries(SECRETS).filter(([, re]) => (text.match(re) || []).some((v) => !given.includes(v))).map(([kind]) => kind);
}

const hostOf = (address) => address.replace(/^[a-z]+:\/\//i, '').replace(/[.-]+$/, '').toLowerCase();

/** The hosts (with their port) of the values given at build. */
export function givenAddresses(values) {
  return new Set(values.filter((v) => /^(https?|wss?):\/\//.test(v)).map((v) => new URL(v).host));
}

const known = new Set(KNOWN);

/** Addresses in a text that are neither in addresses.json nor given at build. */
export function unknownAddresses(text, given = new Set()) {
  const found = text.match(/\b(?:https?|wss?):\/\/(?:\*\.)?[a-z0-9][a-z0-9.-]*(?::\d+)?/gi) || [];
  return [...new Set(found.map(hostOf))]
    // A host has a dot, or is this machine: "http://n" and "https://img..." are code, not addresses.
    .filter((h) => /^localhost(:|$)|\.[a-z0-9]/.test(h))
    .filter((h) => !known.has(h) && !given.has(h));
}

/** A request to one of Vercel's services (its telemetry, analytics or speed insights). */
export const vercelIn = (text) => /vercel-scripts\.com|vercel-insights|telemetry\.nextjs\.org|\/_vercel\/(?:insights|speed-insights)/i.test(text);
