// Story 5.11, criterion 6: no person is written into the salary or receipt files again.
// The code is public, so the saved people come from koott-b only. This reads every file in src
// with "salary" or "receipt" in its path, and the browser tests that use the Receipts page.
// A failure names the file and the line, never what stands there.
import fs from 'node:fs';
import path from 'node:path';
import ts from 'typescript';

const ROOT = path.resolve(__dirname, '../../..');
const SELF = path.relative(ROOT, __filename);

/** An address, its @ also written as a web address, a page or a script writes it. */
const EMAIL = /[A-Z0-9._%+-]+(?:@|%40|&#64;|&#x40;|\\u0040|\\x40)([A-Z0-9-]+(?:\.[A-Z0-9-]+)+)/gi;
/** An employee id of Koott's own: KT and a number. */
const STAFF_ID = /\bKT\d+\b/gi;
/** In a test: an employee id that is not a made-up one (T-...). */
const TEST_ID = /employee_?id["']?\s*[:=]\s*["'`](?!\s*T-|["'`])/gi;
/** What a field or constant is called that says who somebody is: name, employeeName, DEFAULT_NAME, employeeId, recipientEmail. */
const WHO = /(?:^|_|[a-z])(?:name|names|employee_?ids?|emails?|contact|recipient|person|people|staff)$/i;
const NOT_WHO = /(?:class|file|field|font|template)_?names?$/i;
/** Words that start with a capital, as a name or a job does. */
const TITLE = /^\p{Lu}[\p{L}.'’-]*(?: \p{Lu}[\p{L}.'’-]*){0,4}$/u;
/** The words like that which the pages and the PDFs do use. Nobody's name belongs here. */
const KNOWN = new Set([
  'Back', 'Basic Pay', 'Close', 'Consultant Psychologist', 'Couple First Session', 'Couple Follow Up', 'Doctor', 'Download PDF',
  'Downloaded', 'Email', 'Employees State Insurance', 'Everyone', 'House Rent Allowance', 'Individual First Session',
  'Individual Follow Up', 'KSC', 'KTP', 'Name', 'Others', 'Overtime Pay', 'PF Contribution', 'Package First Session',
  'Package Follow Up', 'Performance Incentive', 'Print', 'Receipt-', 'Role', 'Salary Advance Recovery', 'Salary Certificate',
  'Save', 'Save Draft', 'Save Employee', 'Saved', 'Saving...', 'Special Allowance', 'Statutory Bonus', 'T', 'Teams', 'Therapists',
  'Travel Allowance', 'Unpaid Leave Deduction', 'Variable Pay', 'Voluntary Provident Fund', 'receipt',
]);
const DATA_FILE = /(?:^|\/)data(?:\/|$)|\.(?:json|csv|ya?ml|xlsx?)$/i;

const isTest = (file) => /(^|\/)(__tests__|e2e)\//.test(file);
const isText = (n) => ts.isStringLiteral(n) || ts.isNoSubstitutionTemplateLiteral(n);
const isFallback = (n) => ts.isBinaryExpression(n) && [ts.SyntaxKind.BarBarToken, ts.SyntaxKind.QuestionQuestionToken].includes(n.operatorToken.kind);
const unwrap = (n) => (n && (ts.isParenthesizedExpression(n) || ts.isAsExpression(n)) ? unwrap(n.expression) : n);

/** The texts an expression can give: itself, and what stands behind ||, ?? and ?:. */
function textsOf(node) {
  const n = unwrap(node);
  if (!n) return [];
  if (isText(n)) return [n];
  if (ts.isTemplateExpression(n)) return n.head.text.trim() ? [n.head] : [];
  if (isFallback(n)) return [...textsOf(n.left), ...textsOf(n.right)];
  if (ts.isConditionalExpression(n)) return [...textsOf(n.whenTrue), ...textsOf(n.whenFalse)];
  if (ts.isArrayLiteralExpression(n)) return n.elements.flatMap(textsOf);
  return [];
}

/** The places in a file of code where a person, or an import of a data file, is written. */
function inCode(file, text) {
  const source = ts.createSourceFile(file, file.endsWith('.json') ? `(${text})` : text, ts.ScriptTarget.Latest, true, ts.ScriptKind.JSX);
  const people = new Set();
  const data = new Set();
  const lineOf = (n) => source.getLineAndCharacterOfPosition(n.getStart(source)).line + 1;
  const flag = (n) => { if (!KNOWN.has(n.text)) people.add(lineOf(n)); };
  const titled = (n) => TITLE.test(n.text.trim());
  const visit = (n) => {
    // `name: '...'`, `const NAME = '...'`, `x.name = '...'`, `{ name = '...' }`, `(name = '...') =>`
    const [key, value] = ts.isPropertyAssignment(n) || ts.isVariableDeclaration(n) || ts.isParameter(n) || ts.isBindingElement(n) || ts.isPropertyDeclaration(n)
      ? [n.name, n.initializer]
      : ts.isBinaryExpression(n) && n.operatorToken.kind === ts.SyntaxKind.EqualsToken ? [n.left, n.right] : [];
    if (key && value) {
      const called = key.name?.text ?? key.argumentExpression?.text ?? key.text ?? '';
      if (WHO.test(called) && !NOT_WHO.test(called)) textsOf(value).filter((t) => /[\p{L}\p{N}]/u.test(t.text)).forEach(flag);
      if (key.kind !== ts.SyntaxKind.Identifier && isText(key) && titled(key)) flag(key); // { 'Somebody': ... }
    }
    if (ts.isArrayLiteralExpression(n) || isFallback(n) || ts.isConditionalExpression(n)) textsOf(n).filter(titled).forEach(flag);
    if (ts.isCallExpression(n) || ts.isNewExpression(n)) (n.arguments || []).flatMap(textsOf).filter(titled).forEach(flag);
    if (isText(n) && DATA_FILE.test(n.text)) data.add(lineOf(n)); // import, require, import() or fetch
    ts.forEachChild(n, visit);
  };
  visit(source);
  return { people, data };
}

/** The lines of `text` that hold an address, a person or a data file that may not be there. */
function found(file, text) {
  const domains = ['example.com', 'koott.in', ...(file.startsWith('e2e/') ? ['e2e.test'] : [])];
  const lines = (matches) => matches.map((m) => text.slice(0, m.index).split('\n').length);
  const address = lines([...text.matchAll(EMAIL)].filter(([, domain]) => !domains.includes(domain.toLowerCase())));
  const code = isTest(file) ? { people: lines([...text.matchAll(TEST_ID)]), data: [] } : inCode(file, text);
  const person = [...lines([...text.matchAll(STAFF_ID)]), ...code.people];
  return [['an address', address], ['a person', person], ['a data file', code.data]]
    .flatMap(([what, at]) => [...new Set(at)].sort((x, y) => x - y).map((line) => `${file}:${line} ${what}`));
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
  const person = [
    "const list = [{ employeeId: 'T-001', designation: 'Care manager' }];",
    "const list = [{ name: 'Asha Varma' }];",
    'const list = [{ "name": "Asha Varma" }];',
    "const start = { employeeName: 'asha' };",
    "const name = 'Asha Varma';",
    "const list = [['KT0', 'Asha Varma']];",
    "const list = [['Asha Varma', 'Care Manager']];",
    "const list = [['Asha', 'Accountant']];",
    "const start = { person: saved || 'Asha Varma' };",
    "const shown = saved?.name || 'Asha Varma';",
    "const shown = saved?.name ?? ('Asha');",
    "const shown = saved ? saved.name : 'Asha Varma';",
    "const start = { doctorName: 'Asha Varma' };",
    "const DEFAULT_NAME = 'Asha Varma';",
    "form.accountHolderName = 'Asha Varma';",
    "const start = ({ staffName = 'Asha' }) => staffName;",
    "const jobs = { 'Asha Varma': 1 };",
    "people.set('Asha Varma', 1);",
    'const start = { employeeName: `Asha ${last}` };',
  ];
  person.forEach((line) => expect([line, found(code, line)]).toEqual([line, [`${code}:1 a person`]]));
  expect(found(code, "const start = {\n  employeeName:\n    'Asha Varma',\n};")).toEqual([`${code}:3 a person`]);
  expect(found('src/lib/salary.json', '[\n  { "name": "Asha Varma" }\n]')).toEqual(['src/lib/salary.json:2 a person']);
  ['asha@another.example', 'asha%40another.example', 'asha\\u0040another.example'].forEach((address) => {
    expect(found(code, `const to = 'mailto:${address}';`)).toEqual([`${code}:1 an address`]);
    expect(found(inTest, `{ email: '${address}' }`)).toEqual([`${inTest}:1 an address`]);
  });
  [
    "import people from '@/data/people';", "import { people } from '../../data/people.js';", "export * from '@/data';",
    "import people from './people.json';", "const people = require('@/data/people');", "const people = import('@/data/people');", "fetch('/people.csv');",
  ].forEach((line) => expect([line, found(code, line)]).toEqual([line, [`${code}:1 a data file`]]));
  expect(found(inTest, "{ employeeId: 'X100' }")).toEqual([`${inTest}:1 a person`]);
  expect(found(inTest, "{\n  employeeId:\n    'X100' }")).toEqual([`${inTest}:2 a person`]);

  expect(found(code, "const start = { name: '', email: employee.email || '', employeeId: '', to: 'finance%40koott.in' }; // finance@koott.in")).toEqual([]);
  expect(found(inTest, "{ employeeId: 'T-001', name: 'Asha Varma', email: 'asha@example.com' }")).toEqual([]);
});

test('no other file of the site holds an employee id either', () => {
  const others = files('src').filter((f) => !isTest(f));
  expect(others.length).toBeGreaterThan(500);
  const OWN_ID = /employee_?id["']?\s*[:=]\s*["'`]\w/i;
  expect(others.filter((f) => {
    const text = fs.readFileSync(path.join(ROOT, f), 'utf8');
    return text.search(STAFF_ID) >= 0 || OWN_ID.test(text);
  })).toEqual([]);
});

test('the sample certificate at its old address is the empty form', () => {
  const pdf = (name) => fs.readFileSync(path.join(ROOT, 'public', name));
  expect(pdf('Salary Certificate demo.pdf').equals(pdf('Salary Certificate.pdf'))).toBe(true);
});
