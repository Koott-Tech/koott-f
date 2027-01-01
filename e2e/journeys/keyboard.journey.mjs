// Story 3.11 (UX-19, EX-3, WCAG 2.5.8): the reference pages by keyboard alone, at
// 390 and 1280, on the mock backend. Every step is reached with Tab, Shift+Tab,
// Enter, Space, the arrow keys and Esc. Each sheet, dialog and menu takes focus
// when it opens, keeps Tab inside, closes on Esc and gives focus back to the
// control that opened it; a screen reader hears it by its title and cannot reach
// the page behind it. The journey fails on any focus that leaves an open dialog
// (a watcher in the page records each one).
//
// Every screen and open dialog is also checked for its icon-only controls: each
// has a name, a hit area of at least 24 × 24 (44 × 44 for buttons, bar the ones
// listed in HIT_EXCEPTIONS), and no enlarged hit area lies over a neighbouring
// control. Axe scans each open dialog the other journeys do not already scan.
//
// The checkout is Razorpay's own window, so the booking part stops when the mock
// checkout opens (ticket Notes).

import { expect, test } from '@playwright/test';
import { LOGIN_CODE, LOGIN_PHONE } from '../support/mock/fixtures/auth.mjs';
import { THERAPIST_SLUG } from '../support/mock/fixtures/therapists.mjs';
import { followUpSuggestion } from '../support/mock/fixtures/client.mjs';
import { scanScreen } from './support/axe.mjs';
import { freeTimes, reviewPart } from './support/book.mjs';
import { startJourney, unexpectedMisses } from './support/journey.mjs';

/** Icon-only buttons allowed under 44 (never under 24), each with its reason (held in H62). */
const HIT_EXCEPTIONS = [
  // Beside the meeting link: 44 would lie over the link, so its hit area stops at the 8 gap (38 × 44).
  { name: /^Copy the meeting link$/, width: 38, height: 44 },
  // The card's 42 play button: its ::before and ::after are taken, and a hit span inside it
  // re-rasters its drop-shadow edge by one level (gate 18 px), so it stays 42 × 42.
  { name: /^(Play|Pause) .+'s introduction$/, width: 42, height: 42 },
];
const floorOf = (name) => HIT_EXCEPTIONS.find((x) => x.name.test(name)) || { width: 44, height: 44 };

/* ── the focus watcher (in the page) ─────────────────────────────────────── */

const WATCH_FOCUS = () => {
  window.__focusLeaks = [];
  const describe = (el) => {
    if (!el || !el.tagName) return String(el);
    const name = el.getAttribute?.('aria-label') || (el.textContent || '').trim().slice(0, 40);
    return `${el.tagName.toLowerCase()}${el.id ? `#${el.id}` : ''} "${name}"`;
  };
  const openModals = () => [...document.querySelectorAll('[aria-modal="true"], [data-k-sheet]')].filter((m) => (
    m.isConnected
    && m.getClientRects().length > 0
    && !m.closest('[data-exiting]')
    && !m.querySelector('[data-closing], [data-exiting]')
  ));
  document.addEventListener('focusin', (e) => {
    const open = openModals();
    if (open.length && !open.some((m) => m.contains(e.target))) {
      window.__focusLeaks.push(`${describe(e.target)} took focus while ${describe(open[0])} was open`);
    }
  }, true);
};

/* ── keyboard helpers ────────────────────────────────────────────────────── */

const focusedIs = (locator) => locator.evaluate((el) => el === document.activeElement || el.contains(document.activeElement));

/** Press Tab (or Shift+Tab) until `target` has focus; fails after `max` presses. */
async function tabTo(page, target, { max = 120, back = false } = {}) {
  await expect(target).toBeVisible();
  for (let i = 0; i < max; i += 1) {
    if (await target.evaluate((el) => el === document.activeElement).catch(() => false)) return;
    await page.keyboard.press(back ? 'Shift+Tab' : 'Tab');
  }
  throw new Error(`Tab never reached ${target}`);
}

/**
 * The open dialog `dialog`: focus is inside it, it is named, the page behind it
 * is hidden from screen readers, and Tab and Shift+Tab (`presses` of each) stay
 * inside it.
 */
async function expectTrapped(page, dialog, { presses = 12 } = {}) {
  await expect(dialog).toBeVisible();
  await expect.poll(() => focusedIs(dialog), { message: 'focus moves into the dialog' }).toBe(true);
  // Every heading and control outside the dialog sits under aria-hidden (or inert).
  // The toast region stays reachable on purpose (react-aria's top layer: a toast
  // shown while a dialog is open can still be heard and dismissed).
  // A portalled overlay's own parts beside the dialog (react-aria's hidden Dismiss
  // button) count as the dialog's.
  const reachable = await dialog.evaluate((d) => {
    const pageIn = (n) => [...n.querySelectorAll('main, h1, h2')].some((x) => !d.contains(x));
    let layer = d;
    while (layer.parentElement && layer.parentElement !== document.body && !pageIn(layer.parentElement)) layer = layer.parentElement;
    return [...document.querySelectorAll('h1, h2, a[href], button, input, [role="button"]')]
    .filter((el) => !layer.contains(el) && !el.contains(d) && !el.closest('[aria-hidden="true"], [inert], [data-live-announcer], [data-react-aria-top-layer]'))
    .filter((el) => el.getClientRects().length > 0)
    .map((el) => `${el.tagName.toLowerCase()} "${(el.getAttribute('aria-label') || el.textContent || '').trim().slice(0, 30)}"`);
  });
  expect(reachable, 'the page behind the dialog is hidden from screen readers').toEqual([]);
  for (let i = 0; i < presses; i += 1) {
    await page.keyboard.press('Tab');
    expect(await focusedIs(dialog), `Tab ${i + 1} stays inside the dialog`).toBe(true);
  }
  for (let i = 0; i < presses; i += 1) {
    await page.keyboard.press('Shift+Tab');
    expect(await focusedIs(dialog), `Shift+Tab ${i + 1} stays inside the dialog`).toBe(true);
  }
}

/** Esc closes `dialog` and focus is back on `opener`. */
async function escapeBackTo(page, dialog, opener) {
  await page.keyboard.press('Escape');
  await expect(dialog).toBeHidden();
  await expect.poll(() => focusedIs(opener), { message: 'focus returns to the control that opened it' }).toBe(true);
}

/* ── icon-only controls: names and hit areas ─────────────────────────────── */

/**
 * Every visible icon-only control in `scope` (a CSS selector; the top open dialog
 * when one is open): its name, its hit area measured with elementFromPoint along
 * the centre lines, and any control whose own box lies under another's hit area.
 */
async function iconControls(page, scope = 'body') {
  return page.evaluate((sel) => {
    const root = document.querySelector(sel) || document.body;
    const CONTROL = 'button, a[href], [role="button"], [role="slider"], [role="menuitem"]';
    const nameOf = (el) => {
      const by = el.getAttribute('aria-labelledby');
      if (by) return by.split(/\s+/).map((id) => document.getElementById(id)?.textContent || '').join(' ').trim();
      return (el.getAttribute('aria-label') || el.getAttribute('title')
        || [...el.querySelectorAll('img[alt], svg title')].map((i) => i.alt || i.textContent).join(' ')
        || (el.textContent || '')).trim();
    };
    const hitBy = (x, y) => document.elementFromPoint(x, y);
    const owns = (el, h) => h && (h === el || el.contains(h));
    const out = { controls: [], covering: [] };
    const all = [...root.querySelectorAll(CONTROL)].filter((el) => {
      const r = el.getBoundingClientRect();
      return r.width > 1 && r.height > 1 && getComputedStyle(el).visibility !== 'hidden' && !el.closest('[aria-hidden="true"]');
    });
    for (const el of all) {
      let r = el.getBoundingClientRect();
      if (r.top < 0 || r.bottom > innerHeight || r.left < 0 || r.right > innerWidth) {
        el.scrollIntoView({ block: 'center', inline: 'center', behavior: 'instant' });
        r = el.getBoundingClientRect();
      }
      const cx = r.left + r.width / 2;
      const cy = r.top + r.height / 2;
      const top = hitBy(cx, cy);
      if (!owns(el, top)) {
        // Something lies over its centre: another control's enlarged hit area?
        const other = top?.closest?.(CONTROL);
        // A control in an open dialog over one on the page behind its veil is not a clash.
        const behindDialog = other?.closest('[role="dialog"], [role="alertdialog"]') && !el.closest('[role="dialog"], [role="alertdialog"]');
        if (other && other !== el && !behindDialog) {
          const o = other.getBoundingClientRect();
          const inOwnBox = cx >= o.left && cx <= o.right && cy >= o.top && cy <= o.bottom;
          if (!inOwnBox) out.covering.push(`${nameOf(other)} covers ${nameOf(el)}`);
        }
        continue; // under a fixed bar or a veil: not measured here
      }
      const text = (el.innerText || '').replace(/\s+/g, '').trim();
      if (text.length > 1) continue; // a labelled control, not icon-only
      const reach = (dx, dy) => { let n = 0; while (n < 40 && owns(el, hitBy(cx + dx * (n + 1), cy + dy * (n + 1)))) n += 1; return n; };
      out.controls.push({
        name: nameOf(el),
        tag: el.tagName.toLowerCase(),
        role: el.getAttribute('role') || (el.tagName === 'A' ? 'link' : 'button'),
        width: Math.round(reach(-1, 0) + reach(1, 0) + 1),
        height: Math.round(reach(0, -1) + reach(0, 1) + 1),
      });
    }
    return out;
  }, scope);
}

async function expectIconControls(page, where, scope) {
  const { controls, covering } = await iconControls(page, scope);
  expect(covering, `${where}: a hit area lies over a neighbouring control`).toEqual([]);
  for (const c of controls) {
    expect(c.name, `${where}: an icon-only ${c.tag} has no name`).not.toBe('');
    expect(Math.min(c.width, c.height), `${where}: "${c.name}" hit area ${c.width} × ${c.height} is under 24`).toBeGreaterThanOrEqual(24);
    if (c.role === 'link') continue;
    const floor = floorOf(c.name);
    expect(c.width, `${where}: "${c.name}" hit area is ${c.width} wide`).toBeGreaterThanOrEqual(floor.width);
    expect(c.height, `${where}: "${c.name}" hit area is ${c.height} tall`).toBeGreaterThanOrEqual(floor.height);
  }
  return controls;
}

/* ── the journeys ────────────────────────────────────────────────────────── */

for (const width of [390, 1280]) {
  test.describe(`Keyboard and screen reader at ${width}`, () => {
    test.use({ viewport: { width, height: width === 390 ? 844 : 900 } });

    test(`log in by keyboard from the header and from ?login=1 at ${width}`, async ({ page, baseURL }) => {
      await page.addInitScript(WATCH_FOCUS);
      const { api } = await startJourney(page, { baseURL });

      await test.step('Home: the menu opens, traps focus, closes on Esc and gives focus back', async () => {
        await page.goto('/');
        await expect(page.getByText('Meera Nair', { exact: true }).first()).toBeVisible();
        await expectIconControls(page, `Home @${width}`);
        if (width === 390) {
          const burger = page.getByRole('button', { name: 'Menu' }).first();
          await tabTo(page, burger);
          await page.keyboard.press('Enter');
          const menu = page.getByRole('dialog', { name: 'Menu' });
          await expectTrapped(page, menu);
          await expectIconControls(page, `Site menu @${width}`, '[data-k-sheet]');
          await escapeBackTo(page, menu, burger);
        }
      });

      const sheet = page.getByRole('dialog', { name: 'Sign in to Koott' });
      await test.step('Log in from the header: the sheet takes focus and keeps it', async () => {
        const login = page.getByRole('button', { name: 'Log in', exact: true }).first();
        await tabTo(page, login);
        await page.keyboard.press('Enter');
        await expectTrapped(page, sheet);
        await expectIconControls(page, `Login sheet @${width}`, '[data-k-sheet]');
        await escapeBackTo(page, sheet, login);
      });

      await test.step('…and signs in with the number and the code, keys only', async () => {
        const login = page.getByRole('button', { name: 'Log in', exact: true }).first();
        await expect.poll(() => focusedIs(login)).toBe(true);
        await page.keyboard.press('Space');
        await expect(sheet).toBeVisible();
        await tabTo(page, sheet.getByRole('textbox', { name: /WhatsApp number/ }));
        await page.keyboard.type(LOGIN_PHONE);
        await tabTo(page, sheet.getByRole('button', { name: 'Continue' }));
        await page.keyboard.press('Enter');
        await expect(sheet.getByRole('heading', { name: 'Enter verification code' })).toBeVisible();
        await expectTrapped(page, sheet, { presses: 8 });
        await tabTo(page, sheet.getByRole('textbox', { name: 'Digit 1 of 6' }));
        await page.keyboard.type(LOGIN_CODE);
        await expect(sheet).toBeHidden();
        await expect(page.getByRole('button', { name: 'My sessions', exact: true })).toBeVisible();
      });

      await test.step('?login=1: the same flow, keys only', async () => {
        await page.context().clearCookies();
        await page.evaluate(() => localStorage.removeItem('userData'));
        await page.goto('/?login=1');
        // A sign-in link as the first page shows the full page /login (story 3.4).
        const phone = page.getByRole('textbox', { name: /WhatsApp number/ });
        await expect(phone).toBeVisible();
        await expectIconControls(page, `Login page @${width}`);
        await tabTo(page, phone);
        await page.keyboard.type(LOGIN_PHONE);
        await tabTo(page, page.getByRole('button', { name: 'Continue' }));
        await page.keyboard.press('Enter');
        await tabTo(page, page.getByRole('textbox', { name: 'Digit 1 of 6' }));
        await page.keyboard.type(LOGIN_CODE);
        await expect.poll(() => page.evaluate(() => JSON.parse(localStorage.getItem('userData') || 'null')?.role)).toBe('client');
      });

      expect(await page.evaluate(() => window.__focusLeaks), 'focus left an open dialog').toEqual([]);
      expect(unexpectedMisses(api), 'calls the mock backend has no answer for').toEqual([]);
      expect(api.cspViolations, 'report-only CSP violations').toEqual([]);
    });

    test(`Home's follow-up sheet and the card's controls by keyboard at ${width}`, async ({ page, baseURL }) => {
      await page.addInitScript(WATCH_FOCUS);
      const { api } = await startJourney(page, { baseURL, signedIn: true, overrides: { 'GET /clients/follow-up': followUpSuggestion } });

      await test.step('the follow-up sheet takes focus, keeps it, and closes on Esc', async () => {
        await page.goto('/');
        const sheet = page.getByRole('dialog', { name: /^Book your next session/ });
        await expectTrapped(page, sheet, { presses: 8 });
        await expectIconControls(page, `Follow-up sheet @${width}`, '[role="dialog"]');
        await scanScreen(page, `Home · follow-up sheet @${width}`, { include: '[role="dialog"]' });
        await page.keyboard.press('Escape');
        await expect(sheet).toBeHidden();
      });

      await test.step('the language list opens from its tile, closes on Esc, focus back on the tile', async () => {
        const tile = page.getByRole('button', { name: /^Language: / }).first();
        await tabTo(page, tile);
        await page.keyboard.press('Enter');
        const list = page.getByRole('dialog', { name: 'Languages' }).first();
        await expect(list).toBeVisible();
        await expectIconControls(page, `Language list @${width}`, '[data-lang-tooltip]');
        await page.keyboard.press('Escape');
        await expect(list).toBeHidden();
        await expect.poll(() => focusedIs(tile)).toBe(true);
      });

      expect(await page.evaluate(() => window.__focusLeaks), 'focus left an open dialog').toEqual([]);
      expect(unexpectedMisses(api), 'calls the mock backend has no answer for').toEqual([]);
    });

    test(`a profile, its sheets and booking to the checkout by keyboard at ${width}`, async ({ page, baseURL }) => {
      await page.addInitScript(WATCH_FOCUS);
      const { api, checkout } = await startJourney(page, { baseURL, signedIn: true, pack: false });

      await test.step('the profile', async () => {
        await page.goto(`/service-page/${THERAPIST_SLUG}`);
        await expect(page.getByRole('heading', { level: 1 })).toHaveText('Meera Nair');
        await expectIconControls(page, `Therapist profile @${width}`);
      });

      await test.step('a concern opens its sheet: focus in, trapped, Esc, focus back on the chip', async () => {
        const chip = page.getByRole('button', { name: 'Anxiety', exact: true }).first();
        await tabTo(page, chip);
        await page.keyboard.press('Enter');
        const sheet = page.getByRole('dialog', { name: 'Anxiety' });
        await expectTrapped(page, sheet, { presses: 4 });
        await expectIconControls(page, `Concern sheet @${width}`, '[data-concern-sheet]');
        await escapeBackTo(page, sheet, chip);
      });

      await test.step('the photo opens the story viewer: focus in, trapped, Esc, focus back on the photo', async () => {
        const photo = page.getByRole('button', { name: "Watch Meera's story" });
        await tabTo(page, photo, { back: true });
        await page.keyboard.press('Enter');
        const viewer = page.getByRole('dialog', { name: 'Meera Nair — story' });
        await expectTrapped(page, viewer, { presses: 6 });
        await expectIconControls(page, `Story viewer @${width}`, '[data-story-viewer]');
        await scanScreen(page, `Therapist profile · story viewer @${width}`, { include: '[data-story-viewer]' });
        await escapeBackTo(page, viewer, photo);
      });

      await test.step('a video tile opens the video viewer: the scrubber and buttons by keyboard', async () => {
        const tile = page.getByRole('button', { name: 'A short hello' });
        await tabTo(page, tile);
        await page.keyboard.press('Enter');
        const viewer = page.getByRole('dialog', { name: 'Meera Nair — video' });
        await expectTrapped(page, viewer, { presses: 6 });
        await expectIconControls(page, `Video viewer @${width}`, '[data-story-viewer]');
        await escapeBackTo(page, viewer, tile);
      });

      await test.step('Book now → kind → time → plan → Review, keys only', async () => {
        await tabTo(page, page.getByRole('button', { name: 'Book now' }));
        await page.keyboard.press('Enter');
        await expect(page).toHaveURL(new RegExp(`/book/${THERAPIST_SLUG}`));
        await expect(page.getByRole('heading', { name: 'What kind of session?' })).toBeVisible();
        await expectIconControls(page, `Booking · kind @${width}`);
        await tabTo(page, page.getByRole('button', { name: /^Individual/ }));
        await page.keyboard.press('Enter');
        await expect(page.getByRole('heading', { name: 'Pick a time' })).toBeVisible();
        await expectIconControls(page, `Booking · slot @${width}`);
        await tabTo(page, freeTimes(page).getByRole('button', { name: '3:00 PM' }));
        await page.keyboard.press('Enter');
        await expect(page.getByRole('heading', { name: 'Choose a plan' })).toBeVisible();
        await expectIconControls(page, `Booking · plan @${width}`);
        await tabTo(page, page.getByRole('button', { name: /^3 sessions/ }));
        await page.keyboard.press('Enter');
        await expect(page.getByRole('heading', { name: 'Review and pay' })).toBeVisible();
        await expectIconControls(page, `Booking · review @${width}`);
      });

      await test.step('the edit sheet (Meet on) and the coupon sheet: focus in, trapped, Esc, focus back', async () => {
        const mode = reviewPart(page, 'Meet on');
        await tabTo(page, mode);
        await page.keyboard.press('Enter');
        const edit = page.getByRole('dialog', { name: 'How would you like to meet?' });
        await expectTrapped(page, edit);
        await expectIconControls(page, `Booking · edit sheet @${width}`, '[data-k-sheet]');
        await escapeBackTo(page, edit, mode);

        const coupon = page.getByRole('button', { name: 'Add a coupon' });
        await tabTo(page, coupon);
        await page.keyboard.press('Enter');
        const sheet = page.getByRole('dialog', { name: 'Add a coupon' });
        await expectTrapped(page, sheet, { presses: 6 });
        await escapeBackTo(page, sheet, coupon);
      });

      await test.step('Pay opens the (mock) checkout', async () => {
        await tabTo(page, page.getByRole('button', { name: /^Agree & pay ₹/ }));
        await page.keyboard.press('Enter');
        await expect.poll(() => checkout.opened()).toHaveLength(1);
      });

      expect(await page.evaluate(() => window.__focusLeaks), 'focus left an open dialog').toEqual([]);
      expect(unexpectedMisses(api), 'calls the mock backend has no answer for').toEqual([]);
      expect(api.cspViolations, 'report-only CSP violations').toEqual([]);
    });

    test(`Account's menu, a session's menu and note, then a refund, by keyboard at ${width}`, async ({ page, baseURL }) => {
      await page.addInitScript(WATCH_FOCUS);
      const { api } = await startJourney(page, { baseURL, signedIn: true });

      await test.step('Account, and its own ⋮ menu', async () => {
        await page.goto('/profile');
        await expect(page.getByRole('heading', { level: 1, name: 'Asha Menon' })).toBeVisible();
        await expect(page.getByRole('region', { name: 'Next session' })).toBeVisible();
        await expectIconControls(page, `Account @${width}`);
        const trigger = page.getByRole('button', { name: 'Account options' });
        await tabTo(page, trigger);
        await page.keyboard.press('Enter');
        const menu = page.getByRole('menu', { name: 'Account options' });
        await expect(menu.getByRole('menuitem')).toHaveText(['Personal Details', 'Reschedule', 'Log out']);
        await expect(menu.getByRole('menuitem').first()).toBeFocused();
        await page.keyboard.press('Escape');
        await expect(menu).toBeHidden();
        await expect(trigger).toBeFocused();
      });

      // Since 31 Dec the session's ⋮ menu, its note and the change sheet are on My sessions.
      await test.step('My sessions, from Account by keys', async () => {
        await tabTo(page, page.getByRole('link', { name: 'View your next session' }));
        await page.keyboard.press('Enter');
        await expect(page).toHaveURL(/\/profile\/sessions$/);
        await expect(page.getByRole('button', { name: 'Session options' }).first()).toBeVisible();
      });

      await test.step('the ⋮ menu: arrows move, Esc closes, focus back on ⋮; Add to calendar by arrow keys', async () => {
        const trigger = page.getByRole('button', { name: 'Session options' }).first();
        await tabTo(page, trigger);
        await page.keyboard.press('Enter');
        const menu = page.getByRole('menu', { name: 'Session options' });
        await expect(menu).toBeVisible();
        await expect.poll(() => focusedIs(menu)).toBe(true);
        const items = menu.getByRole('menuitem');
        await expect(items).toHaveText(['Add to calendar', 'Reschedule', 'Change therapist', 'Cancel booking']);
        await expect(items.first()).toBeFocused();
        await page.keyboard.press('ArrowDown');
        await expect(items.nth(1)).toBeFocused();
        await page.keyboard.press('ArrowUp');
        await expect(items.first()).toBeFocused();
        await page.keyboard.press('ArrowRight');
        const calendar = page.getByRole('menu', { name: 'Add to calendar' });
        await expect(calendar).toBeVisible();
        await expect(calendar.getByRole('menuitem')).toHaveText(['Apple / Outlook (.ics)', 'Google Calendar']);
        await expect.poll(() => focusedIs(calendar)).toBe(true);
        await page.keyboard.press('ArrowLeft');
        await expect(calendar).toBeHidden();
        await expect(items.first()).toBeFocused();
        await page.keyboard.press('Escape');
        await expect(menu).toBeHidden();
        await expect(trigger).toBeFocused();
      });

      // Story 5.2: the ⋮ menu's Reschedule opens the change sheet on the page.
      await test.step('the change sheet from the ⋮ menu: keys only, trapped, Esc, focus back on ⋮', async () => {
        const trigger = page.getByRole('button', { name: 'Session options' }).first();
        await tabTo(page, trigger);
        await page.keyboard.press('Enter');
        const menu = page.getByRole('menu', { name: 'Session options' });
        await expect(menu.getByRole('menuitem').first()).toBeFocused();
        await page.keyboard.press('ArrowDown');
        await page.keyboard.press('Enter');
        const sheet = page.getByRole('dialog', { name: 'Move to' });
        await expectTrapped(page, sheet, { presses: 6 });
        await expect(page).toHaveURL(/\/profile\/sessions$/);
        await expectIconControls(page, `Change sheet @${width}`, '[role="dialog"]');
        await scanScreen(page, `My sessions · change sheet @${width}`, { include: '[role="dialog"]' });
        await escapeBackTo(page, sheet, trigger);
      });

      await test.step('the note sheet: focus in the note, trapped, Esc, focus back on the note', async () => {
        const note = page.getByRole('button', { name: /^(Write a note for|Your note for) Meera/ }).first();
        await tabTo(page, note);
        await page.keyboard.press('Enter');
        const sheet = page.getByRole('dialog', { name: 'Note for Meera' });
        await expectTrapped(page, sheet, { presses: 4 });
        await expect(sheet.getByRole('textbox')).toBeVisible();
        await expectIconControls(page, `Note sheet @${width}`, '[role="dialog"]');
        await scanScreen(page, `My sessions · note sheet @${width}`, { include: '[role="dialog"]' });
        await escapeBackTo(page, sheet, note);
      });

      await test.step('Refunds and a refund, keys only', async () => {
        await page.goto('/profile/refunds');
        await expect(page.getByRole('heading', { name: 'Refunds' })).toBeVisible();
        await expectIconControls(page, `Refunds @${width}`);
        await tabTo(page, page.getByRole('button', { name: /^Details of the refund/ }).first());
        await page.keyboard.press('Enter');
        await expect(page).toHaveURL(/\/profile\/refunds\/[^/]+$/);
        await expect(page.getByRole('heading', { level: 1 })).toBeVisible();
        await expectIconControls(page, `Refund details @${width}`);
      });

      await test.step('My sessions, Session details and Payments: names and hit areas', async () => {
        for (const path of ['/profile/sessions', '/profile/payments', '/profile/help', '/profile/reports']) {
          await page.goto(path);
          await expect(page.getByRole('button', { name: 'Go back' })).toBeVisible();
          await expectIconControls(page, `${path} @${width}`);
        }
        await page.goto('/profile/sessions');
        await tabTo(page, page.getByRole('button', { name: /^Session with .+, details$/ }).first());
        await page.keyboard.press('Enter');
        await expect(page).toHaveURL(/\/profile\/sessions\/[^/]+$/);
        await expect(page.getByRole('button', { name: 'Session options' })).toHaveCount(1); // My sessions has gone
        await expectIconControls(page, `Session details @${width}`);
      });

      await test.step('Session details: Reschedule or cancel opens the sheet by keys; Change Date & Time; Esc gives focus back', async () => {
        const opener = page.getByRole('button', { name: 'Reschedule or cancel' });
        await tabTo(page, opener);
        await page.keyboard.press('Enter');
        const sheet = page.getByRole('dialog', { name: 'Manage your session' });
        await expectTrapped(page, sheet, { presses: 6 });
        await tabTo(page, sheet.getByRole('button', { name: /Change Date & Time/ }));
        await page.keyboard.press('Enter');
        const time = page.getByRole('dialog', { name: 'Move to' });
        await expect(time.getByRole('group', { name: 'Choose a day' })).toBeVisible();
        await expect.poll(() => focusedIs(time)).toBe(true);
        await escapeBackTo(page, time, opener);
      });

      expect(await page.evaluate(() => window.__focusLeaks), 'focus left an open dialog').toEqual([]);
      expect(unexpectedMisses(api), 'calls the mock backend has no answer for').toEqual([]);
      expect(api.cspViolations, 'report-only CSP violations').toEqual([]);
    });

    test(`the ad landing pages: names and hit areas, the login sheet by keyboard at ${width}`, async ({ page, baseURL }) => {
      await page.addInitScript(WATCH_FOCUS);
      const { api } = await startJourney(page, { baseURL });
      for (const path of ['/lp/anxiety-treatment', '/ad-malayalipsychologist']) {
        await test.step(path, async () => {
          await page.goto(path);
          await expect(page.getByText('Meera Nair', { exact: true }).first()).toBeVisible();
          await expectIconControls(page, `${path} @${width}`);
          const login = page.getByRole('button', { name: /^Log in$/i }).first();
          await tabTo(page, login);
          await page.keyboard.press('Enter');
          const sheet = page.getByRole('dialog', { name: 'Sign in to Koott' });
          await expectTrapped(page, sheet, { presses: 6 });
          await escapeBackTo(page, sheet, login);
        });
      }
      expect(await page.evaluate(() => window.__focusLeaks), 'focus left an open dialog').toEqual([]);
      expect(unexpectedMisses(api), 'calls the mock backend has no answer for').toEqual([]);
    });
  });
}
