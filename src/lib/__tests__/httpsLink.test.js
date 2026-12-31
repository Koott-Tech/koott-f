/** @jest-environment jsdom */
// Story 10.2, requirement 10 (SF-13): meeting and receipt links open only https:.
import fs from 'node:fs';
import path from 'node:path';
import { httpsOnly, openHttps } from '@/lib/httpsLink';

const BAD = ['javascript:alert(1)', ' JavaScript:alert(1)', 'http://meet.example/abc', 'data:text/html,<script>alert(1)</script>',
  'vbscript:x', '/relative/path', '//meet.google.com/abc', 'not a url', '', null, undefined, 42, {}];

afterEach(() => jest.restoreAllMocks());

describe('httpsOnly', () => {
  it.each(BAD)('refuses %p', (raw) => {
    expect(httpsOnly(raw)).toBe('');
  });

  it('keeps an https: link exactly as given', () => {
    expect(httpsOnly('https://meet.google.com/abc-defg-hij')).toBe('https://meet.google.com/abc-defg-hij');
    expect(httpsOnly('https://files.example/receipt.pdf?x=1')).toBe('https://files.example/receipt.pdf?x=1');
  });
});

describe('openHttps', () => {
  it.each(BAD)('opens nothing for %p', (raw) => {
    const open = jest.spyOn(window, 'open').mockImplementation(() => null);
    expect(openHttps(raw, 'noopener')).toBeNull();
    expect(open).not.toHaveBeenCalled();
  });

  it('opens an https: link in a new tab, with the features given', () => {
    const open = jest.spyOn(window, 'open').mockImplementation(() => ({}));
    openHttps('https://meet.google.com/abc', 'noopener');
    expect(open).toHaveBeenCalledWith('https://meet.google.com/abc', '_blank', 'noopener');
    openHttps('https://files.example/r.pdf');
    expect(open).toHaveBeenLastCalledWith('https://files.example/r.pdf', '_blank');
  });
});

describe('the client screens open links only through it', () => {
  const SCREENS = [
    'components/features/account/sessionData.js',
    'components/features/account/UpcomingCard.jsx',
    'components/features/account/SessionDetails.jsx',
    'components/features/account/Receipts.jsx',
  ];
  it.each(SCREENS)('%s: no window.open of its own; the meeting link is checked where it is read', (file) => {
    const text = fs.readFileSync(path.join(__dirname, '../..', file), 'utf8');
    expect(text).toMatch(/from '@\/lib\/httpsLink'/);
    expect(text).not.toMatch(/window\.open\(/);
    // Every meeting-link read (google_meet_link …) is wrapped in httpsOnly(…).
    for (const line of text.split('\n').filter((l) => /google_meet_link/.test(l))) expect(line).toMatch(/httpsOnly\(/);
  });

  // 31 Dec: these draw UpcomingCard and NextSessionPill, and read the link through sessionData's meetOf.
  it.each(['MySessions', 'Account', 'NextSession'])('%s opens nothing itself and reads no meeting link of its own', (name) => {
    const text = fs.readFileSync(path.join(__dirname, '../../components/features/account', `${name}.jsx`), 'utf8');
    expect(text).not.toMatch(/window\.open\(/);
    expect(text).not.toMatch(/google_meet_link|google_meet_join_url|meeting_link/);
  });
});
