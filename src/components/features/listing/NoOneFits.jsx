'use client';

/**
 * The listing when nobody fits (1 Jan 2027 design, C16): each filter with its ×, the
 * nearest searches that do find someone, and the care team. closeTo.js works them out.
 */

import { CareCard, PartChip, SearchRow } from '@/components/composites/TherapistSearch';
import s from './NoOneFits.module.css';

export const NO_FIT_TITLE = 'No one fits all of this';

export function NoOneFits({ parts, query = '', near = [], onRemove, onRemoveQuery, onPick }) {
  return (
    <div className={s.root} data-state="empty">
      <div role="status">
        <h2 className={s.title}>{NO_FIT_TITLE}</h2>
        {parts.length || query ? <p className={s.text}>Take one away to see more people.</p> : null}
      </div>
      <div className={s.chips}>
        {query ? <PartChip label={`“${query}”`} onRemove={onRemoveQuery} /> : null}
        {parts.map((p) => <PartChip key={p.filter.join(':')} icon={p.icon} label={p.label} onRemove={() => onRemove(p.filter)} />)}
      </div>
      {near.length ? (
        <section className={s.near}>
          <h3 className={s.nearTitle}>Close to what you want</h3>
          {near.map((n) => <SearchRow key={n.title} icon={n.icon} title={n.title} sub={n.sub} onPress={() => onPick(n)} />)}
        </section>
      ) : null}
      <CareCard className={s.care} title="Want us to look for you?" text="Our care team can help you choose." />
    </div>
  );
}

export default NoOneFits;
