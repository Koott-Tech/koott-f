'use client';

import { useEffect, useLayoutEffect, useRef, useState } from 'react';
import { Kbd } from '@/components/board/base/kbd/kbd';
import { cx } from '@/lib/board/cx';

/** How long the pointer rests on a button before its hint shows. */
export const HINT_DELAY_MS = 800;
const TARGETS = 'button, a[href], [role="button"], [role="link"], [role="menuitem"], [role="tab"]';
const GAP = 8;

/**
 * The visible text of an element, leaving out screen-reader-only and
 * aria-hidden parts. Digits and punctuation alone (a count badge) don't
 * count as a label.
 */
export function visibleLabel(el) {
  let text = '';
  const walker = el.ownerDocument.createTreeWalker(el, 4 /* NodeFilter.SHOW_TEXT */);
  for (let node = walker.nextNode(); node; node = walker.nextNode()) {
    const hidden = node.parentElement?.closest('.sr-only, [aria-hidden="true"]');
    if (hidden && el.contains(hidden)) continue;
    text += node.textContent;
  }
  return /[\p{L}]/u.test(text) ? text.trim() : '';
}

/** What a hint should say for an element: its aria-label or title, if it has no visible label. */
export function hintFor(el) {
  if (!el || el.closest('[data-no-hint]')) return null;
  const label = (el.getAttribute('aria-label') || el.getAttribute('title') || el.dataset.hintTitle || '').trim();
  if (!label || visibleLabel(el)) return null;
  return { label, keys: shortcutLabel(el.getAttribute('aria-keyshortcuts'), isMac()) };
}

function isMac() {
  if (typeof navigator === 'undefined') return false;
  return /mac|iphone|ipad|ipod/i.test(navigator.userAgentData?.platform || navigator.platform || navigator.userAgent || '');
}

/**
 * aria-keyshortcuts ("Meta+K Control+K", "T", "Shift+?") → what to show:
 * the Mac form on a Mac (Meta → ⌘), the other form elsewhere (Ctrl).
 */
export function shortcutLabel(value, mac) {
  const options = String(value || '').split(/\s+/).filter(Boolean);
  if (!options.length) return null;
  const pick =
    options.find((o) => (mac ? /\bMeta\b/.test(o) : /\bControl\b/.test(o))) ||
    options.find((o) => !/\bMeta\b|\bControl\b/.test(o)) ||
    options[0];
  return pick
    .split('+')
    .map((part) => {
      if (part === 'Meta') return '⌘';
      if (part === 'Control') return 'Ctrl';
      if (part === 'Alt') return mac ? '⌥' : 'Alt';
      if (part === 'Shift') return mac ? '⇧' : 'Shift';
      if (part === 'Escape') return 'Esc';
      return part.length === 1 ? part.toUpperCase() : part;
    })
    .join(mac ? '' : '+');
}

/**
 * HoverHints: one listener for the whole admin shell. A button or link with
 * no visible label (an icon button, ⋮, a close ✕) shows its name in a small
 * hint after the pointer rests on it for HINT_DELAY_MS, with its keyboard
 * shortcut when it has `aria-keyshortcuts`. Mouse and pen only; any click,
 * key, scroll or leaving the button hides it. The hint is decoration: the
 * button's accessible name already says the same, so it's aria-hidden. A
 * native `title` is held back while the hint shows, so two don't stack.
 * Opt out with `data-no-hint` on the element or a parent.
 */
export default function HoverHints() {
  const [hint, setHint] = useState(null);
  const ref = useRef(null);

  useEffect(() => {
    let timer = null;
    let current = null;

    const restoreTitle = (el) => {
      if (el?.dataset.hintTitle != null) {
        el.setAttribute('title', el.dataset.hintTitle);
        delete el.dataset.hintTitle;
      }
    };
    const hide = () => {
      clearTimeout(timer);
      timer = null;
      restoreTitle(current);
      current = null;
      setHint(null);
    };
    const onOver = (event) => {
      if (event.pointerType === 'touch') return;
      const el = event.target instanceof Element ? event.target.closest(TARGETS) : null;
      if (el === current) return;
      hide();
      const found = hintFor(el);
      if (!found) return;
      current = el;
      // Keep the browser's own title tooltip from showing as well.
      if (el.hasAttribute('title')) {
        el.dataset.hintTitle = el.getAttribute('title');
        el.removeAttribute('title');
      }
      timer = setTimeout(() => {
        if (current !== el || !el.isConnected) return;
        const r = el.getBoundingClientRect();
        setHint({ ...found, rect: { top: r.top, bottom: r.bottom, left: r.left, width: r.width } });
      }, HINT_DELAY_MS);
    };
    const onOut = (event) => {
      if (!current) return;
      const to = event.relatedTarget;
      if (to instanceof Node && current.contains(to)) return;
      hide();
    };

    document.addEventListener('pointerover', onOver, true);
    document.addEventListener('pointerout', onOut, true);
    document.addEventListener('pointerdown', hide, true);
    document.addEventListener('keydown', hide, true);
    window.addEventListener('scroll', hide, true);
    window.addEventListener('blur', hide);
    return () => {
      hide();
      document.removeEventListener('pointerover', onOver, true);
      document.removeEventListener('pointerout', onOut, true);
      document.removeEventListener('pointerdown', hide, true);
      document.removeEventListener('keydown', hide, true);
      window.removeEventListener('scroll', hide, true);
      window.removeEventListener('blur', hide);
    };
  }, []);

  // Place it under the button (above when there's no room), inside the window.
  const [pos, setPos] = useState(null);
  useLayoutEffect(() => {
    if (!hint || !ref.current) {
      setPos(null);
      return;
    }
    const box = ref.current.getBoundingClientRect();
    const vw = window.innerWidth;
    const vh = window.innerHeight;
    const below = hint.rect.bottom + GAP;
    const top = below + box.height > vh - 4 ? hint.rect.top - GAP - box.height : below;
    const left = Math.min(Math.max(4, hint.rect.left + hint.rect.width / 2 - box.width / 2), vw - box.width - 4);
    setPos({ top, left });
  }, [hint]);

  if (!hint) return null;
  return (
    <div
      ref={ref}
      aria-hidden
      data-testid="hover-hint"
      style={{ top: pos?.top ?? -9999, left: pos?.left ?? -9999 }}
      className={cx(
        'pointer-events-none fixed z-[200] flex max-w-72 items-center gap-2 rounded-lg border border-border-button-default',
        'bg-background-primary-default px-2.5 py-1.5 text-caption-1-medium text-text-primary shadow-dropdown',
        pos ? 'opacity-100' : 'opacity-0',
      )}
    >
      <span>{hint.label}</span>
      {hint.keys ? <Kbd>{hint.keys}</Kbd> : null}
    </div>
  );
}
