/**
 * EventCover (sections, story 6.3): Figma's made cover for an event with no
 * poster of its own (Events 10355:7671, "Cover" 10358:7734): a soft colour
 * card with the "Events by Koott" label, the title, an optional line under it,
 * the arch illustration and the "Online" pill.
 *
 *   <EventCover title="Love Ahead" line="Pre-Marital Workshop" tone="cream" art="love" />
 *   <EventCover look="stack" title="…" tone="lime" art="couple" />   the square cover of the events hero (PosterStack)
 *
 * Tones (Figma's cover colours): cream, violet (the card), lime, green,
 * lilac, ivory, mint (the hero's stack). Arts: couple, love, parenting.
 * Decorative: the event's title is read where the cover is used.
 */
import clsx from 'clsx';
import styles from './EventCover.module.css';

export const COVER_TONES = ['cream', 'violet', 'mint', 'lime', 'green', 'lilac', 'ivory'];
export const COVER_ARTS = { couple: '/design/events/arch-couple.webp', love: '/design/events/arch-love.webp', parenting: '/design/events/arch-parenting.webp' };

export function EventCover({ title, line, tone = 'cream', art = 'love', look = 'card', online = true, mirrored = false, className }) {
  return (
    <div className={clsx(styles.cover, styles[look], styles[tone], mirrored && styles.mirrored, className)} aria-hidden="true">
      <div className={styles.text}>
        <span className={styles.label}><span className={styles.dot} />Events by Koott</span>
        <span className={styles.title}>{title}</span>
        {line ? <span className={styles.line}>{line}</span> : null}
      </div>
      <span className={styles.arch}><img src={COVER_ARTS[art] || COVER_ARTS.love} alt="" /></span>
      {online ? (
        <span className={styles.online}>
          <img src="/design/events/google-meet.svg" alt="" className={styles.meet} />
          Online
        </span>
      ) : null}
    </div>
  );
}

export default EventCover;
