/** @jest-environment node */
import { formsOf, hideInFiles, hideOutput, hider } from '../hide.mjs';

const SECRET = 'a/b+c&d<e>"f\' g%$1.*';
const hide = hider([SECRET, undefined, '']);

test('a known secret in each form it travels in', () => {
  for (const form of formsOf(SECRET)) expect(hide(`before ${form} after`)).toBe('before [hidden] after');
});

test('also when Playwright colours its letters one by one', () => {
  const coloured = [...SECRET].map((c) => `\u001b[7m${c}\u001b[27m`).join('');
  expect(hide(`x ${coloured} y`)).not.toContain('a\u001b');
});

test.each([
  ['a signed link', 'navigating to "https://b.s3.ap-south-1.amazonaws.com/f.png?X-Amz-Signature=abc123&X-Amz-Date=1", waiting', 'abc123'],
  ['its signature alone', 'X-Amz-Signature=abc123', 'abc123'],
  ['a cookie header', '- cookie: koott_session=abc123; other=1', 'abc123'],
  ['the session cookie', 'koott_session=abc123', 'abc123'],
  ['the pass of the beta', '__Host-koott-beta=abc123', 'abc123'],
  ['a Basic password', '- authorization: Basic YWJjMTIzNDU2', 'YWJjMTIz'],
  ['a cookie as Playwright lists it', "{ name: 'koott_session', value: 'abc123', path: '/' }", 'abc123'],
  ['a token', 'got eyJhbGci.eyJzdWIi.abc123 back', 'abc123'],
  ['a name in an address', 'https://someone:abc123@beta.koott.in/', 'abc123'],
  ['a reset link', 'https://beta.koott.in/login#reset=abc123', 'abc123'],
  ["Razorpay's answer", '{"razorpay_signature":"abc123"}', 'abc123'],
])('by its shape: %s', (_name, line, secret) => {
  expect(hide(line)).not.toContain(secret);
  expect(hide(line)).toContain('[hidden]');
});

test('everything else stays readable', () => {
  const line = "TimeoutError: locator.click: waiting for getByRole('button', { name: 'Pay ₹1,500' }) at http://localhost:3970/book/asha-sample";
  expect(hide(line)).toBe(line);
});

test('it stands in front of a stream once, for text and bytes', () => {
  const out = [];
  const stream = { write: (chunk) => { out.push(String(chunk)); return true; } };
  hideOutput(hide, [stream]);
  hideOutput(() => 'twice', [stream]);
  expect(stream.write(`a ${SECRET}`)).toBe(true);
  stream.write(Buffer.from(`b ${SECRET}`));
  expect(out).toEqual(['a [hidden]', 'b [hidden]']);
});

test('it stands in front of the files too, once, and leaves bytes alone', async () => {
  const files = [];
  const promises = { writeFile: async (...given) => { files.push(given); } };
  hideInFiles(hide, promises);
  hideInFiles(() => 'twice', promises);
  await promises.writeFile('note.md', `a ${SECRET}`, 'utf8');
  const bytes = Buffer.from('x');
  await promises.writeFile('x.png', bytes);
  expect(files).toEqual([['note.md', 'a [hidden]', 'utf8'], ['x.png', bytes]]);
});
