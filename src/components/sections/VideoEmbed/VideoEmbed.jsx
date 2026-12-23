/**
 * VideoEmbed (sections, story 7.2): a CMS page's video, playable in place, as
 * VideosShowcase played it before: a YouTube link plays in YouTube's
 * privacy-enhanced player (youtube-nocookie.com, allowed by lib/security/csp),
 * any other link as a <video> with its controls. Nothing plays, and YouTube is
 * not asked for anything (./YouTubeVideo), until the visitor starts it. The
 * title, when the CMS has one, sits under it.
 *
 *   <VideoEmbed url="https://youtu.be/…" title="…" poster="…" />
 *
 * Drawn nothing without a url.
 */
import { ownPicture, youTubeId } from '@/lib/youtube';
import { YouTubeVideo } from './YouTubeVideo';
import styles from './VideoEmbed.module.css';

export function VideoEmbed({ url, title, poster }) {
  if (!url) return null;
  const id = youTubeId(url);
  return (
    <figure className={styles.figure}>
      <div className={styles.frame}>
        {id ? (
          <YouTubeVideo id={id} title={title} />
        ) : (
          <video src={url} poster={ownPicture(poster) || undefined} controls preload="none" playsInline className={styles.media} aria-label={title || 'Video'} />
        )}
      </div>
      {title ? <figcaption className={styles.caption}>{title}</figcaption> : null}
    </figure>
  );
}

export default VideoEmbed;
