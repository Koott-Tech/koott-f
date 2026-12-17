/**
 * Finance → Receipts, salary certificates: the earning and deduction rows, the
 * built-in employee list, merging it with the employees saved in the database,
 * and a new certificate's defaults. Moved here unchanged from
 * src/app/finance/receipts/page.js (story 16.2: the page is split so no file is
 * over 800 lines); salaryCertificate.test.js covers them.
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

export const DEFAULT_SALARY_EMPLOYEES = [
  { employeeId: 'KT001', name: 'ATHULYA O', designation: 'CARE MANAGER / PSYCHOLOGIST', email: 'koott.athulya@gmail.com' },
  { employeeId: 'KT002', name: 'JISHNULAL M', designation: 'TEAM MARKETING', email: 'Jishnulal954@gmail.com' },
  { employeeId: 'KT003', name: 'DR. ASWATHI PR', designation: 'CHIEF PSYCHOLOGIST', email: 'dr.aswathi.raman.koott@gmail.com' },
  { employeeId: 'KT004', name: 'IRENE CHERIAN', designation: 'CONSULTANT PSYCHOLOGIST', email: 'irene.Koott@gmail.com' },
  { employeeId: 'KT005', name: 'SHUHAIMA KATTI', designation: 'CONSULTANT PSYCHOLOGIST', email: 'shuhaima.koott@gmail.com' },
  { employeeId: 'KT006', name: 'SHINAS KD', designation: 'MARKETING TEAM', email: 'Shinaschungam@mail.com' },
  { employeeId: 'KT007', name: 'FAISAL VP', designation: 'CEO / FOUNDER', email: 'faisal@koott.in' },
  { employeeId: 'KT008', name: 'LIANA SAMEER', designation: 'CONSULTANT PSYCHOLOGIST', email: 'liana.koott@gmail.com' },
  { employeeId: 'KT009', name: 'ABHISHEK R', designation: 'DEVELOPER TEAM', email: 'abhishekravi063@gmail.com' },
  { employeeId: 'KT0010', name: 'SIMSARUL HAQUE', designation: 'GROUP ACCOUNTANT', email: 'simsar280108@gmail.com' },
  { employeeId: 'KT0011', name: 'SREERAG BABU', designation: 'CONSULTANT PSYCHOLOGIST', email: 'sreerag.koott@gmail.com' },
  { employeeId: 'KT0012', name: 'AISWARYA', designation: 'TEAM MARKETING', email: 'aiswaryasanthosh801@gamil.com' },
  { employeeId: 'KT0013', name: 'SREEDEVI V V', designation: 'TEAM OPERATION', email: 'Sreedevi.koott@gmail.com' },
  { employeeId: 'KT0014', name: 'RAHNAS FATHIMA', designation: 'TEAM OPERATION', email: 'rahnaskoott@gmail.com' },
  { employeeId: 'KT0015', name: 'SREELAKSHMI N', designation: 'CONSULTANT PSYCHOLOGIST', email: 'sreelakshmi.koott@gmail.com' },
  { employeeId: 'KT0016', name: 'SIKHA K', designation: 'TEAM OPERATION', email: 'sikha.koott@gmail.com' },
].map(employee => ({
  ...employee,
  email: employee.email || '',
  location: 'Calicut, India',
}));

export const salaryEmployeeKey = (employee = {}) =>
  String(employee.employeeId || employee.email || employee.name || '').trim().toLowerCase();

export function mergeSalaryEmployees(saved = []) {
  const merged = new Map();
  [...DEFAULT_SALARY_EMPLOYEES, ...(Array.isArray(saved) ? saved : [])].forEach(employee => {
    const key = salaryEmployeeKey(employee);
    if (!key) return;
    const existing = merged.get(key) || {};
    merged.set(key, {
      ...existing,
      ...employee,
      name: employee.name || existing.name || employee.email || '',
      email: employee.email || existing.email || '',
      employeeId: employee.employeeId || existing.employeeId || '',
      location: employee.location || existing.location || 'Calicut, India',
      designation: employee.designation || existing.designation || '',
    });
  });
  return [...merged.values()];
}

export const createDefaultSalaryCertificateData = () => ({
  payslipId: '',
  salaryDateRaw: new Date().toISOString().split('T')[0],
  salaryDate: payoutReceiptDateStr(),
  salaryPeriod: new Date().toLocaleDateString('en-IN', { month: 'short', year: 'numeric' }),
  employeeName: 'Demo Developer',
  employeeLocation: 'Calicut, India',
  employeeId: 'OPS01',
  employeeContact: 'developer@koott.in',
  designation: 'Developer',
  workingDays: '26',
  paymentMode: 'Bank Transfer',
  recipientEmail: 'developer@koott.in',
  earnings: SALARY_EARNING_LABELS.map((label, idx) => ({
    label,
    amount: idx === 0 ? '30000' : '0',
  })),
  deductions: SALARY_DEDUCTION_LABELS.map(label => ({ label, amount: '0' })),
});

