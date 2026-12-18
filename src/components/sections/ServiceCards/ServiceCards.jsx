/**
 * ServiceCards (sections, D6.4b): "Our Services" on the Services hub (Figma
 * 10454:8143): a centred heading and line, then one white card per service:
 * its 56 px shape tile, name (and a small note), what it is, "Conducted by"
 * and "Session" lines, a divider, "Starting from ₹… / session" (left out when
 * there is no live price, H5) and the full-width lime button.
 *
 *   <ServiceCards title="…" subtitle="…" byLabel="Conducted by:" sessionLabel="Session:"
 *     items={[{ id, title, note, text, tile, by, session, price, href, action, actionHref }]} />
 *
 * `href` is the service's page: the card's name links there. `actionHref` is
 * where the button goes (the listing for that service); without it the button
 * opens `href`. `tile` as ExpertCards' ShapeTile. Draws nothing without items.
 */
import Image from 'next/image';
import Link from 'next/link';
import { inrRounded } from '@/lib/format';
import { ShapeTile } from '../ExpertCards';
import styles from './ServiceCards.module.css';

function Meta({ icon, label, value }) {
  if (!value) return null;
  return (
    <p className={styles.meta}>
      <Image className={styles.metaIcon} src={`/design/hubs/meta-${icon}.svg`} alt="" width={16} height={16} style={{ width: 16, height: 16 }} unoptimized />
      <span><strong>{label} </strong>{value}</span>
    </p>
  );
}

export function ServiceCards({
  title, subtitle, items = [], byLabel = 'Conducted by:', sessionLabel = 'Session:', priceLabel = 'Starting from', perSession = ' / session', id = 'services',
}) {
  const cards = (items || []).filter((c) => c?.title && c?.href);
  if (!cards.length) return null;
  return (
    <section className={styles.section} aria-labelledby="service-cards-title" id={id}>
      <div className={styles.head}>
        <h2 id="service-cards-title" className={styles.title}>{title}</h2>
        {subtitle ? <p className={styles.subtitle}>{subtitle}</p> : null}
      </div>
      <ul className={styles.cards}>
        {cards.map((c) => (
          <li key={c.id || c.href} className={styles.card} data-service={c.id}>
            <div className={styles.top}>
              <ShapeTile tile={c.tile} />
              <div className={styles.names}>
                <h3 className={styles.name}><Link href={c.href} className={styles.nameLink}>{c.title}</Link></h3>
                {c.note ? <p className={styles.note}>{c.note}</p> : null}
              </div>
            </div>
            {c.text ? <p className={styles.text}>{c.text}</p> : null}
            {c.by || c.session ? (
              <div className={styles.metas}>
                <Meta icon="user" label={byLabel} value={c.by} />
                <Meta icon="clock" label={sessionLabel} value={c.session} />
              </div>
            ) : null}
            <div className={styles.divider} aria-hidden="true" />
            {c.price ? (
              <p className={styles.price}>
                <span className={styles.priceLabel}>{priceLabel}</span>
                <span className={styles.priceValue}><strong>{inrRounded(c.price)}</strong>{perSession}</span>
              </p>
            ) : null}
            <Link href={c.actionHref || c.href} className={styles.action}>{c.action || c.title}</Link>
          </li>
        ))}
      </ul>
    </section>
  );
}

export default ServiceCards;
