/**
 * ExpertCards (sections, D6.4a): "Our Experts & What They Do" on the Experts
 * hub (Figma 10456:8135): a centred heading and line, then one warm card per
 * expert: its shape tile, name (and a small note), what they do, and a row with
 * "Starting from ₹… / session" (left out when there is no live price) and the
 * lime "Learn More" link to the expert's page.
 *
 *   <ExpertCards title="…" subtitle="…" items={[{ id, title, note, text, tile, price, href, action }]} />
 *
 * `tile` is 'ring' | 'half' | 'star' | 'circle' (Figma's shape tiles) or
 * 'pill' (the child card's amber pill, drawn in CSS). `price` is rupees or
 * null. Draws nothing without items.
 */
import Image from 'next/image';
import Link from 'next/link';
import { inrRounded } from '@/lib/format';
import styles from './ExpertCards.module.css';

/** `tone="white"` (D6.4b): the 48 px tile on white, for coloured cards (Figma 10455:8138). */
export function ShapeTile({ tile, size = 56, tone }) {
  if (tile === 'pill') {
    return (
      <span className={size === 48 ? styles.pillTileSm : styles.pillTile} aria-hidden="true"><span className={styles.pill} /></span>
    );
  }
  const src = size === 48 ? `/design/hubs/tile48${tone === 'white' ? 'w' : ''}-${tile}.svg` : `/design/hubs/tile-${tile}.svg`;
  return <Image className={styles.tile} src={src} alt="" width={size} height={size} style={{ width: size, height: size }} unoptimized />;
}

export function ExpertCards({ title, subtitle, items = [], priceLabel = 'Starting from', perSession = ' / session' }) {
  const cards = (items || []).filter((c) => c?.title && c?.href);
  if (!cards.length) return null;
  return (
    <section className={styles.section} aria-labelledby="expert-cards-title" id="experts">
      <div className={styles.head}>
        <h2 id="expert-cards-title" className={styles.title}>{title}</h2>
        {subtitle ? <p className={styles.subtitle}>{subtitle}</p> : null}
      </div>
      <ul className={styles.cards}>
        {cards.map((c) => (
          <li key={c.id || c.href} className={styles.card}>
            <div className={styles.top}>
              <ShapeTile tile={c.tile} />
              <div className={styles.names}>
                <h3 className={styles.name}>{c.title}</h3>
                {c.note ? <p className={styles.note}>{c.note}</p> : null}
              </div>
            </div>
            {c.text ? <p className={styles.text}>{c.text}</p> : null}
            <div className={styles.divider} aria-hidden="true" />
            <div className={styles.foot}>
              <div className={styles.price}>
                {c.price ? (
                  <>
                    <span className={styles.priceLabel}>{priceLabel}</span>
                    <span className={styles.priceValue}><strong>{inrRounded(c.price)}</strong>{perSession}</span>
                  </>
                ) : null}
              </div>
              <Link href={c.href} className={styles.action} aria-label={`${c.action || 'Learn More'}: ${c.title}`}>
                {c.action || 'Learn More'}
              </Link>
            </div>
          </li>
        ))}
      </ul>
    </section>
  );
}

export default ExpertCards;
