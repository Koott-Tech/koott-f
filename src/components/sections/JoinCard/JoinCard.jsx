/**
 * JoinCard (sections, story 6.1): About's "Join us" card (Figma 10183:14297):
 * the cream card with the team illustration, the title, the line and one
 * forest pill link.
 *
 *   <JoinCard title="Work with us" body="…" cta={{ label: 'See open roles', href: '/jobs' }} image="/design/about/join.webp" />
 *
 * The illustration is decoration (alt=""). A server component.
 */
import { PillLink } from '../PillLink';
import styles from './JoinCard.module.css';

export function JoinCard({ title, body, cta, image }) {
  return (
    <section className={styles.section} aria-labelledby="join-title">
      <div className={styles.card}>
        <span className={styles.art}>
          {image ? <img src={image} alt="" loading="lazy" width={200} height={200} style={{ width: 200, height: 200 }} /> : null}
        </span>
        <div className={styles.text}>
          <h2 id="join-title" className={styles.title}>{title}</h2>
          {body ? <p className={styles.body}>{body}</p> : null}
          {cta ? <PillLink href={cta.href} className={styles.cta}>{cta.label}</PillLink> : null}
        </div>
      </div>
    </section>
  );
}

export default JoinCard;
