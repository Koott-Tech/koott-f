'use client';

/**
 * Receipts (/profile/receipts) on the account chassis (story 5.1; EXPERIENCE › Key
 * flows › Flow 4). No Figma frame draws it: the cards are Payments' card (8074:13442),
 * the amount a PriceRow (3.3's Bill). Today's words and calls: GET /clients/receipts
 * (getReceipts, through useApi), five to a page.
 *
 *   a card       "Session with <therapist>", Package of n / Individual, the receipt's
 *                number, Session Date and Session Time (India's), Amount Paid, and
 *                Download Receipt
 *   download     clientApi.downloadReceipt: a PDF is saved as Receipt-<number>.pdf; a
 *                legacy receipt's stored file (`file_url`) or the link koott-b answers
 *                (`downloadUrl`) opens only through lib/httpsLink. Then a "Downloaded"
 *                toast. A failure shows koott-b's message under that card only.
 *
 * A signed-out visitor never gets here (the sign-in guard), so the old "No
 * authentication token found" line is gone.
 */

import { useCallback, useState } from 'react';
import { useApi } from '@/lib/api/useApi';
import { clientApi, clientReads } from '@/lib/api/client';
import { StateBlock } from '@/components/composites/StateBlock';
import { PriceRow } from '@/components/composites/Bill';
import { Copy } from '@/components/composites/SessionCard';
import { Button } from '@/components/primitives/Button';
import { Icon } from '@/components/primitives/Icon';
import { showToast } from '@/components/primitives/Toast';
import { inr } from '@/lib/format';
import { openHttps } from '@/lib/httpsLink';
import { ListSkeleton, Pager, Subpage, listState } from './Subpage';
import { receiptDay, receiptKind, receiptTime, receiptsOf } from './subpageData';
import shell from './account.module.css';
import styles from './subpages.module.css';

const PER_PAGE = 5;

/** Save a PDF answer as a file. */
function savePdf(blob, name) {
  const url = window.URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = name;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  setTimeout(() => window.URL.revokeObjectURL(url), 1000);
}

/**
 * Download one receipt as today's page did. Resolves when it is done, throws an Error
 * with koott-b's message (or today's words) when it is not.
 */
export async function downloadReceiptFile(receipt) {
  const receiptId = receipt.id || receipt.receipt_id || receipt.session_id;
  if (receipt.file_url) {
    if (!openHttps(receipt.file_url)) throw new Error('Failed to download receipt');
    return;
  }
  const result = await clientApi.downloadReceipt(receiptId);
  if (result?.success && result.blob && result.contentType === 'application/pdf') {
    savePdf(result.blob, `Receipt-${receipt.receipt_number || receiptId}.pdf`);
    return;
  }
  const link = result?.data?.downloadUrl || result?.downloadUrl;
  if (result?.success && link) {
    if (!openHttps(link)) throw new Error('Failed to download receipt');
    return;
  }
  throw new Error(result?.message || 'Failed to download receipt');
}

function ReceiptCard({ receipt }) {
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const download = useCallback(async () => {
    if (busy) return;
    setBusy(true);
    setError('');
    try {
      await downloadReceiptFile(receipt);
      showToast('Downloaded');
    } catch (err) {
      setError(err?.message || 'Failed to download receipt. Please try again.');
    } finally {
      setBusy(false);
    }
  }, [busy, receipt]);

  return (
    <div>
      <article className={styles.card} data-receipt-card="">
        <div className={styles.head}>
          <div className={styles.headText}>
            <p className={styles.name}>Session with {receipt.psychologist_name}</p>
            <p className={styles.sub}>{receiptKind(receipt)}</p>
          </div>
        </div>
        {receipt.receipt_number ? (
          <span className={styles.id}>
            <span className={styles.idK}>ID:</span>
            <span>{receipt.receipt_number}</span>
            <Copy value={String(receipt.receipt_number)} label="Copy the receipt number" />
          </span>
        ) : null}
        <div className={styles.rule} />
        <div className={styles.facts}>
          <PriceRow label="Session Date" value={receiptDay(receipt.session_date)} />
          <PriceRow label="Session Time" value={receiptTime(receipt.session_time)} />
          <PriceRow label="Amount Paid" value={inr(receipt.amount)} strong />
        </div>
        <Button kind="quiet" fullWidth iconStart="download-01" className={styles.rail} loading={busy} onPress={download}>
          Download Receipt
        </Button>
      </article>
      {error ? (
        <p className={styles.rowError} role="alert">
          <Icon name="alert-circle" size={16} tone="current" />
          <span>{error}</span>
        </p>
      ) : null}
    </div>
  );
}

export default function Receipts() {
  const read = useApi(clientReads.receipts);
  const [page, setPage] = useState(1);
  const all = receiptsOf(read.data);
  const { state, retry } = listState(read, (d) => receiptsOf(d).length === 0);
  const pages = Math.ceil(all.length / PER_PAGE);
  const shown = all.slice((page - 1) * PER_PAGE, page * PER_PAGE);

  return (
    <Subpage title="Payment Receipts" name="receipts">
      <StateBlock
        state={state}
        busyLabel="Loading your receipts"
        skeleton={<ListSkeleton count={2} />}
        empty={{ icon: 'receipt', title: 'No receipts found', text: 'Receipts will appear here after you complete a paid session.' }}
        onRetry={retry}
      >
        <div className={shell.list}>
          {shown.map((r) => <ReceiptCard key={r.id} receipt={r} />)}
        </div>
        <Pager page={page} pages={pages} onPage={setPage} />
      </StateBlock>
    </Subpage>
  );
}
