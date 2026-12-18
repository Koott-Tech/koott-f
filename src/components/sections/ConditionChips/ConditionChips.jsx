/**
 * ConditionChips (sections, D6.3): "Conditions We Treat" in the location
 * template (Figma 10459:8142): a centred heading and line, then a wrapped row
 * of pill links, each to a live condition page, ending on "and more".
 *
 *   <ConditionChips title="…" subtitle="…"
 *     items={[{ label: 'Anxiety', href: '/anxiety-treatment' }]}
 *     more={{ label: 'and more', href: '/counselling' }} />
 *
 * Draws nothing without items: a heading above nothing is not drawn.
 */
import Link from 'next/link';
import styles from './ConditionChips.module.css';

export function ConditionChips({ title, subtitle, items = [], more = null }) {
  const chips = (items || []).filter((i) => i?.label && i?.href);
  if (!chips.length) return null;
  const all = more?.label && more?.href ? [...chips, more] : chips;
  return (
    <section className={styles.section} aria-labelledby={title ? 'condition-chips-title' : undefined} aria-label={title ? undefined : 'Conditions'}>
      {title || subtitle ? (
        <div className={styles.head}>
          {title ? <h2 id="condition-chips-title" className={styles.title}>{title}</h2> : null}
          {subtitle ? <p className={styles.subtitle}>{subtitle}</p> : null}
        </div>
      ) : null}
      <ul className={styles.chips}>
        {all.map((c) => (
          <li key={c.href}><Link href={c.href} className={styles.chip}>{c.label}</Link></li>
        ))}
      </ul>
    </section>
  );
}

export default ConditionChips;
