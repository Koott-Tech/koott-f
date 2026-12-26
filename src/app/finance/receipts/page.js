'use client';

/**
 * Finance → Receipts: make a payout receipt or a salary certificate as a PDF
 * (download, print or e-mail it). The forms live in
 * components/finance/receipts/; the PDFs are drawn by lib/payoutReceipt and
 * lib/salaryCertificatePdf. On BoardUI parts since story 16.2: same PDFs
 * (src/lib/__tests__/receiptPdfParity.test.js), calls, bodies and words
 * (e2e/finance-daily-calls.spec.mjs).
 */
import { useState, useEffect, useCallback, useRef } from 'react';
import { useRouter } from 'next/navigation';
import {
  RiArrowLeftSLine, RiArrowRightSLine, RiBriefcaseLine, RiCheckboxCircleLine, RiDownloadLine, RiFileTextLine, RiPrinterLine, RiSaveLine, RiSendPlaneLine,
} from '@remixicon/react';
import { useAuth } from '@/contexts/AuthContext';
import { financeApi } from '@/lib/api/staff';
import { RECEIPT_KEYS, dropOldReceiptCopies, readReceiptItem, writeReceiptItem } from '@/lib/receiptDrafts';
import {
  fmtReceipt,
  payoutReceiptDateStr,
  generateReceiptNo,
  compactReceiptNo,
  safeFilePart,
  pdfBytesToBase64,
  doctorDisplayName,
  normalizeDoctorRecipient,
  monthRangeFromDateRaw,
  monthYearFromDateRaw,
  classifySessionForReceipt,
  buildReceiptRowsFromProfile,
  capPayoutReceiptRows,
  DEFAULT_PAYOUT_RECEIPT_ROWS,
  DEFAULT_PAYOUT_RECEIPT_TYPES,
  createDefaultPayoutReceiptData,
  generatePayoutReceiptPDF,
} from '@/lib/payoutReceipt';
import { waitingInWords } from '@/lib/payouts';
import {
  salaryEmployeeKey,
  salaryEmployeeList,
  withSalaryEmployee,
  createDefaultSalaryCertificateData,
} from '@/lib/salaryCertificate';
import { generateSalaryCertificatePDF } from '@/lib/salaryCertificatePdf';

import LoadError from '@/components/finance/LoadError';
import PayoutReceiptForm from '@/components/finance/receipts/PayoutReceiptForm';
import SalaryCertificateForm from '@/components/finance/receipts/SalaryCertificateForm';
import { KitPage, PageSpinner } from '@/components/admin/kit/pageUi';
import { Button } from '@/components/board/base/buttons/button';
import { Chip } from '@/components/board/base/badges/chip';
import { Modal, ModalBody, ModalFooter, ModalHeader } from '@/components/board/base/modal/modal';
import { Spinner } from '@/components/board/base/spinner/spinner';

// The payout receipt's own session types ("Select or type new…"): this
// browser's list, kept across logins (not a draft; story 11.1).
const readSessionTypes = () => JSON.parse(localStorage.getItem('koott_payout_receipt_session_types') || '[]');
const saveSessionTypes = (updated) => {
  localStorage.setItem('koott_payout_receipt_session_types', JSON.stringify(updated));
};

/**
 * What a receipt says about its recipient: nothing of the one before. Without a stored job or
 * place it is the page's usual one, unless the same person is taken again (Recalculate): what was
 * typed for them stays.
 */
const recipientFields = (recipient, prev) => {
  const typed = prev.name === (recipient.name || '') && prev.email === (recipient.email || '') ? prev : {};
  return {
    name: recipient.name || '',
    email: recipient.email || '',
    recipientEmail: recipient.email || '',
    designation: recipient.designation || typed.designation || 'Consultant Psychologist',
    location: recipient.location || typed.location || 'Calicut, India',
  };
};

/** The certificate's fields that say who it is for. */
const PERSON_FIELDS = ['employeeName', 'employeeId', 'employeeContact', 'recipientEmail', 'employeeLocation', 'designation'];
const samePerson = (a, b) => PERSON_FIELDS.every((field) => (a[field] || '') === (b[field] || ''));

/** Empty rows to fill in by hand. */
const noReceiptRows = () => Array.from({ length: 4 }, () => ({ type: '', number: '', unitPrice: '', amount: '' }));

export default function ReceiptsPage() {
  const { isAuthenticated, hasRole, isLoading: authLoading } = useAuth();
  const router = useRouter();

  const [step, setStep] = useState('select');
  const [template, setTemplate] = useState(null);
  const [downloading, setDownloading] = useState(false);
  const [showConfirm, setShowConfirm] = useState(false);
  const [downloaded, setDownloaded] = useState(false);
  const [printed, setPrinted] = useState(false);
  const [draftSaved, setDraftSaved] = useState(false);
  const [emailSending, setEmailSending] = useState(false);
  // What was sent and to whom (sendingKey), so "Email sent" never stands beside another person.
  const [emailSentKey, setEmailSentKey] = useState('');
  const [doctors, setDoctors] = useState([]);
  const [loadingDoctors, setLoadingDoctors] = useState(false);
  const [doctorsError, setDoctorsError] = useState('');
  const [doctorsTry, setDoctorsTry] = useState(0);
  // The therapist whose sessions could not be read, for "Try again".
  const [autofillFailed, setAutofillFailed] = useState(null);
  const autofillSeq = useRef(0);
  const [savedRecipients, setSavedRecipients] = useState([]);
  const [savedEmployees, setSavedEmployees] = useState([]);
  // 'loading' | 'ready' | 'failed': an empty list and one that could not be read are not the same.
  const [employeesState, setEmployeesState] = useState('loading');
  const [employeesTry, setEmployeesTry] = useState(0);
  // The people saved while the list is being read: its answer may be from before they were saved.
  const savedWhileLoading = useRef([]);
  const [autofillingSessions, setAutofillingSessions] = useState(false);

  const [payoutReceiptData, setPayoutReceiptData] = useState(createDefaultPayoutReceiptData);
  const [salaryCertificateData, setSalaryCertificateData] = useState(createDefaultSalaryCertificateData);

  useEffect(() => {
    if (!authLoading) {
      if (!isAuthenticated()) { router.push('/'); return; }
      if (!hasRole('finance') && !hasRole('admin') && !hasRole('superadmin')) { router.push('/'); return; }
    }
  }, [authLoading, isAuthenticated, hasRole, router]);

  useEffect(() => {
    try {
      // Drafts and recipients end with the login (story 11.1): this tab only, and an
      // older build's localStorage copies are dropped.
      dropOldReceiptCopies();
      const savedOpsEmails = readReceiptItem(RECEIPT_KEYS.receiptRecipients, []);
      if (Array.isArray(savedOpsEmails)) setSavedRecipients(savedOpsEmails);

      const savedPayoutDraft = readReceiptItem(RECEIPT_KEYS.payoutReceiptDraft);
      if (savedPayoutDraft && typeof savedPayoutDraft === 'object') {
        setPayoutReceiptData({
          ...createDefaultPayoutReceiptData(),
          ...savedPayoutDraft,
          rows: Array.isArray(savedPayoutDraft.rows) && savedPayoutDraft.rows.length
            ? savedPayoutDraft.rows
            : createDefaultPayoutReceiptData().rows,
        });
      }

      const savedSalaryDraft = readReceiptItem(RECEIPT_KEYS.salaryCertificateDraft);
      if (savedSalaryDraft && typeof savedSalaryDraft === 'object') {
        setSalaryCertificateData({
          ...createDefaultSalaryCertificateData(),
          ...savedSalaryDraft,
          earnings: Array.isArray(savedSalaryDraft.earnings) && savedSalaryDraft.earnings.length
            ? savedSalaryDraft.earnings
            : createDefaultSalaryCertificateData().earnings,
          deductions: Array.isArray(savedSalaryDraft.deductions) && savedSalaryDraft.deductions.length
            ? savedSalaryDraft.deductions
            : createDefaultSalaryCertificateData().deductions,
        });
      }
    } catch (e) {
      console.error('Error loading payout receipt draft', e);
    }

  }, []);

  useEffect(() => {
    if (authLoading || !isAuthenticated() || (!hasRole('finance') && !hasRole('admin') && !hasRole('superadmin'))) return;
    let cancelled = false;
    const loadDoctors = async () => {
      setLoadingDoctors(true);
      setDoctorsError('');
      try {
        const response = await financeApi.getPsychologists();
        const list = response?.data?.psychologists || response?.psychologists || [];
        if (!cancelled) setDoctors(Array.isArray(list) ? list : []);
      } catch (e) {
        if (!cancelled) setDoctorsError(`The therapist list could not be loaded: ${e?.message || 'please try again.'}`);
      } finally {
        if (!cancelled) setLoadingDoctors(false);
      }
    };
    loadDoctors();
    return () => { cancelled = true; };
  }, [authLoading, isAuthenticated, hasRole, doctorsTry]);

  useEffect(() => {
    if (authLoading || !isAuthenticated() || (!hasRole('finance') && !hasRole('admin') && !hasRole('superadmin'))) return;
    let cancelled = false;
    const loadSalaryEmployees = async () => {
      savedWhileLoading.current = [];
      try {
        const response = await financeApi.getSalaryEmployees();
        const employees = response?.data?.employees || response?.employees;
        if (!Array.isArray(employees)) throw new Error('No employee list in the answer');
        if (cancelled) return;
        setSavedEmployees(savedWhileLoading.current.reduce(withSalaryEmployee, salaryEmployeeList(employees)));
        setEmployeesState('ready');
      } catch (e) {
        console.error('Error loading salary certificate employees from DB', e);
        if (!cancelled) setEmployeesState('failed');
      }
    };
    loadSalaryEmployees();
    return () => { cancelled = true; };
  }, [authLoading, isAuthenticated, hasRole, employeesTry]);

  const retrySalaryEmployees = useCallback(() => {
    setEmployeesState('loading');
    setEmployeesTry((n) => n + 1);
  }, []);

  const isSalaryCertificate = template === 'salaryCertificate';
  const selectedData = isSalaryCertificate ? salaryCertificateData : payoutReceiptData;
  const selectedName = selectedData?.name || 'receipt';
  const selectedDisplayName = isSalaryCertificate ? salaryCertificateData.employeeName : selectedName;
  const selectedReceiptNo = isSalaryCertificate
    ? (salaryCertificateData.payslipId || 'draft')
    : (payoutReceiptData.receiptNo || 'draft');
  const selectedEmail = isSalaryCertificate
    ? salaryCertificateData.recipientEmail
    : (payoutReceiptData.recipientEmail || payoutReceiptData.email);
  const sendingKey = JSON.stringify([
    template, selectedReceiptNo, selectedDisplayName, isSalaryCertificate ? salaryCertificateData.employeeId : '', String(selectedEmail || '').trim(),
  ]);
  const emailSent = emailSentKey === sendingKey;
  const selectedFileName = isSalaryCertificate
    ? `koott-salary-certificate-${safeFilePart(selectedDisplayName)}-${safeFilePart(selectedReceiptNo)}.pdf`
    : `koott-payout-receipt-${safeFilePart(selectedDisplayName)}-${safeFilePart(selectedReceiptNo)}.pdf`;

  /** A certificate needs a name before it is downloaded, printed or sent; says so if it has none. */
  const certificateHasName = useCallback(() => {
    if (template !== 'salaryCertificate' || String(salaryCertificateData.employeeName || '').trim()) return true;
    alert('Enter the employee name first.');
    return false;
  }, [template, salaryCertificateData.employeeName]);

  const createPdfBytes = useCallback(async () => {
    if (template === 'salaryCertificate') {
      return generateSalaryCertificatePDF(salaryCertificateData);
    }
    return generatePayoutReceiptPDF(payoutReceiptData);
  }, [template, payoutReceiptData, salaryCertificateData]);

  const savePayoutReceiptDraft = useCallback(() => {
    const storageKey = template === 'salaryCertificate'
      ? RECEIPT_KEYS.salaryCertificateDraft
      : RECEIPT_KEYS.payoutReceiptDraft;
    const dataToSave = template === 'salaryCertificate' ? salaryCertificateData : payoutReceiptData;
    writeReceiptItem(storageKey, dataToSave);
    setDraftSaved(true);
    setTimeout(() => setDraftSaved(false), 1800);
  }, [template, payoutReceiptData, salaryCertificateData]);

  const addSavedRecipient = useCallback((recipient) => {
    setSavedRecipients(prev => {
      const clean = {
        name: recipient.name || recipient.email,
        email: recipient.email,
      };
      const withoutDuplicate = prev.filter(r => r.email.toLowerCase() !== clean.email.toLowerCase());
      const next = [clean, ...withoutDuplicate].slice(0, 30);
      writeReceiptItem(RECEIPT_KEYS.receiptRecipients, next);
      return next;
    });
  }, []);

  /** Saves a person and puts them on the form, unless the form or the editor (`stillWanted`) has moved on by then. */
  const saveSalaryEmployee = useCallback(async (employeeData, stillWanted = () => true) => {
    const formAtSave = salaryCertificateData;
    const cleanEmail = String(employeeData.employeeContact || employeeData.recipientEmail || '').trim();
    const cleanEmployeeId = String(employeeData.employeeId || '').trim();
    if (cleanEmail && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(cleanEmail)) {
      alert('Enter a valid employee email/contact before saving.');
      return false;
    }
    if (!cleanEmail && !cleanEmployeeId) {
      alert('Enter an employee ID or email before saving.');
      return false;
    }

    const employee = {
      name: String(employeeData.employeeName || cleanEmail || cleanEmployeeId).trim(),
      email: cleanEmail,
      employeeId: cleanEmployeeId,
      location: String(employeeData.employeeLocation || '').trim(),
      designation: String(employeeData.designation || '').trim(),
    };

    try {
      const response = await financeApi.saveSalaryEmployee(employee);
      const savedEmployee = response?.data?.employee || response?.employee || employee;
      savedWhileLoading.current.push(savedEmployee);
      setSavedEmployees(prev => withSalaryEmployee(prev, savedEmployee).slice(0, 80));
    } catch (e) {
      console.error('Error saving salary employee to DB', e);
      alert(e?.message || 'Failed to save employee to database.');
      return false;
    }

    // Somebody else was chosen or typed while this was being saved: the form stays theirs.
    setSalaryCertificateData(prev => (!samePerson(prev, formAtSave) || !stillWanted() ? prev : {
      ...prev,
      employeeName: employee.name,
      employeeContact: employee.email,
      recipientEmail: employee.email,
      employeeId: employee.employeeId,
      employeeLocation: employee.location,
      designation: employee.designation,
    }));
    return true;
  }, [salaryCertificateData]);

  const applySalaryEmployee = useCallback((employeeKey) => {
    const selected = savedEmployees.find(item => salaryEmployeeKey(item) === String(employeeKey || '').toLowerCase());
    if (!selected) return;

    setEmailSentKey('');
    setSalaryCertificateData(prev => ({
      ...prev,
      // All of it is this person's: what they have none of is empty, never the last person's.
      employeeName: selected.name || '',
      employeeContact: selected.email || '',
      recipientEmail: selected.email || '',
      employeeId: selected.employeeId || '',
      employeeLocation: selected.location || 'Calicut, India',
      designation: selected.designation || '',
    }));
  }, [savedEmployees]);

  const applyRecipientToCurrentTemplate = useCallback(async (recipient) => {
    setEmailSentKey('');
    const currentDateRaw = payoutReceiptData.dateRaw;
    let autoRows;
    let payoutPendingCap = '';
    autofillSeq.current += 1;
    const seq = autofillSeq.current;
    setAutofillFailed(null);
    setAutofillingSessions(false);

    if (recipient.type === 'doctor' && recipient.psychologistId) {
      setAutofillingSessions(true);
      setPayoutReceiptData(prev => ({
        ...prev,
        ...recipientFields(recipient, prev),
        payoutPendingCap: '',
        rows: noReceiptRows(), // the example rows are not this therapist's sessions
      }));
      try {
        const range = monthRangeFromDateRaw(currentDateRaw);
        const payoutMonth = monthYearFromDateRaw(currentDateRaw);
        const [response, pendingResponse] = await Promise.all([
          financeApi.getDoctorFinanceProfile(recipient.psychologistId, {
            ...range,
            dateBasis: 'scheduled',
          }),
          financeApi.getPendingPayouts(payoutMonth),
        ]);
        if (autofillSeq.current !== seq) return; // another recipient was chosen meanwhile
        const profile = response?.data || response;
        const pendingPayouts = pendingResponse?.data?.payouts || [];
        const matchingPendingPayout = pendingPayouts.find(payout => payout.psychologist_id === recipient.psychologistId);
        payoutPendingCap = matchingPendingPayout?.pending_payout_amount ??
          matchingPendingPayout?.total_doctor_wallet ??
          matchingPendingPayout?.net_payout ??
          profile?.summary?.payout_pending ??
          '';
        autoRows = buildReceiptRowsFromProfile(profile, 'payoutReceipt');
        autoRows = capPayoutReceiptRows(autoRows, payoutPendingCap);
        if (autoRows.length === 0) {
          const waiting = profile?.summary?.waiting_sessions;
          alert(waiting > 0 ? `${waitingInWords(waiting, profile.sessions)}.` : 'No unpaid sessions found for this doctor in the selected receipt month.');
        }
      } catch (e) {
        if (autofillSeq.current !== seq) return;
        setAutofillFailed({ recipient, message: `The sessions could not be loaded: ${e?.message || 'please try again.'} You can also enter the rows by hand.` });
      } finally {
        if (autofillSeq.current === seq) setAutofillingSessions(false);
      }
    }

    setPayoutReceiptData(prev => {
      const next = {
        ...prev,
        // A therapist was put on the form before their sessions were read; what was typed since stays.
        ...(recipient.type === 'doctor' && recipient.psychologistId ? {} : recipientFields(recipient, prev)),
        ...(Array.isArray(autoRows) ? {
          rows: autoRows.length ? autoRows : noReceiptRows(),
          payoutPendingCap,
        } : {}),
      };
      if (!next.receiptNo) next.receiptNo = generateReceiptNo('payoutReceipt', next);
      return next;
    });
  }, [payoutReceiptData.dateRaw]);

  const generateReceiptNoForCurrentTemplate = useCallback(() => {
    setEmailSentKey('');
    if (template === 'salaryCertificate') {
      setSalaryCertificateData(prev => ({ ...prev, payslipId: generateReceiptNo('salaryCertificate', {
        dateRaw: prev.salaryDateRaw,
        name: prev.employeeName,
        email: prev.employeeContact || prev.recipientEmail,
      }) }));
      return;
    }
    setPayoutReceiptData(prev => ({ ...prev, receiptNo: generateReceiptNo('payoutReceipt', prev) }));
  }, [template]);

  const openTemplate = useCallback((nextTemplate) => {
    if (!['payoutReceipt', 'salaryCertificate'].includes(nextTemplate)) return;
    setTemplate(nextTemplate);
    setStep('form');
    setDownloaded(false);
    setPrinted(false);
    setEmailSentKey('');
    if (nextTemplate === 'salaryCertificate') {
      setSalaryCertificateData(prev => prev.payslipId ? prev : ({ ...prev, payslipId: generateReceiptNo('salaryCertificate', {
        dateRaw: prev.salaryDateRaw,
        name: prev.employeeName,
        email: prev.employeeContact || prev.recipientEmail,
      }) }));
      return;
    }
    setPayoutReceiptData(prev => prev.receiptNo ? prev : ({ ...prev, receiptNo: generateReceiptNo('payoutReceipt', prev) }));
  }, []);

  const handleDownloadPDF = useCallback(async () => {
    if (downloading || !certificateHasName()) return;
    setDownloading(true);
    setShowConfirm(false);

    try {
      const pdfBytes = await createPdfBytes();
      const blob = new Blob([pdfBytes], { type: 'application/pdf' });
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = selectedFileName;
      a.click();
      URL.revokeObjectURL(url);
      setDownloaded(true);
    } catch (err) {
      console.error('PDF generation failed:', err);
      alert('Failed to generate PDF. Please try again.');
    } finally {
      setDownloading(false);
    }
  }, [certificateHasName, createPdfBytes, downloading, selectedFileName]);

  const handlePrintPDF = useCallback(async () => {
    if (downloading || !certificateHasName()) return;
    setDownloading(true);
    setShowConfirm(false);

    try {
      const pdfBytes = await createPdfBytes();
      const blob = new Blob([pdfBytes], { type: 'application/pdf' });
      const url = URL.createObjectURL(blob);
      const printWindow = window.open(url, '_blank');
      if (!printWindow) {
        alert('Popup blocked. Please allow popups to print the receipt.');
        URL.revokeObjectURL(url);
        return;
      }
      setTimeout(() => {
        printWindow.focus();
        printWindow.print();
      }, 700);
      setPrinted(true);
      setTimeout(() => URL.revokeObjectURL(url), 60000);
    } catch (err) {
      console.error('PDF print failed:', err);
      alert('Failed to generate PDF for printing. Please try again.');
    } finally {
      setDownloading(false);
    }
  }, [certificateHasName, createPdfBytes, downloading]);

  const handleEmailPDF = useCallback(async () => {
    if (emailSending || downloading || !certificateHasName()) return;
    const cleanEmail = String(selectedEmail || '').trim();
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(cleanEmail)) {
      alert('Select or enter a valid recipient email first.');
      return;
    }
    if (!selectedReceiptNo || selectedReceiptNo === 'draft') {
      alert('Generate a receipt number before emailing.');
      return;
    }

    setEmailSending(true);
    setEmailSentKey('');
    try {
      const pdfBytes = await createPdfBytes();
      await financeApi.sendReceiptEmail({
        to: cleanEmail,
        recipientName: selectedDisplayName,
        template,
        receiptNo: selectedReceiptNo,
        fileName: selectedFileName,
        pdfBase64: pdfBytesToBase64(pdfBytes),
      });
      setEmailSentKey(sendingKey);
    } catch (err) {
      console.error('Receipt email failed:', err);
      alert(err?.message || 'Failed to email receipt. Please try again.');
    } finally {
      setEmailSending(false);
    }
  }, [certificateHasName, createPdfBytes, downloading, emailSending, selectedEmail, selectedFileName, selectedDisplayName, selectedReceiptNo, sendingKey, template]);

  if (authLoading) {
    return <PageSpinner className="min-h-96 items-center" />;
  }

  // ── Step 1: Template Selector ──────────────────────────────────────────────
  if (step === 'select') {
    const templateCard = 'group flex items-center gap-3 rounded-xl border border-separator-border bg-background-full p-4 text-left outline-none transition duration-200 hover:border-accent-700 hover:shadow-dropdown focus-visible:ring-2 focus-visible:ring-border-focus-ring';
    const templateIcon = 'flex size-8 shrink-0 items-center justify-center rounded-lg bg-background-secondary-default text-accent-700 transition-colors group-hover:bg-accent-700 group-hover:text-text-white';
    return (
      <KitPage maxWidth="max-w-5xl" className="min-h-[60vh] items-center justify-center">
        <div className="grid w-full max-w-4xl grid-cols-1 gap-5 sm:grid-cols-2">
          {/* Payout Receipt Template */}
          <button type="button" onClick={() => openTemplate('payoutReceipt')} className={templateCard}>
            <span className={templateIcon}>
              <RiFileTextLine className="size-4" aria-hidden />
            </span>
            <span className="flex-1">
              <span className="block text-body-medium text-text-primary">Payout Receipt - 2026</span>
              <span className="mt-0.5 block text-caption-1-regular text-text-tertiary">New Koott letterhead</span>
            </span>
            <RiArrowRightSLine className="size-4 text-foreground-icon-tertiary transition-colors group-hover:text-accent-700" aria-hidden />
          </button>
          <button type="button" onClick={() => openTemplate('salaryCertificate')} className={templateCard}>
            <span className={templateIcon}>
              <RiBriefcaseLine className="size-4" aria-hidden />
            </span>
            <span className="flex-1">
              <span className="block text-body-medium text-text-primary">Salary Certificate</span>
              <span className="mt-0.5 block text-caption-1-regular text-text-tertiary">Operational staff certificate</span>
            </span>
            <RiArrowRightSLine className="size-4 text-foreground-icon-tertiary transition-colors group-hover:text-accent-700" aria-hidden />
          </button>
        </div>
      </KitPage>
    );
  }

  // ── Step 2: Form ──────────────────────────────────────────────────────────
  const formTitle = isSalaryCertificate ? 'Salary Certificate' : 'Payout Receipt - 2026';
  const doneChip = (label) => (
    <Chip color="lime" className="gap-1">
      <RiCheckboxCircleLine className="size-3.5" aria-hidden /> {label}
    </Chip>
  );

  return (
    <KitPage maxWidth="max-w-5xl">
      {/* Header */}
      <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
        <div className="flex items-center gap-3">
          <Button
            variant="ghost"
            iconOnly
            leadingIcon={RiArrowLeftSLine}
            aria-label="Back to templates"
            onClick={() => { setStep('select'); setDownloaded(false); }}
          />
          <h1 className="text-title-3-semibold text-text-primary">{formTitle}</h1>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {downloaded && doneChip('Downloaded!')}
          {printed && doneChip('Print opened')}
          {emailSent && doneChip('Email sent')}
          {autofillingSessions && (
            <Chip color="soft" className="gap-1">
              <Spinner size="sm" aria-hidden /> Filling sessions
            </Chip>
          )}
          <Button variant="secondary" leadingIcon={RiSaveLine} onClick={savePayoutReceiptDraft}>
            {draftSaved ? 'Saved' : 'Save'}
          </Button>
          <Button variant="secondary" leadingIcon={downloading ? Spinner : RiPrinterLine} onClick={handlePrintPDF} disabled={downloading}>
            {downloading ? 'Generating…' : 'Print'}
          </Button>
          <Button
            variant="secondary"
            leadingIcon={emailSending ? Spinner : RiSendPlaneLine}
            onClick={handleEmailPDF}
            disabled={downloading || emailSending}
            title={selectedEmail ? `Email to ${selectedEmail}` : 'Select a recipient email first'}
          >
            {emailSending ? 'Sending…' : 'Email'}
          </Button>
          <Button leadingIcon={downloading ? Spinner : RiDownloadLine} onClick={() => { if (certificateHasName()) setShowConfirm(true); }} disabled={downloading}>
            {downloading ? 'Generating…' : 'Download PDF'}
          </Button>
        </div>
      </div>

      {isSalaryCertificate ? (
        <SalaryCertificateForm
          data={salaryCertificateData}
          onChange={setSalaryCertificateData}
          savedEmployees={savedEmployees}
          employeesState={employeesState}
          onRetryEmployees={retrySalaryEmployees}
          onSelectEmployee={applySalaryEmployee}
          onSaveEmployee={saveSalaryEmployee}
          onGenerateReceiptNo={generateReceiptNoForCurrentTemplate}
        />
      ) : (
        <>
        {doctorsError && <LoadError message={doctorsError} onRetry={() => setDoctorsTry((n) => n + 1)} />}
        {autofillFailed && <LoadError message={autofillFailed.message} onRetry={() => applyRecipientToCurrentTemplate(autofillFailed.recipient)} />}
        <PayoutReceiptForm
          data={payoutReceiptData}
          onChange={setPayoutReceiptData}
          onSaveDraft={savePayoutReceiptDraft}
          saved={draftSaved}
          doctors={doctors}
          savedRecipients={savedRecipients}
          onSelectRecipient={applyRecipientToCurrentTemplate}
          onAddRecipient={addSavedRecipient}
          onGenerateReceiptNo={generateReceiptNoForCurrentTemplate}
          loadingDoctors={loadingDoctors}
          calculatingSessions={autofillingSessions}
          readSessionTypes={readSessionTypes}
          saveSessionTypes={saveSessionTypes}
        />
        </>
      )}

      {/* Confirm */}
      <Modal isOpen={showConfirm} onOpenChange={setShowConfirm} size="sm">
        <ModalHeader icon={RiDownloadLine} title="Confirm Download" />
        <ModalBody>
          <p className="mb-1 text-body-regular text-text-secondary">
            Generating {isSalaryCertificate ? 'salary certificate' : 'payout receipt'} for:
          </p>
          <p className="mb-4 text-body-semibold text-accent-700">
            {selectedDisplayName || '(No name entered)'}
          </p>
          <p className="text-caption-1-regular text-text-tertiary">
            Please verify all details are correct. The PDF will be saved directly to your device using the official template.
          </p>
        </ModalBody>
        <ModalFooter>
          <Button variant="secondary" className="flex-1" onClick={() => setShowConfirm(false)}>
            Review Again
          </Button>
          <Button className="flex-1" onClick={handleDownloadPDF}>
            Confirm &amp; Download
          </Button>
        </ModalFooter>
      </Modal>
    </KitPage>
  );
}
