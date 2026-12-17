'use client';

/**
 * SymptomChecklist (sections, story 7.1): "Common Signs and Symptoms of …"
 * (Figma 10347:7617) as the condition pages' checklist: each sign a row with
 * Figma's lime number badge that the visitor can tick (the badge shows a tick
 * then). The result keeps today's wording and rule: from the third tick, or
 * from the first on a crisis page, the page's own result line and "Book a
 * session"; before that "You ticked n of m. …". Crisis pages also list the
 * helplines (data/screeners CRISIS_LINES). The rows are native checkboxes, so
 * they tick by keyboard and without JavaScript; the result needs JavaScript.
 *
 *   <SymptomChecklist title="…" subtitle="…" items={[{ title, body }]} result="…" crisis={false} bookHref="/book-…" />
 */
import { useId, useState } from 'react';
import { CRISIS_LINES } from '@/data/screeners';
import { NumberBadge } from '../NumberedList';
import { PillLink } from '../PillLink';
import styles from './SymptomChecklist.module.css';

export const DEFAULT_RESULT = 'Seems you have signs of common stress, book a consultation now to feel better!';

/** The result line for `ticked` of `total` (today's rule, unchanged). */
export function checklistResult({ ticked, total, result, crisis }) {
  if (!ticked) return null;
  const many = crisis || ticked > 2;
  return {
    many,
    text: many ? (result || DEFAULT_RESULT) : `You ticked ${ticked} of ${total}. Recognising a sign or two is common and not a diagnosis.`,
  };
}

export function SymptomChecklist({ title, subtitle, items = [], result, crisis = false, bookHref }) {
  const id = useId();
  const [checked, setChecked] = useState(() => new Set());
  if (!items.length) return null;
  const toggle = (i) => setChecked((prev) => {
    const next = new Set(prev);
    if (next.has(i)) next.delete(i); else next.add(i);
    return next;
  });
  const out = checklistResult({ ticked: checked.size, total: items.length, result, crisis });

  return (
    <section className={styles.section} aria-labelledby={`${id}-title`}>
      <div className={styles.column}>
        <h2 id={`${id}-title`} className={styles.title}>{title}</h2>
        {subtitle ? <p className={styles.subtitle}>{subtitle}</p> : null}
        <ul className={styles.list} aria-label={title}>
          {items.map((it, i) => {
            const on = checked.has(i);
            return (
              <li key={`${it.title}-${i}`}>
                <label className={styles.row}>
                  <input type="checkbox" className={styles.box} checked={on} onChange={() => toggle(i)} />
                  <NumberBadge n={i + 1}>{on ? '✓' : i + 1}</NumberBadge>
                  <span className={styles.text}>
                    <span className={styles.itemTitle}>{it.title}</span>
                    {it.body ? <span className={styles.body}>{it.body}</span> : null}
                  </span>
                </label>
              </li>
            );
          })}
        </ul>
        <div aria-live="polite">
          {out ? (
            <div className={styles.result}>
              <p className={styles.resultText}>{out.text}</p>
              {crisis ? (
                <ul className={styles.lines}>
                  {CRISIS_LINES.map((l) => (
                    <li key={l.number}>
                      <a href={`tel:${l.number.replace(/-/g, '')}`} className={styles.line}>{l.name} {l.number}</a>
                      <span className={styles.note}>{l.note}</span>
                    </li>
                  ))}
                </ul>
              ) : null}
              {out.many && bookHref ? <PillLink href={bookHref}>Book a session</PillLink> : null}
            </div>
          ) : null}
        </div>
      </div>
    </section>
  );
}

export default SymptomChecklist;
