'use client';

import { useMemo, useState } from 'react';
import { RiCheckLine, RiFileCopyLine } from '@remixicon/react';
import { Button } from '@/components/board/base/buttons/button';
import { Input } from '@/components/board/base/input/input';
import { Modal, ModalBody, ModalFooter, ModalHeader } from '@/components/board/base/modal/modal';
import { FormDrawer } from '@/components/admin/kit';
import { DateField, FormSection, Hint, Notice, SelectField } from '@/components/admin/bookings/forms/fields';
import { ToggleChip } from '@/components/admin/therapists/TherapistForms';
import { peopleApi } from '@/lib/api/staff';
import {
  ONBOARD_DEFAULTS,
  editBody,
  editRoleOptions,
  editValues,
  onboardBody,
  roleEditable,
  validateOnboard,
} from './peopleData';

const NO_TEAM_YET = '__none';

/**
 * Onboard a team member: name, email, role, team, job title, start date,
 * phone → POST /people/onboard, which creates the login (the role decides
 * the dashboard) and the onboarding tasks. onSaved(result, values) gets
 * { person, tempPassword, dashboard }.
 */
export function OnboardPersonForm({ isOpen, onClose, roles = [], teams = [], onSaved }) {
  const initialValues = useMemo(() => ({ ...ONBOARD_DEFAULTS, role: roles.some((r) => r.value === 'staff') ? 'staff' : roles[0]?.value || '' }), [roles]);
  const teamOptions = useMemo(
    () => [{ value: NO_TEAM_YET, label: 'No team yet' }, ...teams.map((t) => ({ value: String(t.id), label: t.name }))],
    [teams],
  );
  return (
    <FormDrawer
      isOpen={isOpen}
      onClose={onClose}
      title="Onboard a team member"
      description="Creates their login with a one-time temporary password, and their onboarding tasks."
      initialValues={initialValues}
      validate={validateOnboard}
      onSubmit={(v) => peopleApi.onboard(onboardBody(v))}
      onSaved={onSaved}
      submitLabel="Create login"
      pendingLabel="Creating…"
    >
      {(form) => (
        <>
          <FormSection title="Who">
            <Input label="Full name" isRequired autoComplete="off" placeholder="Enter full name" {...form.field('name')} />
            <Input label="Work email" type="email" isRequired autoComplete="off" placeholder="name@koott.in" {...form.field('email')} />
            <Input label="Phone" type="tel" inputMode="tel" autoComplete="off" placeholder="Optional" {...form.field('phone')} />
          </FormSection>
          <FormSection title="Role and team">
            <SelectField
              label="Role"
              isRequired
              value={form.values.role}
              onChange={(v) => form.setValue('role', v)}
              options={roles.map((r) => ({ value: r.value, label: r.label }))}
              error={form.errors.role}
              placeholder="Pick a role"
            />
            <SelectField
              label="Team"
              value={form.values.team_id || NO_TEAM_YET}
              onChange={(v) => form.setValue('team_id', v === NO_TEAM_YET ? '' : v)}
              options={teamOptions}
            />
            <Input label="Job title" autoComplete="off" placeholder="e.g. Designer" {...form.field('job_title')} />
            <DateField label="Start date" value={form.values.start_date} onChange={(v) => form.setValue('start_date', v)} />
            <Notice>
              The role decides the dashboard: Operations → /operations, HR → /hr, Marketing → /marketing, Finance → /finance, Staff
              (developers, designers…) → Tasks only. Therapists are onboarded on the Therapists page (profile, pricing, availability, calendar).
            </Notice>
          </FormSection>
        </>
      )}
    </FormDrawer>
  );
}

/**
 * Edit a person: role (staff logins, not the superadmin), job title, start
 * date, phone and teams → PATCH /people/:type/:id. The role is sent only
 * when it changed.
 */
export function EditPersonForm({ person, onClose, roles = [], teams = [], onSaved }) {
  const initialValues = useMemo(() => editValues(person), [person]);
  const roleOptions = useMemo(() => editRoleOptions(roles, person), [roles, person]);
  return (
    <FormDrawer
      isOpen={Boolean(person)}
      onClose={onClose}
      title={person ? `Edit ${person.name}` : 'Edit'}
      description={person?.email}
      initialValues={initialValues}
      onSubmit={(v) => peopleApi.update(person.type, person.id, editBody(v, person))}
      onSaved={onSaved}
    >
      {(form) => (
        <>
          {roleEditable(person) ? (
            <SelectField
              label="Role"
              value={form.values.role}
              onChange={(v) => form.setValue('role', v)}
              options={roleOptions}
              hint="One role per email. The new role applies at once; they open their new dashboard after signing in again."
            />
          ) : null}
          <Input label="Job title" autoComplete="off" {...form.field('jobTitle')} />
          <DateField label="Start date" value={form.values.startDate} onChange={(v) => form.setValue('startDate', v)} />
          <Input label="Phone" type="tel" inputMode="tel" autoComplete="off" {...form.field('phone')} />
          <div role="group" aria-label="Teams" className="flex flex-col gap-2">
            <span className="text-body-medium text-text-primary">Teams</span>
            {teams.length ? (
              <div className="flex flex-wrap gap-1.5">
                {teams.map((t) => {
                  const id = String(t.id);
                  const on = form.values.teamIds.includes(id);
                  return (
                    <ToggleChip
                      key={id}
                      selected={on}
                      onPress={() => form.setValue('teamIds', on ? form.values.teamIds.filter((x) => x !== id) : [...form.values.teamIds, id])}
                    >
                      {t.name}
                    </ToggleChip>
                  );
                })}
              </div>
            ) : (
              <Hint>No teams yet.</Hint>
            )}
          </div>
        </>
      )}
    </FormDrawer>
  );
}

/**
 * "Login created": who can sign in, which dashboard they land on, and the
 * temporary password, shown once. "Onboard another" opens the form again.
 */
export function LoginCreatedDialog({ created, onClose, onAnother }) {
  const [copied, setCopied] = useState(false);
  const close = () => {
    setCopied(false);
    onClose();
  };
  return (
    <Modal
      isOpen={Boolean(created)}
      onOpenChange={(open) => {
        if (!open) close();
      }}
      size="sm"
    >
      <ModalHeader
        title="Login created"
        description={
          created
            ? `${created.name} can now sign in with the Log In button on the website and lands on ${created.dashboard || 'their dashboard'}.`
            : undefined
        }
      />
      <ModalBody>
        <div className="flex flex-col gap-3">
          <div className="flex items-end gap-2">
            <Input
              aria-label="Temporary password"
              label="Temporary password (shown once)"
              isReadOnly
              value={created?.tempPassword || ''}
              className="min-w-0 flex-1"
              fieldClassName="font-mono"
            />
            <Button
              variant="secondary"
              leadingIcon={copied ? RiCheckLine : RiFileCopyLine}
              onClick={async () => {
                try {
                  await navigator.clipboard?.writeText(created?.tempPassword || '');
                  setCopied(true);
                } catch {
                  setCopied(false);
                }
              }}
            >
              {copied ? 'Copied' : 'Copy'}
            </Button>
          </div>
          <Hint>
            Send it to {created?.email || 'them'} privately. They should change it with “Forgot password” after signing in. Onboarding tasks were
            created for them, for HR and for their team lead.
          </Hint>
        </div>
      </ModalBody>
      <ModalFooter>
        <Button
          variant="secondary"
          onClick={() => {
            setCopied(false);
            onAnother();
          }}
        >
          Onboard another
        </Button>
        <Button onClick={close}>Done</Button>
      </ModalFooter>
    </Modal>
  );
}
