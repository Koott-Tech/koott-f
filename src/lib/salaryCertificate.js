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
 * same name and different ids stay two), a later row filling in an earlier one
 * with the same key, and no entry without an id, email or name.
 */
export function salaryEmployeeList(saved) {
  const byKey = new Map();
  (Array.isArray(saved) ? saved : []).forEach(employee => {
    const key = salaryEmployeeKey(employee);
    if (!key) return;
    const existing = byKey.get(key) || {};
    byKey.set(key, {
      ...existing,
      ...employee,
      name: employee.name || existing.name || employee.email || '',
      email: employee.email || existing.email || '',
      employeeId: employee.employeeId || existing.employeeId || '',
      location: employee.location || existing.location || 'Calicut, India',
      designation: employee.designation || existing.designation || '',
    });
  });
  return [...byKey.values()];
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
