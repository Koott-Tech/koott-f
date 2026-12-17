// Story 16.2 (requirement 3): the salary certificate helpers moved out of the
// receipts page unchanged. These pin what the page relied on.
import {
  DEFAULT_SALARY_EMPLOYEES,
  SALARY_DEDUCTION_LABELS,
  SALARY_EARNING_LABELS,
  createDefaultSalaryCertificateData,
  mergeSalaryEmployees,
  salaryEmployeeKey,
} from '@/lib/salaryCertificate';

describe('salary certificate helpers', () => {
  it('has the eight earning and seven deduction rows, in the template order', () => {
    expect(SALARY_EARNING_LABELS).toEqual([
      'Basic Pay', 'House Rent Allowance', 'Special Allowance', 'Travel Allowance',
      'Performance Incentive', 'Overtime Pay', 'Variable Pay', 'Statutory Bonus',
    ]);
    expect(SALARY_DEDUCTION_LABELS).toEqual([
      'PF Contribution', 'Voluntary Provident Fund', 'Employees State Insurance', 'Tax Deducted at Source',
      'Salary Advance Recovery', 'Unpaid Leave Deduction', 'Others',
    ]);
  });

  it('keys an employee by ID, else email, else name (trimmed, lower case)', () => {
    expect(salaryEmployeeKey({ employeeId: ' KT001 ', email: 'a@x.test', name: 'A' })).toBe('kt001');
    expect(salaryEmployeeKey({ email: 'A@X.test', name: 'A' })).toBe('a@x.test');
    expect(salaryEmployeeKey({ name: 'Anu ' })).toBe('anu');
    expect(salaryEmployeeKey()).toBe('');
  });

  it('every built-in employee has an ID, a designation and Calicut as the default location', () => {
    expect(DEFAULT_SALARY_EMPLOYEES).toHaveLength(16);
    DEFAULT_SALARY_EMPLOYEES.forEach((e) => {
      expect(e.employeeId).toMatch(/^KT\d+$/);
      expect(e.designation).toBeTruthy();
      expect(e.location).toBe('Calicut, India');
    });
  });

  it('merges saved employees over the built-in ones by key, filling gaps from the built-in row', () => {
    const merged = mergeSalaryEmployees([
      { employeeId: 'KT001', name: '', email: 'new@x.test', designation: '' },
      { employeeId: 'KT100', name: 'New Person' },
      { name: '' },
    ]);
    expect(merged).toHaveLength(17);
    const kt001 = merged.find((e) => e.employeeId === 'KT001');
    expect(kt001).toMatchObject({ name: 'ATHULYA O', email: 'new@x.test', designation: 'CARE MANAGER / PSYCHOLOGIST', location: 'Calicut, India' });
    expect(merged[16]).toEqual({ employeeId: 'KT100', name: 'New Person', email: '', location: 'Calicut, India', designation: '' });
    expect(mergeSalaryEmployees()).toHaveLength(16);
    expect(mergeSalaryEmployees('not a list')).toHaveLength(16);
  });

  it('a new certificate starts on today, Basic Pay 30000 and every other amount 0', () => {
    jest.useFakeTimers({ now: new Date('2026-12-05T04:30:00.000Z') });
    try {
      const d = createDefaultSalaryCertificateData();
      expect(d).toMatchObject({
        payslipId: '',
        salaryDateRaw: '2026-12-05',
        salaryDate: '05 Dec 2026',
        salaryPeriod: 'Dec 2026',
        employeeName: 'Demo Developer',
        workingDays: '26',
        paymentMode: 'Bank Transfer',
      });
      expect(d.earnings.map((r) => r.amount)).toEqual(['30000', '0', '0', '0', '0', '0', '0', '0']);
      expect(d.deductions.every((r) => r.amount === '0')).toBe(true);
    } finally {
      jest.useRealTimers();
    }
  });
});
