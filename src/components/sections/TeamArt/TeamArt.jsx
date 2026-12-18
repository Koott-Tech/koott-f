/**
 * TeamArt (sections, D6.4a): the Experts hub hero's art (Figma 10456:8096):
 * the Koott team photo in a 332 px band, its top cut by the warm curve so the
 * hero's colour runs into it. Decoration only (the hero's words carry the
 * meaning), so it is hidden from assistive tech.
 *
 *   <TeamArt />
 */
import Image from 'next/image';
import styles from './TeamArt.module.css';

export function TeamArt() {
  return (
    <div className={styles.art} aria-hidden="true">
      <Image
        className={styles.photo}
        src="/design/home5/team-koott.webp"
        alt=""
        width={900}
        height={404}
        sizes="560px"
        style={{ width: 560.392, height: 251.521 }}
      />
      <Image className={styles.curve} src="/design/hubs/curve-warm.svg" alt="" width={900} height={220} style={{ width: 900, height: 220 }} unoptimized />
    </div>
  );
}

export default TeamArt;
