'use client';

/**
 * FilterSheet (composites; 31 Dec design, Figma D8 to D17 in 11077:16415): every filter
 * in one sheet, on the Sheet primitive.
 *
 *   <FilterSheet
 *     isOpen={open} onOpenChange={setOpen}
 *     panes={buildFilterPanes(cards, vocab)}   // composites/TherapistFilters
 *     applied={{ expertise: ['stress-management'] }}
 *     openOn="expertise"                       // the tab to open on; null: the first in use
 *     startFrom={draft}                        // "See all" in a menu brings its own ticks along
 *     count={(selection) => 12}                // how many therapists a selection finds; optional
 *     onApply={(next, changed) => …}           // the new selection, the keys that changed
 *   />
 *
 * "Filters" with "Clear all", a rail of tabs on the left (a count for the tabs that take
 * several, a dot for the one-choice ones), the open tab on the right, and "Show N
 * therapists" in a foot that stays put.
 *
 * The draft: choosing changes only the draft, and "Clear all" clears only the draft.
 * "Show therapists" applies it and closes. Closing any other way (the cross, a tap
 * outside, the grip, Esc, Back) keeps the filters as they were.
 *
 * Conditions and Expertise have a search that also looks in the other tabs (D15, D16).
 * When `count` says nobody fits, the button goes grey and a card names the filter to
 * drop (D17).
 */

import clsx from 'clsx';
import { useId, useMemo, useRef, useState } from 'react';
import { Button as AriaButton, Checkbox as AriaCheckbox, Radio, RadioGroup } from 'react-aria-components';
import { Sheet } from '@/components/primitives/Sheet';
import { ChosenMark, KoottIcon, OptionGlyph, PriceControl, WhenPills } from '@/components/composites/FilterParts';
import { highlight, textHit } from '@/components/composites/TherapistSearch/searchSuggest';
import { chosenText, shownOptions, tabsOf } from '@/components/composites/TherapistFilters/filterConfig';
import { ALL_TYPES, COST_ICON, NO_RESULTS_ICON, optionName } from '@/lib/filters/filterLook';
import { SINGLE_KEYS, hardestToMatch, withValues } from '@/lib/filters/selection';
import { changedPanes, isEmptySelection, normaliseSelection, openingTab, toggleValue } from './filterDraft';
import styles from './FilterSheet.module.css';

/** "Show 12 therapists"; the count left out when the page does not know it. */
export const showLabel = (n) => {
  if (n === null || n === undefined || n === 0) return 'Show therapists';
  return n === 1 ? 'Show 1 therapist' : `Show ${n} therapists`;
};

function SearchGlyph() {
  return (
    <svg className={styles.searchIcon} viewBox="0 0 16 16" width="16" height="16" aria-hidden="true" focusable="false">
      <path d="m14 14-2.9-2.9m1.57-3.77a5.33 5.33 0 1 1-10.67 0 5.33 5.33 0 0 1 10.67 0Z" />
    </svg>
  );
}

/** What a row shows: the icon or letter, the name (the typed letters green), the line under it. */
function RowContent({ option, query = '', round = false }) {
  const glyph = option.letter || option.icon;
  return (
    <>
      {glyph ? <span className={styles.tile}><OptionGlyph option={option} size={26} /></span> : null}
      <span className={clsx(styles.words, !glyph && styles.plain)}>
        <span className={styles.name}>
          {highlight(optionName(option), query).map((p, i) => (p.hit ? <span key={i} className={styles.hit}>{p.text}</span> : p.text))}
        </span>
        {option.sub ? <span className={styles.sub}>{` ${option.sub}`}</span> : null}
        {option.native ? <span className={styles.sub} lang={option.lang} aria-hidden="true">{option.native}</span> : null}
      </span>
      <span className={clsx(styles.box, round && styles.round)} aria-hidden="true"><ChosenMark round={round} /></span>
    </>
  );
}

const rowClass = (option) => clsx(styles.option, (option.sub || option.native) && styles.tall);

/** One option that can be ticked with others (or, in search results, a one-choice tab's). */
function TickRow({ option, query, chosen, round, onChange }) {
  return (
    <AriaCheckbox isSelected={chosen} onChange={onChange} className={rowClass(option)}>
      <RowContent option={option} query={query} round={round} />
    </AriaCheckbox>
  );
}

/** A one-choice list: the first row is "any" (value ''). */
function RadioRows({ label, options, value, onChange }) {
  return (
    <RadioGroup aria-label={label} value={value} onChange={onChange} className={styles.options}>
      {options.map((o) => (
        <Radio key={o.value} value={String(o.value)} className={rowClass(o)}>
          <RowContent option={o} round />
        </Radio>
      ))}
    </RadioGroup>
  );
}

/** True when the typed text finds the option by its name, its line, an everyday word or a sub-concern. */
const finds = (query, o) => [o.short, o.label, o.sub && `${o.short} ${o.sub}`, ...(o.words || []), ...(o.keywords || [])].some((t) => t && textHit(query, t));

export function FilterSheet({
  isOpen,
  onOpenChange,
  panes = [],
  applied = {},
  openOn = null,
  startFrom = null,
  count = null,
  onApply,
  title = 'Filters',
}) {
  const uid = useId();
  const tabs = useMemo(() => tabsOf(panes), [panes]);
  const [draft, setDraft] = useState(() => normaliseSelection(startFrom || applied));
  const [tab, setTab] = useState(() => openingTab(tabs, applied, openOn));
  const [query, setQuery] = useState('');
  const [openedFor, setOpenedFor] = useState(false);
  const railRef = useRef(null);
  const searchRef = useRef(null);

  // Each open starts from what is applied (or a menu's own ticks), on the tab asked for.
  if (Boolean(isOpen) !== openedFor) {
    setOpenedFor(Boolean(isOpen));
    if (isOpen) {
      setDraft(normaliseSelection(startFrom || applied));
      setTab(openingTab(tabs, applied, openOn));
      setQuery('');
    }
  }

  const current = tabs.find((t) => t.id === tab) || tabs[0] || null;
  const found = useMemo(() => (count && isOpen ? count(draft) : null), [count, isOpen, draft]);
  const empty = isEmptySelection(draft);
  const nobody = found === 0 && !empty;
  const drop = useMemo(() => (nobody ? hardestToMatch(draft, count) : null), [nobody, draft, count]);
  const dropName = drop ? chosenText(panes, drop, draft) : '';

  const pick = (id) => {
    setTab(id);
    setQuery('');
  };
  const onRailKey = (e) => {
    if (!['ArrowDown', 'ArrowUp', 'Home', 'End'].includes(e.key)) return;
    e.preventDefault();
    const i = tabs.findIndex((t) => t.id === current?.id);
    let next = i;
    if (e.key === 'ArrowDown') next = (i + 1) % tabs.length;
    if (e.key === 'ArrowUp') next = (i - 1 + tabs.length) % tabs.length;
    if (e.key === 'Home') next = 0;
    if (e.key === 'End') next = tabs.length - 1;
    pick(tabs[next].id);
    railRef.current?.querySelectorAll('[role="tab"]')[next]?.focus();
  };

  const set = (key, values) => setDraft((d) => withValues(d, key, values));
  const tick = (key, value, on) => setDraft((d) => (SINGLE_KEYS.has(key)
    ? withValues(d, key, on ? [value] : [])
    : toggleValue(d, key, value, on)));

  /* The button just pressed goes away (or off): focus moves to the open tab, so the
     keyboard and Esc stay inside the sheet. */
  const toTab = () => railRef.current?.querySelector('[aria-selected="true"]')?.focus({ preventScroll: true });
  const clearDraft = () => {
    setDraft({});
    toTab();
  };

  const apply = () => {
    const next = normaliseSelection(draft);
    const changed = changedPanes(applied, next);
    if (changed.length) onApply?.(next, changed);
    onOpenChange?.(false);
  };

  const chosenIn = (t) => t.keys.reduce((n, k) => n + (draft[k]?.length || 0), 0);

  /** One pane's tick rows. */
  const rows = (pane, options, q = '') => (
    <div className={styles.options} role="group" aria-label={pane.label}>
      {options.map((o) => (
        <TickRow
          key={o.value}
          option={o}
          query={q}
          round={SINGLE_KEYS.has(pane.id)}
          chosen={(draft[pane.id] || []).includes(String(o.value))}
          onChange={(on) => tick(pane.id, String(o.value), on)}
        />
      ))}
    </div>
  );

  const body = () => {
    const pane = current.panes[0];
    const chosen = draft[pane.id] || [];
    if (pane.id === 'type') {
      return (
        <RadioRows
          label={current.label}
          options={[{ ...ALL_TYPES, value: '' }, ...shownOptions(pane, chosen)]}
          value={chosen.length > 1 || draft.qualification ? null : chosen[0] || ''}
          onChange={(v) => set(pane.id, v ? [v] : [])}
        />
      );
    }
    if (pane.id === 'availability') {
      const mode = current.panes.find((p) => p.id === 'mode');
      return (
        <div className={styles.stack}>
          <div className={styles.inset}><WhenPills options={pane.options} value={chosen} onChange={(v) => set(pane.id, v)} /></div>
          {mode?.options.length ? (
            <div>
              <p className={styles.heading} aria-hidden="true">{mode.label}</p>
              {rows(mode, mode.options)}
            </div>
          ) : null}
        </div>
      );
    }
    if (pane.id === 'price') {
      const limits = [{ value: '', label: 'Any price' }, ...pane.options];
      return (
        <div className={styles.stack}>
          {pane.bounds ? <div className={styles.inset}><PriceControl bounds={pane.bounds} value={chosen} onChange={(v) => set(pane.id, v)} /></div> : null}
          <RadioRows
            label="Price for one session"
            options={limits}
            value={chosen.length ? limits.find((l) => l.value === chosen[0] && chosen.length === 1)?.value ?? null : ''}
            onChange={(v) => set(pane.id, v ? [v] : [])}
          />
          {nobody ? null : <p className={clsx(styles.note, styles.cost)}><KoottIcon src={COST_ICON} size={30} />Packs of 3, 6 and 9 cost less per session.</p>}
        </div>
      );
    }
    const options = shownOptions(pane, chosen);
    return (
      <>
        {options.length ? rows(pane, options) : <p className={styles.none}>Nothing to choose here yet.</p>}
        {pane.id === 'approach' && options.length ? (
          <p className={styles.note}><b>Not sure? Skip this.</b>Your therapist will pick what suits you.</p>
        ) : null}
      </>
    );
  };

  /* The search: this tab's options first, then the other lists' (D15). */
  const q = query.trim();
  const searchable = Boolean(current?.panes[0]?.searchable);
  const results = q && searchable
    ? [current, ...tabs.filter((t) => t !== current && !['availability', 'price'].includes(t.id))]
      .map((t) => ({ tab: t, pane: t.panes[0], options: shownOptions(t.panes[0], draft[t.panes[0].id]).filter((o) => finds(q, o)) }))
      .filter((r) => r.options.length)
    : null;
  const resultList = () => (results.length ? results.map((r) => (
    <div key={r.tab.id}>
      {r.tab !== current ? <p className={styles.related}>{`Related, in ${r.tab.label}`}</p> : null}
      {rows(r.pane, r.options, q)}
    </div>
  )) : (
    <div className={styles.nothing}>
      <KoottIcon src={NO_RESULTS_ICON} size={44} />
      <p role="status"><b>{`Nothing for “${q}”`}</b>Try a simpler word, or pick from the list.</p>
      <AriaButton
        className={styles.outlined}
        onPress={() => {
          setQuery('');
          searchRef.current?.focus({ preventScroll: true });
        }}
      >
        See the list
      </AriaButton>
    </div>
  ));

  return (
    <Sheet
      isOpen={isOpen}
      onOpenChange={onOpenChange}
      title={title}
      className={styles.sheet}
      bodyClassName={styles.panes}
      footerClassName={styles.foot}
      headEnd={(
        <AriaButton className={styles.clear} isDisabled={empty} onPress={clearDraft}>Clear all</AriaButton>
      )}
      footer={(
        <AriaButton className={styles.show} isDisabled={nobody} onPress={apply}>{showLabel(found)}</AriaButton>
      )}
    >
      <div className={styles.rail} role="tablist" aria-orientation="vertical" aria-label={title} ref={railRef} onKeyDown={onRailKey}>
        {tabs.map((t) => {
          const on = t.id === current?.id;
          const n = chosenIn(t);
          const single = SINGLE_KEYS.has(t.id);
          return (
            <button
              key={t.id}
              type="button"
              role="tab"
              id={`${uid}-tab-${t.id}`}
              aria-selected={on}
              aria-controls={`${uid}-pane`}
              aria-label={n ? `${t.label}, ${n} chosen` : t.label}
              tabIndex={on ? 0 : -1}
              className={clsx(styles.railItem, on && styles.isOn)}
              onClick={() => pick(t.id)}
              data-pane={t.id}
            >
              {t.label}
              {n ? <i className={single ? styles.dot : styles.count} aria-hidden="true">{single ? null : n}</i> : null}
            </button>
          );
        })}
      </div>
      {current && (
        <div
          className={clsx(styles.pane, nobody && styles.withHint)}
          role="tabpanel"
          id={`${uid}-pane`}
          aria-labelledby={`${uid}-tab-${current.id}`}
          key={current.id}
        >
          {searchable && (
            <div className={clsx(styles.search, q && styles.inUse)}>
              <SearchGlyph />
              <input
                ref={searchRef}
                type="search"
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                placeholder={`Search ${current.label.toLowerCase()}`}
                aria-label={`Search ${current.label.toLowerCase()}`}
                enterKeyHint="search"
              />
              {query ? (
                <button
                  type="button"
                  className={styles.wipe}
                  aria-label="Clear the search"
                  onClick={() => {
                    setQuery('');
                    searchRef.current?.focus({ preventScroll: true });
                  }}
                >
                  <svg viewBox="0 0 16 16" width="16" height="16" aria-hidden="true" focusable="false"><path d="m12 4-8 8m0-8 8 8" /></svg>
                </button>
              ) : null}
            </div>
          )}
          {results ? resultList() : body()}
        </div>
      )}
      {nobody && drop ? (
        <div className={styles.hint} role="status">
          <p><b>No one fits all of this yet</b>{`${dropName} is the hardest to match.`}</p>
          <AriaButton className={styles.outlined} onPress={() => { set(drop, []); toTab(); }}>{`Remove ${dropName}`}</AriaButton>
        </div>
      ) : null}
    </Sheet>
  );
}

export default FilterSheet;
