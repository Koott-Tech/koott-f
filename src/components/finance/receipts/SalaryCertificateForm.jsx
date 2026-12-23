'use client';

/**
 * Finance → Receipts: the salary certificate's form (payslip ID, dates, the
 * employee, earnings and deductions, the totals) and the saved-employee
 * manager. Moved out of app/finance/receipts/page.js and onto BoardUI parts in
 * story 16.2; same fields, maths and words.
 */
import { useRef, useState } from 'react';
import { RiAddLine, RiBriefcaseLine, RiDeleteBinLine, RiPencilLine, RiRefreshLine, RiSaveLine, RiUserLine } from '@remixicon/react';
import { Modal, ModalBody, ModalHeader } from '@/components/board/base/modal/modal';
import { Button } from '@/components/board/base/buttons/button';
import { Spinner } from '@/components/board/base/spinner/spinner';
import LoadError from '@/components/finance/LoadError';
import { CARD_P, CARD_TITLE, INPUT, LABEL_CLASS, SUMMARY } from './receiptUi';
import { fmtReceipt, payoutReceiptDateStr } from '@/lib/payoutReceipt';
import { salaryEmployeeKey } from '@/lib/salaryCertificate';
import { EXTRA_NAME_MAX, MAX_EXTRA_EARNINGS } from '@/lib/salaryCertificatePdf';

export default function SalaryCertificateForm({
  data,
  onChange,
  savedEmployees,
  employeesState,
  onRetryEmployees,
  onSelectEmployee,
  onSaveEmployee,
  onGenerateReceiptNo,
}) {
  const [showEmployeeManager, setShowEmployeeManager] = useState(false);
  const [employeeEditor, setEmployeeEditor] = useState(null);
  const [employeeSaving, setEmployeeSaving] = useState(false);
  // Counts each time the editor is opened, left or typed in, so that a late save closes only its own.
  const editorTurn = useRef(0);
  const changeEditor = (next) => {
    editorTurn.current += 1;
    setEmployeeEditor(next);
  };

  // Never an empty list without a reason: no one is saved, or it could not be read.
  const listNote = employeesState === 'failed'
    ? <LoadError className="mb-4" message="The saved employees could not be loaded. Try again, or fill in the form by hand." onRetry={onRetryEmployees} />
    : employeesState === 'ready' && !(savedEmployees || []).length
      ? <p className="mb-4 text-caption-1-regular text-text-secondary">No one is saved yet. Fill in the details below and choose Save to keep them for next time.</p>
      : null;

  const updateField = (key, value) => onChange({ ...data, [key]: value });
  const updateRow = (group, idx, patch) => {
    const rows = (data[group] || []).map((row, i) => i === idx ? { ...row, ...patch } : row);
    onChange({ ...data, [group]: rows });
  };
  const updateAmount = (group, idx, value) => updateRow(group, idx, { amount: value });

  // Earnings the certificate has no line for: a name and an amount, at most three (salaryCertificatePdf).
  const usualEarnings = (data.earnings || []).filter(row => !row.custom).length;
  const extrasLeft = Math.max(0, MAX_EXTRA_EARNINGS - ((data.earnings || []).length - usualEarnings));
  const addExtra = () => {
    if (extrasLeft) onChange({ ...data, earnings: [...(data.earnings || []), { label: '', amount: '0', custom: true }] });
  };
  const removeExtra = (idx) => onChange({ ...data, earnings: data.earnings.filter((_, i) => i !== idx) });

  const totalEarnings = (data.earnings || []).reduce((sum, row) => sum + (parseFloat(row.amount) || 0), 0);
  const totalDeductions = (data.deductions || []).reduce((sum, row) => sum + (parseFloat(row.amount) || 0), 0);
  const netPayable = totalEarnings - totalDeductions;
  const selectedEmployeeKey = String(data.employeeId || data.employeeContact || data.recipientEmail || '').trim().toLowerCase();
  const selectedEmployeeIsSaved = (savedEmployees || []).some(employee => salaryEmployeeKey(employee) === selectedEmployeeKey);

  const openNewEmployee = () => {
    changeEditor({
      employeeName: '',
      employeeId: '',
      employeeContact: '',
      recipientEmail: '',
      employeeLocation: 'Calicut, India',
      designation: '',
    });
    setShowEmployeeManager(true);
  };

  const openEditEmployee = (employee) => {
    changeEditor({
      employeeName: employee.name || '',
      employeeId: employee.employeeId || '',
      employeeContact: employee.email || '',
      recipientEmail: employee.email || '',
      employeeLocation: employee.location || 'Calicut, India',
      designation: employee.designation || '',
    });
    setShowEmployeeManager(true);
  };

  const updateEmployeeEditor = (key, value) => {
    changeEditor(prev => ({ ...(prev || {}), [key]: value }));
  };

  const saveEmployeeEditor = async () => {
    if (!employeeEditor) return;
    setEmployeeSaving(true);
    try {
      const turn = editorTurn.current;
      const stillHere = () => editorTurn.current === turn;
      const saved = await onSaveEmployee(employeeEditor, stillHere);
      if (saved && stillHere()) {
        setEmployeeEditor(null);
        setShowEmployeeManager(false);
      }
    } finally {
      setEmployeeSaving(false);
    }
  };

  return (
    <div className="space-y-5">
      <div className={CARD_P}>
        <div className={CARD_TITLE}>
          <RiBriefcaseLine className="size-4 text-accent-700" aria-hidden /> Certificate Details
        </div>
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
          <div>
            <label className={LABEL_CLASS}>Payslip ID</label>
            <div className="flex gap-2">
              <input aria-label="Payslip ID"
                className={INPUT}
                placeholder="Auto-generated"
                value={data.payslipId}
                onChange={e => updateField('payslipId', e.target.value)}
              />
              <Button variant="secondary" iconOnly leadingIcon={RiRefreshLine} onClick={onGenerateReceiptNo} title="Generate payslip ID" aria-label="Generate payslip ID" />
            </div>
          </div>
          <div>
            <label className={LABEL_CLASS}>Salary Date</label>
            <input aria-label="Salary Date"
              type="date"
              className={INPUT}
              value={data.salaryDateRaw}
              onChange={e => {
                const d = new Date(e.target.value);
                onChange({
                  ...data,
                  salaryDateRaw: e.target.value,
                  salaryDate: isNaN(d) ? '' : payoutReceiptDateStr(d),
                });
              }}
            />
          </div>
          <div>
            <label className={LABEL_CLASS}>Salary Period</label>
            <input aria-label="Salary Period"
              className={INPUT}
              placeholder="Jul 2026"
              value={data.salaryPeriod}
              onChange={e => updateField('salaryPeriod', e.target.value)}
            />
          </div>
        </div>
      </div>

      <div className={CARD_P}>
        <div className={CARD_TITLE}>
          <RiUserLine className="size-4 text-accent-700" aria-hidden /> Employee Details
        </div>
        <div className="mb-4 grid grid-cols-1 sm:grid-cols-5 gap-3 items-end">
          <div className="sm:col-span-4">
            <label className={LABEL_CLASS}>Saved Employee</label>
            <select aria-label="Saved Employee"
              className={INPUT}
              value={selectedEmployeeKey}
              onChange={e => onSelectEmployee(e.target.value)}
            >
              <option value="">Select employee</option>
              {selectedEmployeeKey && !selectedEmployeeIsSaved && (
                <option value={selectedEmployeeKey}>{data.employeeName || data.employeeContact || data.employeeId}</option>
              )}
              {(savedEmployees || []).map(employee => (
                <option key={salaryEmployeeKey(employee)} value={salaryEmployeeKey(employee)}>
                  {[employee.employeeId, employee.name || employee.email, employee.designation].filter(Boolean).join(' — ')}
                </option>
              ))}
            </select>
          </div>
          <div className="flex gap-2">
            <Button variant="secondary" className="flex-1" leadingIcon={RiSaveLine} onClick={() => onSaveEmployee(data)}>
              Save
            </Button>
            <Button variant="secondary" className="flex-1" leadingIcon={RiPencilLine} onClick={() => setShowEmployeeManager(true)}>
              Manage
            </Button>
          </div>
        </div>
        {listNote}
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <div>
            <label className={LABEL_CLASS}>Employee Name</label>
            <input aria-label="Employee Name" className={INPUT} value={data.employeeName} onChange={e => updateField('employeeName', e.target.value)} />
          </div>
          <div>
            <label className={LABEL_CLASS}>Designation</label>
            <input aria-label="Designation" className={INPUT} value={data.designation} onChange={e => updateField('designation', e.target.value)} />
          </div>
          <div>
            <label className={LABEL_CLASS}>Employee Location</label>
            <input aria-label="Employee Location" className={INPUT} value={data.employeeLocation} onChange={e => updateField('employeeLocation', e.target.value)} />
          </div>
          <div>
            <label className={LABEL_CLASS}>Employee ID</label>
            <input aria-label="Employee ID" className={INPUT} value={data.employeeId} onChange={e => updateField('employeeId', e.target.value)} />
          </div>
          <div>
            <label className={LABEL_CLASS}>Employee Contact</label>
            <input aria-label="Employee Contact" className={INPUT} value={data.employeeContact} onChange={e => updateField('employeeContact', e.target.value)} />
          </div>
          <div>
            <label className={LABEL_CLASS}>Working Days</label>
            <input aria-label="Working Days" className={INPUT} type="number" min="0" value={data.workingDays} onChange={e => updateField('workingDays', e.target.value)} />
          </div>
          <div>
            <label className={LABEL_CLASS}>Mode of Payment</label>
            <input aria-label="Mode of Payment" className={INPUT} value={data.paymentMode} onChange={e => updateField('paymentMode', e.target.value)} />
          </div>
          <div>
            <label className={LABEL_CLASS}>Email for sending</label>
            <input aria-label="Email for sending" className={INPUT} type="email" value={data.recipientEmail} onChange={e => updateField('recipientEmail', e.target.value)} />
          </div>
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
        <div className={CARD_P}>
          <div className="mb-4 text-body-semibold text-text-primary">Earnings</div>
          <div className="space-y-3">
            {(data.earnings || []).map((row, idx) => row.custom ? (
              <div key={`extra-${idx}`} className="grid grid-cols-5 gap-3 items-center">
                <input
                  className={`${INPUT} col-span-3`}
                  placeholder="Name of the earning"
                  maxLength={EXTRA_NAME_MAX}
                  aria-label={`Extra earning ${idx - usualEarnings + 1}: name`}
                  value={row.label}
                  onChange={e => updateRow('earnings', idx, { label: e.target.value })}
                />
                <div className="col-span-2 flex items-center gap-1">
                  <input
                    className={INPUT}
                    type="number"
                    min="0"
                    aria-label={`Extra earning ${idx - usualEarnings + 1}: amount`}
                    value={row.amount}
                    onChange={e => updateAmount('earnings', idx, e.target.value)}
                  />
                  <Button variant="ghost" size="small" iconOnly leadingIcon={RiDeleteBinLine} onClick={() => removeExtra(idx)} aria-label={`Remove extra earning ${idx - usualEarnings + 1}`} />
                </div>
              </div>
            ) : (
              <div key={row.label} className="grid grid-cols-5 gap-3 items-center">
                <div className="col-span-3 text-body-regular text-text-secondary">{row.label}</div>
                <input
                  className={`${INPUT} col-span-2`}
                  type="number"
                  min="0"
                  aria-label={row.label}
                  value={row.amount}
                  onChange={e => updateAmount('earnings', idx, e.target.value)}
                />
              </div>
            ))}
          </div>
          <div className="mt-3 flex flex-wrap items-center gap-3">
            <Button variant="secondary" size="small" leadingIcon={RiAddLine} onClick={addExtra} disabled={!extrasLeft}>
              Add an earning
            </Button>
            <span className="text-caption-1-regular text-text-secondary">
              {extrasLeft ? `${extrasLeft} more will fit on the certificate` : 'The certificate has no room for another'}
            </span>
          </div>
        </div>

        <div className={CARD_P}>
          <div className="mb-4 text-body-semibold text-text-primary">Deductions</div>
          <div className="space-y-3">
            {(data.deductions || []).map((row, idx) => (
              <div key={row.label} className="grid grid-cols-5 gap-3 items-center">
                <div className="col-span-3 text-body-regular text-text-secondary">{row.label}</div>
                <input
                  className={`${INPUT} col-span-2`}
                  type="number"
                  min="0"
                  aria-label={row.label}
                  value={row.amount}
                  onChange={e => updateAmount('deductions', idx, e.target.value)}
                />
              </div>
            ))}
          </div>
        </div>
      </div>

      <div className={SUMMARY}>
        <div className="mb-3 text-body-semibold text-accent-700">Calculated Summary</div>
        <div className="flex flex-col gap-2 text-body-regular">
          <div className="flex justify-between">
            <span className="text-text-secondary">Gross Earnings</span>
            <span className="font-semibold text-text-primary">₹{fmtReceipt(totalEarnings)}</span>
          </div>
          <div className="flex justify-between">
            <span className="text-text-secondary">Total Deductions</span>
            <span className="font-semibold text-text-destructive">- ₹{fmtReceipt(totalDeductions)}</span>
          </div>
          <div className="mt-2 flex justify-between border-t border-separator-border pt-2">
            <span className="font-semibold text-accent-700">Net Payable Amount</span>
            <span className="font-bold text-accent-700">₹{fmtReceipt(netPayable)}</span>
          </div>
        </div>
      </div>

      <Modal
        isOpen={showEmployeeManager}
        onOpenChange={(open) => { if (!open) { setShowEmployeeManager(false); changeEditor(null); } }}
        size="xl"
      >
        <ModalHeader title="Manage Salary Employees" description="Add or edit employee details used in salary certificates." />
        <ModalBody>
          <div className="grid grid-cols-1 gap-4 pt-2 md:grid-cols-2">
            <div className="md:border-r md:border-separator-border md:pr-4">
              <Button leadingIcon={RiAddLine} className="mb-3 w-full" onClick={openNewEmployee}>
                Add New Employee
              </Button>
              {employeesState === 'failed' && <LoadError message="The saved employees could not be loaded." onRetry={onRetryEmployees} className="mb-3" />}
              {employeesState === 'ready' && !(savedEmployees || []).length && (
                <p className="text-body-regular text-text-secondary">No one is saved yet.</p>
              )}
              <div className="flex flex-col gap-2">
                {(savedEmployees || []).map(employee => (
                  <button
                    type="button"
                    key={salaryEmployeeKey(employee)}
                    onClick={() => openEditEmployee(employee)}
                    className="w-full rounded-lg border border-separator-border px-3 py-2 text-left outline-none transition-colors hover:bg-background-secondary-hover focus-visible:ring-2 focus-visible:ring-border-focus-ring"
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-body-semibold text-text-primary">{employee.name || employee.employeeId}</span>
                      <RiPencilLine className="size-3.5 text-foreground-icon-tertiary" aria-hidden />
                    </div>
                    <div className="mt-0.5 text-caption-1-regular text-text-secondary">
                      {[employee.employeeId, employee.designation].filter(Boolean).join(' | ')}
                    </div>
                    {employee.email && <div className="mt-0.5 text-caption-1-regular text-accent-700">{employee.email}</div>}
                  </button>
                ))}
              </div>
            </div>

            <div>
              {employeeEditor ? (
                <div className="flex flex-col gap-3">
                  <div>
                    <label className={LABEL_CLASS}>Employee ID</label>
                    <input aria-label="Employee ID" className={INPUT} value={employeeEditor.employeeId || ''} onChange={e => updateEmployeeEditor('employeeId', e.target.value)} />
                  </div>
                  <div>
                    <label className={LABEL_CLASS}>Name</label>
                    <input aria-label="Name" className={INPUT} value={employeeEditor.employeeName || ''} onChange={e => updateEmployeeEditor('employeeName', e.target.value)} />
                  </div>
                  <div>
                    <label className={LABEL_CLASS}>Email</label>
                    <input aria-label="Email" className={INPUT} type="email" value={employeeEditor.employeeContact || ''} onChange={e => {
                      updateEmployeeEditor('employeeContact', e.target.value);
                      updateEmployeeEditor('recipientEmail', e.target.value);
                    }} />
                  </div>
                  <div>
                    <label className={LABEL_CLASS}>Designation</label>
                    <input aria-label="Designation" className={INPUT} value={employeeEditor.designation || ''} onChange={e => updateEmployeeEditor('designation', e.target.value)} />
                  </div>
                  <div>
                    <label className={LABEL_CLASS}>Location</label>
                    <input aria-label="Location" className={INPUT} value={employeeEditor.employeeLocation || ''} onChange={e => updateEmployeeEditor('employeeLocation', e.target.value)} />
                  </div>
                  <div className="flex gap-2 pt-2">
                    <Button variant="secondary" className="flex-1" onClick={() => changeEditor(null)}>
                      Cancel
                    </Button>
                    <Button className="flex-1" onClick={saveEmployeeEditor} disabled={employeeSaving}>
                      {employeeSaving ? 'Saving...' : 'Save Employee'}
                    </Button>
                  </div>
                </div>
              ) : (
                <div className="flex h-full min-h-48 items-center justify-center rounded-xl border border-dashed border-separator-border bg-background-secondary-default text-body-regular text-text-secondary">
                  Select an employee to edit or add a new one.
                </div>
              )}
            </div>
          </div>
        </ModalBody>
      </Modal>
    </div>
  );
}

// ─── Main Page ───────────────────────────────────────────────────────────────

