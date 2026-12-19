/**
 * Smoothed (squircle) corners on the page (D11.7). Every element with a
 * rounded corner of MIN_RADIUS px or more gets Figma's 60% corner smoothing,
 * worked out from its own border-radius and size (lib/squircle):
 *
 *  - Chromium (`corner-shape` supported): the radius grows to the fitted
 *    corner box and `corner-shape: superellipse(K)` is set (inline). The
 *    browser then draws the background, border, shadow, focus ring and
 *    overflow clip on the smoothed outline itself.
 *  - Safari and Firefox: `clip-path: path(evenodd, …)` (through the
 *    `--sq-clip` variable and styles/squircle.css, so any clip-path of the
 *    page's own wins). The path only removes the thin slivers between the
 *    element's own round corner and the smoothed one (≤ 1.3% of the radius,
 *    0.3 px at 24 px); the outer shadow, rings, focus outline and anything
 *    overflowing the box are left alone, and the border stays visible.
 *    A clip makes the element a stacking context, so an element is left round
 *    where that could change what overlaps what: when it holds a fixed
 *    descendant, or a z-indexed one that can spill out of it.
 *
 * Pills and circles (no room to smooth, Figma draws them the same) and
 * elliptical or percentage radii are left as they are.
 *
 * Cost: one pass over the elements in idle time (read everything, then
 * write), then a ResizeObserver per handled element (sizes are cached; the
 * path is only rebuilt when a size changes) and a MutationObserver for new
 * content and class changes. No per-frame work. The circular corners the
 * server sends are the fallback until it runs, and the change is at most a
 * fraction of a pixel, so there is no visible jump.
 *
 * Opt out: `data-sq-off` on an element leaves it and everything inside it
 * alone (so do the held pages' `.k-held-page`); on <html> it switches the
 * whole thing off.
 *
 * In Chromium it also takes over the rules that set `corner-shape:
 * var(--k-corner)` on an unscaled radius (styles/tokens.css): a superellipse
 * needs the larger corner box to match Figma.
 */
import { cornerShapeCss, isFullyRound, sliverClipPath } from './squircle';

export const MIN_RADIUS = 10;
export const SQ_ATTR = 'data-sq';
export const SQ_OFF_ATTR = 'data-sq-off';
/* Left alone: anything marked data-sq-off, and the two held (unported) pages,
   which keep their old look (styles/held-pages.css). */
const OFF_SELECTOR = `[${SQ_OFF_ATTR}], .k-held-page`;

/* Radii this big are a pill or a circle in any real box. */
const PILL_RADIUS = 500;
/* More new elements than this at once (a page change) are read in idle time. */
const SYNC_LIMIT = 400;
const CACHE_LIMIT = 400;

const RADIUS_PROPS = [
  'border-top-left-radius',
  'border-top-right-radius',
  'border-bottom-right-radius',
  'border-bottom-left-radius',
];

/**
 * An element's four radii in px from its computed style, or null when one is
 * a percentage or elliptical (left alone).
 */
export function readRadii(cs) {
  const out = [];
  for (const prop of RADIUS_PROPS) {
    const v = (cs.getPropertyValue(prop) || '').trim();
    if (!v || v === '0px' || v === '0') {
      out.push(0);
      continue;
    }
    const parts = v.split(/\s+/);
    if (parts.some((p) => !/^-?[\d.]+(e-?\d+)?px$/.test(p))) return null;
    const x = parseFloat(parts[0]);
    const y = parts.length > 1 ? parseFloat(parts[1]) : x;
    if (Math.abs(x - y) > 0.5) return null;
    out.push(Math.max(0, x));
  }
  return out;
}

/** Whether radii are worth smoothing: one corner of MIN_RADIUS+, not a pill for sure. */
export function wantsSmoothing(radii) {
  if (!radii) return false;
  const nonZero = radii.filter((r) => r > 0);
  if (!nonZero.length) return false;
  return Math.max(...nonZero) >= MIN_RADIUS && Math.min(...nonZero) < PILL_RADIUS;
}

/**
 * Whether a computed corner-shape is one this may replace: round, or the
 * page's own attempt at Figma's smoothing (`--k-corner`, a superellipse
 * between round and squircle on an unscaled radius). Bevels, scoops, notches
 * and squares are a design choice and stay.
 */
export function ownCornerShape(value) {
  const v = (value || '').trim();
  if (!v) return true;
  return v
    .split(/\s+(?![^(]*\))/)
    .every((t) => {
      if (t === 'round') return true;
      const m = /^superellipse\(([\d.]+)\)$/.exec(t);
      return !!m && Number(m[1]) >= 1 && Number(m[1]) <= 2;
    });
}

function makesStackingContext(cs) {
  return (
    (cs.position !== 'static' && cs.zIndex !== 'auto') ||
    cs.position === 'fixed' ||
    cs.position === 'sticky' ||
    Number(cs.opacity) < 1 ||
    cs.transform !== 'none' ||
    cs.filter !== 'none' ||
    cs.isolation === 'isolate' ||
    cs.mixBlendMode !== 'normal' ||
    (cs.backdropFilter && cs.backdropFilter !== 'none') ||
    /paint|strict|content/.test(cs.contain || '')
  );
}

const visibleOverflow = (cs) => cs.overflowX === 'visible' && cs.overflowY === 'visible';

export function supportsCornerShape() {
  try {
    return typeof CSS !== 'undefined' && !!CSS.supports && CSS.supports('corner-shape', 'superellipse(2)');
  } catch {
    return false;
  }
}

const idle = (fn) =>
  typeof window.requestIdleCallback === 'function'
    ? window.requestIdleCallback(fn, { timeout: 1500 })
    : window.setTimeout(() => fn({ timeRemaining: () => 8, didTimeout: true }), 60);

let st = null;

/**
 * Starts smoothing corners under document.body (idempotent). Returns stop.
 */
export function startSquircles() {
  if (st || typeof window === 'undefined' || typeof document === 'undefined') return stopSquircles;
  if (document.documentElement.hasAttribute(SQ_OFF_ATTR)) return stopSquircles;
  if (typeof ResizeObserver === 'undefined') return stopSquircles;

  const mode = supportsCornerShape() ? 'cs' : 'clip';
  const recs = new Map(); // el → { radii, key, inline }
  const cache = new Map();

  const fromCache = (key, make) => {
    let v = cache.get(key);
    if (v === undefined) {
      if (cache.size >= CACHE_LIMIT) cache.clear();
      v = make();
      cache.set(key, v);
    }
    return v;
  };

  const clearApplied = (el, rec) => {
    el.removeAttribute(SQ_ATTR);
    if (mode === 'cs') {
      RADIUS_PROPS.forEach((p, i) => {
        if (rec.inline[i]) el.style.setProperty(p, rec.inline[i]);
        else el.style.removeProperty(p);
      });
      el.style.removeProperty('corner-shape');
    } else {
      el.style.removeProperty('--sq-clip');
    }
  };

  const apply = (el, w, h) => {
    const rec = recs.get(el);
    if (!rec) return;
    const width = Math.round(w * 100) / 100;
    const height = Math.round(h * 100) / 100;
    const key = `${width}x${height}`;
    if (rec.key === key) return;
    rec.key = key;
    if (!(width > 0 && height > 0) || isFullyRound(width, height, rec.radii)) {
      if (el.hasAttribute(SQ_ATTR)) clearApplied(el, rec);
      return;
    }
    const rk = `${key}|${rec.radii.join(',')}`;
    if (mode === 'cs') {
      const css = fromCache(rk, () => cornerShapeCss({ width, height, radii: rec.radii }));
      RADIUS_PROPS.forEach((p, i) => el.style.setProperty(p, `${css.radii[i]}px`));
      el.style.setProperty('corner-shape', css.shapes.join(' '));
      rec.applied = css.radii;
    } else {
      const clip = fromCache(rk, () => `path(evenodd, "${sliverClipPath({ width, height, radii: rec.radii })}")`);
      el.style.setProperty('--sq-clip', clip);
    }
    el.setAttribute(SQ_ATTR, mode);
  };

  const ro = new ResizeObserver((entries) => {
    for (const entry of entries) {
      const box = entry.borderBoxSize && entry.borderBoxSize[0];
      const el = entry.target;
      if (box) apply(el, box.inlineSize, box.blockSize);
      else apply(el, el.offsetWidth, el.offsetHeight);
    }
  });

  const forget = (el) => {
    const rec = recs.get(el);
    if (!rec) return;
    ro.unobserve(el);
    clearApplied(el, rec);
    recs.delete(el);
  };

  /* Read pass: which of `els` to handle, and which elements must not be
     clipped (clip mode). No writes, so nothing forces a second style pass. */
  const read = (els) => {
    const picked = [];
    const fixedIn = new Set();
    const zIn = new Set();
    const markUp = (from, set) => {
      for (let a = from.parentElement; a && a !== document.body && !set.has(a); a = a.parentElement) set.add(a);
    };
    for (const el of els) {
      if (!(el instanceof HTMLElement) || !el.isConnected) continue;
      const cs = window.getComputedStyle(el);
      if (mode === 'clip') {
        if (cs.position === 'fixed') markUp(el, fixedIn);
        else if (cs.position !== 'static' && cs.zIndex !== 'auto') markUp(el, zIn);
      }
      if (recs.has(el)) continue;
      let radii = readRadii(cs);
      if (!wantsSmoothing(radii)) continue;
      if (cs.display === 'inline' || cs.display === 'contents') continue;
      if (mode === 'clip' && cs.clipPath !== 'none') continue;
      if (mode === 'cs') {
        if (!ownCornerShape(cs.getPropertyValue('corner-shape'))) continue;
        // `border-radius: inherit` under an element already handled reads the
        // grown radius: take the parent's own instead.
        const parent = el.parentElement && recs.get(el.parentElement);
        if (parent && parent.applied && parent.applied.every((v, i) => Math.abs(v - radii[i]) < 0.01)) {
          radii = parent.radii.slice();
        }
      }
      picked.push({ el, cs, radii });
    }
    return { picked, fixedIn, zIn };
  };

  const clipSafe = (el, cs, fixedIn, zIn) =>
    !fixedIn.has(el) && !(zIn.has(el) && visibleOverflow(cs) && !makesStackingContext(cs));

  const write = ({ picked, fixedIn, zIn }) => {
    for (const { el, cs, radii } of picked) {
      if (mode === 'clip' && !clipSafe(el, cs, fixedIn, zIn)) continue;
      const inline = RADIUS_PROPS.map((p) => el.style.getPropertyValue(p));
      recs.set(el, { radii, key: '', inline, applied: null });
      ro.observe(el);
    }
    if (mode === 'clip') {
      // A new fixed or z-indexed element under an element already clipped.
      for (const set of [fixedIn, zIn]) {
        for (const a of set) {
          if (!recs.has(a)) continue;
          const cs = window.getComputedStyle(a);
          if (!clipSafe(a, cs, fixedIn, zIn)) forget(a);
        }
      }
    }
  };

  const outsideOff = (el) => !el.closest(OFF_SELECTOR);
  const collect = (roots) => {
    const anyOff = !!document.querySelector(OFF_SELECTOR);
    const out = [];
    for (const r of roots) {
      if (!(r instanceof Element) || !r.isConnected) continue;
      if (anyOff && !outsideOff(r)) continue;
      out.push(r);
      for (const el of r.querySelectorAll('*')) {
        if (!anyOff || outsideOff(el)) out.push(el);
      }
    }
    return out;
  };

  /* A big batch (first pass, a page change) is read in idle slices, then
     written at once; a small one is handled now, before the next paint. */
  let jobs = [];
  let idling = false;
  const runIdle = () => {
    idling = true;
    const inst = st; // a stop (or a stop and a new start) ends this run
    const els = collect(jobs);
    jobs = [];
    let at = 0;
    const acc = { picked: [], fixedIn: new Set(), zIn: new Set() };
    const step = (deadline) => {
      if (st !== inst) return;
      // Slices of at least 8 ms; once started, go on in plain tasks rather
      // than waiting for idle time again (a busy, animated page has little).
      const end = performance.now() + Math.max(8, deadline ? deadline.timeRemaining() : 0);
      do {
        const part = read(els.slice(at, at + 100));
        acc.picked.push(...part.picked);
        part.fixedIn.forEach((e) => acc.fixedIn.add(e));
        part.zIn.forEach((e) => acc.zIn.add(e));
        at += 100;
      } while (at < els.length && performance.now() < end);
      if (at < els.length) {
        window.setTimeout(step, 0);
        return;
      }
      write(acc);
      idling = false;
      if (jobs.length) runIdle();
    };
    idle(step);
  };

  const enqueue = (roots) => {
    if (!roots.length) return;
    if (idling) {
      jobs.push(...roots);
      return;
    }
    const els = collect(roots);
    if (els.length > SYNC_LIMIT) {
      jobs.push(...roots);
      runIdle();
    } else {
      write(read(els));
    }
  };

  const refresh = (el) => {
    const rec = recs.get(el);
    if (!rec) return false;
    if (mode === 'cs') RADIUS_PROPS.forEach((p, i) => (rec.inline[i] ? el.style.setProperty(p, rec.inline[i]) : el.style.removeProperty(p)));
    const radii = readRadii(window.getComputedStyle(el));
    if (!wantsSmoothing(radii)) {
      forget(el);
      return true;
    }
    rec.radii = radii;
    rec.key = '';
    const box = el.getBoundingClientRect();
    apply(el, el.offsetWidth || box.width, el.offsetHeight || box.height);
    return true;
  };

  const mo = new MutationObserver((list) => {
    const added = [];
    const changed = [];
    for (const m of list) {
      if (m.type === 'childList') {
        m.removedNodes.forEach((node) => {
          if (!(node instanceof Element) || node.isConnected) return;
          if (recs.has(node)) forget(node);
          node.querySelectorAll(`[${SQ_ATTR}]`).forEach((el) => forget(el));
        });
        m.addedNodes.forEach((node) => {
          if (node instanceof Element) added.push(node);
        });
      } else if (m.type === 'attributes' && m.target instanceof HTMLElement) {
        // A class change: that element only, not everything inside it.
        if (!refresh(m.target) && !changed.includes(m.target)) changed.push(m.target);
      }
    }
    if (added.length) enqueue(added.filter((n) => !added.some((o) => o !== n && o.contains(n))));
    const own = changed.filter((el) => el.isConnected && outsideOff(el));
    if (own.length && !idling) write(read(own));
  });

  st = { mode, recs, ro, mo, clearApplied };
  mo.observe(document.body, { childList: true, subtree: true, attributes: true, attributeFilter: ['class'] });
  jobs.push(document.body);
  runIdle();
  return stopSquircles;
}

/** Stops and puts every handled element back as it was. */
export function stopSquircles() {
  if (!st) return;
  const { recs, ro, mo, clearApplied } = st;
  st = null;
  mo.disconnect();
  ro.disconnect();
  recs.forEach((rec, el) => clearApplied(el, rec));
  recs.clear();
}

/** For tests: the mode in use, or null when stopped. */
export function squircleMode() {
  return st ? st.mode : null;
}

