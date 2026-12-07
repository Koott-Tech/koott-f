'use client';

import { useCallback, useState } from 'react';
import { RiErrorWarningLine, RiLockLine, RiShieldUserLine } from '@remixicon/react';
import { Button } from '@/components/board/base/buttons/button';
import { Radio, RadioGroup } from '@/components/board/base/radio/radio';
import { DetailDrawer, HistorySection, formatWhen } from '@/components/admin/kit';
import { ROLE_COLOR, displayName, formatLastActive, roleLabel } from './rolesFormat';

/** The History section's resource: role changes are logged as resource 'staff'. */
export const STAFF_RESOURCE = 'staff';

function Field({ label, children }) {
  return (
    <>
      <dt className="text-text-secondary">{label}</dt>
      <dd className="min-w-0 break-words text-text-primary">{children}</dd>
    </>
  );
}

/**
 * The role picker: the person's role is selected; picking another enables
 * "Change role…", which asks for the typed confirm (onRequestChange(role)).
 * Remount it (key) when the person or their role changes so it starts over.
 */
function RolePicker({ person, roles, onRequestChange, isBusy, error }) {
  const [picked, setPicked] = useState(person.role);
  const options = roles.length ? roles : [{ role: person.role, label: roleLabel(person.role) }];
  const locked = Boolean(person.isSelf);
  const changed = picked && picked !== person.role;

  return (
    <div className="flex flex-col gap-3">
      {locked ? (
        <p className="flex items-center gap-2 text-body-regular text-text-secondary">
          <RiLockLine className="size-4 shrink-0" aria-hidden />
          This is you. You can’t change your own role; another superadmin can.
        </p>
      ) : null}
      <RadioGroup
        aria-label={`Role for ${displayName(person)}`}
        value={picked}
        onChange={setPicked}
        isDisabled={locked || isBusy}
        className="grid grid-cols-1 gap-2 sm:grid-cols-2"
      >
        {options.map((r) => (
          <Radio key={r.role} value={r.role}>
            {r.label}
          </Radio>
        ))}
      </RadioGroup>
      {error ? (
        <p role="alert" className="flex items-start gap-2 rounded-xl bg-notification-error-background px-3 py-2 text-body-regular text-notification-error-foreground">
          <RiErrorWarningLine className="mt-0.5 size-4 shrink-0" aria-hidden />
          {error}
        </p>
      ) : null}
      {locked ? null : (
        <div>
          <Button variant="primary" size="small" leadingIcon={RiShieldUserLine} disabled={!changed || isBusy} onClick={() => onRequestChange(picked)}>
            {changed ? `Change to ${roleLabel(picked, roles)}…` : 'Change role…'}
          </Button>
        </div>
      )}
    </div>
  );
}

/**
 * StaffDrawer: one staff member (`?staff=<user id>`): details, the role
 * picker and History (role changes, from the access log as resource
 * 'staff'). Changing a role goes through onRequestChange(person, role),
 * which opens the page's typed confirm.
 */
export default function StaffDrawer({
  person,
  personId,
  roles,
  isOpen,
  onClose,
  isLoading,
  onRequestChange,
  isBusy,
  error,
  historyKey,
}) {
  const p = person;
  const formatValue = useCallback((field, value) => (field === 'role' && value ? roleLabel(value, roles) : undefined), [roles]);

  const sections = p
    ? [
        {
          id: 'details',
          title: 'Details',
          content: (
            <dl className="grid grid-cols-[8rem_1fr] gap-x-3 gap-y-2">
              <Field label="Name">{p.name || <span className="text-text-tertiary">Not set</span>}</Field>
              <Field label="Email">
                <span className="break-all">{p.email}</span>
              </Field>
              <Field label="Role">{p.roleLabel || roleLabel(p.role, roles)}</Field>
              <Field label="Account">{p.isActive ? 'Active' : 'Inactive'}</Field>
              <Field label="Last active">{formatLastActive(p.lastActive)}</Field>
              <Field label="Added">{p.createdAt ? formatWhen(p.createdAt) : <span className="text-text-tertiary">N/A</span>}</Field>
            </dl>
          ),
        },
        {
          id: 'role',
          title: 'Role',
          content: <RolePicker key={`${p.id}:${p.role}`} person={p} roles={roles} onRequestChange={(role) => onRequestChange(p, role)} isBusy={isBusy} error={error} />,
        },
        {
          id: 'history',
          title: 'History',
          content: <HistorySection recordId={p.id} resource={STAFF_RESOURCE} formatValue={formatValue} showViews={false} reloadKey={historyKey} />,
        },
      ]
    : [];

  return (
    <DetailDrawer
      isOpen={isOpen}
      onClose={onClose}
      title={p ? displayName(p) : undefined}
      aria-label={p ? undefined : 'Staff member'}
      subtitle={p ? (p.name ? p.email : 'No name set') : undefined}
      chips={
        p
          ? [
              { id: 'role', label: p.roleLabel || roleLabel(p.role, roles), color: ROLE_COLOR[p.role] || 'neutral' },
              p.isActive ? null : { id: 'inactive', label: 'Inactive', color: 'gray' },
              p.isSelf ? { id: 'self', label: 'You', color: 'soft' } : null,
            ].filter(Boolean)
          : null
      }
      sections={sections}
      size="md"
      isLoading={!p && isLoading}
      error={!p && !isLoading && personId ? 'This person isn’t on the staff list.' : null}
    />
  );
}
