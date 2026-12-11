'use client';

import { useMemo, useState } from 'react';
import { ComboBox, ComboBoxItem } from '@/components/board/base/combobox/combobox';
import { Input } from '@/components/board/base/input/input';
import { FormDrawer } from '@/components/admin/kit';
import { teamsApi } from '@/lib/api/staff';
import { NO_LEAD, teamBody, teamFormValues, validateTeam } from './teamsData';

/** A person row for the pickers: name, and their role and teams under it. */
function PersonItem({ item }) {
  return (
    <ComboBoxItem id={item.key} textValue={item.name}>
      <span className="flex min-w-0 flex-col">
        <span className="truncate">{item.name}</span>
        {item.sub ? <span className="truncate text-caption-1-regular text-text-secondary">{item.sub}</span> : null}
      </span>
    </ComboBoxItem>
  );
}

const personItems = (people) =>
  (people || []).map((p) => ({ ...p, sub: [p.roleLabel, ...(p.teams || []).map((t) => t.name)].filter(Boolean).join(' · ') }));

/**
 * PersonPicker: type to find a person (the Tasks people list). value / onChange
 * use person keys ('user:<id>'). allowNone adds a "No lead" row (NO_LEAD).
 */
export function PersonPicker({ label, placeholder = 'Search people', people, value, onChange, allowNone = false, noneLabel = 'No lead', isLoading, hint }) {
  const items = useMemo(() => {
    const rows = personItems(people);
    return allowNone ? [{ key: NO_LEAD, name: noneLabel, sub: '' }, ...rows] : rows;
  }, [people, allowNone, noneLabel]);
  return (
    <ComboBox
      label={label}
      aria-label={label ? undefined : placeholder}
      placeholder={isLoading ? 'Loading people…' : placeholder}
      hint={hint}
      defaultItems={items}
      selectedKey={value || (allowNone ? NO_LEAD : null)}
      onSelectionChange={(key) => onChange?.(key == null || key === NO_LEAD ? '' : String(key))}
      emptyMessage="Nobody matches"
    >
      {(item) => <PersonItem item={item} />}
    </ComboBox>
  );
}

/**
 * New team / Edit team: name, description, lead → POST /teams or
 * PATCH /teams/:id. The lead becomes a member too (the server adds them).
 * team: null for a new team.
 */
export function TeamForm({ isOpen, team, onClose, people, peopleLoading, onSaved }) {
  const initialValues = useMemo(() => teamFormValues(team), [team]);
  return (
    <FormDrawer
      isOpen={isOpen}
      onClose={onClose}
      title={team?.id ? 'Edit team' : 'New team'}
      description={team?.id ? team.name : 'Tasks can be given to a whole team.'}
      initialValues={initialValues}
      validate={validateTeam}
      onSubmit={(v) => (team?.id ? teamsApi.update(team.id, teamBody(v)) : teamsApi.create(teamBody(v)))}
      onSaved={onSaved}
      submitLabel={team?.id ? 'Save' : 'Create team'}
    >
      {(form) => (
        <>
          <Input label="Team name" isRequired autoComplete="off" placeholder="e.g. Team A" {...form.field('name')} />
          <Input label="What the team does" autoComplete="off" placeholder="Optional" {...form.field('description')} />
          <PersonPicker
            label="Team lead"
            people={people}
            isLoading={peopleLoading}
            value={form.values.lead}
            onChange={(k) => form.setValue('lead', k)}
            allowNone
            hint="The lead is added as a member. Offboarded people’s open tasks go to their team lead."
          />
        </>
      )}
    </FormDrawer>
  );
}

/** Add a member: picking a person adds them at once, then the field clears. */
export function AddMemberPicker({ people, isLoading, onAdd, isDisabled }) {
  const [round, setRound] = useState(0);
  const items = useMemo(() => personItems(people), [people]);
  return (
    <ComboBox
      key={round}
      aria-label="Add a member"
      placeholder={isLoading ? 'Loading people…' : '+ Add a member'}
      size="small"
      isDisabled={isDisabled}
      defaultItems={items}
      onSelectionChange={(key) => {
        if (key == null) return;
        const person = items.find((p) => p.key === String(key));
        setRound((n) => n + 1);
        if (person) onAdd(person);
      }}
      emptyMessage="Nobody else to add"
    >
      {(item) => <PersonItem item={item} />}
    </ComboBox>
  );
}
