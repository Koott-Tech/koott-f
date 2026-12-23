'use client';

/**
 * VideoStories (sections, D6.4b): the /videos grid. One tile per video (its
 * still, a play mark, its title and the therapist's name); a tap opens the
 * shared StoryViewer (composites/StoryViewer, mode "video") on that therapist's
 * videos at that one, with the therapist's photo and "Book a session" (to their
 * booking page) underneath, as on their profile.
 *
 *   <VideoStories title="…" subtitle="…" watchLabel={(title) => `Watch ${title}`}
 *     groups={[{ id, name, photo, profileHref, bookHref, clips: [{ title, url, thumb, poster }] }]} />
 *
 * Draws nothing without a video.
 */
import { useState } from 'react';
import Image from 'next/image';
import { useRouter } from 'next/navigation';
import { StoryViewer } from '@/components/composites/StoryViewer';
import { ownPicture } from '@/lib/youtube';
import styles from './VideoStories.module.css';

const Play = () => (
  <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M7 4.5v15l12-7.5-12-7.5Z" fill="currentColor" /></svg>
);

export function VideoStories({ title, subtitle, groups = [], watchLabel = (t) => `Watch ${t}` }) {
  const router = useRouter();
  const [open, setOpen] = useState(null); // { group, start }
  const shown = (groups || []).filter((g) => g?.clips?.length);
  if (!shown.length) return null;
  const tiles = shown.flatMap((g) => g.clips.map((c, i) => ({ g, c, i })));
  return (
    <section className={styles.section} aria-labelledby="video-stories-title">
      <div className={styles.head}>
        <h2 id="video-stories-title" className={styles.title}>{title}</h2>
        {subtitle ? <p className={styles.subtitle}>{subtitle}</p> : null}
      </div>
      <ul className={styles.grid}>
        {tiles.map(({ g, c, i }) => (
          <li key={`${g.id}-${c.url}`}>
            <button type="button" className={styles.tile} onClick={() => setOpen({ group: g, start: i })} aria-label={`${watchLabel(c.title)}, ${g.name}`}>
              <span className={styles.thumb}>
                {c.thumb ? <Image src={ownPicture(c.thumb)} alt="" fill sizes="(min-width:1024px) 25vw, 50vw" className={styles.still} unoptimized /> : null}
                <span className={styles.play}><Play /></span>
              </span>
              <span className={styles.caption}>
                <span className={styles.clipTitle}>{c.title}</span>
                <span className={styles.name}>{g.name}</span>
              </span>
            </button>
          </li>
        ))}
      </ul>
      {open ? (
        <StoryViewer
          items={open.group.clips}
          start={open.start}
          mode="video"
          name={open.group.name}
          photo={open.group.photo || ''}
          onClose={() => setOpen(null)}
          onBook={open.group.bookHref ? () => { const href = open.group.bookHref; setOpen(null); router.push(href); } : undefined}
        />
      ) : null}
    </section>
  );
}

export default VideoStories;
