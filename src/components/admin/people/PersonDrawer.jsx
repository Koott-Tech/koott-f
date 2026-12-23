'use client';

import { useCallback } from 'react';
import { RiEditLine, RiExternalLinkLine, RiUserFollowLine, RiUserUnfollowLine } from '@remixicon/react';
import { ButtonLink } from '@/components/board/base/buttons/button';
import { DetailDrawer, HistorySection, formatWhen } from '@/components/admin/kit';
import { CALENDAR, ROLE_COLOR, formatDay, teamNames } from './peopleData';

/** Role changes made here are logged as resource 'staff' (as on Roles and access). */
export const STAFF_RESOURCE = 'staff';

function Field({ label, children }) {
  return (
    <>
      <dt className="text-text-secondary">{label}</dt>
      <dd className="min-w-0 break-words text-text-primary">{children}</dd>
    </>
  );
}

const none = (text = 'Not set') => <span className="text-text-tertiary">{text}</span>;

/**
 * PersonDrawer: one person (`?person=<key>`): details, teams, and for staff
 * logins the History of role changes (admins only; HR sees "History is
 * visible to admins."). Edit is the primary action; Offboard / Reactivate
 * sit in the ⋮ menu (Offboard asks for a typed confirm on the page).
 */
export default function PersonDrawer({
  person,
  personId,
  roles = [],
  isOpen,
  onClose,
  isLoading,
  error,
  onRetry,
  onEdit,
  onOffboard,
  onReactivate,
  canOffboard,
  moreActions = [],
  therapistsHref,
  historyKey,
}) {
  const p = person;
  const roleLabelOf = useCallback(
    (value) => roles.find((r) => r.value === value)?.label || (value === 'psychologist' ? 'Therapist' : value),
    [roles],
  );
  const formatValue = useCallback((field, value) => (field === 'role' && value ? roleLabelOf(value) : undefined), [roleLabelOf]);
  const isTherapist = p?.type === 'psychologist';

  const sections = p
    ? [
        {
          id: 'details',
          title: 'Details',
          content: (
            <dl className="grid grid-cols-[8rem_1fr] gap-x-3 gap-y-2">
              <Field label="Email">
                <span className="break-all">{p.email}</span>
              </Field>
              <Field label="Role">{p.roleLabel || roleLabelOf(p.role)}</Field>
              <Field label="Job title">{p.jobTitle || none()}</Field>
              <Field label="Teams">{teamNames(p) || none('No team')}</Field>
              <Field label="Start date">{formatDay(p.startDate) || none()}</Field>
              <Field label="Phone">{p.phone || none()}</Field>
              {isTherapist ? <Field label="Calendar">{CALENDAR[p.calendar]?.label || none()}</Field> : null}
              <Field label="Account">{p.active ? 'Active' : 'Offboarded'}</Field>
              {!p.active && p.offboardedAt ? <Field label="Offboarded">{formatWhen(p.offboardedAt)}</Field> : null}
              <Field label="Added">{p.createdAt ? formatWhen(p.createdAt) : none('N/A')}</Field>
            </dl>
          ),
        },
        isTherapist && therapistsHref
          ? {
              id: 'therapist',
              title: 'Therapist profile',
              content: (
                <div className="flex flex-col items-start gap-2">
                  <p className="text-text-secondary">Profile, pricing, working hours and calendar are on the Therapists page.</p>
                  <ButtonLink href={`${therapistsHref}?therapist=${encodeURIComponent(p.id)}`} variant="secondary" size="small" leadingIcon={RiExternalLinkLine}>
                    Open in Therapists
                  </ButtonLink>
                </div>
              ),
            }
          : null,
        p.type === 'user'
          ? {
              id: 'history',
              title: 'History',
              content: <HistorySection recordId={p.id} resource={STAFF_RESOURCE} formatValue={formatValue} showViews={false} reloadKey={historyKey} />,
            }
          : null,
      ].filter(Boolean)
    : [];

  return (
    <DetailDrawer
      isOpen={isOpen}
      onClose={onClose}
      title={p ? p.name : undefined}
      aria-label={p ? undefined : 'Person'}
      subtitle={p ? [p.jobTitle, p.email].filter(Boolean).join(' · ') : undefined}
      chips={
        p
          ? [
              { id: 'role', label: p.roleLabel || roleLabelOf(p.role), color: ROLE_COLOR[p.role] || 'neutral' },
              p.active ? null : { id: 'off', label: 'Offboarded', color: 'gray' },
              ...(p.teams || []).map((t) => ({ id: `team-${t.id}`, label: t.name, color: 'soft' })),
            ].filter(Boolean)
          : null
      }
      primaryAction={p ? { label: 'Edit', icon: RiEditLine, onPress: () => onEdit(p) } : undefined}
      menuActions={
        p
          ? [
              ...moreActions,
              p.active
                ? canOffboard
                  ? { id: 'offboard', label: 'Offboard…', icon: RiUserUnfollowLine, isDanger: true, onPress: () => onOffboard(p) }
                  : null
                : { id: 'reactivate', label: 'Reactivate', icon: RiUserFollowLine, onPress: () => onReactivate(p) },
            ]
          : []
      }
      sections={sections}
      size="md"
      isLoading={!p && isLoading}
      error={!p && !isLoading && personId ? error || 'This person isn’t on the list.' : null}
      onRetry={onRetry}
    />
  );
}
