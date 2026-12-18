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
 * Story 8.2 (Pricing) adds, all optional; without them the card draws exactly as
 * before (/lp, the kit):
 *   name        the plan's name, a heading over the label and price (`headingLevel`, 2)
 *   note        a line under the price ("Valid for 45 days")
 *   highlight   the plan staff highlighted: the brand border role
 *   fill        the card takes its grid cell's height, the button at the bottom
 *   cta         also { label, onPress } (a button) or { label, href, external: true }
 *               (opens in a new tab, e.g. WhatsApp); `quiet: true` draws it as the
 *               secondary button (white, hairline border)
 *   label       '' leaves the small line out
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

export function PlanCard({
  label = 'Starting from', price, unit = '/ session', includes = [], cta, className,
  name, headingLevel = 2, note, highlight = false, fill = false, look,
}) {
  const shown = typeof price === 'number' ? inr(price) : price;
  const H = `h${headingLevel}`;
  const classes = [styles.card, look === 'dec12' && styles.dec12, highlight && styles.highlight, fill && styles.fill, className].filter(Boolean).join(' ');
  return (
    <div className={classes} data-plan-card="" data-highlight={highlight ? '' : undefined}>
      <div className={styles.top}>
        {name ? <H className={styles.name}>{name}</H> : null}
        {label ? <span className={styles.label}>{label}</span> : null}
        <span className={styles.price} data-plan-price="">
          <span className={styles.value}>{shown}</span>
          {unit ? <span className={styles.unit}>{unit}</span> : null}
        </span>
        {note ? <p className={styles.note} data-plan-note="">{note}</p> : null}
      </div>
      <div className={styles.body}>
        <div className={styles.includes}>
          {includes.map((t) => (
            <span className={styles.include} key={t} data-plan-include=""><Check />{t}</span>
          ))}
        </div>
        {cta ? <PlanCta cta={cta} /> : null}
      </div>
    </div>
  );
}

/** The card's button: a link (as /lp), a link to another site in a new tab, or a button. */
function PlanCta({ cta }) {
  const cls = cta.quiet ? `${styles.cta} ${styles.quiet}` : styles.cta;
  if (cta.onPress) {
    return <button type="button" className={`${cls} ${styles.ctaButton}`} onClick={cta.onPress} aria-busy={cta.busy || undefined}>{cta.label}</button>;
  }
  if (cta.external) {
    return <a className={cls} href={cta.href} target="_blank" rel="noopener noreferrer">{cta.label}</a>;
  }
  return <Link className={cls} href={cta.href}>{cta.label}</Link>;
}

export default PlanCard;
