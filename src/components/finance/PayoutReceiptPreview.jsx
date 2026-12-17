'use client';

/**
 * Payouts → Mark as Paid → "Preview receipt & send".
 * Builds the therapist's payout receipt exactly like Finance → Receipts (same rows, same
 * letterhead PDF), shows the numbers and the PDF, and on confirm emails it and marks the
 * payout as paid (with the receipt's TDS). Nothing is sent or saved before the confirm button.
 */
import { useCallback, useEffect, useRef, useState } from 'react';
import { RiAlertLine, RiPrinterLine, RiRefreshLine, RiSendPlaneLine } from '@remixicon/react';
import { financeApi } from '@/lib/api/staff';
import {
  buildPayoutReceiptForDoctor,
  payoutReceiptTotals,
  generatePayoutReceiptPDF,
  pdfBytesToBase64,
  safeFilePart,
  fmtReceipt,
} from '@/lib/payoutReceipt';
import { FIELD_SM } from '@/components/admin/kit/pageUi';
import { Button } from '@/components/board/base/buttons/button';
import { Modal, ModalBody, ModalFooter, ModalHeader } from '@/components/board/base/modal/modal';
import { Spinner } from '@/components/board/base/spinner/spinner';
import { cx } from '@/lib/board/cx';

const inr = (n) => `₹${fmtReceipt(n, { decimals: false })}`;
const fmtDay = (ymd) => new Date(`${ymd}T00:00:00`).toLocaleDateString('en-IN', { day: '2-digit', month: 'short', year: 'numeric' });

export default function PayoutReceiptPreview({ payout, month, year, payoutAmount, onBack, onClose, onConfirm }) {
  const [data, setData] = useState(null);
  const [period, setPeriod] = useState(null);
  const [error, setError] = useState('');
  const [pdfUrl, setPdfUrl] = useState('');
  const [rendering, setRendering] = useState(false);
  const [busy, setBusy] = useState('');
  const urlRef = useRef('');

  const render = useCallback(async (d) => {
    setRendering(true);
    try {
      const bytes = await generatePayoutReceiptPDF(d);
      const url = URL.createObjectURL(new Blob([bytes], { type: 'application/pdf' }));
      if (urlRef.current) URL.revokeObjectURL(urlRef.current);
      urlRef.current = url;
      setPdfUrl(url);
    } catch (e) {
      setError(`Could not draw the receipt: ${e?.message || e}`);
    } finally {
      setRendering(false);
    }
  }, []);

  useEffect(() => {
    let live = true;
    (async () => {
      try {
        const r = await buildPayoutReceiptForDoctor({
          financeApi,
          psychologistId: payout.psychologist_id,
          month, year,
          payoutAmount,
          doctor: payout.psychologist ? { first_name: payout.psychologist.first_name, last_name: payout.psychologist.last_name, ...(payout.psychologist.email ? { email: payout.psychologist.email } : {}) } : undefined,
        });
        if (!live) return;
        const fixed = { ...r.data, tdsPercent: '10' }; // TDS on therapist payouts is fixed at 10%
        setData(fixed); setPeriod(r.period);
        render(fixed);
      } catch (e) {
        if (live) setError(e?.message || 'Could not build the receipt');
      }
    })();
    return () => { live = false; if (urlRef.current) URL.revokeObjectURL(urlRef.current); };
  }, [payout, month, year, payoutAmount, render]);

  const t = data ? payoutReceiptTotals(data) : null;
  const mismatch = t && payoutAmount != null && Math.abs(t.subtotal - Number(payoutAmount)) >= 1;
  const emailOk = /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(String(data?.recipientEmail || '').trim());
  const fileName = data ? `${safeFilePart(data.name)}-payout-receipt-${safeFilePart(data.receiptNo)}.pdf` : 'receipt.pdf';

  const print = () => {
    if (!pdfUrl) return;
    const w = window.open(pdfUrl, '_blank');
    if (!w) { setError('Popup blocked. Allow popups to print the receipt.'); return; }
    setTimeout(() => { w.focus(); w.print(); }, 700);
  };

  const confirm = async () => {
    if (!data || !emailOk || busy) return;
    setError('');
    try {
      setBusy('Sending receipt…');
      const bytes = await generatePayoutReceiptPDF(data);
      await financeApi.sendReceiptEmail({
        to: String(data.recipientEmail).trim(),
        recipientName: data.name,
        template: 'payoutReceipt',
        receiptNo: data.receiptNo,
        fileName,
        pdfBase64: pdfBytesToBase64(bytes),
      });
      setBusy('Marking as paid…');
      const ok = await onConfirm({ receipt_no: data.receiptNo });
      if (!ok) setError(`The receipt was emailed to ${data.recipientEmail}, but marking as paid failed. Use Mark as Paid again (the receipt doesn't need to be re-sent).`);
    } catch (e) {
      setError(`Receipt not sent, nothing marked as paid: ${e?.message || 'email failed'}`);
    } finally {
      setBusy('');
    }
  };

  const row = 'flex justify-between gap-3';
  const key = 'text-text-secondary';

  return (
    <Modal
      isOpen
      onOpenChange={(open) => { if (!open && !busy) onClose(); }}
      isDismissable={!busy}
      size="xl"
      aria-label="Payout receipt preview"
      className="max-h-[94vh]"
    >
      <ModalHeader title="Payout receipt" description="Check the numbers. Nothing is sent or marked as paid until you confirm." />
      <ModalBody>
        <div className="grid grid-cols-1 gap-5 py-2 lg:grid-cols-2 [&>*]:min-w-0">
          {!data && !error && (
            <div className="flex items-center justify-center gap-2 py-10 text-body-regular text-text-secondary lg:col-span-2">
              <Spinner size="sm" aria-hidden /> Working out the receipt…
            </div>
          )}
          {data && (
            <div className="flex flex-col gap-4 text-body-regular text-text-primary">
              <div className="flex flex-col gap-1.5 rounded-lg border border-separator-border p-3">
                <div className={row}><span className={key}>To</span><span className="text-right font-medium">{data.name}<span className="block text-caption-1-regular text-text-secondary">{data.designation} · {data.location}</span></span></div>
                <label className={cx(row, 'items-center')}><span className={cx(key, 'shrink-0')}>Email to</span>
                  <input type="email" value={data.recipientEmail} onChange={(e) => setData({ ...data, recipientEmail: e.target.value, email: e.target.value })} aria-invalid={!emailOk || undefined} className={cx(FIELD_SM, 'w-full min-w-0 max-w-[16rem]', !emailOk && 'ring-status-rose-text')} />
                </label>
                <div className={row}><span className={key}>Receipt no.</span><span className="font-mono">{data.receiptNo}</span></div>
                <div className={row}><span className={key}>Date</span><span>{data.date}</span></div>
                {period && <div className={row}><span className={key}>Sessions from</span><span>{fmtDay(period.dateFrom)} – {fmtDay(period.dateTo)}</span></div>}
              </div>

              <table className="w-full text-body-regular">
                <thead><tr className="border-b border-separator-border text-caption-1-medium text-text-secondary"><th className="py-1.5 text-left font-medium">Session type</th><th className="py-1.5 text-right font-medium">No.</th><th className="py-1.5 text-right font-medium">Rate</th><th className="py-1.5 text-right font-medium">Amount</th></tr></thead>
                <tbody>
                  {t.rows.length === 0 && <tr><td colSpan={4} className="py-4 text-center text-text-secondary">No completed unpaid sessions found for this month.</td></tr>}
                  {t.rows.map((r, i) => (
                    <tr key={`${r.type}-${i}`} className="border-b border-separator-border"><td className="py-1.5">{r.type}</td><td className="py-1.5 text-right">{r.number}</td><td className="py-1.5 text-right">{inr(r.unitPrice)}</td><td className="py-1.5 text-right">{inr(r.amount)}</td></tr>
                  ))}
                  <tr><td colSpan={3} className="pt-2 text-text-secondary">Subtotal</td><td className="pt-2 text-right tabular-nums">{inr(t.subtotal)}</td></tr>
                  <tr>
                    <td colSpan={3} className="py-1 text-text-secondary">Less TDS (10%)</td>
                    <td className="py-1 text-right tabular-nums">− {inr(t.tds)}</td>
                  </tr>
                  <tr className="border-t-2 border-separator-border-strong font-semibold"><td colSpan={3} className="py-2">Amount paid to therapist</td><td className="py-2 text-right tabular-nums text-status-lime-text">{inr(t.total)}</td></tr>
                </tbody>
              </table>

              {mismatch && (
                <div className="flex gap-2 rounded-lg bg-status-yellow-background px-3 py-2 text-caption-1-regular text-status-yellow-text">
                  <RiAlertLine className="size-4 shrink-0" aria-hidden />
                  <span>The receipt subtotal ({inr(t.subtotal)}) doesn&apos;t match the payout on this screen ({inr(payoutAmount)}). Check the sessions before sending.</span>
                </div>
              )}
              <p className="text-caption-2-regular text-text-secondary">Same receipt as Finance → Receipts. TDS is fixed at 10%: it is taken from the therapist&apos;s amount and recorded as TDS payable to the government.</p>
            </div>
          )}

          {data && (
            <div className="flex flex-col">
              <div className="mb-1 flex items-center justify-between">
                <span className="text-caption-1-medium text-text-secondary">Receipt preview</span>
                <Button variant="ghost" size="xs" leadingIcon={RiRefreshLine} onClick={() => render(data)}>Refresh</Button>
              </div>
              <div className="relative min-h-[360px] flex-1 overflow-hidden rounded-lg border border-separator-border bg-background-secondary-default">
                {pdfUrl && <iframe title="Payout receipt PDF" src={`${pdfUrl}#toolbar=0&view=FitH`} className="h-full min-h-[360px] w-full" />}
                {rendering && <div className="absolute inset-0 flex items-center justify-center bg-background-full/60"><Spinner size="md" aria-label="Drawing the receipt" /></div>}
              </div>
            </div>
          )}
          {error && <div className="rounded-lg bg-notification-error-background px-3 py-2 text-body-regular text-notification-error-foreground lg:col-span-2" role="alert">{error}</div>}
        </div>
      </ModalBody>
      <ModalFooter>
        <Button variant="secondary" onClick={onBack} disabled={!!busy}>Back</Button>
        <Button variant="secondary" leadingIcon={RiPrinterLine} onClick={print} disabled={!pdfUrl || !!busy}>Print</Button>
        <Button leadingIcon={busy ? Spinner : RiSendPlaneLine} onClick={confirm} disabled={!data || !emailOk || !!busy || !t?.rows.length}>
          {busy || <>Send receipt &amp; mark as paid</>}
        </Button>
      </ModalFooter>
    </Modal>
  );
}
