'use client';

import { useEffect, useInsertionEffect, useRef } from 'react';

/** The list keys (D20 B), for the shortcuts dialog. */
export const TABLE_SHORTCUTS = Object.freeze([
  { keys: ['j'], label: 'Next row' },
  { keys: ['k'], label: 'Previous row' },
  { keys: ['Enter'], label: 'Open the row' },
  { keys: ['e'], label: 'Edit the row' },
  { keys: ['/'], label: 'Search' },
  { keys: ['?'], label: 'Show these shortcuts' },
  { keys: ['⌘ / Ctrl', 'Z'], label: 'Undo the last change (while its toast shows)' },
]);

// Inputs that take no typed text: the list keys still work while one has focus.
const NON_TEXT_INPUT_TYPES = new Set(['checkbox', 'radio', 'button', 'submit', 'reset', 'range', 'color', 'file', 'image']);
const TYPING_SELECTOR =
  'textarea, select, [contenteditable=""], [contenteditable="true"], [role="textbox"], [role="combobox"], [role="searchbox"]';
// Focus inside one of these means a menu, listbox or dialog owns the keys.
const OVERLAY_SELECTOR = '[role="dialog"], [role="alertdialog"], [role="menu"], [role="listbox"]';
const INTERACTIVE_SELECTOR =
  'button, input, a[href], summary, [role="button"], [role="link"], [role="menuitem"], [role="option"], [role="checkbox"], [role="radio"], [role="switch"]';

function isTextInput(el) {
  if (String(el.tagName).toUpperCase() !== 'INPUT') return false;
  const type = String(el.getAttribute('type') || 'text').toLowerCase();
  return !NON_TEXT_INPUT_TYPES.has(type);
}

/**
 * True while the person is typing somewhere: those keys are theirs. Text
 * inputs, textareas, selects and contenteditable count; checkboxes, radios,
 * switches, buttons and other inputs that take no text don't.
 */
export function isTypingTarget(target) {
  if (!target || typeof target.closest !== 'function') return false;
  if (target.isContentEditable === true) return true;
  if (isTextInput(target)) return true;
  return target.closest(TYPING_SELECTOR) !== null;
}

function modalIsOpen(doc) {
  return !!doc?.querySelector?.('[aria-modal="true"], [role="alertdialog"]');
}

/**
 * The shortcut a keydown means for a list, or null when it is not one of
 * ours: a modifier is held, the person is typing, focus is in a menu or
 * dialog, or a modal is open. Enter counts only when focus is on a row or
 * nowhere in particular, so it still presses a focused button.
 *   → 'next' | 'prev' | 'open' | 'edit' | 'search' | 'help' | null
 */
export function shortcutFromEvent(event) {
  if (!event || event.defaultPrevented || event.isComposing) return null;
  if (event.metaKey || event.ctrlKey || event.altKey) return null;
  const target = event.target;
  if (isTypingTarget(target)) return null;
  if (target?.closest?.(OVERLAY_SELECTOR)) return null;
  if (modalIsOpen(target?.ownerDocument ?? (typeof document !== 'undefined' ? document : null))) return null;
  switch (event.key) {
    case 'j':
      return 'next';
    case 'k':
      return 'prev';
    case 'e':
      return 'edit';
    case '/':
      return 'search';
    case '?':
      return 'help';
    case 'Enter': {
      const onRow = target?.closest?.('tr[data-row-index]');
      if (onRow) return target === onRow ? 'open' : null;
      return target?.closest?.(INTERACTIVE_SELECTOR) ? null : 'open';
    }
    default:
      return null;
  }
}

/**
 * Listens on the document for the list keys and calls handlers[action]().
 * A handler that returns false leaves the key alone (no preventDefault).
 */
export default function useTableShortcuts(handlers, { enabled = true } = {}) {
  const latest = useRef(handlers);
  useInsertionEffect(() => {
    latest.current = handlers;
  });

  useEffect(() => {
    if (!enabled) return undefined;
    const onKeyDown = (event) => {
      const action = shortcutFromEvent(event);
      const handler = action && latest.current?.[action];
      if (!handler) return;
      if (handler(event) !== false) event.preventDefault();
    };
    document.addEventListener('keydown', onKeyDown);
    return () => document.removeEventListener('keydown', onKeyDown);
  }, [enabled]);
}
