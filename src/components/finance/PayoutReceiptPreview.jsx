'use client';

/**
 * Payouts → Mark as Paid → "Preview receipt & send".
 * Builds the therapist's payout receipt from exactly the sessions being paid, on the same
 * letterhead PDF as Finance → Receipts, shows the numbers and the PDF, and on confirm marks
 * the payout as paid and then emails it. Nothing is sent or saved before the confirm button.
 *
 * The order matters: a therapist must never hold a receipt for a payout that was refused.
 * Once it is marked (`paid`), this step can only send: it never marks again. The receipt goes
 * out only when its figures are the ones koott-b saved.
 */
import { useCallback, useEffect, useRef, useState } from 'react';
import { RiAlertLine, RiPrinterLine, RiRefreshLine, RiSendPlaneLine } from '@remixicon/react';
import { financeApi } from '@/lib/api/staff';
import {
  buildPayoutReceipt,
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
import { figuresInWords, paise, receiptFigures, receiptMatches } from '@/lib/payouts';
import { cx } from '@/lib/board/cx';

const inr = (n) => `₹${fmtReceipt(n, { decimals: false })}`;
const exact = (n) => `₹${fmtReceipt(n)}`; // as the PDF prints its totals
const fmtDay = (ymd) => new Date(`${ymd}T00:00:00`).toLocaleDateString('en-IN', { day: '2-digit', month: 'short', year: 'numeric' });

/**
 * onMark() → { ok, paid (koott-b's answer), message }. onSent(paid): all done. onUnsent(message):
 * marked as paid, the receipt not sent (or not known to be), this step over.
 */
export default function PayoutReceiptPreview({ payout, sessions, period, payoutAmount, receiptNo, onBack, onClose, onMark, onSent, onUnsent }) {
  const [data, setData] = useState(null);
  const [error, setError] = useState('');
  const [pdfUrl, setPdfUrl] = useState('');
  const [rendering, setRendering] = useState(false);
  const [busy, setBusy] = useState('');
  const urlRef = useRef('');
  const [paid, setPaid] = useState(null); // koott-b's answer once the payout is marked as paid
  const sendingRef = useRef(false);
  const [maybeSent, setMaybeSent] = useState(false); // a try whose answer never came, or could not be read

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
        const built = await buildPayoutReceipt({
          financeApi,
          psychologistId: payout.psychologist_id,
          sessions,
          receiptNo,
          doctor: payout.psychologist ? { first_name: payout.psychologist.first_name, last_name: payout.psychologist.last_name, ...(payout.psychologist.email ? { email: payout.psychologist.email } : {}) } : undefined,
        });
        if (!live) return;
        const fixed = { ...built, tdsPercent: '10' }; // TDS on therapist payouts is fixed at 10%
        setData(fixed);
        render(fixed);
      } catch (e) {
        if (live) setError(e?.message || 'Could not build the receipt');
      }
    })();
    return () => { live = false; if (urlRef.current) URL.revokeObjectURL(urlRef.current); };
  }, [payout, sessions, receiptNo, render]);

  const t = data ? payoutReceiptTotals(data) : null;
  const mismatch = t && payoutAmount != null && t.subtotal !== paise(Number(payoutAmount));
  const emailOk = /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(String(data?.recipientEmail || '').trim());
  const fileName = data ? `${safeFilePart(data.name)}-payout-receipt-${safeFilePart(data.receiptNo)}.pdf` : 'receipt.pdf';

  const print = () => {
    if (!pdfUrl) return;
    const w = window.open(pdfUrl, '_blank');
    if (!w) { setError('Popup blocked. Allow popups to print the receipt.'); return; }
    setTimeout(() => { w.focus(); w.print(); }, 700);
  };

  // Neither Receipts nor the Completed tab can fill a receipt from sessions already paid.
  const byHand = data ? `To send one, use Finance → Receipts with receipt no. ${data.receiptNo} and enter its rows by hand: sessions already paid are not filled in there, but the Completed tab lists them.` : '';

  // It is under a long receipt on a phone: brought into view, once, when it arrives.
  const errorRef = useRef(null);
  useEffect(() => { if (error) errorRef.current?.scrollIntoView({ block: 'nearest' }); }, [error]);

  const confirm = async () => {
    if (!data || !emailOk || sendingRef.current || (mismatch && !paid)) return;
    sendingRef.current = true;
    setError('');
    let settled = paid;
    let asked = false; // was the e-mail asked for at all?
    try {
      // Drawn first: a receipt that can't be made must not leave a payout marked without one.
      setBusy(settled ? 'Sending receipt…' : 'Marking as paid…');
      const bytes = await generatePayoutReceiptPDF(data);
      if (!settled) {
        const marked = await onMark();
        if (!marked.ok) { setError(marked.message); return; }
        settled = marked.paid;
        const stated = receiptFigures({ count: sessions.length, amount: t.subtotal, tdsPercent: t.tdsPercent });
        if (!receiptMatches(stated, settled)) {
          onUnsent(`The payout is marked as paid; do not mark it again. The receipt was not sent, because its amounts differ from what was saved. On the receipt: ${figuresInWords(stated)}. Saved: ${figuresInWords(settled)}. ${byHand}`);
          return;
        }
        setPaid(settled);
        setBusy('Sending receipt…');
      }
      asked = true;
      const mail = await financeApi.sendReceiptEmail({
        to: String(data.recipientEmail).trim(),
        recipientName: data.name,
        template: 'payoutReceipt',
        receiptNo: data.receiptNo,
        fileName,
        pdfBase64: pdfBytesToBase64(bytes),
      });
      if (mail?.success !== true) throw Object.assign(new Error(mail?.message || ''), { body: mail });
      onSent(settled);
    } catch (e) {
      if (!settled) setError(`Receipt not sent, nothing marked as paid: ${e?.message || 'the receipt could not be made'}`);
      else if (!asked || e?.body?.success === false || (e?.status >= 400 && e.status < 500 && e.status !== 408)) {
        const again = maybeSent ? 'An earlier try may have gone out: check with the therapist before you send it again.' : 'You can send it again here.';
        setError(`The payout is marked as paid, but the receipt was not sent: ${e?.message || 'email failed'}. ${again}`);
      } else {
        // No answer, a time-out, a gateway's own error page, an answer that can't be read.
        setMaybeSent(true);
        setError('The payout is marked as paid. It is not known whether the receipt went out. Check with the therapist before you send it again.');
      }
    } finally {
      sendingRef.current = false;
      setBusy('');
    }
  };

  const close = () => {
    if (!paid) onClose();
    else if (maybeSent) onUnsent(`The payout is marked as paid; do not mark it again. It is not known whether its receipt, no. ${data.receiptNo}, went out. Check with the therapist before you send it again from Finance → Receipts.`);
    else onUnsent(`The payout is marked as paid, but its receipt was not sent from here. ${byHand}`);
  };

  const row = 'flex justify-between gap-3';
  const key = 'text-text-secondary';

  return (
    <Modal
      isOpen
      onOpenChange={(open) => { if (!open && !busy) close(); }}
      isDismissable={!busy}
      size="xl"
      aria-label="Payout receipt preview"
      className="max-h-[94vh]"
    >
      <ModalHeader title="Payout receipt" description={paid ? `The payout is marked as paid.${maybeSent ? '' : ' Only the receipt is still to be sent.'}` : 'Check the numbers. Nothing is sent or marked as paid until you confirm.'} />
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
                  {t.rows.length === 0 && <tr><td colSpan={4} className="py-4 text-center text-text-secondary">No unpaid sessions found for this period.</td></tr>}
                  {t.rows.map((r, i) => (
                    <tr key={`${r.type}-${i}`} className="border-b border-separator-border"><td className="py-1.5">{r.type}</td><td className="py-1.5 text-right">{r.number}</td><td className="py-1.5 text-right">{r.unitPrice === '' ? '' : inr(r.unitPrice)}</td><td className="py-1.5 text-right">{inr(r.amount)}</td></tr>
                  ))}
                  <tr><td colSpan={3} className="pt-2 text-text-secondary">Subtotal</td><td className="pt-2 text-right tabular-nums">{exact(t.subtotal)}</td></tr>
                  <tr>
                    <td colSpan={3} className="py-1 text-text-secondary">Less TDS (10%)</td>
                    <td className="py-1 text-right tabular-nums">− {exact(t.tds)}</td>
                  </tr>
                  <tr className="border-t-2 border-separator-border-strong font-semibold"><td colSpan={3} className="py-2">Amount paid to therapist</td><td className="py-2 text-right tabular-nums text-status-lime-text">{exact(t.total)}</td></tr>
                </tbody>
              </table>

              {mismatch && (
                <div className="flex gap-2 rounded-lg bg-status-yellow-background px-3 py-2 text-caption-1-regular text-status-yellow-text">
                  <RiAlertLine className="size-4 shrink-0" aria-hidden />
                  <span>The receipt subtotal ({exact(t.subtotal)}) doesn&apos;t match the payout on this screen ({exact(payoutAmount)}), so this receipt can&apos;t be sent. Go back to mark the payout as paid without it.</span>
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
          {error && <div ref={errorRef} className="rounded-lg bg-notification-error-background px-3 py-2 text-body-regular text-notification-error-foreground lg:col-span-2" role="alert">{error}</div>}
        </div>
      </ModalBody>
      <ModalFooter>
        <Button variant="secondary" onClick={paid ? close : onBack} disabled={!!busy}>{paid ? 'Close' : 'Back'}</Button>
        <Button variant="secondary" leadingIcon={RiPrinterLine} onClick={print} disabled={!pdfUrl || !!busy}>Print</Button>
        <Button leadingIcon={busy ? Spinner : RiSendPlaneLine} onClick={confirm} disabled={!data || !emailOk || !!busy || !(t?.subtotal > 0) || (mismatch && !paid)}>
          {busy || (paid ? 'Send receipt' : <>Send receipt &amp; mark as paid</>)}
        </Button>
      </ModalFooter>
    </Modal>
  );
}
