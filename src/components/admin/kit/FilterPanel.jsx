'use client';

import { useEffect, useId, useRef, useState } from 'react';
import { parseDate } from '@internationalized/date';
import { RiFilter3Line, RiSideBarLine } from '@remixicon/react';
import { Counter } from '@/components/board/base/badges/counter';
import { Button } from '@/components/board/base/buttons/button';
import { IconButton } from '@/components/board/base/buttons/icon-button';
import { Checkbox } from '@/components/board/base/checkbox/checkbox';
import { DateRangePicker } from '@/components/board/base/date-picker/date-range-picker';
import { Drawer, DrawerBody, DrawerFooter, DrawerHeader } from '@/components/board/base/drawer/drawer';
import { Select, SelectItem } from '@/components/board/base/select/select';
import { cx } from '@/lib/board/cx';
import SavedViews from './SavedViews';
import { useTrackViewUse } from './viewUsage';

const ANY = '__any';

/**
 * FilterPanel: a list page's collapsible left panel of filters (admin
 * redesign S2.2), driven by useUrlFilters. From 1024px up it sits beside
 * the table; below that it is hidden and FilterPanelButton (put it in the
 * table toolbar) opens the same filters in a drawer.
 *
 *   const CONFIG = [
 *     { key: 'status', label: 'Status', type: 'checkboxes',
 *       options: [{ value: 'booked', label: 'Booked' }, …] },
 *     { key: 'session_type', label: 'Session type', type: 'select',
 *       options: [{ value: 'individual', label: 'Individual' }, …], placeholder: 'Any type' },
 *     { key: 'date', label: 'Date', type: 'dateRange' },
 *   ];
 *   const f = useUrlFilters(SCHEMA);
 *   <FilterPanel config={CONFIG} filters={f} page="bookings" />
 *   <FilterPanelButton config={CONFIG} filters={f} page="bookings" />
 *
 * Config entries (one group each, in order); `key` is a useUrlFilters key
 * of the matching type (checkboxes ↔ multi, select ↔ single, dateRange ↔
 * dateRange):
 * - { key, label, type: 'checkboxes', options: [{ value, label }] }
 * - { key, label, type: 'select', options: [{ value, label }], placeholder? }
 *   (placeholder, default "Any", is the option that clears it)
 * - { key, label, type: 'dateRange', placeholder? }
 *
 * Props (both components): config, filters (the useUrlFilters result),
 * page (saved-views page key; leave it out for no saved views), title
 * (default "Filters"), children (extra content under the groups).
 * FilterPanel also takes defaultCollapsed and className.
 * "Clear all" resets the counted filters (useUrlFilters' reset()).
 */
export default function FilterPanel({ config, filters, page, title = 'Filters', defaultCollapsed = false, className, children }) {
  const [collapsed, setCollapsed] = useState(defaultCollapsed);
  // Counts how often these filters are used, for SavedViews' "save as a view?" note.
  useTrackViewUse(page, filters.params);
  const count = filters.activeCount;
  // Show/Hide swap one button for another: focus follows to the new one.
  const toggleRef = useRef(null);
  const moveFocus = useRef(false);
  useEffect(() => {
    if (!moveFocus.current) return;
    moveFocus.current = false;
    toggleRef.current?.focus();
  });
  const setCollapsedFocus = (next) => {
    moveFocus.current = true;
    setCollapsed(next);
  };

  if (collapsed) {
    return (
      <aside aria-label={title} data-tour="filters" className={cx('hidden shrink-0 flex-col items-center gap-2 pt-1 lg:flex', className)}>
        <IconButton
          icon={RiSideBarLine}
          size="small"
          ref={toggleRef}
          aria-label={count ? `Show filters (${count} on)` : 'Show filters'}
          aria-expanded={false}
          onClick={() => setCollapsedFocus(false)}
        />
        {count ? <Counter aria-hidden>{count}</Counter> : null}
      </aside>
    );
  }

  return (
    <aside
      aria-label={title}
      data-tour="filters"
      className={cx(
        'hidden w-[264px] shrink-0 flex-col gap-4 self-start rounded-2xl border border-border-button-default',
        'bg-background-primary-default p-3 lg:flex',
        className,
      )}
    >
      <PanelHeader
        title={title}
        count={count}
        onClear={() => {
          filters.reset();
          // "Clear all" hides itself; don't leave focus on <body>.
          requestAnimationFrame(() => {
            const active = document.activeElement;
            if (!active || active === document.body) toggleRef.current?.focus();
          });
        }}
      >
        <IconButton
          ref={toggleRef}
          icon={RiSideBarLine}
          size="small"
          aria-label="Hide filters"
          aria-expanded
          onClick={() => setCollapsedFocus(true)}
        />
      </PanelHeader>
      <FilterPanelBody config={config} filters={filters} page={page}>
        {children}
      </FilterPanelBody>
    </aside>
  );
}

/**
 * "Filters (n)" for screens under 1024px: opens the panel's content in a
 * drawer from the start edge. Hidden from 1024px up.
 */
export function FilterPanelButton({ config, filters, page, title = 'Filters', className, children }) {
  const [isOpen, setIsOpen] = useState(false);
  const count = filters.activeCount;
  return (
    <>
      <Button
        variant="secondary"
        size="small"
        leadingIcon={RiFilter3Line}
        data-tour="filters"
        className={cx('lg:hidden', className)}
        aria-haspopup="dialog"
        onClick={() => setIsOpen(true)}
      >
        {count ? `${title} (${count})` : title}
      </Button>
      <Drawer isOpen={isOpen} onOpenChange={setIsOpen} placement="start" size="sm" aria-label={title}>
        {({ close }) => (
          <>
            <DrawerHeader title={title} description={count ? `${count} on` : undefined} />
            <DrawerBody className="flex flex-col gap-4">
              <FilterPanelBody config={config} filters={filters} page={page} onApplyView={close}>
                {children}
              </FilterPanelBody>
            </DrawerBody>
            <DrawerFooter>
              <Button variant="secondary" onClick={() => filters.reset()} disabled={!count}>
                Clear all
              </Button>
              <Button onClick={close}>Done</Button>
            </DrawerFooter>
          </>
        )}
      </Drawer>
    </>
  );
}

function PanelHeader({ title, count, onClear, children }) {
  return (
    <div className="flex items-center gap-2">
      <h2 className="flex min-w-0 flex-1 items-center gap-2 px-2 text-headline-semibold text-text-primary">
        <span className="truncate">{title}</span>
        {count ? <Counter aria-label={`${count} on`}>{count}</Counter> : null}
      </h2>
      {count ? (
        <Button variant="ghost" size="small" onClick={onClear}>
          Clear all
        </Button>
      ) : null}
      {children}
    </div>
  );
}

/** One group per config entry first, then the person's saved views. */
export function FilterPanelBody({ config, filters, page, onApplyView, children }) {
  return (
    <div className="flex flex-col gap-4">
      {(config || []).map((group) => (
        <FilterGroup key={group.key} group={group} filters={filters} />
      ))}
      {children}
      {page && config?.length ? <hr className="border-border-button-default" /> : null}
      {page ? <SavedViews page={page} filters={filters} onApply={onApplyView} /> : null}
    </div>
  );
}

function FilterGroup({ group, filters }) {
  const id = useId();
  const value = filters.filters[group.key];
  const set = (v) => filters.setFilter(group.key, v);

  if (group.type === 'checkboxes') {
    const selected = new Set(value || []);
    return (
      <div role="group" aria-labelledby={id} className="flex flex-col gap-2 px-2">
        <GroupLabel id={id}>{group.label}</GroupLabel>
        {(group.options || []).map((opt) => (
          <Checkbox
            key={opt.value}
            isSelected={selected.has(opt.value)}
            onChange={(on) => {
              const next = (group.options || [])
                .map((o) => o.value)
                .filter((v) => (v === opt.value ? on : selected.has(v)));
              set(next);
            }}
          >
            {opt.label}
          </Checkbox>
        ))}
      </div>
    );
  }

  if (group.type === 'select') {
    return (
      <div className="px-2">
        <Select
          label={group.label}
          className="w-full"
          selectedKey={value ? value : ANY}
          onSelectionChange={(key) => set(key === ANY || key == null ? '' : String(key))}
        >
          <SelectItem id={ANY}>{group.placeholder ?? 'Any'}</SelectItem>
          {(group.options || []).map((opt) => (
            <SelectItem key={opt.value} id={opt.value}>
              {opt.label}
            </SelectItem>
          ))}
        </Select>
      </div>
    );
  }

  if (group.type === 'dateRange') {
    const range = toRange(value);
    return (
      <div role="group" aria-labelledby={id} className="flex flex-col gap-1 px-2">
        <div className="flex items-center justify-between gap-2">
          <GroupLabel id={id}>{group.label}</GroupLabel>
          {range ? (
            <Button variant="ghost" size="xs" onClick={() => set({ from: '', to: '' })} aria-label={`Clear ${group.label}`}>
              Clear
            </Button>
          ) : null}
        </div>
        <DateRangePicker
          aria-label={group.label}
          placeholder={group.placeholder ?? 'Any date'}
          className="w-full"
          value={range}
          onChange={(r) => set(r ? { from: r.start.toString(), to: r.end.toString() } : { from: '', to: '' })}
        />
      </div>
    );
  }

  return null;
}

function GroupLabel({ id, children }) {
  return (
    <span id={id} className="text-body-medium text-text-secondary">
      {children}
    </span>
  );
}

/** { from, to } (YYYY-MM-DD) → the picker's { start, end }, or null. */
function toRange(value) {
  if (!value?.from && !value?.to) return null;
  try {
    const start = parseDate(value.from || value.to);
    const end = parseDate(value.to || value.from);
    return { start, end };
  } catch {
    return null;
  }
}
