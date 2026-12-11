'use client';

import { useMemo, useRef, useState } from 'react';
import { RiAddLine, RiArrowRightSLine, RiBookOpenLine, RiEyeLine, RiGraduationCapLine, RiRefreshLine } from '@remixicon/react';
import { Chip } from '@/components/board/base/badges/chip';
import { Button } from '@/components/board/base/buttons/button';
import { Skeleton } from '@/components/board/base/skeleton/skeleton';
import { SearchField } from '@/components/board/base/search-field/search-field';
import { toast } from '@/components/board/base/toast/toast';
import { cx } from '@/lib/board/cx';
import BoardRoot from '@/components/admin/BoardRoot';
import {
  AdminTable,
  EmptyState,
  FilterPanel,
  FilterPanelButton,
  TypedConfirmModal,
  staticList,
  textColumn,
  useCachedLoad,
  useDrawerParam,
  useOpenParam,
  useUrlFilters,
  useUrlSearch,
} from '@/components/admin/kit';
import { trainingApi } from '@/lib/api/staff';
import { CourseDrawer, LearnerDrawer } from './CourseDrawer';
import { CourseForm, LessonForm } from './TrainingForms';
import {
  COURSES_CACHE,
  COURSE_DRAWER_KEY,
  LEARNER_DRAWER_KEY,
  PROGRESS_CACHE,
  PROGRESS_ENDPOINT,
  TRAINING_SCHEMA,
  TRAINING_VIEWS_PAGE,
  audienceLabel,
  courseState,
  fetchCourses,
  fetchProgress,
  filterProgress,
  findCourse,
  finishedCount,
  progressText,
  trainingFilterConfig,
  withCourse,
  withLesson,
  withoutCourse,
  withoutLesson,
} from './trainingData';

const muted = (text) => <span className="text-text-tertiary">{text}</span>;
const same = (a, b) => String(a) === String(b);

function columns(courses) {
  return [
    textColumn('name', 'Person', {
      className: 'min-w-48',
      format: (v, p) => (
        <span className="flex min-w-0 flex-col">
          <span className="truncate text-body-medium text-text-primary">{v}</span>
          <span className="truncate text-caption-1-regular text-text-secondary">{p.roleLabel}</span>
        </span>
      ),
    }),
    textColumn('finished', 'Finished', {
      id: 'finished',
      className: 'w-32 whitespace-nowrap',
      format: (_v, p) => {
        const { finished, total } = finishedCount(p);
        return (
          <span className="tabular-nums">
            {finished} of {total}
          </span>
        );
      },
    }),
    ...(courses || []).map((c) =>
      textColumn(`course-${c.id}`, c.title, {
        id: `course-${c.id}`,
        className: 'min-w-32 whitespace-nowrap',
        format: (_v, p) => {
          const r = (p.courses || []).find((x) => same(x.id, c.id));
          if (!r) return muted('—');
          const state = courseState(r);
          return state === 'finished' ? (
            <Chip variant="caption" color="lime">
              Finished
            </Chip>
          ) : (
            <span className={state === 'not_started' ? 'text-text-tertiary tabular-nums' : 'tabular-nums'}>{progressText(r)}</span>
          );
        },
      }),
    ),
  ];
}

/** The courses side section: every course (drafts too), each opening its drawer. */
function CourseList({ courses, isLoading, hasLoaded, error, onRetry, onOpen, onNew, activeId }) {
  return (
    <section aria-labelledby="training-courses" className="flex min-w-0 flex-col gap-3">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h2 id="training-courses" className="text-title-3-semibold text-text-primary">
          Courses
        </h2>
        <Button size="small" leadingIcon={RiAddLine} onClick={onNew}>
          New course
        </Button>
      </div>
      {!hasLoaded ? (
        error ? (
          <div role="alert" className="flex flex-wrap items-center gap-3 rounded-xl border border-border-button-default p-4">
            <p className="text-body-regular text-text-secondary">{error.message || 'Couldn’t load the courses.'}</p>
            <Button variant="secondary" size="small" onClick={onRetry}>
              Retry
            </Button>
          </div>
        ) : (
          <div role="status" aria-label="Loading courses" aria-busy={isLoading || undefined} className="flex flex-col gap-3 rounded-xl border border-border-button-default p-3">
            {['w-2/3', 'w-1/2', 'w-3/5'].map((w) => (
              <Skeleton key={w} shape="text" className={`block h-4 ${w}`} />
            ))}
          </div>
        )
      ) : courses.length ? (
        <ul className="flex flex-col divide-y divide-border-table overflow-hidden rounded-xl border border-border-button-default">
          {courses.map((c) => (
            <li key={c.id}>
              <button
                type="button"
                onClick={() => onOpen(c.id)}
                aria-current={same(activeId, c.id) || undefined}
                className={cx(
                  'flex w-full min-w-0 items-center gap-3 px-3 py-2.5 text-left transition-[background-color] duration-150 hover:bg-background-primary-hover',
                  same(activeId, c.id) && 'bg-background-secondary-default',
                )}
              >
                <RiBookOpenLine className="size-5 shrink-0 text-foreground-icon-secondary" aria-hidden />
                <span className="flex min-w-0 flex-1 flex-col">
                  <span className="truncate text-body-medium text-text-primary">{c.title}</span>
                  <span className="truncate text-caption-1-regular text-text-secondary">
                    {[audienceLabel(c.audience), c.required ? 'Required' : null, `${(c.lessons || []).length} lesson(s)`].filter(Boolean).join(' · ')}
                  </span>
                </span>
                <Chip variant="caption" color={c.is_published ? 'lime' : 'neutral'}>
                  {c.is_published ? 'Published' : 'Draft'}
                </Chip>
                <RiArrowRightSLine className="size-4 shrink-0 text-foreground-icon-tertiary" aria-hidden />
              </button>
            </li>
          ))}
        </ul>
      ) : (
        <div className="rounded-xl border border-dashed border-border-button-default">
          <EmptyState icon={RiGraduationCapLine} message="No courses yet." actionLabel="New course" onAction={onNew} />
        </div>
      )}
    </section>
  );
}

/**
 * TrainingPage: /admin/training and /hr/training (admin redesign Phase 5;
 * was components/training/TrainingAdmin.jsx). The courses (GET /training,
 * drafts included) in a section above the table; each opens the course
 * drawer (`?course=<id>`; `?open=` becomes `?course=`), where the course is
 * published, edited and deleted and its lessons are added, edited and
 * removed. The table is who finished what (GET /training/progress), one row
 * per person, filtered in the browser; a row opens that person's courses
 * (`?person=<key>`). New course, Edit and the lesson forms are form
 * drawers; Delete course and Remove lesson ask for a typed confirm.
 * PARITY.md maps the old page. Must sit inside <Suspense>; wraps itself in
 * its own BoardRoot.
 */
export default function TrainingPage() {
  return (
    <BoardRoot>
      <TrainingBody />
    </BoardRoot>
  );
}

function TrainingBody() {
  const f = useUrlFilters(TRAINING_SCHEMA);
  const [typed, setTyped] = useUrlSearch(f, 'q');
  const courseDrawer = useDrawerParam(COURSE_DRAWER_KEY);
  useOpenParam(COURSE_DRAWER_KEY, courseDrawer.open);
  const learnerDrawer = useDrawerParam(LEARNER_DRAWER_KEY);
  const searchBox = useRef(null);

  const coursesData = useCachedLoad(...COURSES_CACHE, fetchCourses);
  const progressData = useCachedLoad(...PROGRESS_CACHE, fetchProgress);
  const courses = useMemo(() => coursesData.data?.courses || [], [coursesData.data]);
  const progress = progressData.data;
  const published = useMemo(() => progress?.courses || [], [progress]);
  const people = progress?.people;
  const rows = useMemo(() => filterProgress(people, f.params), [people, f.params]);
  const config = useMemo(() => trainingFilterConfig({ people, courses: published }), [people, published]);
  const cols = useMemo(() => columns(published), [published]);

  const course = findCourse(courses, courseDrawer.id);
  const { setData: setCourses } = coursesData;
  const reloadProgress = progressData.reload;

  /* forms and dialogs */
  const [courseForm, setCourseForm] = useState(null); // { course } ; course null = new
  const [lessonForm, setLessonForm] = useState(null); // { course, lesson } ; lesson null = add
  const [deleting, setDeleting] = useState(null); // a course
  const [removingLesson, setRemovingLesson] = useState(null); // { course, lesson }
  const [publishing, setPublishing] = useState(null);

  const refresh = () => {
    coursesData.reload();
    progressData.reload();
  };

  // Publishing a required course gives everyone in its group a task; the
  // toast says how many. Not undoable: unpublishing leaves those tasks.
  const publish = async (c, on) => {
    setPublishing(c.id);
    try {
      const r = await trainingApi.updateCourse(c.id, { is_published: on });
      setCourses((d) => withCourse(d, { ...(r?.course || c), is_published: on }));
      toast.success(
        on
          ? `Published${r?.assigned ? `: ${r.assigned} people got a “Finish the training” task` : ''}.`
          : `${c.title} is unpublished. It is hidden from its group again.`,
      );
      reloadProgress();
    } catch (err) {
      toast.error(err?.message || 'Couldn’t change the course.');
    }
    setPublishing(null);
  };

  const removeCourse = async () => {
    const c = deleting;
    try {
      await trainingApi.removeCourse(c.id);
      if (same(courseDrawer.id, c.id)) courseDrawer.close();
      setCourses((d) => withoutCourse(d, c.id));
      toast.success(`${c.title} and its lessons are deleted.`);
      if (c.is_published) reloadProgress();
    } catch (err) {
      toast.error(err?.message || 'Couldn’t delete the course.');
    }
    setDeleting(null);
  };

  const removeLesson = async () => {
    const { course: c, lesson } = removingLesson;
    try {
      await trainingApi.removeLesson(lesson.id);
      setCourses((d) => withoutLesson(d, lesson.id));
      toast.success(`${lesson.title} is removed.`);
      if (c?.is_published) reloadProgress();
    } catch (err) {
      toast.error(err?.message || 'Couldn’t remove the lesson.');
    }
    setRemovingLesson(null);
  };

  const clearAll = () => {
    f.reset();
    setTyped('');
  };
  const filtered = f.activeCount || typed;

  return (
    <>
      <div className="flex min-w-0 flex-col gap-6 p-4 sm:p-6">
        <header className="flex flex-wrap items-end justify-between gap-3">
          <div className="flex min-w-0 flex-col gap-1">
            <h1 className="text-title-1-semibold text-text-primary">Training</h1>
            <p className="text-body-regular text-text-secondary">
              Courses for therapists, staff or everyone, and who finished what. A published required course gives everyone in its group a task.
            </p>
          </div>
          <Button
            variant="secondary"
            size="small"
            leadingIcon={RiRefreshLine}
            onClick={refresh}
            disabled={coursesData.isLoading || progressData.isLoading}
          >
            Refresh
          </Button>
        </header>

        {(coursesData.error && coursesData.hasLoaded) || (progressData.error && progressData.hasLoaded) ? (
          <p role="alert" className="rounded-xl bg-notification-error-background px-3 py-2 text-body-regular text-notification-error-foreground">
            {(coursesData.hasLoaded && coursesData.error?.message) || progressData.error?.message || 'Couldn’t reload training.'}
          </p>
        ) : null}

        <CourseList
          courses={courses}
          isLoading={coursesData.isLoading}
          hasLoaded={coursesData.hasLoaded}
          error={coursesData.error}
          onRetry={coursesData.reload}
          onOpen={courseDrawer.open}
          onNew={() => setCourseForm({ course: null })}
          activeId={courseDrawer.id}
        />

        <section aria-labelledby="training-progress" className="flex min-w-0 flex-col gap-3">
          <h2 id="training-progress" className="text-title-3-semibold text-text-primary">
            Progress
          </h2>
          <div className="flex min-w-0 items-start gap-4">
            <FilterPanel config={config} filters={f} page={TRAINING_VIEWS_PAGE} />
            <AdminTable
              aria-label="Training progress"
              className="min-w-0 flex-1"
              list={staticList({
                rows,
                isLoading: progressData.isLoading,
                hasLoaded: progressData.hasLoaded,
                error: progressData.error,
                reload: progressData.reload,
              })}
              columns={cols}
              getRowId={(p) => p.key}
              rowLabel={(p) => p.name}
              onRowClick={(p) => learnerDrawer.open(p.key)}
              rowActions={(p) => [{ id: 'open', label: 'Open', icon: RiEyeLine, onAction: () => learnerDrawer.open(p.key) }]}
              onSearchShortcut={() => searchBox.current?.querySelector('input')?.focus()}
              search={
                <div ref={searchBox}>
                  <SearchField aria-label="Search people" placeholder="Name or role" size="small" value={typed} onChange={setTyped} />
                </div>
              }
              toolbar={<FilterPanelButton config={config} filters={f} page={TRAINING_VIEWS_PAGE} />}
              exportUrl={PROGRESS_ENDPOINT}
              exportFileName="training-progress.csv"
              noun="people"
              emptyIcon={RiGraduationCapLine}
              emptyMessage={
                filtered ? 'Nobody matches these filters.' : published.length ? 'Nobody is in a published course’s group yet.' : 'Publish a course to see progress.'
              }
              emptyActionLabel={filtered ? 'Clear filters' : undefined}
              onEmptyAction={filtered ? clearAll : undefined}
            />
          </div>
        </section>
      </div>

      <LearnerDrawer
        people={people}
        personKey={learnerDrawer.id}
        progressCourses={published}
        isOpen={learnerDrawer.isOpen}
        onClose={learnerDrawer.close}
        isLoading={progressData.isLoading && !progressData.hasLoaded}
        error={progressData.error}
        onRetry={progressData.reload}
        onOpenCourse={courseDrawer.open}
      />

      <CourseDrawer
        course={course}
        courseId={courseDrawer.id}
        progress={progress}
        isOpen={courseDrawer.isOpen}
        onClose={courseDrawer.close}
        isLoading={coursesData.isLoading && !coursesData.hasLoaded}
        error={coursesData.error}
        onRetry={coursesData.reload}
        isPublishing={Boolean(course) && same(publishing, course.id)}
        onPublish={publish}
        onEdit={(c) => setCourseForm({ course: c })}
        onAddLesson={(c) => setLessonForm({ course: c, lesson: null })}
        onEditLesson={(l) => setLessonForm({ course, lesson: l })}
        onRemoveLesson={(l) => setRemovingLesson({ course, lesson: l })}
        onDelete={setDeleting}
      />

      <CourseForm
        isOpen={Boolean(courseForm)}
        course={courseForm?.course ?? null}
        onClose={() => setCourseForm(null)}
        onSaved={(res) => {
          const before = courseForm?.course;
          if (res?.course) setCourses((d) => withCourse(d, res.course));
          else coursesData.reload();
          if (before) {
            toast.success(res?.assigned ? `Saved: ${res.assigned} people got a “Finish the training” task.` : 'Course saved.');
            if (before.is_published) reloadProgress();
          } else {
            toast.success('Course created as a draft. Add its lessons, then publish it.');
            if (res?.course?.id) courseDrawer.open(res.course.id);
          }
        }}
      />

      <LessonForm
        isOpen={Boolean(lessonForm)}
        course={lessonForm?.course ?? null}
        lesson={lessonForm?.lesson ?? null}
        onClose={() => setLessonForm(null)}
        onSaved={(res) => {
          const c = lessonForm?.course;
          if (res?.lesson) setCourses((d) => withLesson(d, res.lesson));
          else coursesData.reload();
          toast.success(lessonForm?.lesson ? 'Lesson saved.' : 'Lesson added.');
          if (c?.is_published && !lessonForm?.lesson) reloadProgress();
        }}
      />

      <TypedConfirmModal
        isOpen={Boolean(deleting)}
        onOpenChange={(open) => {
          if (!open) setDeleting(null);
        }}
        title="Delete course"
        description={
          deleting
            ? `Delete ${deleting.title} and its ${(deleting.lessons || []).length} lesson(s)? Everyone’s progress in it goes too. This can’t be undone.`
            : undefined
        }
        expectedText={deleting?.title || ''}
        inputLabel={deleting ? `Type “${deleting.title}” to confirm` : undefined}
        confirmLabel="Delete course"
        pendingLabel="Deleting…"
        onConfirm={removeCourse}
      />

      <TypedConfirmModal
        isOpen={Boolean(removingLesson)}
        onOpenChange={(open) => {
          if (!open) setRemovingLesson(null);
        }}
        title="Remove lesson"
        description={
          removingLesson
            ? `Remove ${removingLesson.lesson.title} from ${removingLesson.course?.title || 'the course'}? Its progress goes too. This can’t be undone.`
            : undefined
        }
        expectedText={removingLesson?.lesson.title || ''}
        inputLabel={removingLesson ? `Type “${removingLesson.lesson.title}” to confirm` : undefined}
        confirmLabel="Remove lesson"
        pendingLabel="Removing…"
        onConfirm={removeLesson}
      />
    </>
  );
}
