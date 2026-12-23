/** @jest-environment node */
// Story 10.6 (requirements 2, 3; SF-01, AD-11): the Google sign-in hand-off is one
// same-origin BroadcastChannel named in lib/googleSignInChannel, keyed by a random
// attempt id; nothing in the sign-in path reads the opener window or its parent.
import fs from 'node:fs';
import path from 'node:path';
import {
  GOOGLE_SIGN_IN_CHANNEL,
  GOOGLE_SIGN_IN_RESULT,
  announceSignInResult,
  canHandOff,
  isAttemptId,
  newAttemptId,
  readSignInResult,
} from '@/lib/googleSignInChannel';

const src = path.resolve(__dirname, '../..');

/** An in-memory BroadcastChannel: what one channel posts, the others with its name get. */
class FakeChannel {
  static open = new Set();
  static posted = [];
  constructor(name) {
    this.name = name;
    this.onmessage = null;
    FakeChannel.open.add(this);
  }
  postMessage(data) {
    FakeChannel.posted.push({ name: this.name, data: structuredClone(data) });
    for (const c of FakeChannel.open) if (c !== this && c.name === this.name) c.onmessage?.({ data: structuredClone(data) });
  }
  close() {
    FakeChannel.open.delete(this);
  }
}

const realChannel = globalThis.BroadcastChannel;
beforeEach(() => {
  FakeChannel.open.clear();
  FakeChannel.posted = [];
  globalThis.BroadcastChannel = FakeChannel;
});
afterAll(() => {
  globalThis.BroadcastChannel = realChannel;
});

const ATTEMPT = 'A1b2C3d4E5f6G7h8-_x';

describe('attempt ids', () => {
  it('a new one is 32 url-safe characters and differs each time', () => {
    const ids = new Set(Array.from({ length: 50 }, newAttemptId));
    expect(ids.size).toBe(50);
    for (const id of ids) {
      expect(id).toMatch(/^[A-Za-z0-9_-]{32}$/);
      expect(isAttemptId(id)).toBe(true);
    }
  });

  it.each([
    ['16 characters', 'a'.repeat(16), true],
    ['64 characters', 'Z'.repeat(64), true],
    ['15 characters', 'a'.repeat(15), false],
    ['65 characters', 'a'.repeat(65), false],
    ['a dot', `${'a'.repeat(16)}.`, false],
    ['a space', `${'a'.repeat(16)} b`, false],
    ['a slash', `${'a'.repeat(16)}/`, false],
    ['empty', '', false],
    ['null', null, false],
    ['a number', 12345678901234567, false],
  ])('%s → %s', (_name, value, ok) => {
    expect(isAttemptId(value)).toBe(ok);
  });
});

describe('announceSignInResult', () => {
  it('posts one { type, attempt, success, payload } on the one channel, then closes its channel', () => {
    expect(announceSignInResult(ATTEMPT, true, { user: { id: 'u1' }, returnUrl: '/account' })).toBe(true);
    expect(FakeChannel.posted).toEqual([{
      name: GOOGLE_SIGN_IN_CHANNEL,
      data: { type: GOOGLE_SIGN_IN_RESULT, attempt: ATTEMPT, success: true, payload: { user: { id: 'u1' }, returnUrl: '/account' } },
    }]);
    expect(FakeChannel.open.size).toBe(0);
  });

  it('sends nothing for a bad attempt id', () => {
    expect(announceSignInResult('short', true, {})).toBe(false);
    expect(announceSignInResult(undefined, false, {})).toBe(false);
    expect(FakeChannel.posted).toEqual([]);
  });

  it('sends nothing where the browser has no BroadcastChannel', () => {
    delete globalThis.BroadcastChannel;
    expect(canHandOff()).toBe(false);
    expect(announceSignInResult(ATTEMPT, true, {})).toBe(false);
    expect(FakeChannel.posted).toEqual([]);
  });
});

describe('readSignInResult', () => {
  const msg = (over = {}) => ({ type: GOOGLE_SIGN_IN_RESULT, attempt: ATTEMPT, success: true, payload: { returnUrl: '/' }, ...over });

  it('answers its own attempt', () => {
    expect(readSignInResult(msg(), ATTEMPT)).toEqual({ success: true, payload: { returnUrl: '/' } });
    expect(readSignInResult(msg({ success: false, payload: { error: 'x' } }), ATTEMPT)).toEqual({ success: false, payload: { error: 'x' } });
  });

  it.each([
    ['another attempt id', msg({ attempt: 'B'.repeat(20) })],
    ['no attempt id', msg({ attempt: undefined })],
    ['a type it does not know', msg({ type: 'supabase:auth-result' })],
    ['no data', null],
    ['a string', 'signed-in'],
  ])('ignores %s', (_name, data) => {
    expect(readSignInResult(data, ATTEMPT)).toBeNull();
  });

  it('a truthy success that is not true is a failure', () => {
    expect(readSignInResult(msg({ success: 'yes' }), ATTEMPT).success).toBe(false);
  });

  it('a page with no valid attempt of its own acts on nothing', () => {
    expect(readSignInResult(msg({ attempt: undefined }), undefined)).toBeNull();
  });
});

describe('the sign-in path never reads the opener window', () => {
  const SIGN_IN_PATH = [
    'app/auth',
    'app/dev/google-sign-in',
    'components/features/login/GoogleSignIn.jsx',
    'components/features/login/AuthModal.jsx',
    'contexts/AuthContext.js',
    'lib/googleSignInChannel.js',
    'lib/googleReturn.js',
    'lib/api/auth.ts',
    'lib/api/googleDirect.ts',
    'lib/api/session.ts',
    'lib/returnUrl.js',
  ];
  const CODE = /\.(m?[jt]sx?|cjs)$/;
  const files = (rel) => {
    const full = path.join(src, rel);
    if (!fs.statSync(full).isDirectory()) return [full];
    return fs.readdirSync(full, { withFileTypes: true }).flatMap((e) => {
      if (e.name === '__tests__') return [];
      const child = path.join(rel, e.name);
      return e.isDirectory() ? files(child) : CODE.test(e.name) ? [path.join(src, child)] : [];
    });
  };
  const all = SIGN_IN_PATH.flatMap(files);

  it('covers the callback and the button', () => {
    const rels = all.map((f) => path.relative(src, f).split(path.sep).join('/'));
    expect(rels).toEqual(expect.arrayContaining(['app/auth/callback/page.js', 'components/features/login/GoogleSignIn.jsx']));
  });

  it('no file reads .opener or window.parent', () => {
    const offenders = all.filter((f) => /\.\s*opener\b|\bwindow\s*\.\s*parent\b/.test(fs.readFileSync(f, 'utf8')));
    expect(offenders.map((f) => path.relative(src, f))).toEqual([]);
  });

  it('the callback posts only through the channel module (no postMessage, no postToOpener)', () => {
    const callback = fs.readFileSync(path.join(src, 'app/auth/callback/page.js'), 'utf8');
    expect(callback).not.toMatch(/postMessage|postToOpener/);
    expect(callback).toMatch(/announceSignInResult/);
  });

  it('GoogleSignIn no longer listens to window message events, nor closes the popup it handed to Google', () => {
    const button = fs.readFileSync(path.join(src, 'components/features/login/GoogleSignIn.jsx'), 'utf8');
    expect(button).not.toMatch(/addEventListener\(\s*['"]message['"]/);
    expect(button).not.toMatch(/popupRef/);
  });
});
