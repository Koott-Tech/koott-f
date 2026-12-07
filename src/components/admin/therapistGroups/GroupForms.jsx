'use client';

import { useId, useMemo } from 'react';
import { RiAddLine, RiArrowDownLine, RiArrowUpLine, RiDeleteBinLine } from '@remixicon/react';
import { Button } from '@/components/board/base/buttons/button';
import { IconButton } from '@/components/board/base/buttons/icon-button';
import { Input } from '@/components/board/base/input/input';
import { Label } from '@/components/board/base/input/label';
import { Select, SelectItem } from '@/components/board/base/select/select';
import { Switch } from '@/components/board/base/switch/switch';
import { FormDrawer } from '@/components/admin/kit';
import { ErrorText, FormSection, Hint } from '@/components/admin/bookings/forms/fields';
import { adminApi } from '@/lib/backendApi';
import { cx } from '@/lib/board/cx';
import { COLOR_RE, GROUP_PALETTE, NAME_MAX, nextGroupColor, nextGroupName } from './groupsData';

const ok = (res, fallback) => {
  if (!res || res.success === false) throw new Error(res?.message || res?.error || fallback);
  return res;
};

/** A group's colour dot. The colour is the group's own (stored data); none → a neutral token. */
export function Swatch({ color, size = 12, className }) {
  return (
    <span
      aria-hidden
      className={cx('inline-block shrink-0 rounded-full border border-separator-border', !color && 'bg-background-tertiary-default', className)}
      style={{ width: size, height: size, ...(color ? { backgroundColor: color } : null) }}
    />
  );
}

function ColorField({ value, onChange, error }) {
  const id = useId();
  return (
    <div role="group" aria-labelledby={id} className="flex flex-col gap-1.5">
      <Label id={id}>Colour</Label>
      <div className="flex flex-wrap items-center gap-2">
        {GROUP_PALETTE.map((c) => (
          <button
            key={c}
            type="button"
            aria-label={`Colour ${c}`}
            aria-pressed={String(value).toLowerCase() === c.toLowerCase()}
            onClick={() => onChange(c)}
            className={cx(
              'rounded-full p-0.5 outline-none focus-visible:ring-2 focus-visible:ring-border-focus-ring',
              String(value).toLowerCase() === c.toLowerCase() ? 'ring-2 ring-border-button-active' : '',
            )}
          >
            <Swatch color={c} size={22} />
          </button>
        ))}
        <input
          type="color"
          aria-label="Pick any colour"
          value={COLOR_RE.test(value || '') ? value : GROUP_PALETTE[0]}
          onChange={(e) => onChange(e.target.value)}
          className="h-8 w-10 cursor-pointer rounded-lg border border-border-button-default bg-background-primary-default p-0.5"
        />
      </div>
      <ErrorText>{error}</ErrorText>
    </div>
  );
}

/**
 * New group / Edit group: name and colour (the old page's row inputs and
 * "Add group" form, as a form drawer). onSaved(answer).
 */
export function GroupForm({ isOpen, onClose, group = null, groups = [], onSaved }) {
  const isNew = !group;
  const initialValues = useMemo(
    () => (group ? { name: group.name || '', color: group.color || GROUP_PALETTE[0] } : { name: nextGroupName(groups), color: nextGroupColor(groups) }),
    [group, groups],
  );
  return (
    <FormDrawer
      isOpen={isOpen}
      onClose={onClose}
      size="md"
      title={isNew ? 'New group' : 'Edit group'}
      description="Internal only: for the group report and the booking-page order. Clients never see groups."
      initialValues={initialValues}
      validate={(v) => ({
        name: !String(v.name || '').trim() ? 'Give the group a name (e.g. Group A).' : String(v.name).trim().length > NAME_MAX ? `Keep the name under ${NAME_MAX} characters.` : null,
        color: COLOR_RE.test(v.color || '') ? null : 'Pick a colour.',
      })}
      onSubmit={async (v) => {
        const body = { name: String(v.name).trim(), color: v.color };
        return ok(isNew ? await adminApi.createTherapistGroup(body) : await adminApi.updateTherapistGroup(group.id, body), 'Something went wrong');
      }}
      onSaved={onSaved}
      submitLabel={isNew ? 'Add group' : 'Save group'}
    >
      {(form) => (
        <>
          <Input label="Name" isRequired autoComplete="off" maxLength={NAME_MAX} {...form.field('name')} />
          <ColorField value={form.values.color} onChange={(c) => form.setValue('color', c)} error={form.errors.color} />
        </>
      )}
    </FormDrawer>
  );
}

/**
 * Booking-page order: the card pattern by group on
 * /book-malayali-psychologists (the old ListingPatternEditor's editing half,
 * as a form drawer). Each card position is reserved for a group and shows
 * that group's therapist with the soonest free slot. onSaved(answer) gets
 * the new preview.
 */
export function ListingPatternForm({ isOpen, onClose, groups = [], pattern = [], repeat = true, onSaved }) {
  const initialValues = useMemo(() => ({ pattern: [...pattern], repeat }), [pattern, repeat]);
  const groupById = useMemo(() => new Map(groups.map((g) => [String(g.id), g])), [groups]);
  return (
    <FormDrawer
      isOpen={isOpen}
      onClose={onClose}
      title="Booking-page order"
      description="Card order by group on /book-malayali-psychologists. Everyone left follows by soonest availability."
      initialValues={initialValues}
      onSubmit={async (v) => {
        const res = ok(await adminApi.saveListingPattern(v.pattern, v.repeat), 'Could not save');
        return res?.data ?? res;
      }}
      onSaved={onSaved}
      submitLabel="Save order"
    >
      {(form) => {
        const list = form.values.pattern;
        const set = (next) => form.setValue('pattern', next);
        const move = (i, d) => {
          const next = [...list];
          [next[i], next[i + d]] = [next[i + d], next[i]];
          set(next);
        };
        const add = () => {
          const lastIdx = groups.findIndex((g) => String(g.id) === String(list[list.length - 1]));
          const suggestion = groups[(lastIdx + 1) % Math.max(groups.length, 1)]?.id || groups[0]?.id;
          if (suggestion) set([...list, suggestion]);
        };
        return (
          <>
            {groups.length === 0 ? <Hint>Create groups first.</Hint> : null}
            <FormSection title="Cards">
              {list.length === 0 ? <Hint>No pattern: the page shows the soonest-available therapists first.</Hint> : null}
              <ol className="flex flex-col gap-2">
                {list.map((gid, i) => (
                  <li key={`${i}-${gid}`} className="flex items-center gap-2 rounded-xl border border-border-button-default px-3 py-2">
                    <span className="w-14 shrink-0 text-caption-1-medium text-text-secondary">Card {i + 1}</span>
                    <Swatch color={groupById.get(String(gid))?.color} />
                    <Select
                      aria-label={`Group for card ${i + 1}`}
                      size="sm"
                      className="min-w-0 flex-1"
                      selectedKey={String(gid)}
                      onSelectionChange={(k) => k != null && set(list.map((x, j) => (j === i ? String(k) : x)))}
                    >
                      {!groupById.has(String(gid)) ? (
                        <SelectItem id={String(gid)} textValue="(deleted group)">
                          (deleted group)
                        </SelectItem>
                      ) : null}
                      {groups.map((g) => (
                        <SelectItem key={g.id} id={String(g.id)} textValue={g.name}>
                          {g.name}
                        </SelectItem>
                      ))}
                    </Select>
                    <IconButton icon={RiArrowUpLine} size="small" aria-label={`Move card ${i + 1} up`} disabled={i === 0} onClick={() => move(i, -1)} />
                    <IconButton
                      icon={RiArrowDownLine}
                      size="small"
                      aria-label={`Move card ${i + 1} down`}
                      disabled={i === list.length - 1}
                      onClick={() => move(i, 1)}
                    />
                    <IconButton icon={RiDeleteBinLine} size="small" aria-label={`Remove card ${i + 1}`} onClick={() => set(list.filter((_, j) => j !== i))} />
                  </li>
                ))}
              </ol>
              <Button type="button" variant="ghost" size="xs" leadingIcon={RiAddLine} className="self-start" disabled={!groups.length} onClick={add}>
                Add card
              </Button>
            </FormSection>
            <Switch isSelected={form.values.repeat} onChange={(on) => form.setValue('repeat', on)}>
              Repeat the pattern down the page
            </Switch>
          </>
        );
      }}
    </FormDrawer>
  );
}
