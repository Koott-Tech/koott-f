'use client';

/**
 * Therapist → a blog post Marketing asked them to check for clinical accuracy.
 * Read-only preview; comments go on the task, then the therapist marks it done.
 * On the BoardUI kit since story 16.2.
 */
import { useEffect, useState } from 'react';
import { staffFetch, tasksApi } from '@/lib/api/staff';
import { CARD, PageSpinner, TEXTAREA } from '@/components/admin/kit/pageUi';
import BoardRoot from '@/components/admin/BoardRoot';
import { Button } from '@/components/board/base/buttons/button';
import { cx } from '@/lib/board/cx';

// The post is staff-written HTML/markdown: shown as plain paragraphs here (no markup run).
const toParagraphs = (html) => String(html || '')
  .replace(/<\s*(br|\/p|\/h\d|\/li)\s*\/?>/gi, '\n').replace(/<[^>]+>/g, '')
  .replace(/&nbsp;/g, ' ').replace(/&amp;/g, '&').replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&#39;/g, "'").replace(/&quot;/g, '"')
  .split(/\n{1,}/).map((p) => p.replace(/^#+\s*/, '').trim()).filter(Boolean);

export default function BlogReview() {
  const [data, setData] = useState(null);
  const [err, setErr] = useState('');
  const [comment, setComment] = useState('');
  const [state, setState] = useState('');
  const taskId = typeof window !== 'undefined' ? new URLSearchParams(window.location.search).get('task') : null;

  useEffect(() => {
    if (!taskId) { setErr('Open this from your task.'); return; }
    staffFetch(`/blog-calendar/review/${taskId}`).then(setData).catch((e) => setErr(e.message));
  }, [taskId]);

  const finish = async (done) => {
    setState('saving');
    try {
      if (comment.trim()) await tasksApi.comment(taskId, comment.trim(), []);
      if (done) await tasksApi.update(taskId, { status: 'done' });
      setState(done ? 'done' : 'commented'); setComment('');
    } catch (e) { setState(e.message); }
  };

  return (
    <BoardRoot>
      <div className="mx-auto flex w-full max-w-3xl min-w-0 flex-col gap-4 p-4 sm:p-6">
        <div className="text-caption-1-medium uppercase tracking-wide text-text-secondary">Clinical check</div>
        {err && <div role="alert" className="rounded-2lg bg-notification-error-background px-3 py-2 text-body-regular text-notification-error-foreground">{err}</div>}
        {!data && !err && <PageSpinner label="Loading…" className="py-10" />}
        {data && (
          <>
            <div className="flex flex-col gap-1">
              <h1 className="text-title-1-semibold text-text-primary">{data.blog.title}</h1>
              {data.blog.excerpt && <p className="text-body-regular text-text-secondary">{data.blog.excerpt}</p>}
            </div>
            <article className={cx(CARD, 'space-y-3 p-5 text-body-regular leading-relaxed text-text-primary')}>
              {toParagraphs(data.blog.content).map((p, i) => <div key={i}>{p}</div>)}
            </article>
            <div className={cx(CARD, 'flex flex-col gap-2 p-4')}>
              <label htmlFor="blog-review-notes" className="text-body-semibold text-text-primary">Your notes for Marketing</label>
              <textarea id="blog-review-notes" rows={4} value={comment} onChange={(e) => setComment(e.target.value)} placeholder="Anything clinically wrong, missing or unclear — quote the line." className={cx(TEXTAREA, 'w-full')} />
              <div className="flex flex-wrap justify-end gap-2">
                <Button variant="secondary" disabled={!comment.trim() || state === 'saving'} onClick={() => finish(false)}>Send notes</Button>
                <Button disabled={state === 'saving' || data.task.status === 'done' || state === 'done'} onClick={() => finish(true)}>Checked — mark done</Button>
              </div>
              {state === 'done' && <div role="status" className="text-body-regular text-status-lime-text">Thanks — Marketing can see it&apos;s checked.</div>}
              {state === 'commented' && <div role="status" className="text-body-regular text-status-lime-text">Notes sent on the task.</div>}
              {state && !['saving', 'done', 'commented'].includes(state) && <div role="alert" className="text-body-regular text-text-destructive">{state}</div>}
            </div>
          </>
        )}
      </div>
    </BoardRoot>
  );
}
