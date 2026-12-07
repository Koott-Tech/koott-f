/** @jest-environment jsdom */
import { fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import '@testing-library/jest-dom';

globalThis.ResizeObserver ??= class {
  observe() {}
  unobserve() {}
  disconnect() {}
};
globalThis.CSS ??= { escape: (s) => String(s) };

const mockToast = Object.assign(jest.fn(), { success: jest.fn(), error: jest.fn(), info: jest.fn() });
jest.mock('../../../board/base/toast/toast.tsx', () => ({ get toast() { return mockToast; }, Toaster: () => null }));

const mockTraining = {
  list: jest.fn(),
  progress: jest.fn(),
  createCourse: jest.fn(),
  updateCourse: jest.fn(),
  removeCourse: jest.fn(),
  addLesson: jest.fn(),
  updateLesson: jest.fn(),
  removeLesson: jest.fn(),
};
jest.mock('../../../../lib/staffApi.js', () => ({
  trainingApi: new Proxy({}, { get: (_t, k) => (...a) => mockTraining[k](...a) }),
}));
const mockAdmin = { listViews: jest.fn(async () => ({ success: true, data: { shared: [], mine: [] } })) };
jest.mock('../../../../lib/backendApi.js', () => ({
  adminApi: new Proxy({}, { get: (_t, k) => (...a) => mockAdmin[k](...a) }),
}));

jest.mock('next/navigation', () => {
  const React = require('react');
  const listeners = new Set();
  const notify = () => listeners.forEach((l) => l());
  for (const name of ['replaceState', 'pushState']) {
    const original = window.history[name].bind(window.history);
    window.history[name] = (...args) => {
      original(...args);
      notify();
    };
  }
  const subscribe = (l) => {
    listeners.add(l);
    return () => listeners.delete(l);
  };
  return {
    useSearchParams: () => {
      const search = React.useSyncExternalStore(subscribe, () => window.location.search);
      return React.useMemo(() => new URLSearchParams(search), [search]);
    },
    usePathname: () => '/hr/training',
  };
});

import TrainingPage from '../TrainingPage';
import {
  clearTrainingCache,
  courseBody,
  courseState,
  courseSummary,
  filterProgress,
  lessonBody,
  overallState,
  progressText,
  roleOptions,
  validateLesson,
  withCourse,
  withLesson,
  withoutLesson,
} from '../trainingData';

const COURSES = [
  {
    id: 'c1', title: 'Therapist induction', description: 'The basics', audience: 'therapists', required: true, is_published: true,
    lessons: [
      { id: 'l1', course_id: 'c1', title: 'Welcome', position: 0, video_url: 'https://v.example/1' },
      { id: 'l2', course_id: 'c1', title: 'Notes', position: 1 },
    ],
  },
  { id: 'c2', title: 'Security', audience: 'all', required: false, is_published: true, lessons: [{ id: 'l3', course_id: 'c2', title: 'Passwords', position: 0 }] },
  { id: 'c3', title: 'Draft course', audience: 'staff', required: false, is_published: false, lessons: [] },
];
const PROGRESS = {
  courses: [
    { id: 'c1', title: 'Therapist induction', audience: 'therapists', is_published: true, required: true },
    { id: 'c2', title: 'Security', audience: 'all', is_published: true, required: false },
  ],
  people: [
    { key: 'psychologist:p1', name: 'Dr Meera', roleLabel: 'Therapist', courses: [{ id: 'c1', done: 2, total: 2 }, { id: 'c2', done: 1, total: 1 }] },
    { key: 'psychologist:p2', name: 'Dr Arun', roleLabel: 'Therapist', courses: [{ id: 'c1', done: 1, total: 2 }, { id: 'c2', done: 0, total: 1 }] },
    { key: 'user:u1', name: 'Asha Menon', roleLabel: 'Operations', courses: [{ id: 'c2', done: 0, total: 1 }] },
  ],
};

const go = (url) => window.history.replaceState(null, '', url);

beforeEach(() => {
  go('/hr/training');
  clearTrainingCache();
  Object.values(mockTraining).forEach((fn) => fn.mockReset());
  mockToast.success.mockReset();
  mockToast.error.mockReset();
  mockTraining.list.mockResolvedValue({ courses: COURSES, canManage: true });
  mockTraining.progress.mockResolvedValue(PROGRESS);
});

/* ------------------------------------------------------------------ helpers */

test('courseState, overallState and progressText', () => {
  expect(courseState({ done: 2, total: 2 })).toBe('finished');
  expect(courseState({ done: 1, total: 2 })).toBe('in_progress');
  expect(courseState({ done: 0, total: 2 })).toBe('not_started');
  expect(courseState({ done: 0, total: 0 })).toBe('not_started'); // a course with no lessons yet
  expect(courseState(null)).toBeNull();
  expect(overallState(PROGRESS.people[0])).toBe('finished');
  expect(overallState(PROGRESS.people[1])).toBe('in_progress');
  expect(overallState(PROGRESS.people[2])).toBe('not_started');
  expect(progressText({ done: 1, total: 2 })).toBe('1/2');
  expect(progressText({ done: 2, total: 2 })).toBe('Finished');
});

test('filterProgress: search, role, course and progress (per course when one is picked), A to Z', () => {
  const names = (params) => filterProgress(PROGRESS.people, params).map((p) => p.name);
  expect(names({})).toEqual(['Asha Menon', 'Dr Arun', 'Dr Meera']);
  expect(names({ q: 'meera' })).toEqual(['Dr Meera']);
  expect(names({ role: ['Operations'] })).toEqual(['Asha Menon']);
  expect(names({ course: 'c1' })).toEqual(['Dr Arun', 'Dr Meera']);
  expect(names({ course: 'c1', progress: 'in_progress' })).toEqual(['Dr Arun']);
  expect(names({ progress: 'not_started' })).toEqual(['Asha Menon']);
  expect(names({ progress: 'finished' })).toEqual(['Dr Meera']);
  expect(roleOptions(PROGRESS.people)).toEqual([
    { value: 'Operations', label: 'Operations' },
    { value: 'Therapist', label: 'Therapist' },
  ]);
  expect(courseSummary(PROGRESS, 'c2')).toEqual({ people: 3, finished: 1, started: 0 });
});

test('form bodies and lesson link checks', () => {
  expect(courseBody({ title: ' Induction ', description: ' x ', audience: 'all', required: 1 })).toEqual({
    title: 'Induction', description: 'x', audience: 'all', required: true,
  });
  expect(validateLesson({ title: '', video_url: 'youtube.com/x', resource_url: 'https://a.b/c' })).toEqual({
    title: 'Give the lesson a title.', video_url: expect.any(String), resource_url: null,
  });
  expect(lessonBody({ title: ' A ', body: '', video_url: ' https://v ', resource_url: '' })).toEqual({ title: 'A', body: '', video_url: 'https://v', resource_url: '' });
});

test('local edits keep lessons and their order', () => {
  const data = { courses: COURSES };
  const edited = withCourse(data, { id: 'c1', title: 'Renamed' });
  expect(edited.courses[0]).toMatchObject({ title: 'Renamed', lessons: COURSES[0].lessons });
  expect(withCourse(data, { id: 'c9', title: 'New' }).courses.at(-1)).toMatchObject({ id: 'c9', lessons: [] });
  const added = withLesson(data, { id: 'l9', course_id: 'c1', title: 'First', position: -1 });
  expect(added.courses[0].lessons.map((l) => l.id)).toEqual(['l9', 'l1', 'l2']);
  expect(withoutLesson(data, 'l1').courses[0].lessons.map((l) => l.id)).toEqual(['l2']);
});

/* --------------------------------------------------------------------- page */

test('shows every course and the progress table, one request each', async () => {
  render(<TrainingPage />);
  const table = await screen.findByRole('table', { name: 'Training progress' });
  expect(await within(table).findByText('Dr Meera')).toBeInTheDocument();
  expect(within(table).getByText('1/2')).toBeInTheDocument();
  expect(within(table).getByRole('columnheader', { name: 'Security' })).toBeInTheDocument();
  expect(screen.getByRole('button', { name: /Draft course/ })).toHaveTextContent('Draft');
  expect(mockTraining.list).toHaveBeenCalledTimes(1);
  expect(mockTraining.progress).toHaveBeenCalledTimes(1);
});

test('?open=<id> opens the course drawer under ?course= with its lessons', async () => {
  go('/hr/training?open=c1');
  render(<TrainingPage />);
  const drawer = await screen.findByRole('dialog', { name: 'Therapist induction' });
  expect(new URLSearchParams(window.location.search).get('course')).toBe('c1');
  expect(within(drawer).getByText('Welcome')).toBeInTheDocument();
  expect(within(drawer).getByRole('link', { name: 'Video' })).toHaveAttribute('href', 'https://v.example/1');
  expect(within(drawer).getByText('1 of 2 finished · 1 in progress')).toBeInTheDocument();
});

test('Publish a draft says how many tasks went out and reloads progress', async () => {
  mockTraining.updateCourse.mockResolvedValue({ course: { ...COURSES[2], is_published: true }, assigned: 4 });
  go('/hr/training?course=c3');
  render(<TrainingPage />);
  const drawer = await screen.findByRole('dialog', { name: 'Draft course' });
  fireEvent.click(within(drawer).getByRole('button', { name: 'Publish' }));
  await waitFor(() => expect(mockTraining.updateCourse).toHaveBeenCalledWith('c3', { is_published: true }));
  await waitFor(() => expect(mockToast.success).toHaveBeenCalledWith('Published: 4 people got a “Finish the training” task.'));
  await waitFor(() => expect(mockTraining.progress).toHaveBeenCalledTimes(2));
  expect(await within(drawer).findByRole('button', { name: 'Unpublish' })).toBeInTheDocument();
});

test('Delete course needs its title typed', async () => {
  mockTraining.removeCourse.mockResolvedValue({ deleted: true });
  go('/hr/training?course=c2');
  render(<TrainingPage />);
  const drawer = await screen.findByRole('dialog', { name: 'Security' });
  fireEvent.click(within(drawer).getByRole('button', { name: 'More actions' }));
  fireEvent.click(await screen.findByText('Delete course…'));
  const confirm = await screen.findByRole('alertdialog');
  const button = within(confirm).getByRole('button', { name: 'Delete course' });
  expect(button).toBeDisabled();
  fireEvent.change(within(confirm).getByRole('textbox'), { target: { value: 'security' } });
  fireEvent.click(button);
  await waitFor(() => expect(mockTraining.removeCourse).toHaveBeenCalledWith('c2'));
  await waitFor(() => expect(screen.queryByRole('button', { name: /^Security/ })).not.toBeInTheDocument());
});

test('Add a lesson posts to the course and shows it in the drawer', async () => {
  mockTraining.addLesson.mockResolvedValue({ lesson: { id: 'l4', course_id: 'c2', title: 'Phishing', position: 1 } });
  go('/hr/training?course=c2');
  render(<TrainingPage />);
  const drawer = await screen.findByRole('dialog', { name: 'Security' });
  fireEvent.click(within(drawer).getByRole('button', { name: 'Add a lesson' }));
  const form = await screen.findByRole('dialog', { name: 'Add a lesson' });
  fireEvent.change(within(form).getByRole('textbox', { name: /Lesson title/ }), { target: { value: 'Phishing' } });
  fireEvent.click(within(form).getByRole('button', { name: 'Add lesson' }));
  await waitFor(() =>
    expect(mockTraining.addLesson).toHaveBeenCalledWith('c2', { title: 'Phishing', body: '', video_url: '', resource_url: '' }),
  );
  expect(await within(drawer).findByText('Phishing')).toBeInTheDocument();
});
