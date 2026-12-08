'use client';

import { useState } from 'react';
import {
  Button as AriaButton,
  DropIndicator,
  GridList,
  GridListItem,
  useDragAndDrop,
} from 'react-aria-components';
import {
  RiAddLine,
  RiArrowDownLine,
  RiArrowUpLine,
  RiDeleteBinLine,
  RiDraggable,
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
import { useViewNudge } from './viewUsage';

/**
 * SavedViews: the bottom of the filter panel (admin redesign S2.3), under
 * the filters: the person's own views ("My views") and "Save current view".
 * The server's shared presets are not shown (8 Dec 2026: they confused
 * people; everyone starts with no views). A click replaces the current
 * filters with the view's; the view matching the current filters is
 * highlighted. After the same filters are used NUDGE_AFTER times
 * (viewUsage.js) and aren't saved, a note suggests saving them.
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
 * error by the field), rename, reorder and delete (a plain confirm). Reorder
 * by dragging a view (or its handle: Enter, arrow to the place, Enter), or
 * with Move up / Move down in its ⋮ menu; each move is one PATCH, shown at
 * once and put back if it fails. Shared presets can't be moved. Before migration 0039 only the shared presets show,
 * with a quiet note in place of "Save current view".
 */
/**
 * Where a dropped view lands, as the position move(id, position) takes
 * (counting from 0 in the list without it), or null when it stays put.
 * ids: the current order; dropPosition: 'before' | 'after' the target.
 */
export function reorderPosition(ids, movedId, targetId, dropPosition) {
  const from = ids.indexOf(movedId);
  if (from < 0 || movedId === targetId) return null;
  const rest = ids.filter((id) => id !== movedId);
  const at = rest.indexOf(targetId);
  if (at < 0) return null;
  const position = dropPosition === 'after' ? at + 1 : at;
  return position === from ? null : position;
}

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
  const nudge = useViewNudge(page, filters.params, views.mine.some(isActive));

  // The order shown while a move's PATCH is out, so a drop lands at once.
  const [pendingOrder, setPendingOrder] = useState(null);
  const mine = pendingOrder
    ? pendingOrder.map((id) => views.mine.find((v) => v.id === id)).filter(Boolean)
    : views.mine;

  const move = async (view, position) => {
    const ids = mine.map((v) => v.id).filter((id) => id !== view.id);
    ids.splice(position, 0, view.id);
    setPendingOrder(ids);
    try {
      await views.move(view.id, position);
    } catch (err) {
      toast.error('Couldn’t move the view.', { description: err?.message });
    } finally {
      setPendingOrder(null);
    }
  };

  const { dragAndDropHooks } = useDragAndDrop({
    isDisabled: mine.length < 2 || pendingOrder !== null,
    getItems: (keys) =>
      [...keys].map((key) => ({ 'text/plain': mine.find((v) => v.id === key)?.name ?? String(key) })),
    onReorder: (e) => {
      const id = [...e.keys][0];
      const view = mine.find((v) => v.id === id);
      const position = reorderPosition(
        mine.map((v) => v.id),
        id,
        e.target.key,
        e.target.dropPosition,
      );
      if (view && position !== null) move(view, position);
    },
    renderDropIndicator: (target) => (
      <DropIndicator
        target={target}
        className={({ isDropTarget }) => cx('mx-2 h-0.5 rounded-full', isDropTarget ? 'bg-accent-500' : 'bg-transparent')}
      />
    ),
  });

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
    <section aria-labelledby={`views-${page}`} data-tour="saved-views" className={cx('flex flex-col gap-1', className)}>
      <h3 id={`views-${page}`} className="px-2 text-caption-1-medium text-text-secondary">
        My views
      </h3>

      {views.isLoading && !views.mine.length ? (
        <p className="px-2 py-1.5 text-body-regular text-text-tertiary">Loading views…</p>
      ) : null}
      {views.error && !views.mine.length ? (
        <div className="flex items-center justify-between gap-2 px-2 py-1">
          <p className="text-body-regular text-text-secondary">Couldn’t load views.</p>
          <Button variant="ghost" size="small" onClick={() => views.reload()}>
            Retry
          </Button>
        </div>
      ) : null}

      {!views.isLoading || views.mine.length ? (
        <>
          {mine.length && editingId === null ? (
            <GridList
              aria-label="My views"
              items={mine}
              dragAndDropHooks={dragAndDropHooks}
              className="flex flex-col gap-0.5 outline-none"
            >
              {(view) => {
                const i = mine.indexOf(view);
                return (
                  <GridListItem
                    id={view.id}
                    textValue={view.name}
                    onAction={() => apply(view)}
                    className={({ isFocusVisible, isDragging }) =>
                      cx(
                        'group/view flex min-h-9 cursor-pointer items-center gap-1 rounded-2lg pe-0.5 outline-none',
                        'transition-colors duration-150 ease',
                        isActive(view) ? 'bg-background-tertiary-default' : 'hover:bg-background-secondary-hover',
                        isFocusVisible && 'ring-2 ring-border-focus-ring',
                        isDragging && 'opacity-50',
                      )
                    }
                  >
                    <AriaButton
                      slot="drag"
                      aria-label={`Drag ${view.name}`}
                      className={cx(
                        'inline-flex h-8 w-5 shrink-0 cursor-grab items-center justify-center rounded-lg text-foreground-icon-secondary outline-none',
                        'focus-visible:ring-2 focus-visible:ring-border-focus-ring',
                        'lg:opacity-0 lg:group-hover/view:opacity-100 lg:group-focus-within/view:opacity-100',
                      )}
                    >
                      <RiDraggable className="size-4 shrink-0" aria-hidden />
                    </AriaButton>
                    <span className="min-w-0 flex-1 truncate py-1.5 text-body-medium text-text-primary">
                      {view.name}
                      {isActive(view) ? <span className="sr-only"> (current)</span> : null}
                    </span>
                    <ViewMenu
                      view={view}
                      canMoveUp={i > 0}
                      canMoveDown={i < mine.length - 1}
                      onRename={() => setEditingId(view.id)}
                      onMoveUp={() => move(view, i - 1)}
                      onMoveDown={() => move(view, i + 1)}
                      onDelete={() => setDeleting(view)}
                    />
                  </GridListItem>
                );
              }}
            </GridList>
          ) : mine.length ? (
            // While renaming: a plain list, so the name field gets its keys.
            <ul className="flex flex-col gap-0.5">
              {mine.map((view) =>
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
                  <li key={view.id}>
                    <ViewButton view={view} active={isActive(view)} onPress={() => apply(view)} />
                  </li>
                ),
              )}
            </ul>
          ) : !views.setupNeeded && !views.error ? (
            <p className="px-2 py-1 text-body-regular text-text-tertiary">
              None yet. Pick filters above, then save them here to get back to them in one click.
            </p>
          ) : null}

          {views.setupNeeded ? (
            <p className="px-2 py-1 text-body-regular text-text-tertiary">Saving your own views isn’t set up yet.</p>
          ) : nudge.show && !saving && !views.error ? (
            <div
              role="status"
              className="flex flex-col gap-2 rounded-2lg border border-accent-200 bg-accent-50 p-3"
            >
              <p className="text-body-medium text-text-primary">Save these filters as a view?</p>
              <p className="text-caption-1-regular text-text-secondary">
                You’ve opened this list {nudge.uses} times. A saved view brings it back in one click.
              </p>
              <div className="flex gap-2">
                <Button size="small" leadingIcon={RiAddLine} onClick={() => setSaving(true)}>
                  Save as view
                </Button>
                <Button variant="ghost" size="small" onClick={nudge.dismiss}>
                  Not now
                </Button>
              </div>
            </div>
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
