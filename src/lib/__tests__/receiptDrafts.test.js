/** @jest-environment jsdom */
// Story 11.1 (requirement 8; SF-17): the finance receipts page's drafts and
// remembered recipients end with the login. They live in sessionStorage;
// clearAuthData (logout, a sign-in as someone else) removes them, and copies an
// older build left in localStorage go on the page's first load and at logout.
import fs from 'node:fs';
import path from 'node:path';
import { PER_LOGIN_KEYS, clearAuthData, endSession, storeAuthData } from '@/lib/api/session';
import { RECEIPT_KEYS, dropOldReceiptCopies, readReceiptItem, writeReceiptItem } from '@/lib/receiptDrafts';

const KEYS = ['koott_salary_certificate_draft', 'koott_payout_receipt_draft', 'koott_receipt_saved_recipients'];
const PAGE = path.resolve(__dirname, '../../app/finance/receipts/page.js');

const fill = (storage) => KEYS.forEach((k) => storage.setItem(k, JSON.stringify({ k })));
const held = (storage) => KEYS.filter((k) => storage.getItem(k) !== null);

beforeEach(() => {
  localStorage.clear();
  sessionStorage.clear();
});
afterEach(() => jest.restoreAllMocks());

describe('finance receipt drafts end with the login', () => {
  it('the three keys are the per-login ones', () => {
    expect(Object.values(PER_LOGIN_KEYS).sort()).toEqual([...KEYS].sort());
    expect(RECEIPT_KEYS).toBe(PER_LOGIN_KEYS);
  });

  it('drafts and recipients are kept in sessionStorage, never localStorage', () => {
    writeReceiptItem(RECEIPT_KEYS.payoutReceiptDraft, { name: 'Dr A' });
    writeReceiptItem(RECEIPT_KEYS.salaryCertificateDraft, { employeeName: 'B' });
    writeReceiptItem(RECEIPT_KEYS.receiptRecipients, [{ email: 'a@example.com' }]);
    expect(held(sessionStorage).sort()).toEqual([...KEYS].sort());
    expect(held(localStorage)).toEqual([]);
    expect(readReceiptItem(RECEIPT_KEYS.payoutReceiptDraft)).toEqual({ name: 'Dr A' });
    expect(readReceiptItem('koott_nothing_here', [])).toEqual([]);
  });

  it('logout (clearAuthData) removes them from both stores', () => {
    fill(localStorage);
    fill(sessionStorage);
    clearAuthData();
    expect(held(localStorage)).toEqual([]);
    expect(held(sessionStorage)).toEqual([]);
  });

  it('an ended session removes them too', () => {
    jest.spyOn(console, 'error').mockImplementation(() => {});
    fill(sessionStorage);
    endSession('Your session has expired. Please log in again.');
    expect(held(sessionStorage)).toEqual([]);
  });

  it('a sign-in as someone else removes them; the same person refreshing keeps them', () => {
    storeAuthData({ user: { id: 'f1', role: 'finance' }, remember: false });
    fill(sessionStorage);
    storeAuthData({ user: { id: 'f1', role: 'finance', first_name: 'New name' }, remember: false });
    expect(held(sessionStorage).sort()).toEqual([...KEYS].sort());
    storeAuthData({ user: { id: 'f2', role: 'finance' }, remember: true });
    expect(held(sessionStorage)).toEqual([]);
  });

  it('the page drops the copies an older build left in localStorage', () => {
    fill(localStorage);
    localStorage.setItem('koott_payout_receipt_session_types', '["Individual"]');
    dropOldReceiptCopies();
    expect(held(localStorage)).toEqual([]);
    // Session-type labels are not personal and stay (Assumed in the ticket).
    expect(localStorage.getItem('koott_payout_receipt_session_types')).toBe('["Individual"]');
  });

  it('the receipts page writes none of the keys to localStorage', () => {
    const src = fs.readFileSync(PAGE, 'utf8');
    for (const key of KEYS) {
      const literal = new RegExp(`localStorage\\.(setItem|getItem)\\(\\s*['"\`]${key}`);
      expect(literal.test(src)).toBe(false);
    }
    // Every localStorage write left on the page is the session-type list.
    const writes = [...src.matchAll(/localStorage\.setItem\(\s*([^,]+),/g)].map((m) => m[1].trim());
    expect(writes).toEqual(["'koott_payout_receipt_session_types'"]);
    expect(src).toMatch(/dropOldReceiptCopies\(\)/);
  });
});
