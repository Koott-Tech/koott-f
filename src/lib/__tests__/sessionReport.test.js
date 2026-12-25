// Story 5.2: the headings of a completed session's report: koott-b joins by the
// same ones, so their wording and the pattern are pinned here. All texts are made up.
import { buildReport, readReport } from '@/lib/sessionReport';

const PARTS = {
  message_to_therapists: 'Sleep diary helps.\n--- Homework ---\nBreathing',
  message_to_operations: 'Book the next one.\n\nIn the evening',
  client_opening_statement: 'I cannot sleep',
  attachments: [{ filename: 'plan.pdf', url: '/files/plan.pdf' }, { filename: 'notes [2].pdf', url: 'https://files.example.test/2' }],
};
const WHOLE = [
  'Sleep diary helps.\n--- Homework ---\nBreathing',
  '--- Message to Operations ---\nBook the next one.\n\nIn the evening',
  '--- Client Opening Statement ---\nI cannot sleep',
  '--- Operation Attachments ---\n- [plan.pdf]: /files/plan.pdf\n- [notes [2].pdf]: https://files.example.test/2',
].join('\n\n');

test('the headings, letter for letter, in their order', () => {
  expect(buildReport(PARTS)).toBe(WHOLE);
  expect(buildReport({ message_to_operations: 'x' })).toBe('--- Message to Operations ---\nx');
  expect(buildReport({ message_to_therapists: '', attachments: [] })).toBe('');
});

test('what is written is read back, whole, also with dashes in a text', () => {
  expect(readReport(WHOLE)).toEqual(PARTS);
  expect(readReport(null)).toEqual({ message_to_therapists: '', message_to_operations: '', client_opening_statement: '', attachments: [] });
});

test('a report typed by hand is read by its other spellings, and old notes without "--- Report ---"', () => {
  expect(readReport('--- Report ---\na\r\n— MESSAGE TO OPERATION: —\r\nb\n--Client  opening statement--\nc\n--- operations attachment ---\n- [d]: /d')).toEqual({
    message_to_therapists: 'a', message_to_operations: 'b', client_opening_statement: 'c', attachments: [{ filename: 'd', url: '/d' }],
  });
});

test('a heading that stands twice: both texts are shown', () => {
  expect(readReport('--- Message to Operations ---\na\n--- Message to Operations ---\nb').message_to_operations).toBe('a\n\nb');
});

describe('where the team’s part starts', () => {
  const message = (text) => readReport(text).message_to_therapists;
  test.each([
    'a\n\n--- Message to Operations ---\nx', 'a\r\n--- Client Opening Statement ---\r\nx', 'a --- Operation Attachments --- x', 'a\n--- message to operations ---\nx',
    'a\n---Message to Operations---\nx', 'a\n---  Message  to  Operations  ---\nx', 'a\n--- Message to Operation ---\nx', 'a\n— Message to Operations —\nx',
    'a\n–– CLIENT OPENING STATEMENT ––\r\nx', 'a\n-- Operation attachment --\nx', 'a\n\u00a0--- Message to Operations: ---\nx',
    // Dashes a phone or a word processor makes of typed ones, and spaces that are no plain space.
    'a\n\u2014- Message to Operations -\u2014\nx', 'a\n\u2015 Message to Operations \u2015\nx', 'a\n\u2212\u2212 Message to Operations \u2212\u2212\nx',
    'a\n\u2010\u2010\u2011 Client Opening Statement \u2010\u2010\nx', 'a\n---\u202fMessage\u2009to\u2002Operations\u200b---\nx', 'a\n\ufeff--- Operation\u3000Attachments ---\nx',
  ])('at %j', (text) => expect(message(text)).toBe('a'));

  test.each([
    'a\n--- Homework ---\nb', 'a\nmessage to operations: b', 'a\n--- Message to parents ---\nb', 'a -- message to operations -- b',
    'a\n- Message to operations -\nb', 'a\n---\nMessage to Operations\n---', '',
  ])('not at %j', (text) => expect(message(text)).toBe(text));

  test('a report for the team alone leaves nothing', () => expect(message('--- Message to Operations ---\nx')).toBe(''));

  test('very long dashes and spaces take no noticeable time', () => {
    const start = Date.now();
    message('-'.repeat(200000));
    message(`\n${'\u2014-'.repeat(100000)}`);
    message(`\n${'\u200b'.repeat(200000)}--`);
    message(('--- message to' + ' '.repeat(50000)).repeat(3));
    message('--- message to operations' + ' '.repeat(200000) + 'x');
    expect(Date.now() - start).toBeLessThan(1000);
  });
});

test.each([
  ['one line of an attachment', `--- Operation Attachments ---\n-[${']:x'.repeat(100000)}\u2028y`],
  ['one heading again and again', '--- Message to Operations ---\na\n'.repeat(100000)],
])('a very long report takes no noticeable time: %s', (what, text) => {
  const start = Date.now();
  readReport(text);
  expect(Date.now() - start).toBeLessThan(1000);
});
