// Training (admin redesign Phase 5): courses for therapists, staff or
// everyone, their lessons, and who finished what.
//
// Two whole lists, no paging and no server filters:
//   GET /api/training           → { courses: [course + lessons], canManage } (HR / Admin get drafts too)
//   GET /api/training/progress  → { courses: [published], people: [{ key, name, roleLabel, courses: [{ id, done, total }] }] }
// The table is the progress list (one row per person); its filters run in
// the browser. Courses and lessons are edited in the course drawer.
//
// URL keys:
//   filters  q, role (comma list of role labels), course (<id>), progress (finished | in_progress | not_started)
//   drawers  course=<course id> (?open= becomes course=); person=<person key> (a progress row)
import { clearCachedLoad } from '@/components/admin/kit/useCachedLoad';
import { trainingApi } from '@/lib/api/staff';

/** The course drawer's URL key: ?course=<id>. ?open=<id> maps here. */
export const COURSE_DRAWER_KEY = 'course';
/** A progress row's drawer: ?person=<key>. */
export const LEARNER_DRAWER_KEY = 'person';
/** Saved views page key. */
export const TRAINING_VIEWS_PAGE = 'training';
/** The table's list endpoint (lib/api/staff's staffFetch base), for CSV: one row per person and course. */
export const PROGRESS_ENDPOINT = '/training/progress';

export const AUDIENCES = [
  { value: 'therapists', label: 'Therapists' },
  { value: 'staff', label: 'Staff' },
  { value: 'all', label: 'Everyone' },
];
export const audienceLabel = (v) => AUDIENCES.find((a) => a.value === v)?.label || v || '';

export const PROGRESS_OPTIONS = [
  { value: 'finished', label: 'Finished' },
  { value: 'in_progress', label: 'In progress' },
  { value: 'not_started', label: 'Not started' },
];

/** The useUrlFilters schema. */
export const TRAINING_SCHEMA = {
  q: { type: 'text' },
  role: { type: 'multi' },
  course: { type: 'single' },
  progress: { type: 'single', values: PROGRESS_OPTIONS.map((o) => o.value) },
};

/* --------------------------------------------------------------- progress */

/** One course's state for a person: { done, total } → finished | in_progress | not_started. */
export function courseState(r) {
  if (!r) return null;
  const done = Number(r.done) || 0;
  const total = Number(r.total) || 0;
  if (total > 0 && done >= total) return 'finished';
  return done > 0 ? 'in_progress' : 'not_started';
}

/** A person's state over every course they have: finished (all), not_started (none begun), else in_progress. */
export function overallState(person) {
  const states = (person?.courses || []).map(courseState);
  if (!states.length) return null;
  if (states.every((s) => s === 'finished')) return 'finished';
  if (states.every((s) => s === 'not_started')) return 'not_started';
  return 'in_progress';
}

/** How many of a person's courses they finished: { finished, total }. */
export function finishedCount(person) {
  const list = person?.courses || [];
  return { finished: list.filter((c) => courseState(c) === 'finished').length, total: list.length };
}

/** The cell text for one course: Finished, 2/5, or null when the course isn't theirs. */
export function progressText(r) {
  if (!r) return null;
  return courseState(r) === 'finished' ? 'Finished' : `${Number(r.done) || 0}/${Number(r.total) || 0}`;
}

const list = (v) => (Array.isArray(v) ? v : v ? String(v).split(',') : []);

/**
 * Progress rows that match the flat URL params, A to Z.
 * progress applies to the picked course when there is one, else to the
 * person's courses overall.
 */
export function filterProgress(people, params = {}) {
  const q = String(params.q ?? '').trim().toLowerCase();
  const roles = list(params.role);
  const course = params.course ? String(params.course) : '';
  const want = params.progress ? String(params.progress) : '';
  return (people || [])
    .filter((p) => {
      if (roles.length && !roles.includes(p.roleLabel)) return false;
      const mine = course ? (p.courses || []).find((c) => String(c.id) === course) : null;
      if (course && !mine) return false;
      if (want && (course ? courseState(mine) : overallState(p)) !== want) return false;
      if (q && !`${p.name || ''} ${p.roleLabel || ''}`.toLowerCase().includes(q)) return false;
      return true;
    })
    .sort((a, b) => String(a.name || '').localeCompare(String(b.name || '')));
}

/** Role filter options from the progress list's role labels, A to Z. */
export function roleOptions(people) {
  return [...new Set((people || []).map((p) => p.roleLabel).filter(Boolean))]
    .sort((a, b) => a.localeCompare(b))
    .map((label) => ({ value: label, label }));
}

/** FilterPanel config: progress, course (published), role. */
export function trainingFilterConfig({ people = [], courses = [] } = {}) {
  return [
    { key: 'progress', label: 'Progress', type: 'select', options: PROGRESS_OPTIONS, placeholder: 'Any progress' },
    { key: 'course', label: 'Course', type: 'select', options: (courses || []).map((c) => ({ value: String(c.id), label: c.title })), placeholder: 'Any course' },
    { key: 'role', label: 'Role', type: 'checkboxes', options: roleOptions(people) },
  ];
}

/** For a published course: how many people it is for, finished it, and started it. */
export function courseSummary(progress, courseId) {
  const out = { people: 0, finished: 0, started: 0 };
  (progress?.people || []).forEach((p) => {
    const r = (p.courses || []).find((c) => String(c.id) === String(courseId));
    if (!r) return;
    out.people += 1;
    const s = courseState(r);
    if (s === 'finished') out.finished += 1;
    else if (s === 'in_progress') out.started += 1;
  });
  return out;
}

/** The progress row a drawer id names. */
export const findLearner = (people, key) => (key ? (people || []).find((p) => p.key === String(key)) || null : null);

/** The course a drawer id names. */
export const findCourse = (courses, id) => (id ? (courses || []).find((c) => String(c.id) === String(id)) || null : null);

/* ------------------------------------------------------------------ forms */

export const COURSE_DEFAULTS = Object.freeze({ title: '', description: '', audience: 'therapists', required: false });

export function courseValues(c) {
  if (!c) return { ...COURSE_DEFAULTS };
  return { title: c.title || '', description: c.description || '', audience: c.audience || 'therapists', required: Boolean(c.required) };
}

export const validateCourse = (v) => ({ title: String(v.title || '').trim() ? null : 'Give the course a title.' });

/** POST /training/courses and PATCH /training/courses/:id body. */
export function courseBody(v) {
  return {
    title: String(v.title || '').trim(),
    description: String(v.description || '').trim(),
    audience: v.audience || 'therapists',
    required: Boolean(v.required),
  };
}

export const LESSON_DEFAULTS = Object.freeze({ title: '', body: '', video_url: '', resource_url: '' });

export function lessonValues(l) {
  if (!l) return { ...LESSON_DEFAULTS };
  return { title: l.title || '', body: l.body || '', video_url: l.video_url || '', resource_url: l.resource_url || '' };
}

const URL_RE = /^https?:\/\/\S+$/i;
const urlError = (v) => (!String(v || '').trim() || URL_RE.test(String(v).trim()) ? null : 'Use a full link starting with https://');

/** The server keeps only http(s) links (anything else is dropped), so say so here. */
export const validateLesson = (v) => ({
  title: String(v.title || '').trim() ? null : 'Give the lesson a title.',
  video_url: urlError(v.video_url),
  resource_url: urlError(v.resource_url),
});

/** POST /training/courses/:id/lessons and PATCH /training/lessons/:id body. */
export function lessonBody(v) {
  return {
    title: String(v.title || '').trim(),
    body: String(v.body || '').trim(),
    video_url: String(v.video_url || '').trim(),
    resource_url: String(v.resource_url || '').trim(),
  };
}

/* ------------------------------------------------------- local list edits */

const same = (a, b) => String(a) === String(b);

/** The courses answer with one course changed (lessons kept unless given). */
export function withCourse(data, course) {
  if (!data) return data;
  const found = (data.courses || []).some((c) => same(c.id, course.id));
  const courses = found
    ? data.courses.map((c) => (same(c.id, course.id) ? { ...c, ...course, lessons: course.lessons ?? c.lessons ?? [] } : c))
    : [...(data.courses || []), { ...course, lessons: course.lessons ?? [] }];
  return { ...data, courses };
}

export const withoutCourse = (data, id) => (data ? { ...data, courses: (data.courses || []).filter((c) => !same(c.id, id)) } : data);

/** Add or replace a lesson in its course, in position order. */
export function withLesson(data, lesson) {
  if (!data) return data;
  return {
    ...data,
    courses: (data.courses || []).map((c) => {
      if (!same(c.id, lesson.course_id)) return c;
      const lessons = (c.lessons || []).some((l) => same(l.id, lesson.id))
        ? c.lessons.map((l) => (same(l.id, lesson.id) ? { ...l, ...lesson } : l))
        : [...(c.lessons || []), lesson];
      return { ...c, lessons: [...lessons].sort((a, b) => (Number(a.position) || 0) - (Number(b.position) || 0)) };
    }),
  };
}

export function withoutLesson(data, lessonId) {
  if (!data) return data;
  return { ...data, courses: (data.courses || []).map((c) => ({ ...c, lessons: (c.lessons || []).filter((l) => !same(l.id, lessonId)) })) };
}

/* ------------------------------------------------------------------- data */

/** useCachedLoad name + key for each list (cached 30 s). */
export const COURSES_CACHE = ['training-courses', 'all'];
export const PROGRESS_CACHE = ['training-progress', 'all'];

/** GET /training → { courses }. */
export async function fetchCourses() {
  const d = await trainingApi.list();
  return { courses: d?.courses || [] };
}

/** GET /training/progress → { courses, people }. */
export async function fetchProgress() {
  const d = await trainingApi.progress();
  return { courses: d?.courses || [], people: d?.people || [] };
}

export function clearTrainingCache() {
  clearCachedLoad(...COURSES_CACHE);
  clearCachedLoad(...PROGRESS_CACHE);
}
