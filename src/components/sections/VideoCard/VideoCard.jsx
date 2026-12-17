/**
 * VideoCard (sections, story 7.1): the video still under a condition page's
 * heading (Figma 10346:7621, "Video · Anxiety explained") and above "How online
 * counselling works" (10346:8542). Q27 is held: the still is Figma's, with no
 * video source and no play control, so it is an image with the video's title
 * as its text alternative, not a button.
 *
 *   <VideoCard src="/design/service/video.webp" title="…" width={402} height={468} />
 *   <VideoCard … rounded />     radius 24 (the "How it works" still)
 */
import clsx from 'clsx';
import styles from './VideoCard.module.css';

export function VideoCard({ src, title = '', width = 402, height = 468, rounded = false, loading = 'lazy' }) {
  if (!src) return null;
  return (
    <figure className={clsx(styles.card, rounded && styles.rounded)} style={{ maxWidth: width, aspectRatio: `${width} / ${height}` }}>
      <img src={src} alt={title} title={title || undefined} loading={loading} className={styles.img} style={{ width: '100%', height: '100%' }} />
    </figure>
  );
}

export default VideoCard;
