/**
 * Finance → Receipts, salary certificates: the earning and deduction rows, the
 * list of saved people, and what a new certificate starts with.
 *
 * No person is written in this file, or anywhere else in the site: it is public
 * code. The people come only from koott-b (GET /finance/settings/salary-employees,
 * for signed-in finance staff), and a new certificate starts with the person's
 * fields empty but for the usual place (story 5.11). noBuiltInPeople.test.js fails if one is added;
 * salaryCertificate.test.js covers the rest.
 */
import { payoutReceiptDateStr } from '@/lib/payoutReceipt';

export const SALARY_EARNING_LABELS = [
  'Basic Pay',
  'House Rent Allowance',
  'Special Allowance',
  'Travel Allowance',
  'Performance Incentive',
  'Overtime Pay',
  'Variable Pay',
  'Statutory Bonus',
];

export const SALARY_DEDUCTION_LABELS = [
  'PF Contribution',
  'Voluntary Provident Fund',
  'Employees State Insurance',
  'Tax Deducted at Source',
  'Salary Advance Recovery',
  'Unpaid Leave Deduction',
  'Others',
];

export const salaryEmployeeKey = (employee = {}) =>
  String(employee.employeeId || employee.email || employee.name || '').trim().toLowerCase();

/**
 * The saved people as the page lists them: one entry per key (two people with the
 * same name and different ids stay two), and no entry without an id, email or name.
 * Of two rows with the same key the later one counts whole: they can be two people
 * who were given one id, so nothing is filled in from the earlier one.
 */
export function salaryEmployeeList(saved) {
  const byKey = new Map();
  (Array.isArray(saved) ? saved : []).forEach(employee => {
    const key = salaryEmployeeKey(employee);
    if (!key) return;
    byKey.set(key, {
      ...employee,
      name: employee.name || employee.email || '',
      email: employee.email || '',
      employeeId: employee.employeeId || '',
      location: employee.location || 'Calicut, India',
      designation: employee.designation || '',
    });
  });
  return [...byKey.values()];
}

/** The list with this person first, in place of any entry with the same key. */
export function withSalaryEmployee(list, employee) {
  const key = salaryEmployeeKey(employee);
  return salaryEmployeeList([employee, ...list.filter(item => salaryEmployeeKey(item) !== key)]);
}

export const createDefaultSalaryCertificateData = () => ({
  payslipId: '',
  salaryDateRaw: new Date().toISOString().split('T')[0],
  salaryDate: payoutReceiptDateStr(),
  salaryPeriod: new Date().toLocaleDateString('en-IN', { month: 'short', year: 'numeric' }),
  employeeName: '',
  employeeLocation: 'Calicut, India',
  employeeId: '',
  employeeContact: '',
  designation: '',
  workingDays: '26',
  paymentMode: 'Bank Transfer',
  recipientEmail: '',
  earnings: SALARY_EARNING_LABELS.map(label => ({
    label,
    amount: '0',
  })),
  deductions: SALARY_DEDUCTION_LABELS.map(label => ({ label, amount: '0' })),
});
