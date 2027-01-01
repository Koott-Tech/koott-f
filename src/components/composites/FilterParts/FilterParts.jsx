'use client';

/**
 * The small parts the filter menus (TherapistFilters/FilterMenu) and the filter sheet
 * (FilterSheet) both draw (31 Dec design, Figma section D 11077:16415):
 *
 *   OptionGlyph    an option's Koott icon, or a language's own letter
 *   ChosenMark     the green tick (square for "any of these", round for "one of these")
 *   WhenPills      Any day / Today / Tomorrow / This week
 *   PriceControl   the slider with its From and To
 *   ChoicePills    a row of one-choice pills (the price menu's quick limits)
 */

import clsx from 'clsx';
import Image from 'next/image';
import { useMemo } from 'react';
import { Radio, RadioGroup } from 'react-aria-components';
import { priceEnds, priceFromEnds, priceStops, rupees } from '@/lib/filters/priceBands';
import s from './FilterParts.module.css';

/** One exported Figma icon at a fixed size (inline, because globals.css sets img { height: auto }). */
export function KoottIcon({ src, size, className }) {
  return (
    <Image src={src} alt="" width={size} height={size} unoptimized draggable={false} className={clsx(s.icon, className)} style={{ width: size, height: size }} />
  );
}

/** A language's letter or an option's icon; nothing for an option with neither. */
export function OptionGlyph({ option, size }) {
  if (option.letter) {
    return <span className={clsx(s.letter, s[option.tone])} lang={option.lang} aria-hidden="true">{option.letter}</span>;
  }
  return option.icon ? <KoottIcon src={option.icon} size={size} /> : null;
}

export function ChosenMark({ round = false, size = 20, className }) {
  return (
    <svg className={clsx(s.mark, className)} viewBox="0 0 20 20" width={size} height={size} aria-hidden="true" focusable="false">
      <rect width="20" height="20" rx={round ? 10 : 6} />
      <path d="M6 10.6 8.9 13.4 14 7.2" />
    </svg>
  );
}

/** One-choice pills: `options` { value, label }[], `value` the chosen one ('' is the "any" choice). */
export function ChoicePills({ label, options, value, onChange, className }) {
  return (
    <RadioGroup aria-label={label} value={value} onChange={onChange} className={clsx(s.pills, className)} orientation="horizontal">
      {options.map((o) => (
        <Radio key={o.value} value={o.value} className={s.pill}>{o.label}</Radio>
      ))}
    </RadioGroup>
  );
}

export const ANY_DAY = 'Any day';

/** When (D5, D13): one day, or any. `value` is the `availability` selection. */
export function WhenPills({ options, value = [], onChange }) {
  return (
    <div className={s.block}>
      <p className={s.heading} aria-hidden="true">When</p>
      <ChoicePills
        label="When"
        options={[{ value: '', label: ANY_DAY }, ...options]}
        value={value.length > 1 ? null : value[0] || ''}
        onChange={(v) => onChange(v ? [v] : [])}
      />
    </div>
  );
}

/** The slider for one session's price, with From and To under it. Nothing to slide: nothing drawn. */
export function PriceControl({ bounds, value = [], onChange }) {
  const stops = useMemo(() => (bounds ? priceStops(bounds) : []), [bounds]);
  if (!bounds) return null;
  const { from, to } = priceEnds(value, bounds);
  const last = stops.length - 1;
  const at = (price) => {
    const i = stops.findIndex((x) => x >= price);
    return i === -1 ? last : i;
  };
  const low = Math.min(at(from), last - 1);
  const high = Math.max(at(to), low + 1);
  const set = (a, b) => {
    const next = priceFromEnds({ from: stops[a], to: stops[b] }, bounds);
    onChange(next ? [next] : []);
  };
  const pct = (i) => `${(i / last) * 100}%`;
  return (
    <div className={s.block}>
      <p className={s.heading} id="filter-price-heading">Price for one session</p>
      <div className={s.slider} style={{ '--low': pct(low), '--high': pct(high) }} role="group" aria-labelledby="filter-price-heading">
        <i className={s.track} aria-hidden="true" />
        <input
          type="range"
          min={0}
          max={last}
          step={1}
          value={low}
          // At the far end both knobs meet on the right: the lower one must stay reachable.
          style={low > last / 2 ? { zIndex: 2 } : undefined}
          aria-label="Lowest price"
          aria-valuetext={rupees(stops[low])}
          onChange={(e) => set(Math.min(Number(e.target.value), high - 1), high)}
        />
        <input
          type="range"
          min={0}
          max={last}
          step={1}
          value={high}
          aria-label="Highest price"
          aria-valuetext={rupees(stops[high])}
          onChange={(e) => set(low, Math.max(Number(e.target.value), low + 1))}
        />
      </div>
      <div className={s.ends} aria-hidden="true">
        <p><span>From</span>{rupees(from)}</p>
        <p><span>To</span>{rupees(to)}</p>
      </div>
    </div>
  );
}
