/**
 * PlanCard (composites, story 3.10): the plan card from the ad landing page
 * (`/lp`, Figma "Koott 2.0" › Landing Page (WIP) › 7963:27756, drawn at 402),
 * shared with Pricing, the condition pages and E08 (EXPERIENCE › Composites).
 *
 *   label     the small line over the price ("Starting from")
 *   price     a number (drawn as ₹1,299) or text already formatted
 *   unit      the words after the price ("/ session")
 *   includes  what the plan includes, one line each with a check
 *   cta       { label, href } for the button under the list
 *
 * It styles itself (PlanCard.module.css) and keeps /lp's frozen look (EX-1).
 * Its corners take `--plan-card-corner` (corner-shape) when the page sets it,
 * else the squircle; /lp sets its own plain corner (EX-4 "Landing corners", held).
 */

import Link from 'next/link';
import { inr } from '@/lib/format';
import styles from './PlanCard.module.css';

const PAINT = { tint: 'var(--k-green-100)', tick: 'var(--k-green-700)' };

const Check = () => (
  <svg viewBox="0 0 16 16" aria-hidden="true">
    <circle cx="8" cy="8" r="7" style={{ fill: PAINT.tint }} />
    <path d="m5 8.3 2 2 4-4.6" fill="none" style={{ stroke: PAINT.tick }} strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round" />
  </svg>
);

export function PlanCard({ label = 'Starting from', price, unit = '/ session', includes = [], cta, className }) {
  const shown = typeof price === 'number' ? inr(price) : price;
  return (
    <div className={className ? `${styles.card} ${className}` : styles.card} data-plan-card="">
      <div className={styles.top}>
        <span className={styles.label}>{label}</span>
        <span className={styles.price}>
          <span className={styles.value}>{shown}</span>
          <span className={styles.unit}>{unit}</span>
        </span>
      </div>
      <div className={styles.body}>
        <div className={styles.includes}>
          {includes.map((t) => (
            <span className={styles.include} key={t}><Check />{t}</span>
          ))}
        </div>
        {cta ? <Link className={styles.cta} href={cta.href}>{cta.label}</Link> : null}
      </div>
    </div>
  );
}

export default PlanCard;
