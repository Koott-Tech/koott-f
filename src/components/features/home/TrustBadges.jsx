/**
 * The trust badges under Home's hero (D2.5; Figma "Trust badges" 10699:14615 in
 * the confirmed frame 10699:12890; the SEO doc's hero items iii–iv). Three
 * badges, each between two faint laurels (the right one mirrored): Figma's
 * award badge with "Expert Clinicians", then "1M+ Lives impacted" and "46k+
 * Sessions completed" with the number in Barlow Semi Condensed (styles/homeFont).
 * They wrap two over one at 402, as the frame draws them.
 *
 * The badges come from homeContent HOME_STATS ('badges'); every number is a copy
 * review item. Server-rendered, nothing moves.
 */

import Image from 'next/image';
import clsx from 'clsx';
import { badgeLines, statsFor } from './homeContent';
import s from './TrustBadges.module.css';

/** One laurel (Figma "image 34", 19.458 × 41.7 at 20%); `flip` for the right one. */
function Laurel({ flip = false }) {
  return (
    <Image
      className={clsx(s.laurel, flip && s.isFlipped)}
      src="/design/home4/laurel.webp"
      alt=""
      width={48}
      height={102}
      style={{ width: 'var(--laurel-w, 19.458px)', height: 'var(--laurel-h, 41.7px)' }}
    />
  );
}

export default function TrustBadges({ stats = statsFor('badges') }) {
  if (stats.length === 0) return null;
  return (
    <section className={s.band} aria-label="Koott in numbers">
      <ul className={s.list}>
        {stats.map((st) => {
          const [first, rest] = badgeLines(st.label);
          return (
            <li className={s.badge} key={st.id}>
              <Laurel />
              <span className={s.body}>
                {st.icon === 'award' && (
                  <Image
                    className={s.award}
                    src="/design/home4/expert-badge.webp"
                    alt=""
                    width={112}
                    height={114}
                    style={{ width: 'var(--award-w, 27.557px)', height: 'var(--award-h, 28px)' }}
                  />
                )}
                {st.value && <span className={s.value}>{st.value}</span>}
                <span className={s.label}>
                  <span className={s.line}>{first}</span>
                  {rest && <span className={s.line}>{' '}{rest}</span>}
                </span>
              </span>
              <Laurel flip />
            </li>
          );
        })}
      </ul>
    </section>
  );
}
