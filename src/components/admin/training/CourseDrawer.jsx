'use client';

import {
  RiAddLine,
  RiAttachment2,
  RiDeleteBinLine,
  RiEditLine,
  RiEyeOffLine,
  RiPlayCircleLine,
  RiSendPlaneLine,
} from '@remixicon/react';
import { Chip } from '@/components/board/base/badges/chip';
import { Button } from '@/components/board/base/buttons/button';
import { IconButton } from '@/components/board/base/buttons/icon-button';
import { DetailDrawer, formatWhen } from '@/components/admin/kit';
import { audienceLabel, courseState, courseSummary, findLearner, progressText } from './trainingData';

const muted = (text) => <span className="text-text-tertiary">{text}</span>;

function LessonList({ course, onEditLesson, onRemoveLesson }) {
  const lessons = course.lessons || [];
  if (!lessons.length) return <p className="text-text-secondary">No lessons yet. Add the first one.</p>;
  return (
    <ol className="flex flex-col divide-y divide-border-table rounded-xl border border-border-button-default">
      {lessons.map((l, i) => (
        <li key={l.id} className="flex min-w-0 items-start gap-2 px-3 py-2">
          <span className="mt-0.5 w-5 shrink-0 text-caption-1-regular text-text-tertiary tabular-nums">{i + 1}.</span>
          <span className="flex min-w-0 flex-1 flex-col gap-0.5">
            <span className="break-words text-body-medium text-text-primary">{l.title}</span>
            {l.video_url || l.resource_url ? (
              <span className="flex flex-wrap gap-x-3 gap-y-1 text-caption-1-regular">
                {l.video_url ? (
                  <a href={l.video_url} target="_blank" rel="noreferrer" className="inline-flex items-center gap-1 text-text-primary underline underline-offset-2 hover:text-text-secondary">
                    <RiPlayCircleLine className="size-3.5 shrink-0" aria-hidden />
                    Video
                  </a>
                ) : null}
                {l.resource_url ? (
                  <a href={l.resource_url} target="_blank" rel="noreferrer" className="inline-flex items-center gap-1 text-text-primary underline underline-offset-2 hover:text-text-secondary">
                    <RiAttachment2 className="size-3.5 shrink-0" aria-hidden />
                    Resource
                  </a>
                ) : null}
              </span>
            ) : null}
          </span>
          <span className="flex shrink-0 items-center gap-1">
            <IconButton icon={RiEditLine} size="small" aria-label={`Edit ${l.title}`} onClick={() => onEditLesson(l)} />
            <IconButton icon={RiDeleteBinLine} size="small" aria-label={`Remove ${l.title}`} onClick={() => onRemoveLesson(l)} />
          </span>
        </li>
      ))}
    </ol>
  );
}

/**
 * CourseDrawer: one course (`?course=<id>`): what it covers, its lessons
 * (add, edit, remove), and for a published course how far its people are.
 * Publish / Unpublish is the primary action; Edit and Add a lesson sit next
 * to it; Delete course is in the ⋮ menu (typed confirm on the page).
 */
export function CourseDrawer({
  course,
  courseId,
  progress,
  isOpen,
  onClose,
  isLoading,
  error,
  onRetry,
  isPublishing,
  onPublish,
  onEdit,
  onAddLesson,
  onEditLesson,
  onRemoveLesson,
  onDelete,
}) {
  const c = course;
  const summary = c?.is_published ? courseSummary(progress, c.id) : null;
  const sections = c
    ? [
        {
          id: 'about',
          title: 'About',
          content: (
            <dl className="grid grid-cols-[7rem_1fr] gap-x-3 gap-y-2">
              <dt className="text-text-secondary">Description</dt>
              <dd className="min-w-0 whitespace-pre-wrap break-words">{c.description || muted('None')}</dd>
              <dt className="text-text-secondary">For</dt>
              <dd>{audienceLabel(c.audience)}</dd>
              <dt className="text-text-secondary">Required</dt>
              <dd>{c.required ? 'Yes: everyone in the group gets a task when it is published' : 'No'}</dd>
              <dt className="text-text-secondary">Created</dt>
              <dd>{c.created_at ? formatWhen(c.created_at) : muted('N/A')}</dd>
            </dl>
          ),
        },
        {
          id: 'lessons',
          title: `Lessons (${(c.lessons || []).length})`,
          content: (
            <div className="flex flex-col items-start gap-3">
              <div className="w-full">
                <LessonList course={c} onEditLesson={onEditLesson} onRemoveLesson={onRemoveLesson} />
              </div>
              <Button variant="secondary" size="small" leadingIcon={RiAddLine} onClick={() => onAddLesson(c)}>
                Add a lesson
              </Button>
            </div>
          ),
        },
        summary
          ? {
              id: 'progress',
              title: 'Progress',
              content: summary.people ? (
                <p>
                  {summary.finished} of {summary.people} finished · {summary.started} in progress
                </p>
              ) : (
                <p className="text-text-secondary">Nobody is in this course’s group yet.</p>
              ),
            }
          : null,
      ].filter(Boolean)
    : [];

  return (
    <DetailDrawer
      isOpen={isOpen}
      onClose={onClose}
      title={c ? c.title : undefined}
      aria-label={c ? undefined : 'Course'}
      subtitle={c ? `${audienceLabel(c.audience)} · ${(c.lessons || []).length} lesson(s)` : undefined}
      chips={
        c
          ? [
              { id: 'state', label: c.is_published ? 'Published' : 'Draft', color: c.is_published ? 'lime' : 'neutral' },
              { id: 'aud', label: audienceLabel(c.audience), color: 'soft' },
              c.required ? { id: 'req', label: 'Required', color: 'orange' } : null,
            ].filter(Boolean)
          : null
      }
      primaryAction={
        c
          ? {
              label: c.is_published ? 'Unpublish' : 'Publish',
              icon: c.is_published ? RiEyeOffLine : RiSendPlaneLine,
              isPending: isPublishing,
              onPress: () => onPublish(c, !c.is_published),
            }
          : undefined
      }
      secondaryActions={c ? [{ id: 'edit', label: 'Edit', icon: RiEditLine, onPress: () => onEdit(c) }] : []}
      menuActions={c ? [{ id: 'delete', label: 'Delete course…', icon: RiDeleteBinLine, isDanger: true, onPress: () => onDelete(c) }] : []}
      sections={sections}
      size="md"
      isLoading={!c && isLoading}
      error={!c && !isLoading && courseId ? error || 'This course isn’t on the list. It may have been deleted.' : null}
      onRetry={onRetry}
    />
  );
}

/**
 * LearnerDrawer: one person's training (`?person=<key>`, a progress row):
 * each course they have, how far they are, and a link to the course.
 */
export function LearnerDrawer({ people, personKey, isOpen, onClose, isLoading, error, onRetry, onOpenCourse, progressCourses = [] }) {
  const p = findLearner(people, personKey);
  const titleOf = (id) => progressCourses.find((c) => String(c.id) === String(id))?.title || 'Course';
  return (
    <DetailDrawer
      isOpen={isOpen}
      onClose={onClose}
      title={p ? p.name : undefined}
      aria-label={p ? undefined : 'Person'}
      subtitle={p?.roleLabel}
      sections={
        p
          ? [
              {
                id: 'courses',
                title: 'Courses',
                content: (
                  <ul className="flex flex-col gap-2">
                    {(p.courses || []).map((r) => {
                      const state = courseState(r);
                      return (
                        <li key={r.id} className="flex min-w-0 items-center justify-between gap-2">
                          <button
                            type="button"
                            className="min-w-0 truncate text-left text-body-medium text-text-primary underline underline-offset-2 hover:text-text-secondary"
                            onClick={() => onOpenCourse(r.id)}
                          >
                            {titleOf(r.id)}
                          </button>
                          <Chip variant="caption" color={state === 'finished' ? 'lime' : state === 'in_progress' ? 'yellow' : 'neutral'}>
                            {state === 'finished' ? 'Finished' : `${progressText(r)} lessons`}
                          </Chip>
                        </li>
                      );
                    })}
                  </ul>
                ),
              },
            ]
          : []
      }
      size="md"
      isLoading={!p && isLoading}
      error={!p && !isLoading && personKey ? error || 'This person has no published courses.' : null}
      onRetry={onRetry}
    />
  );
}
