/**
 * CirclePhoto (sections, story 7.1): the round art on a city page's hero
 * (Figma 10348:7553 "Art circle / Kochi", 10367:7704 Dubai): a 300 circle on
 * lime, the photo filling it.
 *
 *   <CirclePhoto src="/design/service/kochi.webp" alt="" />
 */
import styles from './CirclePhoto.module.css';

export function CirclePhoto({ src, alt = '' }) {
  if (!src) return null;
  return (
    <div className={styles.circle}>
      <img src={src} alt={alt} width={300} height={300} style={{ width: 300, height: 300 }} />
    </div>
  );
}

export default CirclePhoto;
