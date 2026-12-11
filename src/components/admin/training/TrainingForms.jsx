'use client';

import { useMemo } from 'react';
import { Checkbox } from '@/components/board/base/checkbox/checkbox';
import { Input } from '@/components/board/base/input/input';
import { Textarea } from '@/components/board/base/textarea/textarea';
import { FormDrawer } from '@/components/admin/kit';
import { Hint, SelectField } from '@/components/admin/bookings/forms/fields';
import { trainingApi } from '@/lib/api/staff';
import { AUDIENCES, courseBody, courseValues, lessonBody, lessonValues, validateCourse, validateLesson } from './trainingData';

/**
 * New course / Edit course: title, description, audience, required →
 * POST /training/courses or PATCH /training/courses/:id. A new course
 * starts as a draft. course: null for a new one. onSaved(result) gets
 * { course } (and on edit, { assigned } when a published required course
 * gave out tasks).
 */
export function CourseForm({ isOpen, course, onClose, onSaved }) {
  const initialValues = useMemo(() => courseValues(course), [course]);
  return (
    <FormDrawer
      isOpen={isOpen}
      onClose={onClose}
      title={course?.id ? 'Edit course' : 'New course'}
      description={course?.id ? course.title : 'A new course starts as a draft. Publish it from its drawer.'}
      initialValues={initialValues}
      validate={validateCourse}
      onSubmit={(v) => (course?.id ? trainingApi.updateCourse(course.id, courseBody(v)) : trainingApi.createCourse(courseBody(v)))}
      onSaved={onSaved}
      submitLabel={course?.id ? 'Save' : 'Create course'}
    >
      {(form) => (
        <>
          <Input label="Title" isRequired autoComplete="off" placeholder="e.g. Therapist induction" {...form.field('title')} />
          <Textarea label="Description" rows={3} placeholder="What it covers" {...form.field('description')} />
          <SelectField
            label="Who it is for"
            value={form.values.audience}
            onChange={(v) => form.setValue('audience', v || 'therapists')}
            options={AUDIENCES}
          />
          <div className="flex flex-col gap-1">
            <Checkbox isSelected={Boolean(form.values.required)} onChange={(on) => form.setValue('required', on)}>
              Required
            </Checkbox>
            <Hint>When it is published, everyone in this group gets a “Finish the training” task (due in 14 days).</Hint>
          </div>
        </>
      )}
    </FormDrawer>
  );
}

/**
 * Add a lesson / Edit a lesson: title, what to read, a video link and a
 * resource link → POST /training/courses/:id/lessons or
 * PATCH /training/lessons/:id. New lessons go to the end of the course.
 * lesson: null to add one to `course`.
 */
export function LessonForm({ isOpen, course, lesson, onClose, onSaved }) {
  const initialValues = useMemo(() => lessonValues(lesson), [lesson]);
  return (
    <FormDrawer
      isOpen={isOpen}
      onClose={onClose}
      title={lesson?.id ? 'Edit lesson' : 'Add a lesson'}
      description={course?.title}
      initialValues={initialValues}
      validate={validateLesson}
      onSubmit={(v) => (lesson?.id ? trainingApi.updateLesson(lesson.id, lessonBody(v)) : trainingApi.addLesson(course.id, lessonBody(v)))}
      onSaved={onSaved}
      submitLabel={lesson?.id ? 'Save' : 'Add lesson'}
    >
      {(form) => (
        <>
          <Input label="Lesson title" isRequired autoComplete="off" {...form.field('title')} />
          <Textarea label="What to read" rows={8} {...form.field('body')} />
          <Input label="Video link" type="url" autoComplete="off" placeholder="YouTube, Drive… (optional)" {...form.field('video_url')} />
          <Input label="Resource link" type="url" autoComplete="off" placeholder="PDF, doc (optional)" {...form.field('resource_url')} />
        </>
      )}
    </FormDrawer>
  );
}
