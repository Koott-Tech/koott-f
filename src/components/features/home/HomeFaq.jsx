'use client';

/**
 * The FAQ with category chips (D2.4; Figma 10699:13974 in the confirmed frame
 * 10699:12890; the SEO doc's item m, "FAQ - add category"). The questions and
 * categories are the FAQ page's (homeContent homeFaqGroups over
 * data/koottHomeContent FAQ), so Home and /faq never disagree. A chip shows its
 * category's questions; the first question of the shown category is open, as
 * Figma draws it, and one opens at a time.
 *
 * Props: `groups` ([{ id, label, items: [{ q, a }] }]; homeFaqGroups() by default).
 *
 * Motion (D7b, MO2 gap 14): an answer opens and closes on .km-collapse (grid
 * rows over 240 ms, the text fading with it; closed answers are inert and
 * hidden from assistive tech) and the + / − crosses over on .km-swap.
 */

import { useId, useState } from 'react';
import clsx from 'clsx';
import { FAQ_TITLE, homeFaqGroups } from './homeContent';
import s from './HomeFaq.module.css';

const DEFAULT_GROUPS = homeFaqGroups();

export default function HomeFaq({ groups = DEFAULT_GROUPS }) {
  const [on, setOn] = useState(groups[0]?.id ?? null);
  const [open, setOpen] = useState(0);
  const base = useId();
  const group = groups.find((g) => g.id === on) || groups[0];
  if (!group) return null;
  const pick = (id) => { setOn(id); setOpen(0); };
  return (
    <section className={s.section} aria-labelledby="home-faq">
      <h2 className={s.title} id="home-faq">{FAQ_TITLE[0]}<br />{FAQ_TITLE[1]}</h2>
      <div className={s.chips} role="group" aria-label="Question categories">
        {groups.map((g) => (
          <button
            key={g.id}
            type="button"
            className={clsx(s.chip, g.id === group.id && s.isOn)}
            aria-pressed={g.id === group.id}
            onClick={() => pick(g.id)}
          >
            {g.label}
          </button>
        ))}
      </div>
      <div className={s.list}>
        {group.items.map((f, i) => {
          const isOpen = open === i;
          const answerId = `${base}-${group.id}-${i}`;
          return (
            <div className={clsx(s.q, isOpen && s.isOpen)} key={f.q}>
              <h3 className={s.qHeading}>
                <button
                  type="button"
                  className={s.qRow}
                  aria-expanded={isOpen}
                  aria-controls={answerId}
                  onClick={() => setOpen(isOpen ? -1 : i)}
                >
                  <span className={s.qText}>{f.q}</span>
                  <span className={s.toggle} aria-hidden="true">
                    <span className="km-swap" key={isOpen ? 'open' : 'shut'}>{isOpen ? '−' : '+'}</span>
                  </span>
                </button>
              </h3>
              <div className="km-collapse" data-open={isOpen} id={answerId} aria-hidden={!isOpen} inert={!isOpen}>
                <div><p className={s.answer}>{f.a}</p></div>
              </div>
            </div>
          );
        })}
      </div>
    </section>
  );
}
