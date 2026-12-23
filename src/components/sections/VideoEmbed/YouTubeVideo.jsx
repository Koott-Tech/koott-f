'use client';

/**
 * A YouTube video that tells YouTube nothing until it is played (story 6.2): the video's own
 * still, from Koott's address, with YouTube's play mark. One tap, Enter or Space puts the
 * player in its place, and it starts.
 */
import { useState } from 'react';
import Image from 'next/image';
import { youTubeStill } from '@/lib/youtube';
import styles from './VideoEmbed.module.css';

const PLAYER = 'https://www.youtube-nocookie.com';
const ALLOW = 'accelerometer; encrypted-media; gyroscope; picture-in-picture; fullscreen';

/** The button that had the focus is gone: the player takes it, so the keyboard goes on from there. */
const takeFocus = (frame) => frame?.focus({ preventScroll: true });
/** Some browsers ignore autoplay=1 and start on this command. An iPhone may want a tap on the player too: there
    only a player loaded before the tap starts by itself, and that would tell YouTube who only read the page. */
const start = (event) => event.currentTarget.contentWindow?.postMessage(JSON.stringify({ event: 'command', func: 'playVideo', args: [] }), PLAYER);

export function YouTubeVideo({ id, title }) {
  const [playing, setPlaying] = useState(false);
  const [size, setSize] = useState('maxresdefault');
  const src = `${PLAYER}/embed/${encodeURIComponent(id)}?rel=0&modestbranding=1&playsinline=1`;
  const frame = { title: title || 'Video', allowFullScreen: true, className: styles.media };

  if (playing) {
    return (
      <iframe
        {...frame}
        ref={takeFocus}
        src={`${src}&autoplay=1&enablejsapi=1&origin=${encodeURIComponent(window.location.origin)}`}
        allow={`autoplay; ${ALLOW}`}
        onLoad={start}
      />
    );
  }
  return (
    <>
      <button type="button" className={styles.play} onClick={() => setPlaying(true)} aria-label={title ? `Play video: ${title}` : 'Play video'}>
        <Image src={youTubeStill(id, size)} alt="" fill sizes="(min-width: 768px) 720px, 100vw" className={styles.still} onError={() => setSize('hqdefault')} />
        <Image src="/design/video/youtube-play.svg" alt="" width={68} height={48} unoptimized className={styles.mark} />
      </button>
      {/* The player as the page always named it, for search engines and for a browser without scripts. */}
      <noscript><iframe {...frame} src={src} loading="lazy" allow={ALLOW} /></noscript>
    </>
  );
}
