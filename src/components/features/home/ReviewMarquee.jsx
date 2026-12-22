'use client';

/**
 * The reviews row under "Why people trust Koott" (D11.6). Figma's review card
 * (10707:12398: 300 wide, white, the border-default edge, radius 24, padding
 * 22; the stars, the quote Medium 19/27, the blurred-photo avatar, the name and
 * "Anxiety · 6 sessions") in an endless row that drifts left on the shared
 * marquee token (.km-loop-marquee, motion.css): two copies of the set, the
 * track moved by one set's width, so the seam never shows. The edges fade out
 * through a mask.
 *
 * It stops while a pointer is over it, while a finger is down on it, and while
 * focus is inside it. Keyboard and screen-reader users get a Pause/Play toggle
 * that is hidden until it has focus (WCAG 2.2.2). Reduced motion: the loop
 * stands still (motion.css), the copy is not drawn and the one set scrolls
 * sideways by hand, or with the arrow keys once it has focus.
 *
 * Props: `reviews` ([{ id, quote, name, meta, rating }], reviews.js mergeReviews).
 */

import { useState, useSyncExternalStore } from 'react';
import Image from 'next/image';
import clsx from 'clsx';
import s from './ReviewMarquee.module.css';

/** Figma's photo crop is the same for every card; each card shifts it a little so no two avatars match. */
const AVATAR_SHIFT = [[0, 0], [-4, 2], [3, -3], [-2, -4], [4, 3], [-3, 4], [2, 1], [-4, -2]];

const REDUCED = '(prefers-reduced-motion: reduce)';
const watchMotion = (cb) => {
  const mq = window.matchMedia?.(REDUCED);
  mq?.addEventListener?.('change', cb);
  return () => mq?.removeEventListener?.('change', cb);
};

function Review({ review, index, hidden = false }) {
  const [dx, dy] = AVATAR_SHIFT[index % AVATAR_SHIFT.length];
  return (
    <li className={s.card} aria-hidden={hidden ? 'true' : undefined}>
      <span className={s.stars} role="img" aria-label={`${review.rating} out of 5 stars`}>
        {'★'.repeat(review.rating)}
      </span>
      <p className={s.quote}>{`“${review.quote}”`}</p>
      {(review.name || review.meta) && (
        <span className={s.author}>
          <span className={s.avatar} aria-hidden="true">
            <Image
              className={s.photo}
              src="/design/home6/review-photo.webp"
              alt=""
              width={44}
              height={44}
              style={{ width: 44, height: 44, translate: `${dx}px ${dy}px` }}
              loading="lazy"
            />
          </span>
          {review.name && <span className={s.name}>{review.name}</span>}
          {review.meta && <span className={s.meta}>{review.meta}</span>}
        </span>
      )}
    </li>
  );
}

export default function ReviewMarquee({ reviews = [] }) {
  const [paused, setPaused] = useState(false);
  const [held, setHeld] = useState(false);
  // Reduced motion: the row stands still and scrolls, so it takes the keyboard's focus.
  const scrolls = useSyncExternalStore(watchMotion, () => Boolean(window.matchMedia?.(REDUCED)?.matches), () => false);
  if (!reviews.length) return null;
  const hold = () => setHeld(true);
  const release = () => setHeld(false);
  return (
    <div className={clsx(s.marquee, (paused || held) && s.isPaused)} data-home-reviews="">
      <div
        className={s.viewport}
        {...(scrolls ? { role: 'region', 'aria-label': 'Reviews', tabIndex: 0 } : {})}
        onPointerDown={hold}
        onPointerUp={release}
        onPointerCancel={release}
        onPointerLeave={release}
      >
        <ul
          className={clsx(s.track, 'km-loop-marquee')}
          style={{ '--rv-n': reviews.length }}
          aria-label="What clients say"
        >
          {reviews.map((r, i) => <Review key={r.id} review={r} index={i} />)}
          {/* The second copy, for the seamless loop: not read out, not drawn under reduced motion. */}
          {reviews.map((r, i) => <Review key={`${r.id}-again`} review={r} index={i} hidden />)}
        </ul>
      </div>
      <button type="button" className={s.toggle} aria-pressed={paused} onClick={() => setPaused((p) => !p)}>
        {paused ? 'Play' : 'Pause'} the reviews
      </button>
    </div>
  );
}
