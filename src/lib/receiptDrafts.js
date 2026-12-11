/**
 * The finance receipts page's drafts and remembered recipients (story 11.1, SF-17).
 * They hold names, emails and pay figures, so they live in sessionStorage (this
 * tab) and end with the login: lib/api/session's clearAuthData removes them at
 * logout and when someone else signs in. Copies an older build left in
 * localStorage are removed when the page first loads (dropOldReceiptCopies).
 * Nothing here writes to localStorage.
 */

import { PER_LOGIN_KEYS } from '@/lib/api/session';

export const RECEIPT_KEYS = PER_LOGIN_KEYS;

const tabStore = () => {
  if (typeof window === 'undefined') return null;
  try {
    return window.sessionStorage ?? null;
  } catch {
    return null; // storage blocked
  }
};

/** The parsed value kept under `key` in this tab, or `fallback`. */
export function readReceiptItem(key, fallback = null) {
  try {
    const raw = tabStore()?.getItem(key);
    return raw ? JSON.parse(raw) : fallback;
  } catch {
    return fallback;
  }
}

/** Keep `value` under `key` for this tab. */
export function writeReceiptItem(key, value) {
  tabStore()?.setItem(key, JSON.stringify(value));
}

/** Remove what an older build kept in localStorage under these keys. */
export function dropOldReceiptCopies() {
  if (typeof window === 'undefined') return;
  try {
    for (const key of Object.values(RECEIPT_KEYS)) window.localStorage?.removeItem(key);
  } catch {
    /* storage blocked */
  }
}
