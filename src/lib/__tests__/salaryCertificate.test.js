// The salary certificate's rows, its list of saved people and a new certificate's
// defaults (stories 16.2 and 5.11). Everyone here is made up.
import {
  SALARY_DEDUCTION_LABELS,
  SALARY_EARNING_LABELS,
  createDefaultSalaryCertificateData,
  salaryEmployeeKey,
  salaryEmployeeList,
  withSalaryEmployee,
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
    expect(salaryEmployeeKey({ employeeId: ' T-001 ', email: 'asha@example.com', name: 'Asha' })).toBe('t-001');
    expect(salaryEmployeeKey({ email: 'Asha@Example.com', name: 'Asha' })).toBe('asha@example.com');
    expect(salaryEmployeeKey({ name: 'Asha ' })).toBe('asha');
    expect(salaryEmployeeKey()).toBe('');
  });

  it('lists only what it is given: nothing gives nobody', () => {
    [undefined, null, [], 'not a list', [{ name: '' }]].forEach((saved) => expect(salaryEmployeeList(saved)).toEqual([]));
    expect(salaryEmployeeList([{ id: 'r2', employeeId: 'T-002', name: 'Biju Nair', email: null }])).toEqual([
      { id: 'r2', employeeId: 'T-002', name: 'Biju Nair', email: '', location: 'Calicut, India', designation: '' },
    ]);
  });

  it('two people with the same name and different ids stay two; the same id is one', () => {
    const two = salaryEmployeeList([
      { employeeId: 'T-001', name: 'Asha Varma', email: 'asha@example.com' },
      { employeeId: 'T-004', name: 'Asha Varma' },
    ]);
    expect(two.map((e) => [e.employeeId, e.email])).toEqual([['T-001', 'asha@example.com'], ['T-004', '']]);
  });

  it('two people with one id: the later row counts whole, with nothing of the earlier one', () => {
    const asha = { id: 'r1', employeeId: 'T-001', name: 'Asha Varma', email: 'asha@example.com', designation: 'Care manager', location: 'Kochi, India' };
    const chitra = { id: 'r3', employeeId: 't-001', name: 'Chitra Das', email: null };
    const shown = { id: 'r3', employeeId: 't-001', name: 'Chitra Das', email: '', location: 'Calicut, India', designation: '' };
    expect(salaryEmployeeList([asha, chitra])).toEqual([shown]);
    expect(salaryEmployeeList([chitra, asha])).toEqual([asha]);
    // The same for one who is saved: in place of the entry with that id, and first in the list.
    const biju = { id: 'r2', employeeId: 'T-002', name: 'Biju Nair', email: '', designation: '', location: 'Calicut, India' };
    expect(withSalaryEmployee([biju, asha], chitra)).toEqual([shown, biju]);
  });

  it('a new certificate starts on today with the person\'s fields empty but for the usual place, and every amount 0', () => {
    jest.useFakeTimers({ now: new Date('2026-12-05T04:30:00.000Z') });
    try {
      const d = createDefaultSalaryCertificateData();
      expect(d).toMatchObject({
        payslipId: '',
        salaryDateRaw: '2026-12-05',
        salaryDate: '05 Dec 2026',
        salaryPeriod: 'Dec 2026',
        employeeName: '',
        employeeId: '',
        employeeLocation: 'Calicut, India',
        employeeContact: '',
        designation: '',
        recipientEmail: '',
        workingDays: '26',
        paymentMode: 'Bank Transfer',
      });
      expect([...d.earnings, ...d.deductions].every((r) => r.amount === '0')).toBe(true);
    } finally {
      jest.useRealTimers();
    }
  });
});
