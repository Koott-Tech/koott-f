'use client';

import { RiCalendarCheckLine, RiCheckboxCircleFill, RiCheckboxBlankCircleLine, RiExternalLinkLine, RiMailSendLine } from '@remixicon/react';
import { Button, ButtonLink } from '@/components/board/base/buttons/button';
import { ProgressTrack } from '@/components/board/base/progress/progress';
import { DetailDrawer, formatWhen } from '@/components/admin/kit';
import { firstName, isComplete, stepLink } from './onboardingData';

/**
 * OnboardingDrawer: one therapist's onboarding (`?onboarding=<id>`): the
 * steps, each missing one with where it is done (the Therapists drawer,
 * Therapist groups) or, for the calendar, "Ask to connect" (a task to the
 * therapist). The primary action sends the 10-step onboarding checklist.
 * sent: { 'id:calendar': true, 'id:checklist': true } for this visit.
 * onOpenTherapist(t): go to that therapist on the Therapists page.
 */
export default function OnboardingDrawer({ therapist, therapistId, isOpen, onClose, isLoading, error, onRetry, base, sent, busy, onTask, onOpenTherapist }) {
  const t = therapist;
  const complete = isComplete(t);
  const checklistSent = Boolean(t && sent[`${t.id}:checklist`]);
  const pct = t?.total ? Math.round((t.done / t.total) * 100) : 0;

  const sections = t
    ? [
        {
          id: 'progress',
          title: 'Progress',
          content: (
            <div className="flex flex-col gap-2">
              <span className="text-body-medium">
                {t.done} of {t.total} steps done
              </span>
              <ProgressTrack percentage={pct} size="sm" className={complete ? 'text-status-lime-text' : undefined} />
            </div>
          ),
        },
        {
          id: 'steps',
          title: 'Steps',
          content: (
            <ul aria-label="Onboarding steps" className="flex flex-col divide-y divide-border-table rounded-xl border border-border-table">
              {(t.steps || []).map((s) => {
                const link = s.done ? null : stepLink(s.key, base, t.id);
                const asked = sent[`${t.id}:calendar`];
                return (
                  <li key={s.key} className="flex min-h-11 flex-wrap items-center justify-between gap-2 px-3 py-1.5">
                    <span className="flex min-w-0 items-center gap-2">
                      {s.done ? (
                        <RiCheckboxCircleFill className="size-4 shrink-0 text-status-lime-text" aria-hidden />
                      ) : (
                        <RiCheckboxBlankCircleLine className="size-4 shrink-0 text-text-tertiary" aria-hidden />
                      )}
                      <span className={s.done ? 'text-text-secondary' : 'text-text-primary'}>{s.label}</span>
                      <span className="sr-only">{s.done ? '(done)' : '(to do)'}</span>
                    </span>
                    {s.done ? null : s.key === 'calendar' ? (
                      asked ? (
                        <span className="text-caption-1-medium text-status-lime-text">Task sent</span>
                      ) : (
                        <Button
                          variant="secondary"
                          size="xs"
                          leadingIcon={RiCalendarCheckLine}
                          disabled={busy === `${t.id}:calendar`}
                          onClick={() => onTask(t, 'calendar')}
                        >
                          Ask to connect
                        </Button>
                      )
                    ) : link ? (
                      <ButtonLink href={link.href} variant="secondary" size="xs" leadingIcon={RiExternalLinkLine}>
                        {link.label}
                      </ButtonLink>
                    ) : null}
                  </li>
                );
              })}
            </ul>
          ),
        },
        {
          id: 'details',
          title: 'Details',
          content: (
            <dl className="grid grid-cols-[8rem_1fr] gap-x-3 gap-y-2">
              <dt className="text-text-secondary">Email</dt>
              <dd className="min-w-0 break-all">{t.email || '—'}</dd>
              <dt className="text-text-secondary">Designation</dt>
              <dd>{t.designation || <span className="text-text-tertiary">Not set</span>}</dd>
              <dt className="text-text-secondary">Added</dt>
              <dd>{t.createdAt ? formatWhen(t.createdAt) : <span className="text-text-tertiary">N/A</span>}</dd>
            </dl>
          ),
        },
      ]
    : [];

  return (
    <DetailDrawer
      isOpen={isOpen}
      onClose={onClose}
      title={t ? t.name : undefined}
      aria-label={t ? undefined : 'Therapist onboarding'}
      subtitle={t ? [t.designation || 'Therapist', t.email].filter(Boolean).join(' · ') : undefined}
      chips={t ? [{ id: 'done', label: `${t.done}/${t.total}`, color: complete ? 'lime' : 'yellow' }] : null}
      primaryAction={
        t && !complete
          ? {
              label: checklistSent ? 'Checklist sent' : `Send checklist to ${firstName(t.name)}`,
              icon: RiMailSendLine,
              isDisabled: checklistSent,
              isPending: busy === `${t.id}:checklist`,
              onPress: () => onTask(t, 'checklist'),
            }
          : undefined
      }
      secondaryActions={t ? [{ id: 'therapist', label: 'Open in Therapists', icon: RiExternalLinkLine, onPress: () => onOpenTherapist(t) }] : []}
      sections={sections}
      size="md"
      isLoading={!t && isLoading}
      error={!t && !isLoading && therapistId ? error || 'This therapist isn’t on the list (only active therapists are).' : null}
      onRetry={onRetry}
    />
  );
}
