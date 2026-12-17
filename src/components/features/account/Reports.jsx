'use client';

/**
 * Reports (/profile/reports) on the account chassis (story 5.1). No Figma frame draws
 * it: the rows are Payments' card (8074:13442), the two sheets the Sheet primitive
 * (3.11's rules: focus in, Esc and the veil close, focus goes back; one sheet at a
 * time, EX-5). Today's words and calls: GET /clients/sessions?status=completed, five
 * to a page (through useApi), free assessments left out; feedback through
 * clientApi.submitSessionFeedback.
 *
 *   a row             the therapist, "Session with …", the day and time (India's),
 *                     View Complete Report, and Give Feedback or "Feedback Submitted"
 *   the report sheet  Session Details (Date, Time, Psychologist), Session Summary,
 *                     Session Report, Your Feedback. Never the therapist's own notes:
 *                     summary_notes and the part of session_notes before
 *                     "--- Report ---" are not shown (subpageData's reportOf)
 *   the feedback sheet  the rating and the words, both needed as today
 */

import { useCallback, useState } from 'react';
import { useApi } from '@/lib/api/useApi';
import { clientApi, clientReads } from '@/lib/api/client';
import { StateBlock } from '@/components/composites/StateBlock';
import { PriceRow } from '@/components/composites/Bill';
import { Avatar } from '@/components/primitives/Avatar';
import { Button } from '@/components/primitives/Button';
import { Icon } from '@/components/primitives/Icon';
import { Sheet } from '@/components/primitives/Sheet';
import { Stars } from '@/components/primitives/Stars';
import { StatusPill } from '@/components/primitives/StatusPill';
import { TextArea } from '@/components/primitives/TextArea';
import { useFormErrors } from '@/components/primitives/Field';
import { formatSessionDate } from '@/lib/sessionDate';
import { normalizeImageUrl } from '@/lib/urlNormalizer';
import { ListSkeleton, Pager, Subpage, listState } from './Subpage';
import { nameOf } from './shared';
import { hasFeedback, reportDay, reportOf, reportTime, reportsOf, summaryOf } from './subpageData';
import shell from './account.module.css';
import styles from './subpages.module.css';

const PER_PAGE = 5;

function Block({ title, text, warm = false }) {
  if (!text) return null;
  return (
    <section className={styles.block}>
      <h3 className={styles.blockTitle}>{title}</h3>
      <p className={`${styles.blockText}${warm ? ` ${styles.blockWarm}` : ''}`}>{text}</p>
    </section>
  );
}

/** The full report: today's blocks, and nothing of the therapist's own notes. */
export function ReportBody({ session }) {
  const who = nameOf(session.psychologist);
  return (
    <div className={styles.sheetBody}>
      <section className={styles.block}>
        <h3 className={styles.blockTitle}>Session Details</h3>
        <PriceRow label="Date" value={reportDay(session.scheduled_date)} />
        <PriceRow label="Time" value={reportTime(session.scheduled_time)} />
        <PriceRow label="Psychologist" value={who} />
      </section>
      <Block title="Session Summary" text={summaryOf(session)} />
      <Block title="Session Report" text={reportOf(session)} />
      <Block title="Your Feedback" text={session.feedback || ''} warm />
    </div>
  );
}

/** The feedback form: a rating and the words, both needed (today's rule and lines). */
function FeedbackForm({ session, onDone, onCancel }) {
  const [feedback, setFeedback] = useState('');
  const [rating, setRating] = useState(0);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const form = useFormErrors();
  const [ratingError, setRatingError] = useState('');

  const submit = async (e) => {
    e.preventDefault();
    setError('');
    const missingRating = rating === 0 ? 'Please provide a rating' : null;
    setRatingError(missingRating || '');
    const ok = form.check({ feedback: feedback.trim() ? null : 'Feedback is required' });
    if (missingRating) {
      // The stars come first on the form, so focus goes there.
      document.querySelector('[data-feedback-rating] input')?.focus();
      return;
    }
    if (!ok) return;
    setBusy(true);
    try {
      await clientApi.submitSessionFeedback(session.id, { feedback: feedback.trim(), rating });
      onDone();
    } catch (err) {
      setError(err?.message || 'Failed to submit feedback');
    } finally {
      setBusy(false);
    }
  };

  return (
    <form className={styles.sheetBody} noValidate onSubmit={submit}>
      <section className={styles.block}>
        <h3 className={styles.blockTitle}>Session Details</h3>
        <PriceRow label="Therapist:" value={nameOf(session.psychologist)} />
        <PriceRow label="Date:" value={formatSessionDate(session.scheduled_date)} />
        <PriceRow label="Time:" value={reportTime(session.scheduled_time)} />
        <PriceRow label="Status:" value={String(session.status || '').replace(/^./, (c) => c.toUpperCase())} />
      </section>

      <div className={styles.rating} data-feedback-rating="">
        <p className={styles.ratingLabel} aria-hidden="true">Session Rating <span className={styles.req}>*</span></p>
        <div className={styles.ratingRow}>
          <Stars input label="Session Rating" value={rating} onChange={(n) => { setRating(n); setRatingError(''); }} size={32} isDisabled={busy} />
          <span className={styles.ratingNote}>{rating > 0 ? `${rating} out of 5 stars` : 'Click to rate'}</span>
        </div>
        {ratingError ? (
          <p className={styles.rowError} role="alert"><Icon name="alert-circle" size={16} tone="current" /><span>{ratingError}</span></p>
        ) : null}
      </div>

      <TextArea
        label={<>Session Feedback <span className={styles.req} aria-hidden="true">*</span></>}
        isRequired
        value={feedback}
        onChange={(v) => { setFeedback(v); form.clear('feedback'); }}
        placeholder="Share your experience with this therapy session. What went well? What could be improved? Any specific feedback for the therapist?"
        description="Your feedback helps improve the quality of therapy sessions"
        isDisabled={busy}
        {...form.field('feedback')}
      />

      {error ? (
        <p className={styles.formError} role="alert"><Icon name="alert-circle" size={20} tone="current" /><span>{error}</span></p>
      ) : null}

      <div className={styles.sheetActions}>
        <Button kind="secondary" onPress={onCancel} isDisabled={busy}>Cancel</Button>
        <Button type="submit" iconStart="message-circle-01" loading={busy}>{busy ? 'Submitting...' : 'Submit Feedback'}</Button>
      </div>
    </form>
  );
}

function ReportRow({ session, onReport, onFeedback }) {
  const who = session.psychologist;
  const name = nameOf(who);
  return (
    <article className={styles.card} data-report-card="">
      <div className={styles.head}>
        <Avatar name={name || 'Therapist'} src={who?.cover_image_url ? normalizeImageUrl(who.cover_image_url) : undefined} size={48} decorative />
        <div className={styles.headText}>
          <p className={styles.sub}>{reportDay(session.scheduled_date)} at {reportTime(session.scheduled_time)}</p>
          <h2 className={styles.name}>Session with {name}</h2>
        </div>
      </div>
      <div className={styles.actions}>
        <Button kind="secondary" size="sm" onPress={() => onReport(session)}>View Complete Report</Button>
        {hasFeedback(session) ? (
          <StatusPill tone="success" className={styles.done}>Feedback Submitted</StatusPill>
        ) : (
          <Button kind="secondary" size="sm" iconStart="message-circle-01" onPress={() => onFeedback(session)}>Give Feedback</Button>
        )}
      </div>
    </article>
  );
}

export default function Reports() {
  const [page, setPage] = useState(1);
  const read = useApi(clientReads.sessions, { status: 'completed', page, limit: PER_PAGE });
  const { rows, pages } = reportsOf(read.data, PER_PAGE);
  const { state, retry } = listState(read, (d) => reportsOf(d, PER_PAGE).rows.length === 0);
  // One sheet at a time (EX-5): the report or the feedback form, never both.
  const [open, setOpen] = useState(null);
  const close = useCallback(() => setOpen(null), []);
  const feedbackDone = useCallback(() => {
    setOpen(null);
    read.mutate();
  }, [read]);

  return (
    <Subpage title="Session Reports" name="reports">
      <StateBlock
        state={state}
        busyLabel="Loading your reports"
        skeleton={<ListSkeleton count={2} photo />}
        empty={{ icon: 'file-06', title: 'No reports available', text: 'Session reports will appear here after sessions are completed.' }}
        onRetry={retry}
      >
        <div className={shell.list}>
          {rows.map((s) => (
            <ReportRow key={s.id} session={s} onReport={(x) => setOpen({ kind: 'report', session: x })} onFeedback={(x) => setOpen({ kind: 'feedback', session: x })} />
          ))}
        </div>
        <Pager page={page} pages={pages} onPage={setPage} />
      </StateBlock>

      <Sheet isOpen={open?.kind === 'report'} onOpenChange={(v) => { if (!v) close(); }} title="Complete Session Report">
        {open?.kind === 'report' ? <ReportBody session={open.session} /> : null}
      </Sheet>
      <Sheet isOpen={open?.kind === 'feedback'} onOpenChange={(v) => { if (!v) close(); }} title="Session Feedback">
        {open?.kind === 'feedback' ? <FeedbackForm session={open.session} onDone={feedbackDone} onCancel={close} /> : null}
      </Sheet>
    </Subpage>
  );
}
