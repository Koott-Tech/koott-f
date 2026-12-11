'use client';

import { useMemo } from 'react';
import { RiCalendarEventLine, RiExternalLinkLine, RiMailLine, RiPhoneLine } from '@remixicon/react';
import { Button } from '@/components/board/base/buttons/button';
import { Input } from '@/components/board/base/input/input';
import { Textarea } from '@/components/board/base/textarea/textarea';
import { DetailDrawer, FormDrawer } from '@/components/admin/kit';
import { DateField, Hint, TimeSelects } from '@/components/admin/bookings/forms/fields';
import { applicationsApi } from '@/lib/api/staff';
import { STAGES, formatDay, formatWhen, interviewBody, interviewValues, stageOf, validateInterview } from './applicationsData';

const linkCls = 'inline-flex min-w-0 items-center gap-1.5 break-all text-text-primary underline-offset-2 hover:underline';
const none = (text = 'Not set') => <span className="text-text-tertiary">{text}</span>;

/**
 * ApplicationDrawer: one application (`?application=<id>`): contact,
 * résumé and LinkedIn, the cover note, the stage (one button per stage,
 * each change with Undo), the interview and the notes. "Interview and
 * notes" is the primary action (a form drawer).
 */
export function ApplicationDrawer({ application, applicationId, isOpen, onClose, isLoading, error, onRetry, onSetStage, onEditInterview, pendingStage }) {
  const a = application;
  const sections = a
    ? [
        {
          id: 'contact',
          title: 'Contact',
          content: (
            <ul className="flex flex-col gap-2">
              <li>
                <a href={`mailto:${a.email}`} className={linkCls}>
                  <RiMailLine className="size-4 shrink-0 text-foreground-icon-secondary" aria-hidden />
                  {a.email}
                </a>
              </li>
              {a.phone ? (
                <li>
                  <a href={`tel:${a.phone}`} className={linkCls}>
                    <RiPhoneLine className="size-4 shrink-0 text-foreground-icon-secondary" aria-hidden />
                    {a.phone}
                  </a>
                </li>
              ) : null}
              {a.resume_url ? (
                <li>
                  <a href={a.resume_url} target="_blank" rel="noreferrer" className={linkCls}>
                    <RiExternalLinkLine className="size-4 shrink-0 text-foreground-icon-secondary" aria-hidden />
                    Open résumé
                  </a>
                </li>
              ) : null}
              {a.linkedin_url ? (
                <li>
                  <a href={a.linkedin_url} target="_blank" rel="noreferrer" className={linkCls}>
                    <RiExternalLinkLine className="size-4 shrink-0 text-foreground-icon-secondary" aria-hidden />
                    LinkedIn
                  </a>
                </li>
              ) : null}
            </ul>
          ),
        },
        a.cover_note
          ? {
              id: 'cover',
              title: 'Cover note',
              content: <p className="whitespace-pre-wrap break-words rounded-xl bg-background-secondary-default p-3">{a.cover_note}</p>,
            }
          : null,
        {
          id: 'stage',
          title: 'Stage',
          content: (
            <div role="group" aria-label="Move to stage" className="flex flex-wrap gap-1.5">
              {STAGES.map((s) => {
                const current = a.stage === s.value;
                return (
                  <Button
                    key={s.value}
                    size="small"
                    variant={current ? 'primary' : 'secondary'}
                    aria-pressed={current}
                    disabled={Boolean(pendingStage)}
                    onClick={() => {
                      if (!current) onSetStage(a, s.value);
                    }}
                  >
                    {s.label}
                  </Button>
                );
              })}
            </div>
          ),
        },
        {
          id: 'interview',
          title: 'Interview',
          content: (
            <dl className="grid grid-cols-[7rem_1fr] gap-x-3 gap-y-2">
              <dt className="text-text-secondary">When</dt>
              <dd>{a.interview_at ? formatWhen(a.interview_at) : none()}</dd>
              <dt className="text-text-secondary">Interviewer</dt>
              <dd className="min-w-0 break-words">{a.interviewer || none()}</dd>
              <dt className="text-text-secondary">Notes</dt>
              <dd className="min-w-0 whitespace-pre-wrap break-words">{a.notes || none('No notes yet')}</dd>
            </dl>
          ),
        },
      ].filter(Boolean)
    : [];

  return (
    <DetailDrawer
      isOpen={isOpen}
      onClose={onClose}
      title={a ? a.name : undefined}
      aria-label={a ? undefined : 'Application'}
      subtitle={a ? `${a.career_title || 'Job'} · applied ${formatDay(a.created_at)}` : undefined}
      chips={a ? [{ id: 'stage', label: stageOf(a.stage).label, color: stageOf(a.stage).color }] : null}
      primaryAction={a ? { label: 'Interview and notes', icon: RiCalendarEventLine, onPress: () => onEditInterview(a) } : undefined}
      sections={sections}
      size="md"
      isLoading={!a && isLoading}
      error={!a && !isLoading && applicationId ? error || 'This application isn’t among the newest 500. Filter by its job or stage to find it.' : null}
      onRetry={onRetry}
    />
  );
}

/**
 * Interview and notes: interview date and time (IST), interviewer, notes →
 * PATCH /careers/admin/applications/:id. Setting a time puts an "Interview"
 * task on the HR team's calendar (the server does).
 */
export function InterviewForm({ application, onClose, onSaved }) {
  const initialValues = useMemo(() => interviewValues(application), [application]);
  return (
    <FormDrawer
      isOpen={Boolean(application)}
      onClose={onClose}
      title="Interview and notes"
      description={application ? `${application.name} · ${application.career_title || 'Application'}` : undefined}
      initialValues={initialValues}
      validate={validateInterview}
      onSubmit={(v) => applicationsApi.update(application.id, interviewBody(v))}
      onSaved={onSaved}
    >
      {(form) => (
        <>
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <DateField label="Interview date" value={form.values.date} onChange={(v) => form.setValue('date', v)} error={form.errors.date} />
            <TimeSelects label="Time (IST)" value={form.values.time} onChange={(v) => form.setValue('time', v)} error={form.errors.time} />
          </div>
          {form.values.date || form.values.time ? (
            <div>
              <Button variant="secondary" size="small" onClick={() => form.setValues({ date: '', time: '' })}>
                Clear the interview time
              </Button>
            </div>
          ) : null}
          <Input label="Interviewer" autoComplete="off" placeholder="Who takes it" {...form.field('interviewer')} />
          <Textarea label="Interview notes" rows={5} {...form.field('notes')} />
          <Hint>Setting an interview time puts an “Interview” task on the HR team’s calendar.</Hint>
        </>
      )}
    </FormDrawer>
  );
}
