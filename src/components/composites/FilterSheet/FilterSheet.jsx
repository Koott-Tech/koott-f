'use client';

/**
 * FilterSheet (composites, story 3.15): the staged filter sheet Home, the
 * listing (4.1) and the ad landing (3.10) open from FilterChipRow. Figma
 * 10213:7218 (something ticked) / 10214:11203 (nothing ticked), on the Sheet
 * primitive.
 *
 *   <FilterSheet
 *     isOpen={open} onOpenChange={setOpen}
 *     panes={[{ id: 'expertise', label: 'Expertise', options: [{ value: 'anxiety-disorders', label: 'Anxiety disorders' }] }, …]}
 *     applied={{ expertise: ['anxiety-disorders'] }}
 *     openOn="expertise"                     // the chip tapped; null for "Filters"
 *     onApply={(next, changed) => …}         // the new selection, the pane ids that changed
 *   />
 *
 * "Filters" with "Clear All" at the right, a 144 px rail of panes on the left,
 * the open pane on the right (an in-pane search when the pane has more than
 * six options, then checkbox rows), and "Apply Filter" in a footer that stays
 * put. Close to full height, so the rail and the list never jump.
 *
 * The draft (F3): ticking changes only the draft. "Clear All" is active when
 * the draft has any tick and clears the draft only (no apply, no close).
 * "Apply Filter" is active when the draft differs from `applied`; it calls
 * onApply and closes. Closing any other way (close, veil, grip, Esc, Back)
 * throws the draft away; the next open starts from `applied` again.
 *
 * The sheet opens on `openOn` when it names a pane, else on the first pane
 * with an applied value, else the first pane. Motion is the Sheet primitive's
 * (the 1.6 scale, none with reduced motion). Inside a data-k-skin="dec12" page
 * (with UNSAFE_PortalProvider, see story 1.6) it takes the 12 Dec look.
 *
 * Props: `isOpen`, `onOpenChange(open)`, `panes` ({ id, label, options:
 * { value, label, group? }[], searchable? }[]; options with a `group` are
 * drawn under that group's heading, one checkbox group each, D5.1), `applied`, `openOn`, `onApply(next,
 * changedIds)`, `title` ("Filters"), `clearLabel` ("Clear All"), `applyLabel`
 * ("Apply Filter"), `searchPlaceholder` (story 4.1: the in-pane search's
 * visible placeholder; default "Search <pane>", which is also always its
 * accessible name).
 */

import clsx from 'clsx';
import { useId, useMemo, useRef, useState } from 'react';
import { Button as AriaButton, Checkbox as AriaCheckbox, CheckboxGroup } from 'react-aria-components';
import { Sheet } from '@/components/primitives/Sheet';
import { Button } from '@/components/primitives/Button';
import { changedPanes, isEmptySelection, normaliseSelection, openingPane } from './filterDraft';
import styles from './FilterSheet.module.css';

/** A pane gets its own search box above this many options. */
export const SEARCH_FROM = 7;

function Tick() {
  return (
    <svg viewBox="0 0 14 14" width="14" height="14" aria-hidden="true" focusable="false">
      <path d="m3 7.2 2.6 2.6L11 4.4" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" fill="none" />
    </svg>
  );
}

function SearchGlyph() {
  return (
    <svg className={styles.searchIcon} viewBox="0 0 16 16" width="16" height="16" aria-hidden="true" focusable="false">
      <path d="m14 14-2.33-2.33m1.33-3.34a4.67 4.67 0 1 1-9.33 0 4.67 4.67 0 0 1 9.33 0Z" stroke="currentColor" strokeWidth="1.33" strokeLinecap="round" strokeLinejoin="round" fill="none" />
    </svg>
  );
}

/**
 * A pane's options split by their optional `group` (D5.1: the Expertise pane's
 * Role and Degree), in the order the groups first appear. Options without a
 * group make one unnamed group, so an ordinary pane draws as before.
 */
export function groupsOf(options) {
  const out = [];
  for (const o of options || []) {
    const group = o.group || null;
    let g = out.find((x) => x.group === group);
    if (!g) {
      g = { group, options: [] };
      out.push(g);
    }
    g.options.push(o);
  }
  return out;
}

export function FilterSheet({
  isOpen,
  onOpenChange,
  panes = [],
  applied = {},
  openOn = null,
  onApply,
  title = 'Filters',
  clearLabel = 'Clear All',
  applyLabel = 'Apply Filter',
  searchPlaceholder = null,
}) {
  const uid = useId();
  const [draft, setDraft] = useState(() => normaliseSelection(applied));
  const [pane, setPane] = useState(() => openingPane(panes, applied, openOn));
  const [query, setQuery] = useState('');
  const [openedFor, setOpenedFor] = useState(false);
  const railRef = useRef(null);

  // Each open starts from what is applied, on the pane asked for (F3).
  if (Boolean(isOpen) !== openedFor) {
    setOpenedFor(Boolean(isOpen));
    if (isOpen) {
      setDraft(normaliseSelection(applied));
      setPane(openingPane(panes, applied, openOn));
      setQuery('');
    }
  }

  const current = panes.find((p) => p.id === pane) || panes[0] || null;
  const changed = useMemo(() => changedPanes(applied, draft), [applied, draft]);
  const dirty = changed.length > 0;
  const empty = isEmptySelection(draft);
  const searchable = current ? (current.searchable ?? current.options.length >= SEARCH_FROM) : false;
  const q = query.trim().toLowerCase();
  const shown = current ? current.options.filter((o) => !q || String(o.label).toLowerCase().includes(q)) : [];

  const pick = (id) => {
    setPane(id);
    setQuery('');
  };
  const onRailKey = (e) => {
    if (!['ArrowDown', 'ArrowUp', 'Home', 'End'].includes(e.key)) return;
    e.preventDefault();
    const i = panes.findIndex((p) => p.id === pane);
    let next = i;
    if (e.key === 'ArrowDown') next = (i + 1) % panes.length;
    if (e.key === 'ArrowUp') next = (i - 1 + panes.length) % panes.length;
    if (e.key === 'Home') next = 0;
    if (e.key === 'End') next = panes.length - 1;
    pick(panes[next].id);
    railRef.current?.querySelectorAll('[role="tab"]')[next]?.focus();
  };

  const apply = () => {
    if (!dirty) return;
    const next = normaliseSelection(draft);
    onApply?.(next, changed);
    onOpenChange?.(false);
  };

  return (
    <Sheet
      isOpen={isOpen}
      onOpenChange={onOpenChange}
      title={title}
      className={styles.sheet}
      bodyClassName={styles.panes}
      headEnd={(
        <AriaButton className={styles.clear} isDisabled={empty} onPress={() => setDraft({})}>
          {clearLabel}
        </AriaButton>
      )}
      footer={(
        <Button kind="primary" fullWidth isDisabled={!dirty} onPress={apply} className={styles.apply}>
          {applyLabel}
        </Button>
      )}
    >
      <div className={styles.rail} role="tablist" aria-orientation="vertical" aria-label={title} ref={railRef} onKeyDown={onRailKey}>
        {panes.map((p) => {
          const on = p.id === current?.id;
          return (
            <button
              key={p.id}
              type="button"
              role="tab"
              id={`${uid}-tab-${p.id}`}
              aria-selected={on}
              aria-controls={`${uid}-pane`}
              tabIndex={on ? 0 : -1}
              className={clsx(styles.railItem, on && styles.isOn)}
              onClick={() => pick(p.id)}
              data-pane={p.id}
            >
              {p.label}
            </button>
          );
        })}
      </div>
      {current && (
        <div className={styles.pane} role="tabpanel" id={`${uid}-pane`} aria-labelledby={`${uid}-tab-${current.id}`}>
          {searchable && (
            <div className={styles.searchWrap}>
              <label className={styles.search}>
                <SearchGlyph />
                <input
                  type="search"
                  value={query}
                  onChange={(e) => setQuery(e.target.value)}
                  placeholder={searchPlaceholder || `Search ${current.label.toLowerCase()}`}
                  aria-label={`Search ${current.label.toLowerCase()}`}
                />
              </label>
            </div>
          )}
          {groupsOf(shown).map(({ group, options }, gi) => {
            const values = new Set(options.map((o) => String(o.value)));
            const ticked = draft[current.id] || [];
            const headId = `${uid}-group-${gi}`;
            return (
              <div key={group ?? ''} className={styles.group}>
                {group && <p className={styles.groupHead} id={headId}>{group}</p>}
                <CheckboxGroup
                  className={styles.options}
                  {...(group ? { 'aria-labelledby': headId } : { 'aria-label': current.label })}
                  value={ticked.filter((v) => values.has(v))}
                  onChange={(next) => setDraft((d) => normaliseSelection({
                    ...d,
                    // Ticks in this group are replaced; the pane's other groups keep theirs.
                    [current.id]: [...(d[current.id] || []).filter((v) => !values.has(v)), ...next],
                  }))}
                >
                  {options.map((o) => (
                    <AriaCheckbox key={o.value} value={String(o.value)} className={styles.option}>
                      <span className={styles.box} aria-hidden="true"><Tick /></span>
                      <span className={styles.optionLabel}>{o.label}</span>
                    </AriaCheckbox>
                  ))}
                </CheckboxGroup>
              </div>
            );
          })}
          {current.options.length === 0 && <p className={styles.none}>Nothing to choose here yet.</p>}
          {current.options.length > 0 && shown.length === 0 && <p className={styles.none}>{`Nothing matches “${query.trim()}”.`}</p>}
        </div>
      )}
    </Sheet>
  );
}

export default FilterSheet;
