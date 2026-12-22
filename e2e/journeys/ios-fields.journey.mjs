// Story 1.5, requirement 4 (UX-17, Decision 2026-12-11): on iOS Safari every
// input, select and text area draws at 16px or more, so tapping one no longer
// zooms the page; every other browser draws them exactly as before.
//
// The rule is src/styles/ios-fields.css, inside `@supports (-webkit-touch-callout:
// none)`, which only iOS Safari matches. Chromium never does, so this test:
//
//   - as Chromium is (every user outside iOS Safari): reads the computed
//     font-size of every visible field on each screen at 390 and compares it,
//     field by field, with field-sizes-390.json, the sizes recorded before the
//     rule existed;
//   - with the condition forced: injects the rule's body without its @supports
//     wrapper and reads them again: each is at least 16px, and each field that
//     was 16px or more without the rule keeps exactly its size.
//
// Screens: Home (search), the Log in sheet (phone, code, the email form, and the
// about-you form a new number gets), /get-in-touch, /blog (search), /kit.
//
//   IOS_FIELDS_RECORD=1 npm run journeys -- ios-fields   rewrite the JSON (only
//   when a field's own size changes on purpose, in a story that says so).

import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { expect, test } from '@playwright/test';
import { LOGIN_CODE, LOGIN_PHONE } from '../support/mock/fixtures/auth.mjs';
import { startJourney, unexpectedMisses } from './support/journey.mjs';

const here = path.dirname(fileURLToPath(import.meta.url));
const RULE_FILE = path.resolve(here, '../../src/styles/ios-fields.css');
const SIZES_FILE = path.join(here, 'support/field-sizes-390.json');
const RECORD = process.env.IOS_FIELDS_RECORD === '1';

/** The body of ios-fields.css's `@supports (-webkit-touch-callout: none) { … }`, wrapper removed. */
function forcedRule() {
  const css = fs.readFileSync(RULE_FILE, 'utf8').replace(/\/\*[\s\S]*?\*\//g, '');
  const at = css.indexOf('@supports (-webkit-touch-callout: none)');
  expect(at, 'ios-fields.css holds the @supports block').toBeGreaterThanOrEqual(0);
  const open = css.indexOf('{', at);
  const close = css.lastIndexOf('}');
  return css.slice(open + 1, close);
}

/** Every visible input, select and textarea under `scope`: a stable name and its computed font-size in px. */
function readFields(page, scope = 'body') {
  return page.evaluate((sel) => {
    const seen = new Map();
    const out = {};
    for (const el of document.querySelector(sel).querySelectorAll('input, select, textarea')) {
      if (el.type === 'hidden' || !el.checkVisibility({ visibilityProperty: true, opacityProperty: false })) continue;
      const r = el.getBoundingClientRect();
      if (r.width < 2 || r.height < 2) continue; // visually hidden native checkbox / radio behind its label
      // react-aria's generated ids change between builds: a field's label text stands in for them.
      const id = /^react-aria|_R_/.test(el.id) ? '' : el.id;
      const label = el.getAttribute('aria-label') || el.getAttribute('placeholder')?.trim()
        || el.labels?.[0]?.textContent.trim().slice(0, 40) || el.name || id;
      const base = `${el.tagName.toLowerCase()}${el.type && el.tagName === 'INPUT' ? `[${el.type}]` : ''} ${label}`.trim();
      const n = (seen.get(base) || 0) + 1;
      seen.set(base, n);
      out[n > 1 ? `${base} #${n}` : base] = parseFloat(getComputedStyle(el).fontSize);
    }
    return out;
  }, scope);
}

const dialog = '[role="dialog"]';

/**
 * Each screen: how to get there from a fresh journey, and where its fields are.
 * `go` returns once the screen's fields are drawn.
 */
const SCREENS = [
  {
    id: 'home',
    // D9.3: Home's search field is the search overlay's (its pill is a button).
    scope: '[data-search-overlay]',
    go: async (page) => {
      await page.goto('/');
      await expect(page.getByText('Meera Nair', { exact: true }).first()).toBeVisible();
      await page.getByRole('button', { name: 'Search for therapists, concerns, conditions, feelings or experts' }).click();
      await expect(page.getByRole('searchbox', { name: 'Search for a therapist or a concern' })).toBeVisible();
    },
  },
  {
    id: 'login-phone',
    scope: dialog,
    go: async (page) => {
      await page.goto('/');
      await page.getByRole('button', { name: 'Log in', exact: true }).click();
      await expect(page.getByRole('heading', { name: 'Enter your WhatsApp number' })).toBeVisible();
    },
  },
  {
    id: 'login-code',
    scope: dialog,
    go: async (page) => {
      await page.goto('/');
      await page.getByRole('button', { name: 'Log in', exact: true }).click();
      await page.getByRole('textbox', { name: /WhatsApp number/ }).fill(LOGIN_PHONE);
      await page.getByRole('button', { name: 'Continue' }).click();
      await expect(page.getByRole('heading', { name: 'Enter verification code' })).toBeVisible();
    },
  },
  {
    id: 'login-about-you',
    scope: dialog,
    go: async (page) => {
      // A number with no account: the right code leads to the about-you form (name, email).
      await page.goto('/');
      await page.getByRole('button', { name: 'Log in', exact: true }).click();
      await page.getByRole('textbox', { name: /WhatsApp number/ }).fill('9000000001');
      await page.getByRole('button', { name: 'Continue' }).click();
      await page.getByRole('textbox', { name: 'Digit 1 of 6' }).pressSequentially(LOGIN_CODE);
      await expect(page.locator(dialog).getByLabel('Email')).toBeVisible();
    },
  },
  {
    id: 'login-email',
    go: async (page) => {
      // WhatsApp → text message → email and password.
      await page.goto('/');
      await page.getByRole('button', { name: 'Log in', exact: true }).click();
      await page.getByRole('button', { name: 'Try another way' }).click();
      await page.getByRole('button', { name: 'Try another way' }).click();
      await expect(page.getByPlaceholder('Password', { exact: true })).toBeVisible();
    },
    // The old email panel (AuthModal): its fixed overlay, the one holding the password field.
    scope: 'div.fixed.inset-0:has(input[placeholder="Password"])',
  },
  {
    id: 'get-in-touch',
    go: async (page) => {
      await page.goto('/get-in-touch');
      await expect(page.locator('textarea').first()).toBeVisible();
    },
  },
  {
    id: 'blog',
    go: async (page) => {
      await page.goto('/blog');
      await expect(page.locator('input').first()).toBeVisible();
    },
  },
  {
    id: 'kit',
    scope: '#kit',
    go: async (page) => {
      await page.goto('/kit');
      await expect(page.getByRole('heading', { level: 1, name: 'Kit' })).toBeVisible();
    },
  },
];

const recorded = RECORD ? {} : JSON.parse(fs.readFileSync(SIZES_FILE, 'utf8'));
test.afterAll(() => {
  if (!RECORD) return;
  const sorted = Object.fromEntries(SCREENS.map((s) => [s.id, recorded[s.id]]));
  fs.writeFileSync(SIZES_FILE, `${JSON.stringify(sorted, null, 2)}\n`);
});

// Recording writes one file from every screen, so it runs them in one worker.
if (RECORD) test.describe.configure({ mode: 'serial' });

for (const screen of SCREENS) {
  test(`${screen.id}: fields at 390, as Chromium draws them and with the iOS rule forced`, async ({ page, baseURL }) => {
    const { api } = await startJourney(page, { baseURL });
    await screen.go(page);
    const plain = await readFields(page, screen.scope);
    expect(Object.keys(plain).length, 'fields found on the screen').toBeGreaterThan(0);

    if (RECORD) {
      recorded[screen.id] = plain;
      return;
    }

    // Every browser but iOS Safari: the same size as before story 1.5, field by field.
    expect(plain, 'sizes without the iOS condition').toEqual(recorded[screen.id]);

    // iOS Safari: the rule's body, forced true.
    await page.addStyleTag({ content: forcedRule() });
    const forced = await readFields(page, screen.scope);
    expect(Object.keys(forced)).toEqual(Object.keys(plain));
    const wrong = Object.entries(forced).filter(([name, px]) => (plain[name] >= 16 ? px !== plain[name] : px < 16))
      .map(([name, px]) => `${name}: ${plain[name]}px → ${px}px`);
    expect(wrong, 'fields under 16px, or 16px-and-over fields that changed, with the rule').toEqual([]);

    expect(unexpectedMisses(api), 'calls the mock backend has no answer for').toEqual([]);
    expect(api.cspViolations, 'report-only CSP violations').toEqual([]);
  });
}
