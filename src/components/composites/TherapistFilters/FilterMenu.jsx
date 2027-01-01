'use client';

/**
 * FilterMenu (composites/TherapistFilters; 31 Dec design, Figma D1 to D6 in
 * 11077:16415): the small card a pill of the filter row opens under itself.
 *
 *   type           the therapist types; one tap applies and closes
 *   expertise      nine everyday tiles, "See all" opens the sheet with these ticks
 *   language       a tile per language, each in its own letters
 *   availability   Any day, Today, Tomorrow, This week
 *   price          the slider and two quick limits
 *
 * All but the first keep a draft until "Done"; a tap outside or Esc keeps the filters
 * as they were. react-aria's Popover holds the focus and gives it back to the pill.
 */

import clsx from 'clsx';
import { useState } from 'react';
import { Button as AriaButton, Checkbox as AriaCheckbox, Dialog, Popover } from 'react-aria-components';
import { ANY_DAY, ChoicePills, ChosenMark, OptionGlyph, PriceControl, WhenPills } from '@/components/composites/FilterParts';
import { normaliseSelection, toggleValue } from '@/components/composites/FilterSheet/filterDraft';
import { ALL_TYPES, EXPERTISE_MENU, EXPERTISE_MENU_MAX, optionName } from '@/lib/filters/filterLook';
import { withValues } from '@/lib/filters/selection';
import { PRICE_MENU } from '@/lib/filters/priceBands';
import { shownOptions } from './filterConfig';
import s from './FilterMenu.module.css';

const NAMES = { type: 'Therapist type', expertise: 'Expertise', language: 'Language', availability: 'Availability', price: 'Price' };

function TileContent({ option, round = false }) {
  return (
    <>
      <span className={s.glyph}><OptionGlyph option={option} size={38} /></span>
      <span className={s.name}>{optionName(option)}</span>
      {option.sub ? <span className={s.sub}>{` ${option.sub}`}</span> : null}
      {option.native ? <span className={s.sub} lang={option.lang} aria-hidden="true">{option.native}</span> : null}
      <ChosenMark round={round} size={18} className={s.tick} />
    </>
  );
}

/** The Expertise menu's tiles: Figma's nine where someone offers them, then the next ones, then any ticked already. */
export function menuExpertise(pane, chosen = []) {
  const all = shownOptions(pane, chosen);
  const first = EXPERTISE_MENU.map((v) => all.find((o) => o.value === v)).filter(Boolean);
  const rest = all.filter((o) => !first.includes(o));
  return [...first, ...rest].slice(0, EXPERTISE_MENU_MAX);
}

function Tiles({ pane, options, draft, setDraft, tall }) {
  const chosen = draft[pane.id] || [];
  return (
    <div className={s.tiles} role="group" aria-label={pane.label}>
      {options.map((o) => (
        <AriaCheckbox
          key={o.value}
          className={clsx(s.tile, tall && s.tall)}
          isSelected={chosen.includes(String(o.value))}
          onChange={(on) => setDraft((d) => toggleValue(d, pane.id, o.value, on))}
        >
          <TileContent option={o} />
        </AriaCheckbox>
      ))}
    </div>
  );
}

function MenuBody({ id, panes, applied, onDone, onSeeAll }) {
  const [draft, setDraft] = useState(() => normaliseSelection(applied));
  const pane = panes.find((p) => p.id === id);
  if (!pane) return null;
  const chosen = draft[id] || [];
  const set = (values) => setDraft((d) => withValues(d, id, values));

  if (id === 'type') {
    const old = Boolean(draft.qualification);
    return (
      <div className={s.tiles}>
        {[{ ...ALL_TYPES, value: '' }, ...shownOptions(pane, chosen)].map((o) => {
          const on = o.value ? chosen.includes(o.value) : !chosen.length && !old;
          return (
            <button key={o.value} type="button" aria-pressed={on} className={clsx(s.tile, s.tall)} data-selected={on ? '' : undefined} onClick={() => onDone(withValues(draft, id, o.value ? [o.value] : []))}>
              <TileContent option={o} round />
            </button>
          );
        })}
      </div>
    );
  }

  let body = null;
  let foot = null;
  if (id === 'expertise') {
    body = <Tiles pane={pane} options={menuExpertise(pane, chosen)} draft={draft} setDraft={setDraft} />;
    foot = <AriaButton className={s.link} onPress={() => onSeeAll(draft)}>See all</AriaButton>;
  } else if (id === 'language') {
    body = <Tiles pane={pane} options={pane.options} draft={draft} setDraft={setDraft} tall />;
    foot = <p className={s.say}>Speaks any of these</p>;
  } else if (id === 'availability') {
    body = <div className={s.inset}><WhenPills options={pane.options} value={chosen} onChange={set} /></div>;
    foot = <p className={s.say} aria-live="polite">{chosen.length ? pane.options.filter((o) => chosen.includes(o.value)).map((o) => o.label).join(', ') : ANY_DAY}</p>;
  } else {
    const quick = [...PRICE_MENU.map((v) => pane.options.find((o) => o.value === v)).filter(Boolean), { value: '', label: 'Any' }];
    body = (
      <div className={s.inset}>
        <PriceControl bounds={pane.bounds} value={chosen} onChange={set} />
        <ChoicePills
          className={s.quick}
          label="Price limit"
          options={quick}
          value={chosen.length ? quick.find((o) => o.value === chosen[0] && chosen.length === 1)?.value ?? null : ''}
          onChange={(v) => set(v ? [v] : [])}
        />
      </div>
    );
    foot = <p className={s.say}>Packs cost less</p>;
  }
  return (
    <>
      {body}
      <div className={s.foot}>
        {foot}
        <AriaButton className={s.done} onPress={() => onDone(draft)}>Done</AriaButton>
      </div>
    </>
  );
}

export function FilterMenu({ id, isOpen, onOpenChange, triggerRef, panes, applied, onDone, onSeeAll }) {
  return (
    <Popover
      isOpen={isOpen}
      onOpenChange={onOpenChange}
      triggerRef={triggerRef}
      placement="bottom start"
      offset={16}
      containerPadding={16}
      className={s.popover}
    >
      <Dialog aria-label={NAMES[id] || 'Filters'} className={s.card} data-filter-menu={id}>
        {id ? <MenuBody key={id} id={id} panes={panes} applied={applied} onDone={onDone} onSeeAll={onSeeAll} /> : null}
      </Dialog>
    </Popover>
  );
}

export default FilterMenu;
