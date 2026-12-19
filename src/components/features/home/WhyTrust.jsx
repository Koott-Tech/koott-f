/**
 * "Why people trust Koott" (D11.6; Figma 10707:12359 in the Home phone frame
 * 10707:11449; the laptop layout D10.3, 10762:5650). It follows the therapist
 * list, where the WhatsApp band was; Recognised by and the band come after it.
 *
 * Phone: warm-light, white at the very top and bottom; Figma's two cream
 * "Union" shapes behind (the upper one flipped, the lower one 281.73 down);
 * the heading over the ornament; three points (a 50 white tile with Figma's
 * warm 24 px icon, title 17/24 over 15/22, a border-default rule under each);
 * the two number tiles (homeContent HOME_STATS 'trust'); the ornament again,
 * flipped; then the reviews in an endless row (ReviewMarquee). Laptop: the
 * D10.3 layout, kept as it was.
 *
 * Props: `reviews` (the server's curated reviews, [{ id, quote, initials,
 * concern, sessions, rating }]); reviews.js HOME_REVIEWS follow them.
 */

import Image from 'next/image';
import { statsFor } from './homeContent';
import { mergeReviews } from './reviews';
import ReviewMarquee from './ReviewMarquee';
import s from './WhyTrust.module.css';

/* The SEO doc's words (item d.i; Figma 10707:12366–12383). copy review: "RCI & NCAHP Approved". */
const TRUST_POINTS = [
  { title: 'Expert Clinical Care', body: 'Human-first care; RCI & NCAHP Approved.', icon: 'trust-shield' },
  { title: 'Only you and your therapist', body: 'What you share stays between you two.', icon: 'trust-lock' },
  { title: 'In your language', body: 'Malayalam, English and more.', icon: 'trust-translate' },
];

/** Figma's ornament ("image 29", 10707:12364, 123.345 x 18.935); the second one is flipped (10707:12396). */
function Ornament({ flip = false }) {
  return (
    <Image
      className={flip ? `${s.ornament} ${s.isFlipped}` : s.ornament}
      src="/design/trust/ornament.png"
      alt=""
      width={228}
      height={35}
      style={{ width: 'var(--orn-w, 123.345px)', height: 'var(--orn-h, 18.935px)' }}
      aria-hidden="true"
    />
  );
}

export default function WhyTrust({ reviews = [] }) {
  const cards = mergeReviews(reviews);
  return (
    <section className={s.trust} aria-labelledby="home-trust">
      <span className={s.unions} aria-hidden="true">
        <Image className={s.unionTop} src="/design/home6/trust-union.svg" alt="" width={928} height={725} unoptimized />
        <Image className={s.unionBottom} src="/design/home6/trust-union.svg" alt="" width={928} height={725} unoptimized />
      </span>
      <div className={s.head}>
        <h2 className={s.heading} id="home-trust">Why people trust Koott</h2>
        <Ornament />
      </div>
      <ul className={s.points}>
        {TRUST_POINTS.map((t) => (
          <li className={s.point} key={t.title}>
            <span className={s.tile} aria-hidden="true">
              <Image className={s.icon} src={`/design/home-desktop/${t.icon}.svg`} alt="" width={24} height={24} style={{ width: 'var(--icon, 24px)', height: 'var(--icon, 24px)' }} unoptimized />
            </span>
            <span className={s.text}>
              <span className={s.title}>{t.title}</span>
              <span className={s.body}>{t.body}</span>
            </span>
          </li>
        ))}
      </ul>
      {/* The trust numbers (Figma 10707:12384), from homeContent HOME_STATS. */}
      <ul className={s.stats}>
        {statsFor('trust').map((st) => (
          <li className={s.stat} key={st.id}>
            <span className={s.value}>
              {st.mark === 'google' && (
                <Image className={s.mark} src="/design/home4/google-g.webp" alt="Google" width={30} height={30} />
              )}
              {st.value}
              {st.tag && <span className={s.tag}>{st.tag}</span>}
            </span>
            <span className={s.label}>{st.label}</span>
          </li>
        ))}
      </ul>
      {cards.length > 0 && (
        <>
          <Ornament flip />
          <ReviewMarquee reviews={cards} />
        </>
      )}
    </section>
  );
}
