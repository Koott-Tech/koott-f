/** @jest-environment node */
// Story 10.2, requirement 11 (SF-16, AD-21): no log line carries any part of a
// token. AuthContext used to log `tokenPreview: token.substring(0, 20)`. This scans
// every source file under src/ and fails on `tokenPreview` anywhere, and on a log call
// (console.*, a logger, captureException) whose arguments take a piece of something
// token-like (token, jwt, authorization, bearer, session cookie) with
// substring / substr / slice, or log the token itself.
import fs from 'node:fs';
import path from 'node:path';

const SRC = path.join(__dirname, '../../..');
const FILE = /\.(js|jsx|ts|tsx|mjs|cjs)$/;

function sourceFiles(dir) {
  const out = [];
  for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
    const full = path.join(dir, entry.name);
    if (entry.isDirectory()) {
      if (entry.name === '__tests__' || entry.name === 'node_modules') continue;
      out.push(...sourceFiles(full));
    } else if (FILE.test(entry.name)) out.push(full);
  }
  return out;
}

const LOG_CALL = /\b(?:console\.(?:log|info|warn|error|debug|trace)|logger\.(?:trace|debug|info|warn|error|fatal)|getLogger\(\)\.(?:trace|debug|info|warn|error|fatal)|captureException)\s*\(/g;
const TOKENISH = String.raw`(?:\w*token\w*|\w*jwt\w*|authorization|bearer\w*|koott_session|sessionCookie)`;
const PIECE = new RegExp(String.raw`${TOKENISH}\??\.(?:substring|substr|slice)\s*\(`, 'i');
const WHOLE = new RegExp(String.raw`(?:[:,(]\s*|\$\{\s*)(?:\w+\??\.)*(?:token|accessToken|authToken|jwt|access_token|refresh_token)\s*(?:[,)}]|$)`, 'i');

/** The text inside the parentheses of the call that starts at `open` (the index of "("). */
function callArgs(text, open) {
  let depth = 0;
  for (let i = open; i < text.length; i += 1) {
    if (text[i] === '(') depth += 1;
    else if (text[i] === ')') {
      depth -= 1;
      if (depth === 0) return text.slice(open + 1, i);
    }
  }
  return text.slice(open + 1);
}

/** Problems in one file's text: [{ line, why }]. */
function tokenLogProblems(text) {
  const problems = [];
  const lineOf = (i) => text.slice(0, i).split('\n').length;
  for (const m of text.matchAll(/tokenPreview/g)) problems.push({ line: lineOf(m.index), why: 'tokenPreview' });
  for (const m of text.matchAll(LOG_CALL)) {
    const args = callArgs(text, m.index + m[0].length - 1);
    if (PIECE.test(args)) problems.push({ line: lineOf(m.index), why: 'a piece of a token in a log call' });
    else if (WHOLE.test(args)) problems.push({ line: lineOf(m.index), why: 'a token in a log call' });
  }
  return problems;
}

describe('no token in a log line (story 10.2, requirement 11)', () => {
  it('the check catches what it is for', () => {
    expect(tokenLogProblems("console.log('x', { tokenPreview: t.substring(0, 20) })")).not.toEqual([]);
    expect(tokenLogProblems("console.log('auth', storedAuth?.token?.substring(0, 20) + '...')")).not.toEqual([]);
    expect(tokenLogProblems('logger.info({ head: authorization.slice(0, 12) }, "auth")')).not.toEqual([]);
    expect(tokenLogProblems("console.warn('token', token)")).not.toEqual([]);
    expect(tokenLogProblems('console.log(`got ${accessToken}`)')).not.toEqual([]);
    // Fine: whether there is one, and unrelated words.
    expect(tokenLogProblems("console.log('stored', { hasToken: !!token })")).toEqual([]);
    expect(tokenLogProblems("console.error('Token verification failed', error.message)")).toEqual([]);
  });

  it('nothing under src/ logs a token or any part of one', () => {
    const found = [];
    for (const file of sourceFiles(SRC)) {
      const text = fs.readFileSync(file, 'utf8');
      for (const p of tokenLogProblems(text)) found.push(`${path.relative(SRC, file)}:${p.line} ${p.why}`);
    }
    expect(found).toEqual([]);
  });
});
