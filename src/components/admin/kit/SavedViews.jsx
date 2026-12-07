'use client';

import { useState } from 'react';
import {
  RiAddLine,
  RiArrowDownLine,
  RiArrowUpLine,
  RiDeleteBinLine,
  RiMore2Fill,
  RiPencilLine,
} from '@remixicon/react';
import { Button } from '@/components/board/base/buttons/button';
import {
  Dropdown,
  DropdownGroup,
  DropdownItem,
  DropdownPopover,
  DropdownTrigger,
} from '@/components/board/base/dropdown/dropdown';
import { Input } from '@/components/board/base/input/input';
import { AlertDialog } from '@/components/board/base/modal/modal';
import { toast } from '@/components/board/base/toast/toast';
import { cx } from '@/lib/board/cx';
import useSavedViews, { isDuplicateNameError } from './useSavedViews';

/**
 * SavedViews: the top of the filter panel (admin redesign S2.3). Shared
 * presets first, then "My views". A click replaces the current filters with
 * the view's; the view matching the current filters is highlighted.
 *
 *   const f = useUrlFilters(SCHEMA);
 *   <SavedViews page="bookings" filters={f} />
 *
 * Props:
 * - page: the saved-views page key (bookings, users, ...).
 * - filters: the useUrlFilters result (params, applyParams, matches).
 * - onApply(view): after a view's filters are applied (e.g. close a drawer).
 * - className.
 *
 * My views: save the current filters under a name (a taken name shows its
 * error by the field), rename, move up / down (one PATCH each) and delete
 * (a plain confirm). Before migration 0039 only the shared presets show,
 * with a quiet note in place of "Save current view".
 */
export default function SavedViews({ page, filters, onApply, className }) {
  const views = useSavedViews(page);
  const [saving, setSaving] = useState(false);
  const [editingId, setEditingId] = useState(null);
  const [deleting, setDeleting] = useState(null);

  const apply = (view) => {
    filters.applyParams(view.filters || {});
    onApply?.(view);
  };
  const isActive = (view) => filters.matches(view.filters || {});

  const move = async (view, position) => {
    try {
      await views.move(view.id, position);
    } catch (err) {
      toast.error('Couldn’t move the view.', { description: err?.message });
    }
  };

  const remove = async () => {
    try {
      await views.remove(deleting.id);
      toast.success(`Deleted “${deleting.name}”.`);
    } catch (err) {
      toast.error('Couldn’t delete the view.', { description: err?.message });
      throw err;
    }
  };

  return (
    <section aria-labelledby={`views-${page}`} className={cx('flex flex-col gap-1', className)}>
      <h3 id={`views-${page}`} className="px-2 text-caption-1-medium text-text-secondary">
        Views
      </h3>

      {views.isLoading && !views.shared.length ? (
        <p className="px-2 py-1.5 text-body-regular text-text-tertiary">Loading views…</p>
      ) : null}
      {views.error && !views.shared.length ? (
        <div className="flex items-center justify-between gap-2 px-2 py-1">
          <p className="text-body-regular text-text-secondary">Couldn’t load views.</p>
          <Button variant="ghost" size="small" onClick={() => views.reload()}>
            Retry
          </Button>
        </div>
      ) : null}

      {views.shared.length ? (
        <ul className="flex flex-col gap-0.5">
          {views.shared.map((view) => (
            <li key={view.id}>
              <ViewButton view={view} active={isActive(view)} onPress={() => apply(view)} />
            </li>
          ))}
        </ul>
      ) : null}

      {!views.isLoading || views.mine.length ? (
        <>
          <h3 className="mt-3 px-2 text-caption-1-medium text-text-secondary">My views</h3>
          {views.mine.length ? (
            <ul className="flex flex-col gap-0.5">
              {views.mine.map((view, i) =>
                editingId === view.id ? (
                  <li key={view.id}>
                    <NameForm
                      label="New name"
                      initial={view.name}
                      submitLabel="Rename"
                      onCancel={() => setEditingId(null)}
                      onSubmit={async (name) => {
                        await views.rename(view.id, name);
                        setEditingId(null);
                      }}
                    />
                  </li>
                ) : (
                  <li key={view.id} className="group/view flex items-center gap-1">
                    <ViewButton view={view} active={isActive(view)} onPress={() => apply(view)} />
                    <ViewMenu
                      view={view}
                      canMoveUp={i > 0}
                      canMoveDown={i < views.mine.length - 1}
                      onRename={() => setEditingId(view.id)}
                      onMoveUp={() => move(view, i - 1)}
                      onMoveDown={() => move(view, i + 1)}
                      onDelete={() => setDeleting(view)}
                    />
                  </li>
                ),
              )}
            </ul>
          ) : !views.setupNeeded && !views.error ? (
            <p className="px-2 py-1 text-body-regular text-text-tertiary">Save the filters you use often.</p>
          ) : null}

          {views.setupNeeded ? (
            <p className="px-2 py-1 text-body-regular text-text-tertiary">Saving your own views isn’t set up yet.</p>
          ) : saving ? (
            <NameForm
              label="View name"
              submitLabel="Save"
              onCancel={() => setSaving(false)}
              onSubmit={async (name) => {
                await views.create(name, filters.params);
                setSaving(false);
              }}
            />
          ) : (
            <Button
              variant="ghost"
              size="small"
              leadingIcon={RiAddLine}
              className="self-start"
              onClick={() => setSaving(true)}
              disabled={!!views.error}
            >
              Save current view
            </Button>
          )}
        </>
      ) : null}

      <AlertDialog
        isOpen={!!deleting}
        onOpenChange={(open) => {
          if (!open) setDeleting(null);
        }}
        title={deleting ? `Delete “${deleting.name}”?` : 'Delete view?'}
        description="Your filters stay as they are. Only the saved view goes."
        confirmLabel="Delete"
        pendingLabel="Deleting…"
        onConfirm={remove}
      />
    </section>
  );
}

function ViewButton({ view, active, onPress }) {
  return (
    <button
      type="button"
      onClick={onPress}
      aria-current={active ? 'true' : undefined}
      className={cx(
        'flex min-h-9 min-w-0 flex-1 items-center rounded-2lg px-2 py-1.5 text-start text-body-medium',
        'w-full outline-none transition-colors duration-150 ease focus-visible:ring-2 focus-visible:ring-border-focus-ring',
        active
          ? 'bg-background-tertiary-default text-text-primary'
          : 'text-text-primary hover:bg-background-secondary-hover',
      )}
    >
      <span className="truncate">{view.name}</span>
    </button>
  );
}

function ViewMenu({ view, canMoveUp, canMoveDown, onRename, onMoveUp, onMoveDown, onDelete }) {
  const [isOpen, setIsOpen] = useState(false);
  const label = `Actions for ${view.name}`;
  const items = [
    { id: 'rename', label: 'Rename', icon: RiPencilLine, onAction: onRename },
    canMoveUp && { id: 'up', label: 'Move up', icon: RiArrowUpLine, onAction: onMoveUp },
    canMoveDown && { id: 'down', label: 'Move down', icon: RiArrowDownLine, onAction: onMoveDown },
    { id: 'delete', label: 'Delete', icon: RiDeleteBinLine, onAction: onDelete, isDanger: true },
  ].filter(Boolean);
  return (
    <Dropdown isOpen={isOpen} onOpenChange={setIsOpen}>
      <DropdownTrigger
        aria-label={label}
        className={cx(
          'inline-flex size-8 shrink-0 items-center justify-center rounded-2lg text-foreground-icon-secondary',
          'transition-[background-color,opacity] duration-150 ease hover:bg-background-secondary-hover',
          // Quiet until the row is hovered or focused; always there for touch.
          'lg:opacity-0 lg:group-hover/view:opacity-100 lg:group-focus-within/view:opacity-100',
          isOpen && 'bg-background-secondary-hover lg:opacity-100',
        )}
      >
        <RiMore2Fill className="size-4 shrink-0" aria-hidden />
      </DropdownTrigger>
      <DropdownPopover aria-label={label} placement="bottom end" className="w-[200px] p-2">
        <DropdownGroup>
          {items.map(({ id, label: itemLabel, icon: Icon, onAction, isDanger }) => (
            <DropdownItem
              key={id}
              className="px-2 py-1.5"
              onSelect={() => {
                setIsOpen(false);
                onAction();
              }}
            >
              <Icon
                className={cx('size-[18px] shrink-0', isDanger ? 'text-foreground-icon-error' : 'text-foreground-icon-secondary')}
                aria-hidden
              />
              <span className={cx('truncate text-body-medium', isDanger ? 'text-text-destructive' : 'text-text-primary')}>
                {itemLabel}
              </span>
            </DropdownItem>
          ))}
        </DropdownGroup>
      </DropdownPopover>
    </Dropdown>
  );
}

/** A name field with Save / Cancel; a 409 shows by the field. Escape cancels. */
function NameForm({ label, initial = '', submitLabel, onSubmit, onCancel }) {
  const [name, setName] = useState(initial);
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const trimmed = name.replace(/\s+/g, ' ').trim();

  const submit = async (e) => {
    e.preventDefault();
    if (!trimmed || busy) return;
    setBusy(true);
    setError('');
    try {
      await onSubmit(trimmed);
    } catch (err) {
      if (isDuplicateNameError(err)) setError('You already have a view with this name.');
      else setError(err?.message || 'Couldn’t save the view.');
      setBusy(false);
    }
  };

  return (
    <form
      onSubmit={submit}
      onKeyDown={(e) => {
        if (e.key === 'Escape') {
          e.stopPropagation();
          onCancel();
        }
      }}
      className="flex flex-col gap-2 rounded-2lg bg-background-secondary-default p-2"
    >
      <Input
        label={label}
        value={name}
        onChange={(v) => {
          setName(v);
          if (error) setError('');
        }}
        maxLength={60}
        autoFocus
        autoComplete="off"
        isInvalid={!!error}
        errorMessage={error}
      />
      <div className="flex justify-end gap-2">
        <Button type="button" variant="secondary" size="small" onClick={onCancel} disabled={busy}>
          Cancel
        </Button>
        <Button type="submit" size="small" disabled={!trimmed || busy}>
          {busy ? 'Saving…' : submitLabel}
        </Button>
      </div>
    </form>
  );
}
