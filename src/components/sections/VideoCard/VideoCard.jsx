/**
 * VideoCard (sections, story 7.1): the video still under a condition page's
 * heading (Figma 10346:7621, "Video · Anxiety explained") and above "How online
 * counselling works" (10346:8542). Q27 is held: the still is Figma's, with no
 * video source and no play control, so it is an image with the video's title
 * as its text alternative, not a button.
 *
 *   <VideoCard src="/design/service/video.webp" title="…" width={402} height={468} />
 *   <VideoCard … rounded />     radius 24 (the "How it works" still)
 *   <VideoCard … reel caption="A day at the Koott office" duration="0:42" />
 *                     story 6.1, About's "Life at Koott" (10183:14574): radius 16, the duration
 *                     chip, a drawn (not pressable) play mark and the title over a dark scrim.
 *                     The still is Figma's (Q19 held: no video yet), so it stays an image.
 */
import clsx from 'clsx';
import styles from './VideoCard.module.css';

export function VideoCard({ src, title = '', width = 402, height = 468, rounded = false, loading = 'lazy', reel = false, caption, duration }) {
  if (!src) return null;
  if (reel) {
    return (
      <figure className={clsx(styles.card, styles.reel)} style={{ maxWidth: width, aspectRatio: `${width} / ${height}` }}>
        <img src={src} alt="" loading={loading} className={styles.img} style={{ width: '100%', height: '100%' }} />
        <span className={styles.scrim} aria-hidden="true" />
        {duration ? <span className={styles.duration}>{duration}</span> : null}
        <span className={styles.play} aria-hidden="true">
          <img src="/design/about/play.svg" alt="" width={50} height={50} style={{ width: 50, height: 50 }} />
        </span>
        <figcaption className={styles.caption}>{caption || title}</figcaption>
      </figure>
    );
  }
  return (
    <figure className={clsx(styles.card, rounded && styles.rounded)} style={{ maxWidth: width, aspectRatio: `${width} / ${height}` }}>
      <img src={src} alt={title} title={title || undefined} loading={loading} className={styles.img} style={{ width: '100%', height: '100%' }} />
    </figure>
  );
}

export default VideoCard;
