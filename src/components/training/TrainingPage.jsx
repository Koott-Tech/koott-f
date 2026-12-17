'use client';

/**
 * Training (therapists and staff): the courses published for you, lesson by lesson —
 * read, watch, open the resource, mark done. HR sees your progress.
 * On the BoardUI kit since story 16.2.
 */
import { useCallback, useEffect, useState } from 'react';
import { RiArrowLeftSLine, RiPlayFill } from '@remixicon/react';
import { staffFetch } from '@/lib/api/staff';
import EmptyState from '@/components/admin/kit/EmptyState';
import { CARD, KitPage, PageSpinner } from '@/components/admin/kit/pageUi';
import { Button, ButtonLink } from '@/components/board/base/buttons/button';
import { Chip } from '@/components/board/base/badges/chip';
import { ProgressTrack } from '@/components/board/base/progress/progress';
import { cx } from '@/lib/board/cx';

export default function TrainingPage() {
  const [courses, setCourses] = useState(null);
  const [err, setErr] = useState('');
  const [openCourse, setOpenCourse] = useState(null);
  const [lessonIdx, setLessonIdx] = useState(0);

  const load = useCallback(async () => {
    try { setCourses((await staffFetch('/training', { query: { mine: '1' } })).courses); setErr(''); } catch (e) { setErr(e.message); setCourses([]); }
  }, []);
  useEffect(() => { load(); }, [load]);

  const course = courses?.find((c) => c.id === openCourse);
  const lesson = course?.lessons[lessonIdx];
  const toggle = async (l) => {
    try {
      await staffFetch(`/training/lessons/${l.id}/complete`, { method: l.completedAt ? 'DELETE' : 'POST' });
      await load();
      if (!l.completedAt && course && lessonIdx < course.lessons.length - 1) setLessonIdx(lessonIdx + 1);
    } catch (e) { setErr(e.message); }
  };

  return (
    <KitPage title="Training" description="Courses from Koott HR. Your progress is saved as you go." maxWidth="max-w-5xl">
      {err && <div role="alert" className="rounded-2lg bg-notification-error-background px-3 py-2 text-body-regular text-notification-error-foreground">{err}</div>}
      {!courses ? <PageSpinner label="Loading…" className="py-10" /> : !course ? (
        <div className="grid grid-cols-1 gap-3 md:grid-cols-2">
          {courses.map((c) => (
            <button key={c.id} type="button" onClick={() => { setOpenCourse(c.id); setLessonIdx(Math.max(0, c.lessons.findIndex((l) => !l.completedAt))); }}
              className={cx(CARD, 'p-4 text-start outline-none transition-shadow duration-150 ease hover:shadow-sm focus-visible:ring-2 focus-visible:ring-border-focus-ring')}>
              <div className="flex items-start justify-between gap-2">
                <div className="text-body-semibold text-text-primary">{c.title}</div>
                {c.required && <Chip variant="caption" color="yellow" className="shrink-0">Required</Chip>}
              </div>
              {c.description && <div className="mt-1 line-clamp-2 text-caption-1-regular text-text-secondary">{c.description}</div>}
              <ProgressTrack className="mt-3" size="sm" percentage={c.total ? (c.done / c.total) * 100 : 0} />
              <div className="mt-1 text-caption-1-regular text-text-secondary">{c.done}/{c.total} lessons{c.total && c.done === c.total ? ' · finished ✓' : ''}</div>
            </button>
          ))}
          {!courses.length && <div className={cx(CARD, 'border-dashed md:col-span-2')}><EmptyState message="No courses for you yet." /></div>}
        </div>
      ) : (
        <div className="grid grid-cols-1 gap-4 lg:grid-cols-[260px_1fr]">
          <div className="min-w-0">
            <Button variant="ghost" size="small" leadingIcon={RiArrowLeftSLine} className="mb-2" onClick={() => setOpenCourse(null)}>All courses</Button>
            <div className="mb-2 text-body-semibold text-text-primary">{course.title}</div>
            <ol className="flex flex-col gap-1">
              {course.lessons.map((l, i) => (
                <li key={l.id}>
                  <button type="button" onClick={() => setLessonIdx(i)} aria-current={i === lessonIdx ? 'step' : undefined}
                    className={cx('flex w-full items-center gap-2 rounded-2lg px-2.5 py-1.5 text-start text-body-regular outline-none focus-visible:ring-2 focus-visible:ring-border-focus-ring', i === lessonIdx ? 'bg-background-tertiary-default font-medium text-text-primary' : 'text-text-secondary hover:bg-background-secondary-hover')}>
                    <span className="w-4 shrink-0 text-center">{l.completedAt ? '✓' : i + 1}</span><span className="truncate">{l.title}</span>
                  </button>
                </li>
              ))}
            </ol>
          </div>
          {lesson ? (
            <article className={cx(CARD, 'min-w-0 p-5')}>
              <h2 className="text-title-3-semibold text-text-primary">{lesson.title}</h2>
              {lesson.body && <div className="mt-3 whitespace-pre-wrap text-body-regular leading-relaxed text-text-primary">{lesson.body}</div>}
              <div className="mt-4 flex flex-wrap gap-2">
                {lesson.video_url && <ButtonLink size="small" leadingIcon={RiPlayFill} href={lesson.video_url} target="_blank" rel="noreferrer">Watch the video</ButtonLink>}
                {lesson.resource_url && <ButtonLink variant="secondary" size="small" href={lesson.resource_url} target="_blank" rel="noreferrer">Open the resource</ButtonLink>}
              </div>
              <div className="mt-6 flex flex-wrap items-center justify-between gap-2 border-t border-separator-border pt-4">
                <Button variant="ghost" size="small" disabled={lessonIdx === 0} onClick={() => setLessonIdx(lessonIdx - 1)}>‹ Previous</Button>
                <Button variant={lesson.completedAt ? 'secondary' : 'primary'} onClick={() => toggle(lesson)}>
                  {lesson.completedAt ? 'Done ✓ (undo)' : 'Mark as done'}
                </Button>
              </div>
            </article>
          ) : <div className={cx(CARD, 'border-dashed')}><EmptyState message="This course has no lessons yet." /></div>}
        </div>
      )}
    </KitPage>
  );
}
