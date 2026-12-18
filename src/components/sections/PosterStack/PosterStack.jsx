/**
 * PosterStack (sections, story 6.3): the fanned covers under "Events by Koott"
 * (Figma Events 10355:7726): five of Figma's made covers, the front one large,
 * two either side behind it (the left ones mirrored, as Figma draws them).
 * Decorative and fixed: Figma's own words and pictures, hidden from screen
 * readers; it does not follow the events.
 *
 *   <PosterStack />
 */
import { EventCover } from '../EventCover';
import styles from './PosterStack.module.css';

const BACK = { title: 'Positive Parenting', line: 'Parenting Workshop', art: 'parenting' };

export function PosterStack() {
  return (
    <div className={styles.stack} aria-hidden="true" data-poster-stack="">
      <span className={`${styles.slot} ${styles.backLeft}`}><EventCover look="stack" tone="green" mirrored {...BACK} /></span>
      <span className={`${styles.slot} ${styles.backRight}`}><EventCover look="stack" tone="lime" {...BACK} /></span>
      <span className={`${styles.slot} ${styles.midLeft}`}><EventCover look="stack" tone="ivory" mirrored {...BACK} /></span>
      <span className={`${styles.slot} ${styles.midRight}`}><EventCover look="stack" tone="lilac" {...BACK} /></span>
      <span className={`${styles.slot} ${styles.front}`}>
        <EventCover look="stack" tone="mint" art="couple" online={false} title="Conflict to Connection" line="Marital Conflict Workshop" />
      </span>
    </div>
  );
}

export default PosterStack;
