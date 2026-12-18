/**
 * VideoEmbed (sections, story 7.2): a CMS page's video, playable in place, as
 * VideosShowcase played it before: a YouTube link plays in YouTube's
 * privacy-enhanced player (youtube-nocookie.com, allowed by lib/security/csp),
 * any other link as a <video> with its controls. Nothing plays until the
 * visitor starts it. The title, when the CMS has one, sits under it.
 *
 *   <VideoEmbed url="https://youtu.be/…" title="…" poster="…" />
 *
 * Drawn nothing without a url.
 */
import styles from './VideoEmbed.module.css';

const YT = [
  /youtube\.com\/shorts\/([^&\n?#/]+)/,
  /(?:youtube\.com\/watch\?v=|youtu\.be\/|youtube\.com\/embed\/)([^&\n?#]+)/,
  /youtube\.com\/watch\?.*v=([^&\n?#]+)/,
];

/** The YouTube video id of a link, or null. */
export function youTubeId(url) {
  for (const re of YT) {
    const m = String(url || '').match(re);
    if (m) return m[1];
  }
  return null;
}

export function VideoEmbed({ url, title, poster }) {
  if (!url) return null;
  const id = youTubeId(url);
  return (
    <figure className={styles.figure}>
      <div className={styles.frame}>
        {id ? (
          <iframe
            src={`https://www.youtube-nocookie.com/embed/${encodeURIComponent(id)}?rel=0&modestbranding=1&playsinline=1`}
            title={title || 'Video'}
            loading="lazy"
            allow="accelerometer; encrypted-media; gyroscope; picture-in-picture; fullscreen"
            allowFullScreen
            className={styles.media}
          />
        ) : (
          <video src={url} poster={poster || undefined} controls preload="none" playsInline className={styles.media} aria-label={title || 'Video'} />
        )}
      </div>
      {title ? <figcaption className={styles.caption}>{title}</figcaption> : null}
    </figure>
  );
}

export default VideoEmbed;
