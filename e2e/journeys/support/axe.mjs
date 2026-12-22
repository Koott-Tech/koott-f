// An axe scan of the screen a journey is on, once it has loaded (requirement 6).
//
//   await scanScreen(page, 'Booking · review');
//   await scanScreen(page, 'Login sheet', { include: '[role="dialog"]' });  // a sheet over a page
//
// Runs the WCAG 2.0–2.2 A and AA rules, keeps the serious and critical
// violations, marks the ones that match a logged exception (axe-exceptions.mjs)
// and saves the result for the report (axe-report.mjs). In story 13.1 a scan
// only reports. With AXE_BLOCK=1 a critical violation that is not a logged
// exception fails the journey (expect.soft, so the journey still runs to its end
// and every screen is scanned).

import fs from 'node:fs';
import path from 'node:path';
import { AxeBuilder } from '@axe-core/playwright';
import { expect, test } from '@playwright/test';
import { contrastOf, exceptionFor } from './axe-exceptions.mjs';
import { RAW_DIR } from './axe-report.mjs';

const TAGS = ['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa', 'wcag22a', 'wcag22aa'];
const KEEP = ['serious', 'critical'];
export const AXE_BLOCK = process.env.AXE_BLOCK === '1';

const slug = (s) => s.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');

/**
 * Waits until nothing with an end is still moving: a page or a sheet fading in would be
 * measured half drawn (text at 1.0–3:1 that is 4.5:1 a moment later). Loops never end and
 * do not count, nor do shapes inside an <svg> (a playing voice ring turns one tick after
 * another for as long as it plays, and axe reads no text there). Three quiet frames in a row, since one animation often starts the next.
 * After a client navigation Next swaps the <title> a moment after the page: wait for that
 * too, for 5 s at most (a page that never gets one is still reported).
 */
export async function settled(page) {
  await page.waitForFunction(() => Boolean(document.title), null, { timeout: 5000 }).catch(() => {});
  await page.evaluate(() => { window.__axeQuiet = 0; });
  await page.waitForFunction(() => {
    const moving = document.getAnimations().some((a) => a.playState === 'running'
      && !a.effect?.target?.ownerSVGElement
      && Number.isFinite(Number(a.effect?.getComputedTiming().endTime)));
    window.__axeQuiet = moving ? 0 : window.__axeQuiet + 1;
    return window.__axeQuiet >= 3;
  }, null, { polling: 'raf', timeout: 10_000 });
}

export async function scanScreen(page, screen, { include } = {}) {
  const info = test.info();
  await settled(page);
  let builder = new AxeBuilder({ page }).withTags(TAGS);
  if (include) builder = builder.include(include);
  const result = await builder.analyze();

  // Whether each contrast node is the label of a button or link (CX-1 is about
  // button labels only, not other white-on-green text).
  const kept = result.violations.filter((v) => KEEP.includes(v.impact));
  // Contrast axe could not measure (text over a gradient or an image): not a
  // violation, but listed, since the CX-1 button label is drawn on a gradient.
  const unsure = result.incomplete.filter((v) => v.id === 'color-contrast').flatMap((v) => v.nodes);
  const targets = [
    ...kept.filter((v) => v.id === 'color-contrast').flatMap((v) => v.nodes.map((n) => n.target)),
    ...unsure.map((n) => n.target),
  ];
  // For each: inside a button or link? Its text colour, and the gradient it sits
  // on (axe gives neither for text it could not measure).
  const where = await page.evaluate((list) => {
    const hex = (c) => {
      const m = String(c).match(/\d+(\.\d+)?/g);
      return m ? `#${m.slice(0, 3).map((n) => Number(n).toString(16).padStart(2, '0')).join('')}` : null;
    };
    return list.map((t) => {
      if (t.length !== 1) return { inControl: false };
      let el = null;
      try { el = document.querySelector(t[0]); } catch { /* not a CSS selector */ }
      if (!el) return { inControl: false };
      let g = el;
      while (g && !/gradient/.test(getComputedStyle(g).backgroundImage)) g = g.parentElement;
      return {
        inControl: Boolean(el.closest('button, a[href], [role="button"]')),
        color: hex(getComputedStyle(el).color),
        gradient: g ? getComputedStyle(g).backgroundImage.match(/rgba?\([^)]*\)/g)?.map(hex) || [] : [],
      };
    });
  }, targets);
  const whereOf = new Map(targets.map((t, i) => [t, where[i]]));

  const violations = [];
  for (const v of kept) {
    for (const node of v.nodes) {
      const c = v.id === 'color-contrast' ? contrastOf(node) : null;
      const control = whereOf.get(node.target)?.inControl || false;
      violations.push({
        rule: v.id,
        impact: node.impact || v.impact,
        help: v.help,
        helpUrl: v.helpUrl,
        selector: node.target.join(' '),
        html: node.html.slice(0, 200),
        ...(c ? { fg: c.fg, bg: c.bg, ratio: c.ratio, inControl: control } : {}),
        exception: exceptionFor(v.id, node, { inControl: control }),
      });
    }
  }

  const unmeasured = unsure.map((node) => {
    const d = (node.any || []).find((x) => x.data)?.data || {};
    const w = whereOf.get(node.target) || {};
    return {
      rule: 'color-contrast',
      reason: d.messageKey || null,
      selector: node.target.join(' '),
      html: node.html.slice(0, 200),
      fg: w.color || null,
      gradient: w.gradient || [],
      inControl: Boolean(w.inControl),
      exception: exceptionFor('color-contrast:unmeasured', node, { inControl: w.inControl, reason: d.messageKey, fg: w.color, gradient: w.gradient }),
    };
  });

  const record = {
    screen,
    url: new URL(page.url()).pathname + new URL(page.url()).search,
    scope: include || 'page',
    journey: info.titlePath.slice(1).join(' › '),
    at: Date.now(),
    axe: result.testEngine.version,
    violations,
    unmeasured,
  };
  fs.mkdirSync(RAW_DIR, { recursive: true });
  const file = path.join(RAW_DIR, `${slug(info.titlePath.slice(1).join('-'))}--${slug(screen)}.json`);
  fs.writeFileSync(file, JSON.stringify(record, null, 2));
  await info.attach(`axe · ${screen}`, { body: JSON.stringify(record, null, 2), contentType: 'application/json' });

  if (AXE_BLOCK) {
    const blocking = violations.filter((v) => v.impact === 'critical' && !v.exception);
    expect.soft(blocking, `critical axe violations on "${screen}" that are not logged exceptions`).toEqual([]);
  }
  return record;
}
