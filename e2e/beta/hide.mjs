// Nothing secret in what a run prints. Playwright repeats typed values and whole addresses in the log
// of a failed step, so every line passes here on its way out: known secrets in each form they
// travel in, and by shape what is made during the run (cookies, tokens, signed links).
import fs from 'node:fs';

const HIDDEN = '[hidden]';
const COLOUR = '(?:\\u001b\\[[0-9;]*m)*'; // Playwright colours single letters of a comparison
const literal = (text) => [...text].map((c) => c.replace(/[\\^$.*+?()[\]{}|/-]/g, '\\$&')).join(COLOUR);

const SHAPES = [
  // What stands behind ? or # in an address: signatures, codes, Razorpay's answer.
  [/((?:https?|wss?):\/\/[^\s"'`<>?#]*)[?#][^\s"'`<>)\]]+/g, `$1?${HIDDEN}`],
  [/\b(https?:\/\/)[^\s/"'`<>@]+@/g, `$1${HIDDEN}@`],
  [/((?:x-amz-[a-z-]+|razorpay_signature|signature|token|access_token|refresh_token)["']?\s*[=:]\s*["']?)[^\s"'&,;}<]+/gi, `$1${HIDDEN}`],
  [/\b(koott_[a-z_]*|__Host-[\w-]+)=[^\s;"',]+/g, `$1=${HIDDEN}`],
  [/(name["']?\s*:\s*["'](?:koott_|__Host-)[\w-]*["']\s*,\s*["']?value["']?\s*:\s*["'])[^"']+/g, `$1${HIDDEN}`],
  [/((?:set-)?cookie["']?\s*:\s*["']?)[^\n"']+/gi, `$1${HIDDEN}`],
  [/((?:authorization["']?\s*:\s*["']?)?\b(?:Basic|Bearer)\s+)[A-Za-z0-9._~+/=-]{8,}/gi, `$1${HIDDEN}`],
  [/\beyJ[\w-]+\.[\w-]+(?:\.[\w-]*)?/g, HIDDEN],
];

/** Each way a secret can stand in a line. `names`: whom it is sent with as a Basic password. */
export function formsOf(secret, names = ['test']) {
  const json = JSON.stringify(secret).slice(1, -1);
  const base64 = [secret, ...names.map((n) => `${n}:${secret}`)].map((t) => Buffer.from(t).toString('base64'));
  return [...new Set([secret, json, JSON.stringify(json).slice(1, -1), encodeURIComponent(secret), new URLSearchParams({ a: secret }).toString().slice(2),
    encodeURIComponent(secret).replace(/%../g, (c) => c.toLowerCase()), secret.replace(/&/g, '&amp;').replace(/</g, '&lt;'),
    secret.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;'), secret.replace(/'/g, "\\'"), ...base64, ...base64.map((t) => t.replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, ''))])];
}

export function hider(secrets) {
  const forms = secrets.filter(Boolean).flatMap((s) => formsOf(s)).sort((a, b) => b.length - a.length);
  const known = forms.length ? new RegExp(forms.map(literal).join('|'), 'g') : null;
  return (text) => SHAPES.reduce((t, [shape, instead]) => t.replace(shape, instead), known ? text.replace(known, HIDDEN) : text);
}

/** Puts `hide` in front of both ways out of this process. Playwright loads its settings in each process. */
export function hideOutput(hide, streams = [process.stdout, process.stderr]) {
  for (const stream of streams) {
    if (stream.hidesSecrets) continue;
    const write = stream.write.bind(stream);
    stream.write = (chunk, ...rest) => write(hide(typeof chunk === 'string' ? chunk : Buffer.from(chunk).toString('utf8')), ...rest);
    stream.hidesSecrets = true;
  }
}

/**
 * Playwright also writes each failure, with that same log, to error-context.md, and has no switch for
 * it. What this process writes as text into a file goes through `hide` as well.
 */
export function hideInFiles(hide, promises = fs.promises) {
  if (promises.writeFile.hidesSecrets) return;
  const write = promises.writeFile;
  promises.writeFile = (file, data, ...rest) => write.call(promises, file, typeof data === 'string' ? hide(data) : data, ...rest);
  promises.writeFile.hidesSecrets = true;
}
