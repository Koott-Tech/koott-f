// Story 5.11, criterion 6: no person is written into the salary or receipt files again.
// The code is public, so the saved people come from koott-b only. This reads every file in src
// with "salary" or "receipt" in its path, and the browser tests that use the Receipts page.
// A failure names the file and the line, never what stands there.
import fs from 'node:fs';
import path from 'node:path';

const ROOT = path.resolve(__dirname, '../../..');
const SELF = path.relative(ROOT, __filename);

const EMAIL = /[A-Z0-9._%+-]+@([A-Z0-9-]+(?:\.[A-Z0-9-]+)+)/gi;
/** A field that says who somebody is, with words in it: `name: 'Somebody'`, `"employeeId": "X1"`, name = 'Somebody'. A component's name="icon" is none. */
const PERSON = /(?<![\w-])["']?(?:employeeName|employee_name|employeeId|employee_id|employeeContact|recipientEmail|email|name|fullName|full_name)["']?(?:\s*:\s*|\s=\s)(["'`])(?!\1)(?:(?!\1).)*[^\W_](?:(?!\1).)*\1/;
/** An employee id of Koott's own: KT and a number. */
const STAFF_ID = /\bKT\d+\b/i;
const isTest = (file) => /(^|\/)(__tests__|e2e)\//.test(file);

/** The lines of `text` that hold an address or a person that may not be there. */
function found(file, text) {
  const domains = ['example.com', 'koott.in', ...(file.startsWith('e2e/') ? ['e2e.test'] : [])];
  return text.split('\n').flatMap((line, i) => {
    const address = [...line.matchAll(EMAIL)].some(([, domain]) => !domains.includes(domain.toLowerCase()));
    // Tests have made-up people, whose ids start with T-.
    const person = STAFF_ID.test(line) || (isTest(file) ? /employee_?id["']?\s*:\s*["'`](?!\s*T-|["'`])/i.test(line) : PERSON.test(line));
    return [...(address ? [`${file}:${i + 1} an address`] : []), ...(person ? [`${file}:${i + 1} a person`] : [])];
  });
}

function files(dir) {
  return fs.readdirSync(path.join(ROOT, dir), { withFileTypes: true }).flatMap((e) => {
    const file = `${dir}/${e.name}`;
    if (e.isDirectory()) return files(file);
    return /\.(jsx?|tsx?|mjs|cjs|json|snap)$/.test(e.name) ? [file] : [];
  });
}
const WATCHED = [
  ...files('src').filter((f) => /salar|receipt|payslip/i.test(f) && f !== SELF),
  'e2e/finance-daily-calls.spec.mjs', 'e2e/admin-daily-tools.spec.mjs', 'e2e/support/staffDailyData.mjs',
];

test('no salary or receipt file holds a person, or an address outside example.com and Koott\'s own', () => {
  expect(WATCHED).toEqual(expect.arrayContaining([
    'src/lib/salaryCertificate.js', 'src/lib/salaryCertificatePdf.js', 'src/lib/payoutReceipt.js', 'src/lib/receiptDrafts.js',
    'src/app/finance/receipts/page.js', 'src/components/finance/receipts/SalaryCertificateForm.jsx', 'src/components/finance/receipts/PayoutReceiptForm.jsx',
  ]));
  expect(WATCHED.flatMap((f) => found(f, fs.readFileSync(path.join(ROOT, f), 'utf8')))).toEqual([]);
});

test('it does find one that is added', () => {
  const code = 'src/lib/salaryCertificate.js';
  const inTest = 'src/lib/__tests__/salaryCertificate.test.js';
  [
    "  { employeeId: 'T-001', designation: 'Care manager' },",
    "  { name: 'Asha Varma' },",
    '  { "name": "Asha Varma" },',
    "  employeeName: 'Asha Varma',",
    "const name = 'Asha Varma';",
    "  ['KT0', 'Asha Varma'],",
  ].forEach((line) => expect(found(code, line)).toEqual([`${code}:1 a person`]));
  expect(found(code, "['asha', 'asha@another.example']")).toEqual([`${code}:1 an address`]);
  expect(found(inTest, "{ email: 'asha@another.example' }")).toEqual([`${inTest}:1 an address`]);
  expect(found(inTest, "{ employeeId: 'X100' }")).toEqual([`${inTest}:1 a person`]);
  expect(found(code, "{ name: '', email: employee.email || '', employeeId: '' } // finance@koott.in")).toEqual([]);
  expect(found(inTest, "{ employeeId: 'T-001', name: 'Asha Varma', email: 'asha@example.com' }")).toEqual([]);
});

test('the sample certificate at its old address is the empty form', () => {
  const pdf = (name) => fs.readFileSync(path.join(ROOT, 'public', name));
  expect(pdf('Salary Certificate demo.pdf').equals(pdf('Salary Certificate.pdf'))).toBe(true);
});
